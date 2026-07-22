// Ported exactly from the "Lead Intelligence OS" workbook's formulas.
//
// NOTE ON THE HOT THRESHOLD: the original workbook sets HOT at LII >= 27,
// but LII is a sum of 7 fields scored 0-3 each, so its real maximum is 21.
// As written, HOT is mathematically unreachable. This file keeps the
// original threshold so behaviour matches the spreadsheet exactly — adjust
// TEMPERATURE_THRESHOLDS below if you want HOT to actually be reachable
// (e.g. HOT: 18, WARM: 13, COLD: 7).
export const TEMPERATURE_THRESHOLDS = { HOT: 27, WARM: 18, COLD: 10 };

export const DISC_STRATEGY = {
  Red: "Be direct & ROI-focused",
  Blue: "Provide structured details",
  Green: "Build trust slowly",
  Yellow: "Sell vision & growth",
  Unknown: "Observe further",
};

export const TEMP_RECOMMENDATION = {
  HOT: "Immediate Sales Head Involvement",
  WARM: "Discovery Call within 7 days",
  COLD: "Nurture Sequence",
  DEAD: "Disqualify / Recheck",
};

export const TEMP_PRIORITY = { HOT: "Critical", WARM: "High", COLD: "Medium", DEAD: "Low" };

export function computeLead(row) {
  const discType =
    row.fast_replies === "Yes" ? "Red"
    : row.needs_details === "Yes" ? "Blue"
    : row.relationship_driven === "Yes" ? "Green"
    : row.vision_focused === "Yes" ? "Yellow"
    : "Unknown";

  const decisionAccess = Number(row.decision_access) || 0;
  const urgency = Number(row.urgency) || 0;
  const budget = Number(row.budget) || 0;
  const serviceFit = Number(row.service_fit) || 0;
  const communicationQuality = Number(row.communication_quality) || 0;
  const longTermPotential = Number(row.long_term_potential) || 0;
  const networkValue = Number(row.network_value) || 0;

  const trustScore = decisionAccess + urgency + budget + serviceFit + communicationQuality + longTermPotential + networkValue;
  const commercialScore = urgency + budget + serviceFit + communicationQuality;
  const lii = trustScore; // workbook formula: Y = SUM(P:V), identical range to Trust Score

  const temperature =
    lii >= TEMPERATURE_THRESHOLDS.HOT ? "HOT"
    : lii >= TEMPERATURE_THRESHOLDS.WARM ? "WARM"
    : lii >= TEMPERATURE_THRESHOLDS.COLD ? "COLD"
    : "DEAD";

  const escalation = temperature === "HOT" || longTermPotential === 3 ? "YES" : "NO";

  return {
    ...row,
    discType,
    communicationStrategy: DISC_STRATEGY[discType],
    trustScore,
    commercialScore,
    lii,
    temperature,
    autoRecommendation: TEMP_RECOMMENDATION[temperature],
    escalation,
    priority: TEMP_PRIORITY[temperature],
  };
}
