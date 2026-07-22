// Mirrors server/src/scoring.js exactly, for instant live preview in the
// lead form before saving. The server recomputes everything on save, so
// this file is never the source of truth — just a UI convenience.
export const TEMPERATURE_THRESHOLDS = { HOT: 27, WARM: 18, COLD: 10 };

export const DISC_META = {
  Red: { color: "#DC2626", bg: "#FEF2F2", strategy: "Be direct & ROI-focused" },
  Blue: { color: "#2563EB", bg: "#EFF6FF", strategy: "Provide structured details" },
  Green: { color: "#059669", bg: "#ECFDF5", strategy: "Build trust slowly" },
  Yellow: { color: "#B45309", bg: "#FFFBEB", strategy: "Sell vision & growth" },
  Unknown: { color: "#6B7280", bg: "#F3F4F6", strategy: "Observe further" },
};

export const TEMP_META = {
  HOT: { color: "#DC2626", bg: "#FEF2F2", rec: "Immediate Sales Head Involvement", priority: "Critical" },
  WARM: { color: "#B45309", bg: "#FFFBEB", rec: "Discovery Call within 7 days", priority: "High" },
  COLD: { color: "#2563EB", bg: "#EFF6FF", rec: "Nurture Sequence", priority: "Medium" },
  DEAD: { color: "#6B7280", bg: "#F3F4F6", rec: "Disqualify / Recheck", priority: "Low" },
};

export const SCORE_FIELDS = [
  { key: "decisionAccess", label: "Decision Access" },
  { key: "urgency", label: "Urgency" },
  { key: "budget", label: "Budget" },
  { key: "serviceFit", label: "Service Fit" },
  { key: "communicationQuality", label: "Communication Quality" },
  { key: "longTermPotential", label: "Long-Term Potential" },
  { key: "networkValue", label: "Network Value" },
];

export function computeLead(l) {
  const discType = l.fastReplies === "Yes" ? "Red"
    : l.needsDetails === "Yes" ? "Blue"
    : l.relationshipDriven === "Yes" ? "Green"
    : l.visionFocused === "Yes" ? "Yellow"
    : "Unknown";
  const nums = SCORE_FIELDS.map((f) => Number(l[f.key]) || 0);
  const [decisionAccess, urgency, budget, serviceFit, communicationQuality, longTermPotential, networkValue] = nums;
  const trustScore = decisionAccess + urgency + budget + serviceFit + communicationQuality + longTermPotential + networkValue;
  const commercialScore = urgency + budget + serviceFit + communicationQuality;
  const lii = trustScore;
  const temperature = lii >= TEMPERATURE_THRESHOLDS.HOT ? "HOT" : lii >= TEMPERATURE_THRESHOLDS.WARM ? "WARM" : lii >= TEMPERATURE_THRESHOLDS.COLD ? "COLD" : "DEAD";
  const escalation = temperature === "HOT" || longTermPotential === 3 ? "YES" : "NO";
  return {
    ...l,
    discType,
    communicationStrategy: DISC_META[discType].strategy,
    trustScore, commercialScore, lii, temperature,
    autoRecommendation: TEMP_META[temperature].rec,
    escalation,
    priority: TEMP_META[temperature].priority,
  };
}
