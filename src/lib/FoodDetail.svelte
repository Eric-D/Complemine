<script>
  import { score, AA_LABELS_LONG } from './aa.js';
  import Radar from './Radar.svelte';
  import ScoreTrio from './ScoreTrio.svelte';
  import AbsoluteAA from './AbsoluteAA.svelte';

  /**
   * @type {{
   *   food: any,
   *   portion: number,
   *   onPortionChange?: (g: number) => void,
   *   dailyTarget?: number,
   * }}
   */
  let {
    food,
    portion = $bindable(),
    onPortionChange,
    dailyTarget = null,
  } = $props();

  const scoreData = $derived(score(food));
  const proteinForPortion = $derived((food.per_100g.protein_g * portion) / 100);
  const dailyPercent = $derived(
    dailyTarget ? Math.round((proteinForPortion / dailyTarget) * 100) : null,
  );

  // Portion qu'il faudrait pour atteindre exactement 100 % du besoin journalier.
  // Bornée à [10, 1000] g.
  const portionFor100 = $derived.by(() => {
    const p = food.per_100g.protein_g;
    if (!p || !dailyTarget) return null;
    return Math.max(10, Math.min(1000, Math.round((dailyTarget * 100) / p)));
  });

  // Auto-ajuste la portion à chaque changement d'aliment ou de besoin journalier
  // (mais respecte les ajustements manuels du slider tant que ces 2 entrées
  // ne changent pas).
  let syncedKey = $state(null);
  $effect(() => {
    const key = `${food.id}-${dailyTarget}`;
    if (key !== syncedKey && portionFor100 != null) {
      portion = portionFor100;
      syncedKey = key;
    }
  });

  const isAt100 = $derived(portionFor100 != null && portion === portionFor100);

  function handlePortionInput(e) {
    const v = Number(e.currentTarget.value);
    if (!Number.isFinite(v) || v < 0) return;
    portion = Math.min(v, 1000);
    onPortionChange?.(portion);
  }

  function resetTo100() {
    if (portionFor100 != null) portion = portionFor100;
  }
</script>

<article class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 lg:p-6">
  <header>
    <p class="text-xs uppercase tracking-wide text-stone-500">
      {#if food.is_combo}
        <span class="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-800">Combo</span>
      {:else}
        {food.category}
      {/if}
    </p>
    <h2 class="mt-1 text-lg font-semibold text-stone-900 lg:text-xl">{food.name}</h2>
    {#if food.is_combo && food.combo_subtitle}
      <p class="mt-0.5 text-xs text-stone-600">{food.combo_subtitle}</p>
    {:else if food.name_en && food.name_en !== food.name}
      <p class="mt-0.5 text-xs italic text-stone-400">{food.name_en}</p>
    {/if}
  </header>

  {#if food.is_combo && food.combo_items}
    <ul class="mt-3 rounded-xl bg-emerald-50/60 p-3 ring-1 ring-emerald-100 space-y-1 text-xs text-stone-700">
      {#each food.combo_items as item}
        <li class="flex items-baseline gap-2">
          <span class="tabular-nums text-stone-500 w-12 shrink-0">{item.grams}&nbsp;g</span>
          <span class="truncate">{item.label}</span>
        </li>
      {/each}
      <li class="mt-1 flex items-baseline gap-2 border-t border-emerald-100 pt-1 text-[11px]">
        <span class="tabular-nums text-stone-500 w-12 shrink-0">{food.combo_total_mass}&nbsp;g</span>
        <span class="font-medium text-stone-700">total du combo</span>
      </li>
    </ul>
  {/if}

  <!-- Portion -->
  <div class="mt-4 rounded-xl bg-stone-50 p-3 ring-1 ring-stone-100">
    <div class="flex items-baseline justify-between gap-2">
      <label for="portion" class="text-sm font-medium text-stone-700">Portion</label>
      <div class="flex items-baseline gap-2">
        {#if portionFor100 != null}
          <button
            type="button"
            onclick={resetTo100}
            disabled={isAt100}
            class="rounded-full px-2 py-0.5 text-[10px] font-medium ring-1 transition-colors
              {isAt100
                ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 cursor-default'
                : 'bg-white text-stone-600 ring-stone-300 hover:bg-stone-50 hover:text-stone-900'}"
            title="Ramener à la portion qui couvre 100 % du besoin journalier"
          >
            {isAt100 ? '✓ 100 %/jour' : '100 %/jour'}
          </button>
        {/if}
        <div class="flex items-baseline gap-1">
          <input
            id="portion"
            type="number"
            min="1"
            max="1000"
            step="1"
            value={portion}
            oninput={handlePortionInput}
            class="w-16 rounded border border-stone-300 bg-white px-1.5 py-0.5 text-right text-sm tabular-nums focus:border-emerald-500 focus:outline-none"
          />
          <span class="text-sm text-stone-500">g</span>
        </div>
      </div>
    </div>
    <input
      type="range"
      min="10"
      max="1000"
      step="5"
      value={portion}
      oninput={handlePortionInput}
      class="mt-2 w-full accent-emerald-600"
    />
    <div class="mt-1 flex justify-between text-[10px] text-stone-400">
      <span>10 g</span><span>500 g</span><span>1000 g</span>
    </div>
    {#if portionFor100 != null && !isAt100}
      <p class="mt-2 text-[11px] text-stone-500">
        Pour 100 % du besoin journalier&nbsp;: <button
          type="button"
          onclick={resetTo100}
          class="font-medium text-emerald-700 hover:underline"
        >{portionFor100}&nbsp;g</button>
      </p>
    {/if}
  </div>

  <!-- Macros pour la portion -->
  <div class="mt-3 grid grid-cols-2 gap-2">
    <div class="rounded-lg bg-emerald-50 px-3 py-2">
      <p class="text-[10px] uppercase text-emerald-700">Protéines</p>
      <p class="mt-0.5 text-base font-semibold text-emerald-900 tabular-nums">
        {proteinForPortion.toFixed(1)} g
      </p>
    </div>
    {#if dailyPercent != null}
      <div class="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-100">
        <p class="text-[10px] uppercase text-stone-500">% besoin / jour</p>
        <p class="mt-0.5 text-base font-semibold text-stone-800 tabular-nums">
          {dailyPercent} %
        </p>
      </div>
    {/if}
  </div>

  <!-- Trio de scores -->
  <div class="mt-3">
    <ScoreTrio
      aas={scoreData.aas}
      pdcaas={scoreData.pdcaas}
      diaas={scoreData.diaas}
    />
  </div>

  <!-- Radar -->
  <div class="mt-4 mx-auto" style="max-width: 380px;">
    <Radar ratios={scoreData.ratios} limiting={scoreData.limiting} />
  </div>

  <!-- AA absolus en mg pour la portion -->
  <div class="mt-3">
    <AbsoluteAA food={food} portion={portion} />
  </div>

  <!-- AA limitant -->
  {#if scoreData.limiting}
    <div class="mt-3 rounded-lg bg-rose-50 p-3 ring-1 ring-rose-100 text-sm">
      <p class="font-medium text-rose-900">
        Acide aminé limitant&nbsp;:
        <span class="font-semibold">{AA_LABELS_LONG[scoreData.limiting]}</span>
      </p>
      <p class="mt-1 text-xs text-rose-800">
        À {Math.round((scoreData.ratios[scoreData.limiting] ?? 0) * 100)}&nbsp;% du
        besoin de référence FAO/WHO. C'est cet AA qu'il faut apporter par un autre aliment pour compléter.
      </p>
    </div>
  {/if}

  {#if scoreData.digestibility}
    <p class="mt-2 text-xs text-stone-500">
      Digestibilité estimée pour cette catégorie : {Math.round(scoreData.digestibility * 100)}&nbsp;%.
    </p>
  {/if}
</article>
