/**
 * PM2 process file for the WPD CRM API.
 * Run from the project root:
 *   pm2 start ecosystem.config.js
 *   pm2 save
 *   pm2 startup
 *
 * cwd is set to ./server so dotenv loads server/.env automatically.
 */
module.exports = {
  apps: [
    {
      name: "wpd-crm-api",
      script: "src/index.js",
      cwd: "./server",
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "512M",
      max_restarts: 20,
      min_uptime: "5s",
      exp_backoff_restart_delay: 100,
      env: {
        NODE_ENV: "production",
      },
      error_file: "../logs/pm2-error.log",
      out_file: "../logs/pm2-out.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss Z",
      merge_logs: true,
      time: true,
    },
  ],
};
