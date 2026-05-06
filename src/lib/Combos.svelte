<script>
  import combosRaw from '../../data/combos.json';
  import { comboScore, comboToFood, AA_LABELS } from './aa.js';
  import ScoreTrio from './ScoreTrio.svelte';

  /**
   * @type {{
   *   foods: Array<any>,
   *   selectedComboId?: string|null,
   *   onSelect: (food:any) => void,
   *   onSelectCombo: (food:any) => void,
   * }}
   */
  let { foods, selectedComboId = null, onSelect, onSelectCombo } = $props();

  let onlySeasonal = $state(false);
  let expandedId = $state(null);

  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const monthLabels = [
    'jan', 'fév', 'mar', 'avr', 'mai', 'juin',
    'juil', 'août', 'sep', 'oct', 'nov', 'déc',
  ];

  const foodsById = $derived(new Map(foods.map((f) => [f.id, f])));

  const combos = $derived.by(() => {
    return combosRaw.combos
      .map((c) => {
        const items = [];
        for (const ing of c.ingredients) {
          const f = foodsById.get(ing.fdcId);
          if (!f) return null;
          items.push({ food: f, grams: ing.grams, label: ing.label });
        }
        const s = comboScore(items);
        const inSeason = c.season ? c.season.includes(currentMonth) : null;
        const seasonLabel = c.season
          ? c.season.map((m) => monthLabels[m - 1]).join('·')
          : null;
        return { ...c, items, score: s, inSeason, seasonLabel };
      })
      .filter(Boolean);
  });

  const visible = $derived.by(() => {
    let v = combos;
    if (onlySeasonal) v = v.filter((c) => c.inSeason === true);
    return v.toSorted((a, b) => {
      const sa = a.inSeason === true ? 0 : 1;
      const sb = b.inSeason === true ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (b.score?.aas ?? 0) - (a.score?.aas ?? 0);
    });
  });

  function selectThisCombo(combo) {
    const synthetic = comboToFood(combo, foodsById);
    if (synthetic) onSelectCombo(synthetic);
    expandedId = combo.id;
  }
</script>

<section class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
  <div class="flex items-baseline justify-between">
    <h2 class="text-sm font-medium text-stone-700">Combos classiques</h2>
    <button
      type="button"
      onclick={() => (onlySeasonal = !onlySeasonal)}
      class="rounded-full px-2.5 py-1 text-[10px] font-medium ring-1 transition-colors
        {onlySeasonal
          ? 'bg-emerald-600 text-white ring-emerald-600'
          : 'bg-white text-stone-600 ring-stone-200 hover:bg-stone-50'}"
    >
      De saison
    </button>
  </div>

  <p class="mt-1 text-[11px] text-stone-500">
    {visible.length} combo{visible.length > 1 ? 's' : ''} · clique pour voir le profil combiné.
  </p>

  <ul class="mt-3 space-y-2">
    {#each visible as c (c.id)}
      {@const open = expandedId === c.id}
      {@const isSelected = selectedComboId === c.id}
      <li class="overflow-hidden rounded-xl border bg-stone-50/60
        {isSelected ? 'border-emerald-300 ring-1 ring-emerald-200 bg-emerald-50/40' : 'border-stone-100'}">
        <button
          type="button"
          onclick={() => selectThisCombo(c)}
          class="block w-full px-3 py-2 text-left transition-colors hover:bg-stone-50"
        >
          <div class="flex items-baseline justify-between gap-2">
            <span class="block min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
              {#if isSelected}<span class="mr-1 text-xs text-emerald-700">●</span>{/if}{c.name}
            </span>
            {#if c.inSeason === true}
              <span class="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                De saison
              </span>
            {/if}
          </div>
          <div class="mt-1">
            <ScoreTrio aas={c.score.aas} pdcaas={c.score.pdcaas} diaas={c.score.diaas} compact={true} />
          </div>
          {#if c.seasonLabel}
            <p class="mt-1 text-[10px] text-stone-400">Saison&nbsp;: {c.seasonLabel}</p>
          {/if}
        </button>

        {#if open}
          <div class="border-t border-stone-100 px-3 py-2.5 text-xs text-stone-600">
            <p class="text-stone-700">{c.subtitle}</p>
            <ul class="mt-2 space-y-1">
              {#each c.items as item}
                <li class="flex items-baseline gap-2">
                  <span class="tabular-nums text-stone-500 w-12 shrink-0">{item.grams}&nbsp;g</span>
                  <button
                    type="button"
                    onclick={(e) => { e.stopPropagation(); onSelect(item.food); }}
                    class="text-left text-stone-800 hover:text-emerald-700 hover:underline truncate"
                  >
                    {item.label}
                  </button>
                </li>
              {/each}
            </ul>
            <div class="mt-2 flex items-center justify-between text-[11px] text-stone-500">
              <span>Total protéines : <span class="tabular-nums font-medium text-stone-800">{c.score.totalProtein.toFixed(1)} g</span></span>
              {#if c.score.limiting}
                <span>Limitant : {AA_LABELS[c.score.limiting]}</span>
              {/if}
            </div>
          </div>
        {/if}
      </li>
    {:else}
      <li class="rounded-lg bg-stone-50 px-3 py-4 text-center text-xs text-stone-400">
        Aucun combo de saison ce mois-ci.
      </li>
    {/each}
  </ul>
</section>
