/**
 * Modèle d'acides aminés essentiels et fonctions de scoring.
 *
 * Pattern de référence : FAO/WHO/UNU 2007, "Protein and Amino Acid
 * Requirements in Human Nutrition", adulte (> 18 ans). Valeurs en mg
 * d'acide aminé par g de protéine alimentaire.
 *
 * On retourne systématiquement les trois scores AAS / PDCAAS / DIAAS
 * pour permettre une comparaison directe par l'utilisateur.
 */

import { isInSeason } from './seasonality.js';

export const FAO_PATTERN_ADULT_2007 = {
  his: 15,
  ile: 30,
  leu: 59,
  lys: 45,
  met_cys: 22,
  phe_tyr: 38,
  thr: 23,
  trp: 6,
  val: 39,
};

export const AA_LABELS = {
  his: 'Histidine',
  ile: 'Isoleucine',
  leu: 'Leucine',
  lys: 'Lysine',
  met_cys: 'Méth. + Cys.',
  phe_tyr: 'Phé. + Tyr.',
  thr: 'Thréonine',
  trp: 'Tryptophane',
  val: 'Valine',
};

export const AA_LABELS_LONG = {
  his: 'Histidine',
  ile: 'Isoleucine',
  leu: 'Leucine',
  lys: 'Lysine',
  met_cys: 'Méthionine + Cystéine',
  phe_tyr: 'Phénylalanine + Tyrosine',
  thr: 'Thréonine',
  trp: 'Tryptophane',
  val: 'Valine',
};

export const SCORE_INFO = {
  aas: {
    key: 'aas',
    label: 'AAS brut',
    short: 'AAS',
    description:
      "Score chimique : compare le profil d'acides aminés au pattern FAO/WHO 2007. N'intègre pas la digestibilité.",
  },
  pdcaas: {
    key: 'pdcaas',
    label: 'PDCAAS',
    short: 'PDCAAS',
    description:
      "AAS × digestibilité protéique (FAO 1991), plafonné à 100 %. Standard historique pour les protéines.",
  },
  diaas: {
    key: 'diaas',
    label: 'DIAAS',
    short: 'DIAAS',
    description:
      "Score de digestibilité iléale (FAO 2013), non plafonné. Plus rigoureux. Approximation par catégorie ici (vraie digestibilité par AA peu disponible).",
  },
};

/**
 * Digestibilité protéique vraie (estimation par catégorie d'aliment).
 */
export const DIGESTIBILITY_BY_CATEGORY = {
  Légumineuses: 0.80,
  'Céréales et pâtes': 0.85,
  'Céréales petit-déjeuner': 0.85,
  'Oléagineux et graines': 0.80,
  Légumes: 0.80,
  Fruits: 0.80,
  'Épices et herbes': 0.80,
  'Pains et boulangerie': 0.85,
};
const DIGESTIBILITY_DEFAULT = 0.80;

const SOY_PROCESSED_RE =
  /tofu|tempeh|seitan|isolat|concentré|soja sauce|miso|natto|substitut|meatless/i;

export function digestibilityFor(food) {
  // Combo : moyenne pondérée par la masse de protéine de chaque ingrédient.
  if (food.is_combo && Array.isArray(food.combo_items)) {
    let weighted = 0;
    let totalProt = 0;
    for (const { food: f, grams } of food.combo_items) {
      const protG = ((f.per_100g.protein_g ?? 0) * grams) / 100;
      weighted += digestibilityFor(f) * protG;
      totalProt += protG;
    }
    return totalProt > 0 ? weighted / totalProt : DIGESTIBILITY_DEFAULT;
  }
  if (SOY_PROCESSED_RE.test(food.name) || SOY_PROCESSED_RE.test(food.name_en ?? '')) {
    return 0.95;
  }
  return DIGESTIBILITY_BY_CATEGORY[food.category] ?? DIGESTIBILITY_DEFAULT;
}

export function profilePerGProtein(per100g) {
  const p = per100g?.protein_g;
  if (!p || p <= 0) return null;
  const sum = (a, b) => (a ?? 0) + (b ?? 0);
  return {
    his: (per100g.his ?? 0) / p,
    ile: (per100g.ile ?? 0) / p,
    leu: (per100g.leu ?? 0) / p,
    lys: (per100g.lys ?? 0) / p,
    met_cys: sum(per100g.met, per100g.cys) / p,
    phe_tyr: sum(per100g.phe, per100g.tyr) / p,
    thr: (per100g.thr ?? 0) / p,
    trp: (per100g.trp ?? 0) / p,
    val: (per100g.val ?? 0) / p,
  };
}

/**
 * Score chimique de référence : ratio min entre profil et pattern.
 */
export function chemicalScore(profilePerGP, pattern = FAO_PATTERN_ADULT_2007) {
  let minRatio = Infinity;
  let limiting = null;
  const ratios = {};
  for (const aa of Object.keys(pattern)) {
    const r = (profilePerGP[aa] ?? 0) / pattern[aa];
    ratios[aa] = r;
    if (r < minRatio) {
      minRatio = r;
      limiting = aa;
    }
  }
  return { score: minRatio * 100, limiting, ratios };
}

/**
 * Calcule les trois scores AAS / PDCAAS / DIAAS pour un aliment.
 * @returns {{aas:number, pdcaas:number, diaas:number, limiting:string|null,
 *           ratios:Record<string,number>, digestibility:number}}
 */
export function score(food) {
  const profile = profilePerGProtein(food.per_100g);
  if (!profile) {
    return { aas: 0, pdcaas: 0, diaas: 0, limiting: null, ratios: {}, digestibility: 0 };
  }
  const base = chemicalScore(profile);
  const dig = digestibilityFor(food);
  return {
    aas: base.score,
    pdcaas: Math.min(base.score * dig, 100),
    diaas: base.score * dig,
    limiting: base.limiting,
    ratios: base.ratios,
    digestibility: dig,
  };
}

/**
 * Mélange deux profils mg/g protéine selon une proportion ratioA pour A.
 */
export function blendProfilesPerGProtein(profA, profB, ratioA = 0.5) {
  const out = {};
  for (const aa of Object.keys(profA)) {
    out[aa] = ratioA * profA[aa] + (1 - ratioA) * profB[aa];
  }
  return out;
}

/**
 * Top compléments de "food", classés par AAS du blend.
 *
 * @param {object} food
 * @param {Array<object>} allFoods
 * @param {{ ratio?:number, topN?:number }} options
 * @returns {Array<{
 *   food: object,
 *   aas: number, pdcaas: number, diaas: number,
 *   limiting: string|null,
 *   coversOriginalLimiting: boolean,
 *   originalLimiting: string|null,
 *   delta_aas: number, delta_pdcaas: number, delta_diaas: number,
 * }>}
 */
export function findComplements(food, allFoods, options = {}) {
  const { ratio = 0.5, topN = 8 } = options;
  const profA = profilePerGProtein(food.per_100g);
  if (!profA) return [];
  const baseA = chemicalScore(profA);
  const limiting = baseA.limiting;
  const digA = digestibilityFor(food);
  const baseScores = score(food);

  const results = [];
  for (const other of allFoods) {
    if (other.id === food.id) continue;
    const profB = profilePerGProtein(other.per_100g);
    if (!profB) continue;
    const blended = blendProfilesPerGProtein(profA, profB, ratio);
    const blendChem = chemicalScore(blended);
    const digB = digestibilityFor(other);
    const digMix = ratio * digA + (1 - ratio) * digB;
    const aas = blendChem.score;
    const pdcaas = Math.min(aas * digMix, 100);
    const diaas = aas * digMix;

    const ratioOnLimiting = limiting
      ? blended[limiting] / FAO_PATTERN_ADULT_2007[limiting]
      : 1;

    results.push({
      food: other,
      aas, pdcaas, diaas,
      limiting: blendChem.limiting,
      coversOriginalLimiting:
        limiting != null && baseA.ratios[limiting] < 1.0 && ratioOnLimiting >= 1.0,
      originalLimiting: limiting,
      delta_aas: aas - baseScores.aas,
      delta_pdcaas: pdcaas - baseScores.pdcaas,
      delta_diaas: diaas - baseScores.diaas,
    });
  }

  results.sort((a, b) => b.aas - a.aas);
  return results.slice(0, topN);
}

/**
 * Mélange une liste d'aliments avec leurs portions en g.
 */
export function blendFoods(items) {
  let totalProtein = 0;
  const totals = { his: 0, ile: 0, leu: 0, lys: 0, met_cys: 0, phe_tyr: 0, thr: 0, trp: 0, val: 0 };
  for (const { food, grams } of items) {
    const p = food.per_100g;
    const f = grams / 100;
    totalProtein += (p.protein_g ?? 0) * f;
    totals.his += (p.his ?? 0) * f;
    totals.ile += (p.ile ?? 0) * f;
    totals.leu += (p.leu ?? 0) * f;
    totals.lys += (p.lys ?? 0) * f;
    totals.met_cys += ((p.met ?? 0) + (p.cys ?? 0)) * f;
    totals.phe_tyr += ((p.phe ?? 0) + (p.tyr ?? 0)) * f;
    totals.thr += (p.thr ?? 0) * f;
    totals.trp += (p.trp ?? 0) * f;
    totals.val += (p.val ?? 0) * f;
  }
  if (totalProtein <= 0) return null;
  const profile = {};
  for (const k of Object.keys(totals)) profile[k] = totals[k] / totalProtein;
  return { profile, totalProtein };
}

/**
 * Convertit un combo (liste d'ingrédients avec grammages) en un "aliment
 * synthétique" compatible avec les composants attendant un objet food.
 * Le profil per_100g est calculé sur la masse totale du combo, ce qui permet
 * à la logique de portion (slider, auto-100%) de continuer à fonctionner.
 *
 * @param {object} combo - entrée brute de combos.json
 * @param {Map<number,object>} foodsById
 * @returns {object|null}
 */
export function comboToFood(combo, foodsById) {
  let totalMass = 0;
  const items = [];
  const totals = {
    protein: 0, his: 0, ile: 0, leu: 0, lys: 0,
    met: 0, cys: 0, phe: 0, tyr: 0, thr: 0, trp: 0, val: 0,
  };
  for (const ing of combo.ingredients) {
    const f = foodsById.get(ing.fdcId);
    if (!f) return null;
    const factor = ing.grams / 100;
    totalMass += ing.grams;
    totals.protein += (f.per_100g.protein_g ?? 0) * factor;
    for (const k of ['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val']) {
      totals[k] += (f.per_100g[k] ?? 0) * factor;
    }
    items.push({ food: f, grams: ing.grams, label: ing.label });
  }
  if (totalMass <= 0) return null;
  const scale = 100 / totalMass;
  const per_100g = { protein_g: Math.round(totals.protein * scale * 100) / 100 };
  for (const k of ['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val']) {
    per_100g[k] = Math.round(totals[k] * scale);
  }
  return {
    id: `combo:${combo.id}`,
    name: combo.name,
    name_en: '',
    category: 'Combo',
    category_en: 'Combo',
    source: 'combo-curated',
    per_100g,
    is_combo: true,
    combo_id: combo.id,
    combo_subtitle: combo.subtitle ?? '',
    combo_items: items,
    combo_total_mass: totalMass,
    combo_season: combo.season ?? null,
    combo_tags: combo.tags ?? [],
  };
}

/**
 * Transforme une liste { food, grams } en aliment synthétique compatible
 * avec les composants attendant un objet food (per_100g, score, radar, etc.).
 * Différent de comboToFood car opère sur l'assiette dynamique de l'utilisateur,
 * sans label custom par item — on prend food.name comme label.
 *
 * @param {Array<{food: object, grams: number}>} items
 * @returns {object|null} food synthétique, ou null si vide.
 */
export function blendToFood(items, name = 'Mon assiette') {
  if (!items || items.length === 0) return null;
  let totalMass = 0;
  const totals = {
    protein: 0, his: 0, ile: 0, leu: 0, lys: 0,
    met: 0, cys: 0, phe: 0, tyr: 0, thr: 0, trp: 0, val: 0,
  };
  const expanded = [];
  for (const item of items) {
    const factor = item.grams / 100;
    totalMass += item.grams;
    totals.protein += (item.food.per_100g.protein_g ?? 0) * factor;
    for (const k of ['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val']) {
      totals[k] += (item.food.per_100g[k] ?? 0) * factor;
    }
    expanded.push({ food: item.food, grams: item.grams, label: item.food.name });
  }
  if (totalMass <= 0) return null;
  const scale = 100 / totalMass;
  const per_100g = { protein_g: Math.round(totals.protein * scale * 100) / 100 };
  for (const k of ['his', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'thr', 'trp', 'val']) {
    per_100g[k] = Math.round(totals[k] * scale);
  }
  return {
    id: 'plate',
    name,
    name_en: '',
    category: 'Mon assiette',
    category_en: 'Plate',
    source: 'plate',
    per_100g,
    is_plate: true,
    // is_combo + combo_items réutilise le rendu existant des combos pour la liste d'ingrédients.
    is_combo: true,
    combo_id: 'plate',
    combo_subtitle: '',
    combo_items: expanded,
    combo_total_mass: totalMass,
  };
}

/**
 * Portion par défaut pour le 1er aliment ajouté à une assiette vide :
 * vise ~1/3 du besoin protéique journalier (= un repas).
 * Bornée à [30, 500] g, arrondie à 5 g près.
 */
export function defaultPortionForFirst(food, dailyTarget) {
  const p = food?.per_100g?.protein_g;
  if (!p || p <= 0) return 100;
  if (!dailyTarget || dailyTarget <= 0) return 100;
  const targetProtein = dailyTarget / 3;
  const grams = (targetProtein * 100) / p;
  return Math.max(30, Math.min(500, Math.round(grams / 5) * 5));
}

/**
 * Cherche par échantillonnage la portion (g) qui maximise l'AAS du blend
 * `currentItems + { food, grams }`. Si l'AAS plateau au sommet, garde la
 * plus petite portion (mass minimale pour le score maximal).
 *
 * Algorithme : précalcul des totaux courants une fois, puis boucle simple
 * sur les portions candidates → ~40 itérations × 9 AA = négligeable.
 */
export function bestPortionForBlend(currentItems, food, options = {}) {
  const { minG = 20, maxG = 250, step = 10 } = options;
  const cp = food?.per_100g?.protein_g ?? 0;
  if (cp <= 0) return 100;

  // Totaux courants
  let curProt = 0;
  const cur = { his:0, ile:0, leu:0, lys:0, met_cys:0, phe_tyr:0, thr:0, trp:0, val:0 };
  for (const it of currentItems) {
    const f = it.grams / 100;
    curProt += (it.food.per_100g.protein_g ?? 0) * f;
    cur.his += (it.food.per_100g.his ?? 0) * f;
    cur.ile += (it.food.per_100g.ile ?? 0) * f;
    cur.leu += (it.food.per_100g.leu ?? 0) * f;
    cur.lys += (it.food.per_100g.lys ?? 0) * f;
    cur.met_cys += ((it.food.per_100g.met ?? 0) + (it.food.per_100g.cys ?? 0)) * f;
    cur.phe_tyr += ((it.food.per_100g.phe ?? 0) + (it.food.per_100g.tyr ?? 0)) * f;
    cur.thr += (it.food.per_100g.thr ?? 0) * f;
    cur.trp += (it.food.per_100g.trp ?? 0) * f;
    cur.val += (it.food.per_100g.val ?? 0) * f;
  }
  const cAA = {
    his: food.per_100g.his ?? 0,
    ile: food.per_100g.ile ?? 0,
    leu: food.per_100g.leu ?? 0,
    lys: food.per_100g.lys ?? 0,
    met_cys: (food.per_100g.met ?? 0) + (food.per_100g.cys ?? 0),
    phe_tyr: (food.per_100g.phe ?? 0) + (food.per_100g.tyr ?? 0),
    thr: food.per_100g.thr ?? 0,
    trp: food.per_100g.trp ?? 0,
    val: food.per_100g.val ?? 0,
  };
  const aaKeys = Object.keys(FAO_PATTERN_ADULT_2007);

  let bestG = minG;
  let bestScore = -1;
  for (let g = minG; g <= maxG; g += step) {
    const f = g / 100;
    const totProt = curProt + cp * f;
    if (totProt <= 0) continue;
    let minR = Infinity;
    for (const aa of aaKeys) {
      const r = ((cur[aa] + cAA[aa] * f) / totProt) / FAO_PATTERN_ADULT_2007[aa];
      if (r < minR) minR = r;
    }
    if (minR > bestScore) {
      bestScore = minR;
      bestG = g;
    }
  }
  return bestG;
}

// Catégories exclues des suggestions de complément : on ne suggère pas
// des aliments qu'on n'utilise pas comme source protéique principale.
const EXCLUDED_CATEGORIES_FOR_SUGGESTIONS = new Set(['Épices et herbes']);

// Catégories où l'on doit écarter les versions "crues" : légumineuses et
// céréales sont quasiment toujours mangées cuites, le profil AA d'une
// version crue est artificiel pour une suggestion d'assiette.
const CATEGORIES_REQUIRING_COOKED = new Set(['Légumineuses', 'Céréales et pâtes']);
const RAW_NAME_RE = /\bcru[es]?\b|\braw\b|\bdry\b|\bdried\b/i;

// Sous-produits industriels, mix non préparés et fausses viandes : pas
// des aliments qu'on combine intuitivement à un repas. On les écarte des
// suggestions (mais ils restent dans la liste générale si l'utilisateur
// veut explicitement les ajouter).
const INDUSTRIAL_NAME_RE =
  /\bisolat|concentré|extrait|tourteau|repas\/tourteau|glandless|déshydraté granulé|partiellement dégraissé|protein concentrate|\bmeal\b|\bunprepared\b|\bextender\b|\bmeatless\b|\bimitation\b|substitut|incaparina|\bdry mix\b/i;

function isCulinaryCandidate(food) {
  if (EXCLUDED_CATEGORIES_FOR_SUGGESTIONS.has(food.category)) return false;
  const name = food.name;
  const nameEn = food.name_en ?? '';
  if (INDUSTRIAL_NAME_RE.test(name) || INDUSTRIAL_NAME_RE.test(nameEn)) return false;
  if (CATEGORIES_REQUIRING_COOKED.has(food.category)) {
    if (RAW_NAME_RE.test(name) || RAW_NAME_RE.test(nameEn)) return false;
  }
  return true;
}

/**
 * Borne haute de portion en g selon la densité protéique du candidat :
 * un aliment très concentré (spiruline, soja cru) se mange en petite
 * quantité, sinon la suggestion devient absurde culinairement.
 */
function maxGramsForFood(food) {
  const p = food.per_100g.protein_g ?? 0;
  if (p > 50) return 30;
  if (p > 25) return 100;
  if (p > 12) return 200;
  return 250;
}

/**
 * Classe les aliments par pertinence pour une assiette donnée.
 *
 * - Si l'assiette est non-vide : tri par gain d'AAS (Δ) à la portion optimale
 *   de chaque candidat, tri secondaire par protéines apportées (utile quand
 *   l'assiette est déjà à 100 %).
 * - Si l'assiette est vide : tri par AAS seul. Si `seasonMonth` est fourni,
 *   les aliments en saison ce mois remontent en tête.
 *
 * @param {Array<{food, grams}>} currentItems - assiette en cours
 * @param {Array<object>} allFoods
 * @param {{
 *   topN?: number,
 *   minG?: number, maxG?: number, step?: number,
 *   culinaryOnly?: boolean,
 *   minProteinContribution?: number,
 *   seasonMonth?: number|null,
 *   dailyTarget?: number|null,
 * }} options
 * @returns {Array<{food, optimalGrams, aas, delta_aas, originalLimiting,
 *   coversOriginalLimiting, proteinContribution, inSeason}>}
 */
export function rankFoods(currentItems, allFoods, options = {}) {
  const {
    topN = Infinity,
    minG = 20, maxG = 250, step = 10,
    culinaryOnly = true,
    minProteinContribution = 0,
    seasonMonth = null,
    dailyTarget = null,
  } = options;

  const aaKeys = Object.keys(FAO_PATTERN_ADULT_2007);

  // Précalcul totaux de l'assiette courante
  let curProt = 0;
  const cur = { his:0, ile:0, leu:0, lys:0, met_cys:0, phe_tyr:0, thr:0, trp:0, val:0 };
  for (const it of currentItems) {
    const f = it.grams / 100;
    curProt += (it.food.per_100g.protein_g ?? 0) * f;
    cur.his += (it.food.per_100g.his ?? 0) * f;
    cur.ile += (it.food.per_100g.ile ?? 0) * f;
    cur.leu += (it.food.per_100g.leu ?? 0) * f;
    cur.lys += (it.food.per_100g.lys ?? 0) * f;
    cur.met_cys += ((it.food.per_100g.met ?? 0) + (it.food.per_100g.cys ?? 0)) * f;
    cur.phe_tyr += ((it.food.per_100g.phe ?? 0) + (it.food.per_100g.tyr ?? 0)) * f;
    cur.thr += (it.food.per_100g.thr ?? 0) * f;
    cur.trp += (it.food.per_100g.trp ?? 0) * f;
    cur.val += (it.food.per_100g.val ?? 0) * f;
  }
  const isEmpty = curProt <= 0;

  // AAS de base et AA limitant (si non vide)
  let baseScore = 0, baseLimiting = null;
  if (!isEmpty) {
    let minR = Infinity;
    for (const aa of aaKeys) {
      const r = (cur[aa] / curProt) / FAO_PATTERN_ADULT_2007[aa];
      if (r < minR) { minR = r; baseLimiting = aa; }
    }
    baseScore = Math.min(minR * 100, 100);
  }

  const skipIds = new Set(currentItems.map((it) => it.food.id));
  const results = [];

  for (const candidate of allFoods) {
    if (skipIds.has(candidate.id)) continue;
    if (culinaryOnly && !isCulinaryCandidate(candidate)) continue;
    const cp = candidate.per_100g.protein_g ?? 0;
    if (cp <= 0) continue;

    const cAA = {
      his: candidate.per_100g.his ?? 0,
      ile: candidate.per_100g.ile ?? 0,
      leu: candidate.per_100g.leu ?? 0,
      lys: candidate.per_100g.lys ?? 0,
      met_cys: (candidate.per_100g.met ?? 0) + (candidate.per_100g.cys ?? 0),
      phe_tyr: (candidate.per_100g.phe ?? 0) + (candidate.per_100g.tyr ?? 0),
      thr: candidate.per_100g.thr ?? 0,
      trp: candidate.per_100g.trp ?? 0,
      val: candidate.per_100g.val ?? 0,
    };

    let bestG, bestScore, bestRatioOnLimiting = 0;

    if (isEmpty) {
      // Pour une assiette vide, l'AAS est celui de l'aliment seul, indépendant
      // de la portion. On utilise donc la portion par défaut (1/3 du besoin
      // journalier, bornée par la densité protéique).
      bestG = Math.min(
        defaultPortionForFirst(candidate, dailyTarget ?? 60),
        maxGramsForFood(candidate),
      );
      const sc = score(candidate);
      bestScore = sc.aas / 100;
    } else {
      // Échantillonnage pour trouver la portion optimale.
      const candMaxG = Math.min(maxG, maxGramsForFood(candidate));
      bestG = minG;
      bestScore = -1;
      for (let g = minG; g <= candMaxG; g += step) {
        const f = g / 100;
        const totProt = curProt + cp * f;
        if (totProt <= 0) continue;
        let minR = Infinity;
        for (const aa of aaKeys) {
          const r = ((cur[aa] + cAA[aa] * f) / totProt) / FAO_PATTERN_ADULT_2007[aa];
          if (r < minR) minR = r;
        }
        if (minR > bestScore) {
          bestScore = minR;
          bestG = g;
          if (baseLimiting) {
            bestRatioOnLimiting =
              ((cur[baseLimiting] + cAA[baseLimiting] * f) / totProt) /
              FAO_PATTERN_ADULT_2007[baseLimiting];
          }
        }
      }
    }

    const proteinContribution = (cp * bestG) / 100;
    if (proteinContribution < minProteinContribution) continue;

    const aasCapped = Math.min(bestScore * 100, 100);
    const inSeason = seasonMonth != null ? isInSeason(candidate, seasonMonth) : null;

    results.push({
      food: candidate,
      optimalGrams: bestG,
      aas: aasCapped,
      delta_aas: aasCapped - baseScore,
      originalLimiting: baseLimiting,
      coversOriginalLimiting:
        baseLimiting != null && !isEmpty &&
        cur[baseLimiting] / curProt / FAO_PATTERN_ADULT_2007[baseLimiting] < 1.0 &&
        bestRatioOnLimiting >= 1.0,
      proteinContribution,
      inSeason,
    });
  }

  // Tri
  if (isEmpty) {
    results.sort((a, b) => {
      if (seasonMonth != null) {
        const sa = a.inSeason === true ? 0 : a.inSeason === false ? 2 : 1;
        const sb = b.inSeason === true ? 0 : b.inSeason === false ? 2 : 1;
        if (sa !== sb) return sa - sb;
      }
      if (b.aas !== a.aas) return b.aas - a.aas;
      return b.proteinContribution - a.proteinContribution;
    });
  } else {
    results.sort((a, b) => {
      if (b.delta_aas !== a.delta_aas) return b.delta_aas - a.delta_aas;
      return b.proteinContribution - a.proteinContribution;
    });
  }

  return Number.isFinite(topN) ? results.slice(0, topN) : results;
}

/**
 * Score d'un combo, retourne aas / pdcaas / diaas.
 */
export function comboScore(items) {
  const blend = blendFoods(items);
  if (!blend) {
    return { aas: 0, pdcaas: 0, diaas: 0, limiting: null, ratios: {}, totalProtein: 0, digestibility: 0 };
  }
  const chem = chemicalScore(blend.profile);
  let weighted = 0;
  for (const { food, grams } of items) {
    const proteinG = ((food.per_100g.protein_g ?? 0) * grams) / 100;
    weighted += digestibilityFor(food) * proteinG;
  }
  const dig = blend.totalProtein > 0 ? weighted / blend.totalProtein : 0;
  return {
    aas: chem.score,
    pdcaas: Math.min(chem.score * dig, 100),
    diaas: chem.score * dig,
    limiting: chem.limiting,
    ratios: chem.ratios,
    totalProtein: blend.totalProtein,
    digestibility: dig,
  };
}
