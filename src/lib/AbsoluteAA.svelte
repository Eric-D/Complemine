<script>
  import { FAO_PATTERN_ADULT_2007, AA_LABELS } from './aa.js';

  /**
   * Affiche les valeurs absolues (mg) des 9 AA essentiels pour la portion
   * sélectionnée, avec le besoin FAO/WHO calculé sur la même portion.
   *
   * @type {{ food: any, portion: number }}
   */
  let { food, portion } = $props();

  const proteinG = $derived((food.per_100g.protein_g * portion) / 100);

  const absolute = $derived.by(() => {
    const p = food.per_100g;
    const f = portion / 100;
    return {
      his: (p.his ?? 0) * f,
      ile: (p.ile ?? 0) * f,
      leu: (p.leu ?? 0) * f,
      lys: (p.lys ?? 0) * f,
      met_cys: ((p.met ?? 0) + (p.cys ?? 0)) * f,
      phe_tyr: ((p.phe ?? 0) + (p.tyr ?? 0)) * f,
      thr: (p.thr ?? 0) * f,
      trp: (p.trp ?? 0) * f,
      val: (p.val ?? 0) * f,
    };
  });

  const required = $derived.by(() => {
    const out = {};
    for (const k of Object.keys(FAO_PATTERN_ADULT_2007)) {
      out[k] = FAO_PATTERN_ADULT_2007[k] * proteinG;
    }
    return out;
  });

  function formatMg(v) {
    if (v >= 1000) return (v / 1000).toFixed(2) + ' g';
    return Math.round(v) + ' mg';
  }

  // Ordre d'affichage : par ordre alphabétique français des labels.
  const orderedKeys = [...Object.keys(FAO_PATTERN_ADULT_2007)].sort((a, b) =>
    AA_LABELS[a].localeCompare(AA_LABELS[b], 'fr'),
  );
</script>

<div class="rounded-xl bg-stone-50 p-3 ring-1 ring-stone-100">
  <div class="flex items-baseline justify-between">
    <h3 class="text-xs font-medium uppercase tracking-wide text-stone-600">
      Acides aminés essentiels (mg)
    </h3>
    <span class="text-[10px] text-stone-400">
      besoin pour {proteinG.toFixed(1)} g de protéine
    </span>
  </div>

  <ul class="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
    {#each orderedKeys as aa}
      {@const a = absolute[aa]}
      {@const r = required[aa]}
      {@const ratio = r > 0 ? a / r : 0}
      {@const ok = ratio >= 1}
      <li class="flex items-baseline justify-between gap-2 rounded-md bg-white px-2 py-1 ring-1 ring-stone-100">
        <span class="text-xs text-stone-700 truncate">{AA_LABELS[aa]}</span>
        <span class="flex items-baseline gap-1.5 text-[11px] tabular-nums">
          <span class="font-semibold text-stone-900">{formatMg(a)}</span>
          <span class="text-stone-400">/ {formatMg(r)}</span>
          <span class="w-9 text-right font-medium {ok ? 'text-emerald-600' : 'text-rose-600'}">
            {Math.round(ratio * 100)}%
          </span>
        </span>
      </li>
    {/each}
  </ul>
</div>
