<script>
  import { rankFoods, AA_LABELS } from './aa.js';

  /**
   * Liste unifiée d'aliments classés par pertinence vis-à-vis de l'assiette.
   *
   * - Assiette vide : tri par AAS, avec les aliments de saison en France
   *   en tête (si seasonMonth fourni).
   * - Assiette non-vide : tri par gain d'AAS apporté à la portion optimale.
   *
   * La recherche / le filtre catégorie désactivent le filtre culinaire
   * (l'utilisateur peut alors trouver isolats, épices, légumes crus, etc.).
   *
   * @type {{
   *   foods: Array<any>,
   *   plate: Array<{food:any, grams:number}>,
   *   plateIds: Set<number|string>,
   *   dailyTarget: number,
   *   seasonMonth?: number,
   *   onAdd: (food: any, grams: number) => void,
   * }}
   */
  let {
    foods,
    plate,
    plateIds,
    dailyTarget,
    seasonMonth = null,
    onAdd,
  } = $props();

  let query = $state('');
  let activeCategory = $state('Tous');

  const categories = $derived.by(() => {
    const set = new Set(foods.map((f) => f.category));
    return ['Tous', ...[...set].sort((a, b) => a.localeCompare(b, 'fr'))];
  });

  function normalize(s) {
    return s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '');
  }

  // 1) Filtre texte + catégorie sur la liste brute.
  const filtered = $derived.by(() => {
    const q = normalize(query.trim());
    return foods.filter((f) => {
      if (activeCategory !== 'Tous' && f.category !== activeCategory) return false;
      if (!q) return true;
      const hay = normalize(`${f.name} ${f.name_en ?? ''}`);
      return hay.includes(q);
    });
  });

  // 2) Si l'utilisateur recherche/filtre activement, on lève le filtre
  //    culinaire — il sait ce qu'il cherche.
  const explicitBrowse = $derived(query.trim() !== '' || activeCategory !== 'Tous');

  // 3) Classement : par Δ AAS si l'assiette est non-vide, sinon par AAS
  //    avec boost saisonnier en tête.
  const ranked = $derived(
    rankFoods(plate, filtered, {
      culinaryOnly: !explicitBrowse,
      seasonMonth: plate.length === 0 ? seasonMonth : null,
      dailyTarget,
      topN: 200,
    }),
  );

  const isEmpty = $derived(plate.length === 0);
</script>

<section class="rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
  <div class="p-4 border-b border-stone-100">
    <input
      type="search"
      bind:value={query}
      placeholder="Rechercher un aliment…"
      class="w-full rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-100"
    />

    <div class="mt-3 flex flex-wrap gap-1.5">
      {#each categories as cat}
        <button
          type="button"
          class="rounded-full px-2.5 py-1 text-xs font-medium transition-colors
            {activeCategory === cat
              ? 'bg-emerald-600 text-white'
              : 'bg-stone-100 text-stone-700 hover:bg-stone-200'}"
          onclick={() => (activeCategory = cat)}
        >
          {cat}
        </button>
      {/each}
    </div>
  </div>

  <div class="px-2 py-2">
    <p class="px-2 pb-1.5 text-[11px] text-stone-500">
      {#if isEmpty}
        Pour démarrer · {ranked.length} aliments triés par AAS
        {#if seasonMonth != null} · de saison en tête{/if}
      {:else}
        Compléments à ton assiette · {ranked.length} aliments triés par gain d'AAS
      {/if}
    </p>

    <ul class="max-h-[60vh] lg:max-h-[70vh] space-y-1 overflow-y-auto">
      {#each ranked as r, i (r.food.id)}
        {@const onPlate = plateIds.has(r.food.id)}
        {@const isTop = !onPlate && i === 0 && !isEmpty && r.delta_aas > 0}
        <li class="overflow-hidden rounded-lg border
          {onPlate
            ? 'border-emerald-200 bg-emerald-50/60'
            : isTop
              ? 'border-emerald-200 bg-emerald-50/30 ring-1 ring-emerald-200'
              : 'border-stone-100 bg-white hover:border-stone-200'}">
          <div class="flex items-stretch">
            <div class="min-w-0 flex-1 px-2.5 py-2">
              <div class="flex items-baseline justify-between gap-2">
                <span class="min-w-0 flex-1 truncate text-sm
                  {onPlate ? 'font-medium text-emerald-900' : 'text-stone-800'}">
                  {#if isTop}<span class="mr-0.5 text-xs text-emerald-700" aria-hidden="true">★</span>{/if}{r.food.name}
                </span>
                {#if r.inSeason === true}
                  <span class="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                    De saison
                  </span>
                {/if}
              </div>
              <div class="mt-0.5 flex items-baseline justify-between gap-2 text-[10px] text-stone-500">
                <span class="min-w-0 truncate">
                  {r.food.category} · {r.food.per_100g.protein_g} g/100g
                </span>
                {#if !onPlate}
                  <span class="shrink-0 tabular-nums">
                    {#if isEmpty}
                      AAS&nbsp;{Math.round(r.aas)}
                    {:else if r.delta_aas > 0}
                      <span class="text-emerald-700 font-medium">Δ&nbsp;+{Math.round(r.delta_aas)}</span>
                    {:else}
                      +{r.proteinContribution.toFixed(0)}&nbsp;g&nbsp;prot
                    {/if}
                  </span>
                {/if}
              </div>
              {#if r.coversOriginalLimiting && r.originalLimiting}
                <span class="mt-1 inline-block rounded-full bg-emerald-100 px-1.5 py-0.5 text-[9px] font-medium text-emerald-800">
                  Couvre {AA_LABELS[r.originalLimiting]}
                </span>
              {/if}
            </div>
            <button
              type="button"
              onclick={() => onAdd(r.food, r.optimalGrams)}
              disabled={onPlate}
              class="flex shrink-0 flex-col items-center justify-center gap-0.5 border-l px-2.5 transition-colors
                {onPlate
                  ? 'cursor-default border-emerald-200 bg-emerald-50 text-emerald-600'
                  : 'border-stone-100 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}"
              aria-label={onPlate ? 'Déjà sur l\'assiette' : `Ajouter ${r.optimalGrams} g de ${r.food.name}`}
              title={onPlate ? 'Déjà sur l\'assiette' : `Ajouter ${r.optimalGrams} g`}
            >
              {#if onPlate}
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              {:else}
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M12 5v14M5 12h14" />
                </svg>
                <span class="text-[9px] font-medium tabular-nums leading-none">{r.optimalGrams}&nbsp;g</span>
              {/if}
            </button>
          </div>
        </li>
      {:else}
        <li class="px-3 py-6 text-center text-sm text-stone-400">
          Aucun aliment ne correspond.
        </li>
      {/each}
    </ul>
  </div>
</section>
