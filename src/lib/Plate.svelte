<script>
  import { score, blendToFood, AA_LABELS_LONG } from './aa.js';
  import Radar from './Radar.svelte';
  import ScoreTrio from './ScoreTrio.svelte';
  import AbsoluteAA from './AbsoluteAA.svelte';
  import PieChart from './PieChart.svelte';

  /**
   * @type {{
   *   plate: Array<{food: any, grams: number}>,
   *   dailyTarget: number|null,
   *   onChangeGrams: (idx: number, grams: number) => void,
   *   onRemove: (idx: number) => void,
   *   onClear: () => void,
   * }}
   */
  let {
    plate,
    dailyTarget = null,
    onChangeGrams,
    onRemove,
    onClear,
  } = $props();

  const PALETTE = ['#059669', '#65a30d', '#d97706', '#0284c7', '#9333ea', '#e11d48'];

  // Aliment synthétique (blend) : seulement si l'assiette n'est pas vide.
  const blend = $derived(plate.length > 0 ? blendToFood(plate) : null);
  const scoreData = $derived(blend ? score(blend) : null);

  const totalMass = $derived(plate.reduce((s, it) => s + it.grams, 0));
  const totalProtein = $derived(
    plate.reduce(
      (s, it) => s + ((it.food.per_100g.protein_g ?? 0) * it.grams) / 100,
      0,
    ),
  );
  const dailyPercent = $derived(
    dailyTarget && dailyTarget > 0
      ? Math.round((totalProtein / dailyTarget) * 100)
      : null,
  );

  const massItems = $derived(
    plate.map((it) => ({ label: it.food.name, value: it.grams })),
  );
  const proteinItems = $derived(
    plate.map((it) => ({
      label: it.food.name,
      value: ((it.food.per_100g.protein_g ?? 0) * it.grams) / 100,
    })),
  );

  function handleGrams(e, idx) {
    const v = Number(e.currentTarget.value);
    if (!Number.isFinite(v) || v < 0) return;
    onChangeGrams(idx, Math.min(v, 1000));
  }
</script>

<article class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 lg:p-6">
  <header class="flex items-baseline justify-between gap-2">
    <div>
      <p class="text-xs uppercase tracking-wide text-emerald-700">Mon assiette</p>
      <h2 class="mt-0.5 text-lg font-semibold text-stone-900 lg:text-xl">
        {#if plate.length === 0}
          Assiette vide
        {:else if plate.length === 1}
          1 aliment
        {:else}
          {plate.length} aliments
        {/if}
      </h2>
    </div>
    {#if plate.length > 0}
      <button
        type="button"
        onclick={onClear}
        class="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900"
      >
        Vider
      </button>
    {/if}
  </header>

  {#if plate.length === 0}
    <div class="mt-6 rounded-xl border border-dashed border-stone-300 bg-stone-50/60 px-4 py-8 text-center">
      <p class="text-sm font-medium text-stone-700">Ton assiette est vide.</p>
      <p class="mt-1 text-xs text-stone-500">
        Choisis un aliment dans la liste, ou pioche dans les
        suggestions à droite. L'application proposera la portion
        optimale pour compléter le profil d'acides aminés.
      </p>
    </div>
  {:else}
    <!-- Liste des items -->
    <ul class="mt-3 space-y-1.5">
      {#each plate as item, i (item.food.id)}
        {@const color = PALETTE[i % PALETTE.length]}
        {@const protG = ((item.food.per_100g.protein_g ?? 0) * item.grams) / 100}
        <li class="flex items-center gap-2 rounded-xl bg-stone-50 px-2.5 py-2 ring-1 ring-stone-100">
          <span class="inline-block h-2.5 w-2.5 shrink-0 rounded-sm" style="background:{color}"></span>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium text-stone-900">{item.food.name}</p>
            <p class="truncate text-[10px] text-stone-500">
              {item.food.category} · {protG.toFixed(1)} g prot
            </p>
          </div>
          <div class="flex items-baseline gap-1">
            <input
              type="number"
              min="1"
              max="1000"
              step="1"
              value={item.grams}
              oninput={(e) => handleGrams(e, i)}
              class="w-14 rounded border border-stone-300 bg-white px-1.5 py-0.5 text-right text-xs tabular-nums focus:border-emerald-500 focus:outline-none"
              aria-label="Grammes de {item.food.name}"
            />
            <span class="text-[10px] text-stone-500">g</span>
          </div>
          <button
            type="button"
            onclick={() => onRemove(i)}
            class="ml-1 rounded-md p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
            aria-label="Retirer {item.food.name}"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </li>
      {/each}
    </ul>

    <!-- Totaux -->
    <div class="mt-3 grid grid-cols-3 gap-2">
      <div class="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-100">
        <p class="text-[10px] uppercase text-stone-500">Masse</p>
        <p class="mt-0.5 text-base font-semibold text-stone-800 tabular-nums">{totalMass} g</p>
      </div>
      <div class="rounded-lg bg-emerald-50 px-3 py-2">
        <p class="text-[10px] uppercase text-emerald-700">Protéines</p>
        <p class="mt-0.5 text-base font-semibold text-emerald-900 tabular-nums">
          {totalProtein.toFixed(1)} g
        </p>
      </div>
      {#if dailyPercent != null}
        <div class="rounded-lg bg-stone-50 px-3 py-2 ring-1 ring-stone-100">
          <p class="text-[10px] uppercase text-stone-500">% besoin</p>
          <p class="mt-0.5 text-base font-semibold text-stone-800 tabular-nums">
            {dailyPercent} %
          </p>
        </div>
      {/if}
    </div>

    <!-- Camemberts si >= 2 ingrédients -->
    {#if plate.length >= 2}
      <div class="mt-3 flex flex-wrap items-center justify-center gap-3 rounded-xl bg-stone-50 px-3 py-3 ring-1 ring-stone-100">
        <PieChart items={massItems} size={96} title="Masse" />
        <PieChart items={proteinItems} size={96} title="Protéines" />
      </div>
    {/if}

    <!-- Trio de scores -->
    {#if scoreData}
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

      <!-- AA absolus -->
      <div class="mt-3">
        <AbsoluteAA food={blend} portion={totalMass} />
      </div>

      {#if scoreData.limiting}
        <div class="mt-3 rounded-lg bg-rose-50 p-3 ring-1 ring-rose-100 text-sm">
          <p class="font-medium text-rose-900">
            Acide aminé limitant&nbsp;:
            <span class="font-semibold">{AA_LABELS_LONG[scoreData.limiting]}</span>
          </p>
          <p class="mt-1 text-xs text-rose-800">
            À {Math.round((scoreData.ratios[scoreData.limiting] ?? 0) * 100)}&nbsp;% du
            besoin de référence FAO/WHO. Les suggestions à droite proposent
            les compléments les mieux placés pour le couvrir.
          </p>
        </div>
      {/if}

      {#if scoreData.digestibility}
        <p class="mt-2 text-xs text-stone-500">
          Digestibilité estimée du mélange : {Math.round(scoreData.digestibility * 100)}&nbsp;%.
        </p>
      {/if}
    {/if}
  {/if}
</article>
