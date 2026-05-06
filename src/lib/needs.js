/**
 * Besoins protéiques quotidiens (formule simple g/kg/jour).
 *
 * Références :
 *   - EFSA 2012 PRI : 0.83 g/kg/j (adulte sédentaire, identique homme/femme).
 *   - ISSN 2017 : 1.4-2.0 g/kg/j (entraînement de force).
 *   - ACSM 2016 : 1.2-1.6 g/kg/j (endurance / activité régulière).
 *   - EFSA 2012 grossesse : +1 g/j (T1), +9 g/j (T2), +28 g/j (T3).
 *   - EFSA 2012 lactation : +19 g/j.
 *
 * Note importante : pour un adulte non-enceinte / non-allaitant, le
 * coefficient g/kg est identique entre les sexes. Le sexe n'intervient
 * dans le calcul que via les modificateurs grossesse/lactation.
 */

export const SEX_OPTIONS = {
  female: { key: 'female', label: 'Femme', default_weight: 65 },
  male: { key: 'male', label: 'Homme', default_weight: 75 },
};

export const ACTIVITY_LEVELS = {
  sedentary: {
    key: 'sedentary',
    label: 'Sédentaire',
    description: 'Peu ou pas d\'activité physique régulière.',
    g_per_kg: 0.83,
  },
  active: {
    key: 'active',
    label: 'Actif',
    description: 'Activité quotidienne modérée, marche, travail debout.',
    g_per_kg: 1.0,
  },
  endurance: {
    key: 'endurance',
    label: 'Sport endurance',
    description: 'Course, vélo, natation 3-5×/semaine.',
    g_per_kg: 1.4,
  },
  strength: {
    key: 'strength',
    label: 'Sport force',
    description: 'Musculation, prise de masse, 3-5×/semaine.',
    g_per_kg: 1.8,
  },
};

export const LIFE_STAGE = {
  none: { key: 'none', label: 'Aucun', addition_g: 0 },
  pregnancy_t1: { key: 'pregnancy_t1', label: 'Grossesse · T1', addition_g: 1 },
  pregnancy_t2: { key: 'pregnancy_t2', label: 'Grossesse · T2', addition_g: 9 },
  pregnancy_t3: { key: 'pregnancy_t3', label: 'Grossesse · T3', addition_g: 28 },
  lactation: { key: 'lactation', label: 'Allaitement', addition_g: 19 },
};

/**
 * Calcule l'apport protéique quotidien recommandé pour un adulte.
 * @param {{
 *   weight_kg: number,
 *   sex?: 'female'|'male',
 *   activity?: keyof typeof ACTIVITY_LEVELS,
 *   life_stage?: keyof typeof LIFE_STAGE,
 * }} params
 */
export function dailyProteinNeeds({
  weight_kg,
  sex = 'female',
  activity = 'active',
  life_stage = 'none',
}) {
  const lvl = ACTIVITY_LEVELS[activity] ?? ACTIVITY_LEVELS.active;
  const stage = LIFE_STAGE[life_stage] ?? LIFE_STAGE.none;
  // Le modificateur grossesse/lactation ne s'applique qu'aux femmes.
  const addition = sex === 'female' ? stage.addition_g : 0;
  const base_g = weight_kg * lvl.g_per_kg;
  const daily_g = Math.round(base_g + addition);
  return {
    daily_g,
    base_g: Math.round(base_g),
    addition_g: addition,
    g_per_kg: lvl.g_per_kg,
    activity: lvl,
    life_stage: stage,
    sex,
  };
}
