/**
 * Calendrier de saisonnalité (France métropolitaine).
 *
 * Détection par regex sur le nom FR/EN. Couvre les fruits & légumes
 * communs ; les céréales, légumineuses, oléagineux secs, tofu et dérivés
 * de soja sont considérés "non-saisonniers" (stockables) et ne reçoivent
 * pas de modificateur saisonnier.
 *
 * Mois indexés 1-12.
 */

const PATTERNS = [
  // Légumes printemps-été
  { re: /asperge|asparagus/i, months: [4, 5, 6] },
  { re: /artichaut|artichoke/i, months: [5, 6, 7, 8, 9] },
  { re: /courgette|zucchini/i, months: [6, 7, 8, 9, 10] },
  { re: /aubergine|eggplant/i, months: [7, 8, 9, 10] },
  { re: /tomate|tomato/i, months: [6, 7, 8, 9] },
  { re: /poivron|pepper, sweet|bell pepper/i, months: [7, 8, 9, 10] },
  { re: /concombre|cucumber/i, months: [5, 6, 7, 8, 9] },
  { re: /haricot vert|green bean|snap bean/i, months: [6, 7, 8, 9] },
  // Petits pois frais uniquement — pas les pois cassés/chiches/cornilles secs.
  { re: /petits?\s+pois\b|\bpeas,\s*green\b|green peas\b/i, months: [5, 6, 7] },
  { re: /\bf[èe]ve\b|broad bean|fava/i, months: [5, 6] },
  { re: /radis|radish/i, months: [4, 5, 6, 7, 8, 9] },
  { re: /laitue|lettuce/i, months: [5, 6, 7, 8, 9, 10] },
  { re: /\broquette|arugula\b/i, months: [4, 5, 6, 9, 10] },
  { re: /\bcresson|watercress/i, months: [3, 4, 5, 9, 10] },

  // Légumes automne-hiver
  { re: /poireau|leek/i, months: [1, 2, 3, 10, 11, 12] },
  { re: /endive|chicory|witloof/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /m[âa]che|lamb's lettuce|corn salad/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /chou-fleur|cauliflower/i, months: [9, 10, 11, 12] },
  { re: /chou de bruxelles|brussels/i, months: [10, 11, 12, 1, 2] },
  { re: /chou(?!-fleur|.*bruxelles).*frisé|kale|chou kale/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /chou(?!-fleur|.*bruxelles)|cabbage/i, months: [10, 11, 12, 1, 2, 3, 4] },
  { re: /brocoli|broccoli/i, months: [9, 10, 11, 12, 3, 4, 5] },
  { re: /\bnavet|turnip/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /panais|parsnip/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /salsifis|salsify/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /topinambour|jerusalem artichoke/i, months: [10, 11, 12, 1, 2, 3] },
  { re: /potiron|potimarron|courge|pumpkin|squash, winter/i, months: [9, 10, 11, 12, 1] },
  { re: /betterave|beet/i, months: [7, 8, 9, 10, 11, 12] },
  { re: /carotte|carrot/i, months: [5, 6, 7, 8, 9, 10, 11] },

  // Légumes-feuilles tempérés
  { re: /épinard|spinach/i, months: [3, 4, 5, 6, 9, 10, 11] },
  { re: /blette|swiss chard|chard/i, months: [5, 6, 7, 8, 9, 10] },

  // Fruits printemps-été
  { re: /fraise|strawberr/i, months: [4, 5, 6, 7] },
  { re: /cerise|cherr/i, months: [5, 6, 7] },
  { re: /framboise|raspberr/i, months: [6, 7, 8, 9] },
  { re: /m[ûu]re|blackberr/i, months: [7, 8, 9] },
  { re: /myrtille|blueberr|bilberr/i, months: [7, 8, 9] },
  { re: /groseille|currant, red|currant, white/i, months: [6, 7, 8] },
  { re: /cassis|black currant/i, months: [7, 8] },
  { re: /\babricot|apricot/i, months: [6, 7, 8] },
  { re: /\bpêche|peach|nectarine/i, months: [6, 7, 8, 9] },
  { re: /\bprune|plum/i, months: [7, 8, 9] },
  { re: /melon(?!.*water)|cantaloupe/i, months: [6, 7, 8, 9] },
  { re: /pastèque|watermelon/i, months: [7, 8, 9] },
  { re: /figue|fig\b/i, months: [8, 9, 10] },
  { re: /raisin|grape/i, months: [8, 9, 10] },
  { re: /rhubarbe|rhubarb/i, months: [4, 5, 6] },

  // Fruits automne-hiver
  { re: /pomme(?!.*terre)|apple/i, months: [8, 9, 10, 11, 12] },
  { re: /poire|pear\b/i, months: [8, 9, 10, 11] },
  { re: /coing|quince/i, months: [10, 11] },
  { re: /kaki|persimmon/i, months: [10, 11, 12] },
  { re: /mandarine|clémentine|clementine|tangerine/i, months: [11, 12, 1, 2] },
  { re: /orange(?!.*juice)/i, months: [11, 12, 1, 2, 3, 4] },
  { re: /pamplemousse|grapefruit/i, months: [11, 12, 1, 2, 3] },
  { re: /citron|lemon/i, months: [10, 11, 12, 1, 2, 3, 4] },
  { re: /kiwi/i, months: [10, 11, 12, 1, 2, 3] },

  // Fruits secs frais (saison de récolte) — uniquement frais, pas les séchés
  // ni les transformés (farines, beurres, grillés sec) qui sont stockables.
  { re: /châtaigne|chestnut/i, months: [10, 11, 12] },
  { re: /\bnoix(?!.*coco|.*cajou|.*pecan|.*macadam|.*brésil)|walnut/i, months: [9, 10, 11, 12] },
  { re: /noisette|hazelnut/i, months: [9, 10, 11] },
];

// Marqueurs de transformation : un fruit/légume séché, en conserve, en jus
// ou en confiture n'est plus saisonnier — il est stockable toute l'année.
// On exclut donc ces formes du boost saisonnier.
const NON_FRESH_NAME_RE = /séché[es]?|deshydrat|dried|jam\b|confiture|juice|jus\b|preserve|canned|en conserve|pickled|farine de|flour\b|grillé/i;

/**
 * @param {{name: string, name_en?: string}} food
 * @returns {number[]|null} Mois de saison, ou null si non répertorié.
 */
export function seasonForFood(food) {
  const hay = `${food.name} ${food.name_en ?? ''}`;
  // Si l'aliment est sous une forme transformée/stockable, on ne le considère
  // pas saisonnier même si son nom de base correspond.
  if (NON_FRESH_NAME_RE.test(hay)) return null;
  for (const p of PATTERNS) {
    if (p.re.test(hay)) return p.months;
  }
  return null;
}

/**
 * @returns {boolean|null} true si en saison ce mois, false si hors-saison
 *   répertorié, null si non répertorié (= statut neutre).
 */
export function isInSeason(food, month) {
  const s = seasonForFood(food);
  if (!s) return null;
  return s.includes(month);
}
