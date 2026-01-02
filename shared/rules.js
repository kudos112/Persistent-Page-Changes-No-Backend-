import { STORAGE_KEY, MAX_RULES_PER_SITE } from "./constants.js";

// Rules live in *website storage* (localStorage) so they survive extension uninstall.
// Format:
// {
//   v: 1,
//   updatedAt: 1700000000000,
//   rules: [{ id, selector, action, value, createdAt }]
// }

export function loadSiteRules() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { v: 1, updatedAt: Date.now(), rules: [] };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") throw new Error("Invalid rules object");
    if (!Array.isArray(parsed.rules)) parsed.rules = [];
    return parsed;
  } catch {
    return { v: 1, updatedAt: Date.now(), rules: [] };
  }
}

export function saveSiteRules(db) {
  const safe = {
    v: 1,
    updatedAt: Date.now(),
    rules: Array.isArray(db.rules) ? db.rules.slice(0, MAX_RULES_PER_SITE) : []
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(safe));
  return safe;
}

export function addRule({ selector, action, value }) {
  const db = loadSiteRules();
  const id = crypto.randomUUID();
  const rule = { id, selector, action, value, createdAt: Date.now() };
  db.rules = [rule, ...db.rules].slice(0, MAX_RULES_PER_SITE);
  saveSiteRules(db);
  return rule;
}

export function removeRule(id) {
  const db = loadSiteRules();
  db.rules = db.rules.filter(r => r.id !== id);
  saveSiteRules(db);
  return db;
}

export function clearRules() {
  localStorage.removeItem(STORAGE_KEY);
}
