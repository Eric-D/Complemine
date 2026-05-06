/**
 * Persistance locale via localStorage.
 *
 * Tout est versionné par clé : si le schéma change, on incrémente le suffixe
 * `.v1 → .v2` et l'ancien lot est ignoré (le défaut s'applique).
 */

const NEEDS_KEY = 'complemine.needs.v1';

/**
 * @typedef {{
 *   weight: number,
 *   sex: 'female'|'male',
 *   activity: 'sedentary'|'active'|'endurance'|'strength',
 *   life_stage: 'none'|'pregnancy_t1'|'pregnancy_t2'|'pregnancy_t3'|'lactation',
 * }} NeedsState
 */

/** @type {NeedsState} */
const DEFAULT_NEEDS = {
  weight: 65,
  sex: 'female',
  activity: 'active',
  life_stage: 'none',
};

const VALID_SEX = new Set(['female', 'male']);
const VALID_ACTIVITY = new Set(['sedentary', 'active', 'endurance', 'strength']);
const VALID_STAGE = new Set([
  'none',
  'pregnancy_t1',
  'pregnancy_t2',
  'pregnancy_t3',
  'lactation',
]);

/** @returns {NeedsState} */
export function loadNeeds() {
  if (typeof localStorage === 'undefined') return { ...DEFAULT_NEEDS };
  try {
    const raw = localStorage.getItem(NEEDS_KEY);
    if (!raw) return { ...DEFAULT_NEEDS };
    const parsed = JSON.parse(raw);
    const out = { ...DEFAULT_NEEDS };
    if (typeof parsed.weight === 'number' && parsed.weight >= 30 && parsed.weight <= 200) {
      out.weight = Math.round(parsed.weight);
    }
    if (VALID_SEX.has(parsed.sex)) out.sex = parsed.sex;
    if (VALID_ACTIVITY.has(parsed.activity)) out.activity = parsed.activity;
    if (VALID_STAGE.has(parsed.life_stage)) out.life_stage = parsed.life_stage;
    return out;
  } catch {
    return { ...DEFAULT_NEEDS };
  }
}

/** @param {NeedsState} state */
export function saveNeeds(state) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(NEEDS_KEY, JSON.stringify(state));
  } catch {
    // Stockage plein / mode privé : on ignore silencieusement.
  }
}

export function clearNeeds() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(NEEDS_KEY);
  } catch {
    // ignore
  }
}
