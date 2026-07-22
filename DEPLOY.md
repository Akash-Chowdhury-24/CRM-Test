# Deploying WPD CRM to a single Ubuntu EC2 instance

Target stack:

| Piece | How it runs |
|---|---|
| Frontend | Nginx serves `client/dist` (built with `VITE_API_URL=/api`) |
| API | Node + Express on `localhost:4000`, managed by **PM2** |
| Database | Postgres 16 via root `docker-compose.yml` (bound to `127.0.0.1:5432` only) |
| TLS | Nginx + Let's Encrypt (certbot) |

EC2 security group: open **22**, **80**, and **443** only. Do **not** open **5432**.

---

## 0. Get the code onto GitHub (or skip to scp)

This folder may not have a git remote yet. From your laptop:

```bash
cd /path/to/wpd-crm
git init
git add .
git commit -m "Initial commit: WPD CRM ready for EC2 deploy"
# Create an empty private repo on GitHub, then:
git branch -M main
git remote add origin git@github.com:YOUR_ORG/wpd-crm.git
git push -u origin main
```

Alternatively, skip git and copy the tree with `scp -r` / `rsync` in step 2.

---

## 1. Provision the EC2 instance

- Ubuntu **22.04** or **24.04** LTS
- Enough disk for Node modules + Postgres volume (20 GB+ recommended)
- Elastic IP or stable public IP
- DNS: an `A` record for your domain → that IP (needed before certbot)

SSH in:

```bash
ssh -i your-key.pem ubuntu@YOUR_EC2_PUBLIC_IP
```

---

## 2. Install system dependencies

### Node.js (>= 18.18.0) via NodeSource (Node 20 LTS)

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v   # expect v20.x
npm -v
```

### Docker + Compose plugin

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl gnupg
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo \"$VERSION_CODENAME\") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker "$USER"
# Log out and back in (or newgrp docker) so docker works without sudo
newgrp docker
docker -v
docker compose version
```

### Nginx, Certbot, PM2

```bash
sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo npm install -g pm2
pm2 -v
```

---

## 3. Get the project onto the instance

**Option A — clone (recommended):**

```bash
cd ~
git clone git@github.com:YOUR_ORG/wpd-crm.git
cd wpd-crm
```

**Option B — copy from your laptop:**

```bash
# on laptop
rsync -avz --exclude node_modules --exclude .git ./wpd-crm/ ubuntu@YOUR_EC2_PUBLIC_IP:~/wpd-crm/
# on EC2
cd ~/wpd-crm
```

Use an absolute path from here on; examples below assume `/home/ubuntu/wpd-crm`.

---

## 4. Install packages, configure secrets, start Postgres, build client

```bash
cd /home/ubuntu/wpd-crm
npm run install:all
mkdir -p logs
```

### 4a. Harden the Postgres password (recommended)

Edit `docker-compose.yml` and set a strong `POSTGRES_PASSWORD` (replace the default `wpdpass`). Then create `server/.env`:

```bash
cp server/.env.example server/.env
nano server/.env
```

Set at least:

```env
PORT=4000
JWT_SECRET=          # paste: openssl rand -base64 48
CLIENT_ORIGIN=https://YOUR_DOMAIN
DATABASE_URL=postgresql://wpd:YOUR_DB_PASSWORD@localhost:5432/wpd_crm
```

Generate JWT secret:

```bash
openssl rand -base64 48
```

`DATABASE_URL` password must match `POSTGRES_PASSWORD` in `docker-compose.yml`.  
`CLIENT_ORIGIN` must be the exact public HTTPS origin (no trailing slash).

### 4b. Start Postgres

```bash
docker compose up -d
docker compose ps
# wait until healthy
docker compose exec db pg_isready -U wpd -d wpd_crm
```

Postgres listens on **127.0.0.1:5432** only (not on the public interface).

### 4c. Build the client (same-origin API)

```bash
VITE_API_URL=/api npm run build
# output: client/dist
ls client/dist
```

---

## 5. Start the API with PM2

`ecosystem.config.js` lives at the **project root**. It runs `server/src/index.js` with `cwd: ./server`, so `dotenv` loads `server/.env`.

```bash
cd /home/ubuntu/wpd-crm
pm2 start ecosystem.config.js
pm2 status
pm2 logs wpd-crm-api --lines 50
```

Survive reboots:

```bash
pm2 save
pm2 startup
# run the command PM2 prints (sudo env PATH=... pm2 startup systemd -u ubuntu --hp /home/ubuntu)
pm2 save
```

Quick health check (API only, before nginx):

```bash
curl -s http://127.0.0.1:4000/api/health
# {"ok":true}
```

---

## 6. Configure Nginx

### 6a. First boot (HTTP only — required before certificates exist)

The full `deploy/nginx.conf` references Let's Encrypt files that do not exist yet. Use a temporary HTTP site first:

```bash
sudo nano /etc/nginx/sites-available/wpd-crm
```

Paste (replace domain + path):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name YOUR_DOMAIN;

    root /home/ubuntu/wpd-crm/client/dist;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /assets/ {
        try_files $uri =404;
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

Enable and reload:

```bash
sudo rm -f /etc/nginx/sites-enabled/default
sudo ln -sf /etc/nginx/sites-available/wpd-crm /etc/nginx/sites-enabled/wpd-crm
sudo nginx -t
sudo systemctl reload nginx
```

Smoke test:

```bash
curl -s http://YOUR_DOMAIN/api/health
# open http://YOUR_DOMAIN/ in a browser
```

### 6b. SSL with Certbot

DNS `A` record must already point at this instance.

```bash
sudo certbot --nginx -d YOUR_DOMAIN
```

Certbot will obtain certificates and typically rewrite the site to listen on 443 and redirect HTTP→HTTPS.

Optional: after certbot succeeds, you can replace the site file with the repo template `deploy/nginx.conf` (fill in `YOUR_DOMAIN` and `/home/ubuntu/wpd-crm`), then:

```bash
sudo nginx -t && sudo systemctl reload nginx
```

---

## 7. Verify production

```bash
curl -s https://YOUR_DOMAIN/api/health
# {"ok":true}

curl -sI https://YOUR_DOMAIN/ | head
# expect HTTP/2 200 (or 301 from http → https)
```

In the browser:

1. Open `https://YOUR_DOMAIN/`
2. Complete first-admin setup (empty database)
3. Sign in and confirm leads load

---

## 8. Updating the app later

```bash
cd /home/ubuntu/wpd-crm
git pull

npm run install:all
VITE_API_URL=/api npm run build

pm2 restart wpd-crm-api
# or: pm2 restart ecosystem.config.js

# Only if docker-compose.yml (or DB env) changed:
# docker compose up -d
```

No need to restart nginx unless `deploy/nginx.conf` changed — then copy it into `sites-available`, `nginx -t`, and `reload`.

---

## Quick reference

| Path | Role |
|---|---|
| `ecosystem.config.js` | PM2 app definition (project root) |
| `server/.env` | Secrets on the instance only (never commit) |
| `deploy/nginx.conf` | Production nginx template (copy into `/etc/nginx/...`) |
| `client/dist` | Static files Nginx serves |
| `logs/pm2-*.log` | PM2 stdout/stderr |
| `docker compose` | Postgres only |

| Command | Purpose |
|---|---|
| `pm2 status` / `pm2 logs wpd-crm-api` | Process health |
| `docker compose ps` | Postgres health |
| `sudo systemctl status nginx` | Nginx health |
| `sudo certbot renew --dry-run` | Check SSL auto-renewal |
