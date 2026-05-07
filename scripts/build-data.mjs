#!/usr/bin/env node
/**
 * Construit src/data/foods.json à partir de USDA FoodData Central SR Legacy.
 *
 * Filtres :
 *   - catégories végétales uniquement
 *   - protéines >= 1 g/100 g
 *   - profil acides aminés essentiels complet (11 AA)
 *
 * Le nom anglais d'origine est traduit en français via data/translations.json
 * (phrases d'abord puis mots-clés). Le nom EN reste disponible en repli.
 *
 * Unités de sortie : protéines en g/100 g, acides aminés en mg/100 g.
 *
 * Données USDA — domaine public américain (17 U.S.C. § 105).
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');

const USDA_FILE = join(PROJECT_ROOT, 'data', 'raw', 'usda-sr-legacy.json');
const TRANS_FILE = join(PROJECT_ROOT, 'data', 'translations.json');
const OUT_FILE = join(PROJECT_ROOT, 'src', 'data', 'foods.json');

const PLANT_CATEGORIES = new Set([
  'Vegetables and Vegetable Products',
  'Fruits and Fruit Juices',
  'Legumes and Legume Products',
  'Cereal Grains and Pasta',
  'Nut and Seed Products',
  'Spices and Herbs',
  'Breakfast Cereals',
]);

// FDC IDs explicitement inclus même hors catégories végétales standards.
// Utile pour les pains/tortillas (Baked Products) qui apparaissent dans des
// combos classiques (pita + houmous, tortilla + haricots, etc.).
const EXTRA_FDC_IDS = new Set([
  174915, // Bread, pita, white, enriched
  174916, // Bread, pita, whole-wheat
  172689, // Bread, whole-wheat, commercially prepared, toasted
]);

const NUTRIENT_NUMBERS = {
  protein: '203',
  trp: '501',
  thr: '502',
  ile: '503',
  leu: '504',
  lys: '505',
  met: '506',
  cys: '507',
  phe: '508',
  tyr: '509',
  val: '510',
  his: '512',
};

const AA_KEYS = ['trp', 'thr', 'ile', 'leu', 'lys', 'met', 'cys', 'phe', 'tyr', 'val', 'his'];
const ALL_NUTRIENT_KEYS = ['protein', ...AA_KEYS];

function makeTranslator(translations) {
  // Tri par longueur décroissante : phrases longues testées avant les courtes.
  const phrases = Object.entries(translations.phrases).sort(
    (a, b) => b[0].length - a[0].length,
  );
  const words = translations.words;
  const nounGender = translations.noun_gender ?? {};
  const agreeing = translations.agreeing_adjectives ?? {};

  // Index inverse : toute forme connue d'un adjectif → sa base.
  // Ex: "cuites" → "cuit" (la base est la clé du JSON, généralement ms).
  const agreeingIndex = {};
  for (const [base, forms] of Object.entries(agreeing)) {
    for (const form of Object.values(forms)) {
      agreeingIndex[form.toLowerCase()] = base;
    }
  }

  function detectGender(translated) {
    // On regarde mot à mot dans la chaîne et on retient la 1re correspondance.
    const tokens = translated
      .toLowerCase()
      .normalize('NFC')
      .split(/[\s,()]+/)
      .filter(Boolean);
    // Bigrammes prioritaires (pomme de terre, pois chiches, etc.)
    for (let i = 0; i < tokens.length - 1; i++) {
      const bi = `${tokens[i]} ${tokens[i + 1]}`;
      if (nounGender[bi]) return nounGender[bi];
    }
    // Tri-grammes (pour "pomme de terre")
    for (let i = 0; i < tokens.length - 2; i++) {
      const tri = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`;
      if (nounGender[tri]) return nounGender[tri];
    }
    for (const t of tokens) {
      if (nounGender[t]) return nounGender[t];
    }
    return null;
  }

  function applyAgreement(text, gender) {
    if (!gender) return text;
    // Regex Unicode-aware ; \b est ASCII-only et coupe les mots accentués.
    return text.replace(/\p{L}+/gu, (m) => {
      const base = agreeingIndex[m.toLowerCase()];
      if (!base) return m;
      const target = agreeing[base][gender];
      if (!target) return m;
      if (m[0] === m[0].toUpperCase()) {
        return target[0].toUpperCase() + target.slice(1);
      }
      return target;
    });
  }

  return function translate(en) {
    let s = en;
    // 1) Phrases avec figeage : chaque match → placeholder \u0001N\u0002
    //    pour qu'aucune phrase ne retraduise un segment produit par une autre
    //    (ex: "black turtle" récursif dans "haricots noirs (black turtle)").
    const frozen = [];
    for (const [from, to] of phrases) {
      const re = new RegExp(`\\b${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      s = s.replace(re, () => {
        const idx = frozen.length;
        frozen.push(to);
        return `\u0001${idx}\u0002`;
      });
    }
    // 2) Mots (Unicode-aware, ignore les placeholders \u0001\d+\u0002).
    s = s.replace(/[\p{L}-]+/gu, (m) => {
      const k = m.toLowerCase();
      return words[k] ?? m;
    });
    // 3) Accord en genre/nombre selon le nom-tête détecté — appliqué AVANT
    //    de restaurer les phrases figées, pour que celles-ci (qui portent
    //    déjà leurs propres accords) ne soient pas réécrites avec un genre
    //    issu d un autre nom-tête (ex : "haricots, graines mûres" où le
    //    nom-tête "haricots" est mp mais "mûres" doit rester accordé à
    //    "graines"). Les placeholders \u0001N\u0002 sont des chiffres entre
    //    deux caractères de contrôle, pas des lettres : applyAgreement
    //    (qui matche \p{L}+) les ignore par construction.
    const gender = detectGender(s);
    s = applyAgreement(s, gender);
    // 4) Restaurer les segments figés.
    s = s.replace(/\u0001(\d+)\u0002/g, (_, n) => frozen[Number(n)]);
    // 5) Nettoyage typographique.
    s = s.replace(/\s+,/g, ',');
    s = s.replace(/\s+/g, ' ').trim();
    if (s.length) s = s[0].toUpperCase() + s.slice(1);
    return s;
  };
}

function getNutrient(food, number) {
  const n = food.foodNutrients.find((x) => x.nutrient?.number === number);
  return n?.amount;
}

/**
 * Clé de regroupement pour la déduplication. On retire les variantes salt /
 * no-salt-added / regular-pack / programme USDA, mais on garde tout ce qui
 * différencie réellement l'aliment (raw vs cooked, frozen vs fresh, variétés…).
 */
function dedupStem(name) {
  let s = name.toLowerCase();
  s = s.replace(/\s*\(includes foods for usda's food distribution program\)\s*$/i, '');
  // On enlève les segments de salaison (préparation salée vs non salée).
  s = s.replace(/,\s*with salt added(?:,\s*[^,]+)?/gi, '');
  s = s.replace(/,\s*without salt added/gi, '');
  s = s.replace(/,\s*no salt added/gi, '');
  s = s.replace(/,\s*with salt(?![ ]added)/gi, '');
  s = s.replace(/,\s*without salt(?![ ]added)/gi, '');
  s = s.replace(/,\s*lightly salted/gi, '');
  s = s.replace(/,\s*unsalted/gi, '');
  s = s.replace(/,\s*low salt/gi, '');
  s = s.replace(/,\s*low sodium/gi, '');
  s = s.replace(/,\s*regular pack/gi, '');
  s = s.replace(/,\s*salted$/gi, '');
  // Nettoyage : virgules consécutives, espaces multiples.
  s = s.replace(/,\s*,/g, ',').replace(/\s+/g, ' ').trim();
  return s;
}

/**
 * Score de préférence pour départager les doublons : plus bas = préféré.
 * On préfère "no salt added" / "without salt", puis la version sans mention.
 */
function preferenceScore(name) {
  const n = name.toLowerCase();
  if (/no salt added/.test(n)) return 0;
  if (/without salt added/.test(n)) return 1;
  if (/without salt/.test(n) && !/with salt/.test(n)) return 2;
  if (/unsalted/.test(n)) return 3;
  if (!/salt|sodium/.test(n)) return 4;
  if (/lightly salted/.test(n)) return 5;
  if (/regular pack/.test(n)) return 6;
  if (/with salt added/.test(n)) return 7;
  if (/with salt/.test(n)) return 8;
  if (/, salted$/.test(n)) return 9;
  return 10;
}

async function main() {
  console.log(`[build-data] Lecture USDA…`);
  const usda = JSON.parse(await readFile(USDA_FILE, 'utf8'));
  const trans = JSON.parse(await readFile(TRANS_FILE, 'utf8'));
  const translate = makeTranslator(trans);
  const catFr = trans.categories;

  // Phase 1 : filtrage de base (plantes, protéines >= 1 g, AA complets).
  const candidates = [];
  const stats = { total: 0, kept: 0, nonPlant: 0, lowProt: 0, incompleteAA: 0, deduped: 0 };

  for (const f of usda.SRLegacyFoods) {
    stats.total++;
    const cat = f.foodCategory?.description ?? '';
    if (!PLANT_CATEGORIES.has(cat) && !EXTRA_FDC_IDS.has(f.fdcId)) {
      stats.nonPlant++;
      continue;
    }

    const values = {};
    for (const [k, num] of Object.entries(NUTRIENT_NUMBERS)) {
      values[k] = getNutrient(f, num);
    }

    if (values.protein == null || values.protein < 1) {
      stats.lowProt++;
      continue;
    }
    if (AA_KEYS.some((k) => values[k] == null)) {
      stats.incompleteAA++;
      continue;
    }

    candidates.push({ raw: f, cat, values });
  }

  // Phase 2 : déduplication par stem (variantes de salaison fusionnées,
  // variantes de cuisson / variété / forme préservées).
  const groups = new Map();
  for (const c of candidates) {
    const stem = dedupStem(c.raw.description);
    const arr = groups.get(stem) ?? [];
    arr.push(c);
    groups.set(stem, arr);
  }

  const foods = [];
  for (const [, arr] of groups) {
    arr.sort((a, b) => preferenceScore(a.raw.description) - preferenceScore(b.raw.description));
    if (arr.length > 1) stats.deduped += arr.length - 1;
    const winner = arr[0];
    const f = winner.raw;
    const cat = winner.cat;
    const values = winner.values;

    const per100g = { protein_g: round(values.protein, 2) };
    for (const k of AA_KEYS) per100g[k] = round(values[k] * 1000, 0);

    foods.push({
      id: f.fdcId,
      name: translate(f.description),
      name_en: f.description,
      category: catFr[cat] ?? cat,
      category_en: cat,
      source: 'usda-sr-legacy-2018-04',
      per_100g: per100g,
    });
    stats.kept++;
  }

  // Tri : par catégorie puis par nom FR
  foods.sort((a, b) => {
    const c = a.category.localeCompare(b.category, 'fr');
    return c !== 0 ? c : a.name.localeCompare(b.name, 'fr');
  });

  await mkdir(dirname(OUT_FILE), { recursive: true });
  const payload = {
    version: 'usda-sr-legacy-2018-04',
    built_at: new Date().toISOString(),
    license:
      "Données USDA FoodData Central — domaine public (17 U.S.C. § 105). Traductions FR par Complemine.",
    pattern: 'FAO/WHO 2007 adult',
    aa_keys: AA_KEYS,
    count: foods.length,
    foods,
  };
  await writeFile(OUT_FILE, JSON.stringify(payload));

  console.log(`[build-data] USDA total              : ${stats.total}`);
  console.log(`[build-data]   exclus non végétal    : ${stats.nonPlant}`);
  console.log(`[build-data]   exclus prot < 1 g     : ${stats.lowProt}`);
  console.log(`[build-data]   exclus AA incomplets  : ${stats.incompleteAA}`);
  console.log(`[build-data]   doublons (salt) fusion: ${stats.deduped}`);
  console.log(`[build-data] Aliments retenus        : ${stats.kept}`);
  console.log(`[build-data] Écrit : ${OUT_FILE}`);
}

function round(n, decimals) {
  const f = 10 ** decimals;
  return Math.round(n * f) / f;
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
