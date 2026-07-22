import { Router } from "express";
import { pool } from "../db.js";
import { requireAuth } from "../middleware/auth.js";
import { computeLead } from "../scoring.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const leadsRouter = Router();
leadsRouter.use(requireAuth);

// camelCase (frontend) <-> snake_case (database)
const FIELD_MAP = {
  company: "company", contact: "contact", industry: "industry", source: "source",
  assignedBdm: "assigned_bdm", leadStage: "lead_stage", date: "date", nextFollowUp: "next_follow_up",
  fastReplies: "fast_replies", needsDetails: "needs_details", relationshipDriven: "relationship_driven", visionFocused: "vision_focused",
  decisionAccess: "decision_access", urgency: "urgency", budget: "budget", serviceFit: "service_fit",
  communicationQuality: "communication_quality", longTermPotential: "long_term_potential", networkValue: "network_value",
  dealValue: "deal_value", status: "status", remarks: "remarks",
};
function toRow(body) {
  const row = {};
  for (const [camel, snake] of Object.entries(FIELD_MAP)) {
    if (body[camel] !== undefined) row[snake] = body[camel];
  }
  return row;
}
function toCamel(row) {
  return {
    id: row.id, leadId: row.id, company: row.company, contact: row.contact, industry: row.industry, source: row.source,
    assignedBdm: row.assigned_bdm, leadStage: row.lead_stage, date: row.date, nextFollowUp: row.next_follow_up,
    fastReplies: row.fast_replies, needsDetails: row.needs_details, relationshipDriven: row.relationship_driven, visionFocused: row.vision_focused,
    decisionAccess: row.decision_access, urgency: row.urgency, budget: row.budget, serviceFit: row.service_fit,
    communicationQuality: row.communication_quality, longTermPotential: row.long_term_potential, networkValue: row.network_value,
    dealValue: row.deal_value, status: row.status, remarks: row.remarks, createdBy: row.created_by,
    discType: row.discType, communicationStrategy: row.communicationStrategy, trustScore: row.trustScore,
    commercialScore: row.commercialScore, lii: row.lii, temperature: row.temperature,
    autoRecommendation: row.autoRecommendation, escalation: row.escalation, priority: row.priority,
  };
}
function canEdit(user, row) {
  return user.role !== "bdm" || row.assigned_bdm === user.username;
}

leadsRouter.get("/", asyncHandler(async (req, res) => {
  const { rows } = req.user.role === "bdm"
    ? await pool.query("SELECT * FROM leads WHERE assigned_bdm = $1 ORDER BY id DESC", [req.user.username])
    : await pool.query("SELECT * FROM leads ORDER BY id DESC");
  res.json({ leads: rows.map((r) => toCamel(computeLead(r))) });
}));

leadsRouter.post("/", asyncHandler(async (req, res) => {
  const row = toRow(req.body || {});
  if (!row.company?.trim()) return res.status(400).json({ error: "Company name is required." });
  if (!row.assigned_bdm) return res.status(400).json({ error: "Assign this lead to someone." });
  if (req.user.role === "bdm" && row.assigned_bdm !== req.user.username) {
    return res.status(403).json({ error: "You can only create leads assigned to yourself." });
  }
  const cols = Object.keys(row);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(", ");
  const values = cols.map((c) => row[c]);
  const { rows } = await pool.query(
    `INSERT INTO leads (${cols.join(", ")}, created_by) VALUES (${placeholders}, $${cols.length + 1}) RETURNING *`,
    [...values, req.user.username]
  );
  res.json({ lead: toCamel(computeLead(rows[0])) });
}));

leadsRouter.put("/:id", asyncHandler(async (req, res) => {
  const { rows: existingRows } = await pool.query("SELECT * FROM leads WHERE id = $1", [req.params.id]);
  const existing = existingRows[0];
  if (!existing) return res.status(404).json({ error: "Lead not found." });
  if (!canEdit(req.user, existing)) return res.status(403).json({ error: "You can only edit leads assigned to you." });
  const row = toRow(req.body || {});
  if (req.user.role === "bdm") row.assigned_bdm = req.user.username;
  const cols = Object.keys(row);
  if (cols.length === 0) return res.status(400).json({ error: "Nothing to update." });
  const setClause = cols.map((c, i) => `${c} = $${i + 1}`).join(", ");
  const values = cols.map((c) => row[c]);
  const { rows } = await pool.query(
    `UPDATE leads SET ${setClause}, updated_at = now() WHERE id = $${cols.length + 1} RETURNING *`,
    [...values, req.params.id]
  );
  res.json({ lead: toCamel(computeLead(rows[0])) });
}));

leadsRouter.delete("/:id", asyncHandler(async (req, res) => {
  if (req.user.role === "bdm") return res.status(403).json({ error: "BDMs can't delete leads. Ask your admin or sales head." });
  const { rows } = await pool.query("DELETE FROM leads WHERE id = $1 RETURNING id", [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: "Lead not found." });
  res.json({ ok: true });
}));
