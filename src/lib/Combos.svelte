<script>
  import combosRaw from '../../data/combos.json';
  import { comboScore, blendFoods, chemicalScore, AA_LABELS } from './aa.js';
  import ScoreTrio from './ScoreTrio.svelte';
  import PieChart from './PieChart.svelte';

  /**
   * @type {{
   *   foods: Array<any>,
   *   plate: Array<{food:any, grams:number}>,
   *   onAddIngredient: (food:any) => void,
   *   onAddCombo: (items: Array<{food:any, grams:number}>) => void,
   * }}
   */
  let { foods, plate, onAddIngredient, onAddCombo } = $props();

  let onlySeasonal = $state(false);
  let expandedId = $state(null);

  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const monthLabels = [
    'jan', 'fév', 'mar', 'avr', 'mai', 'juin',
    'juil', 'août', 'sep', 'oct', 'nov', 'déc',
  ];

  const foodsById = $derived(new Map(foods.map((f) => [f.id, f])));

  // AAS de l'assiette courante (plafonné à 100), sert de référence pour
  // mesurer le gain qu'apporterait l'ajout d'un combo.
  const plateAas = $derived.by(() => {
    if (plate.length === 0) return 0;
    const blend = blendFoods(plate);
    if (!blend) return 0;
    return Math.min(chemicalScore(blend.profile).score, 100);
  });

  const plateIds = $derived(new Set(plate.map((it) => it.food.id)));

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

        // Quels ingrédients sont déjà sur l'assiette ?
        const missingItems = items.filter((it) => !plateIds.has(it.food.id));
        const presentCount = items.length - missingItems.length;

        // AAS si on ajoutait les ingrédients manquants à l'assiette courante.
        let aasAfter = s.aas;
        if (plate.length > 0 && missingItems.length > 0) {
          const merged = [...plate, ...missingItems];
          const blend = blendFoods(merged);
          aasAfter = blend
            ? Math.min(chemicalScore(blend.profile).score, 100)
            : s.aas;
        }
        const deltaAas = plate.length > 0 ? aasAfter - plateAas : 0;

        return {
          ...c, items, score: s, inSeason, seasonLabel,
          missingItems, presentCount,
          aasAfter, deltaAas,
        };
      })
      .filter(Boolean);
  });

  const visible = $derived.by(() => {
    let v = combos;
    if (onlySeasonal) v = v.filter((c) => c.inSeason === true);
    if (plate.length === 0) {
      // Assiette vide : tri saison-d'abord puis AAS du combo seul.
      return [...v].sort((a, b) => {
        const sa = a.inSeason === true ? 0 : 1;
        const sb = b.inSeason === true ? 0 : 1;
        if (sa !== sb) return sa - sb;
        return (b.score?.aas ?? 0) - (a.score?.aas ?? 0);
      });
    }
    // Assiette non-vide :
    //   1) gain d'AAS du combo (Δ desc)
    //   2) nombre d'ingrédients à ajouter (asc — moins = combo qui "boucle" mieux)
    //   3) saison
    //   4) AAS du combo seul
    return [...v].sort((a, b) => {
      if (b.deltaAas !== a.deltaAas) return b.deltaAas - a.deltaAas;
      if (a.missingItems.length !== b.missingItems.length)
        return a.missingItems.length - b.missingItems.length;
      const sa = a.inSeason === true ? 0 : 1;
      const sb = b.inSeason === true ? 0 : 1;
      if (sa !== sb) return sa - sb;
      return (b.score?.aas ?? 0) - (a.score?.aas ?? 0);
    });
  });

  function expandCombo(combo) {
    expandedId = expandedId === combo.id ? null : combo.id;
  }

  function addCombo(combo) {
    // On ne ré-ajoute pas les ingrédients déjà présents sur l'assiette.
    const items = combo.missingItems.map((it) => ({ food: it.food, grams: it.grams }));
    if (items.length === 0) return;
    onAddCombo(items);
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
    {#each visible as c, i (c.id)}
      {@const open = expandedId === c.id}
      {@const fullyPresent = c.missingItems.length === 0}
      {@const isTopForPlate = plate.length > 0 && i === 0 && c.deltaAas > 0}
      <li class="overflow-hidden rounded-xl border bg-stone-50/60
        {isTopForPlate ? 'border-emerald-200 ring-1 ring-emerald-200 bg-emerald-50/30' : 'border-stone-100'}">
        <div class="flex items-stretch">
          <button
            type="button"
            onclick={() => expandCombo(c)}
            class="block min-w-0 flex-1 px-3 py-2 text-left transition-colors hover:bg-stone-50"
            aria-expanded={open}
          >
            <div class="flex items-baseline justify-between gap-2">
              <span class="block min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
                {#if isTopForPlate}<span class="mr-0.5 text-xs text-emerald-700" aria-hidden="true">★</span>{/if}{c.name}
              </span>
              {#if c.inSeason === true}
                <span class="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[9px] font-medium text-amber-800">
                  De saison
                </span>
              {/if}
            </div>
            <div class="mt-1 flex items-baseline justify-between gap-2">
              <ScoreTrio aas={c.score.aas} pdcaas={c.score.pdcaas} diaas={c.score.diaas} compact={true} />
              {#if plate.length > 0}
                {#if fullyPresent}
                  <span class="shrink-0 text-[10px] tabular-nums text-emerald-700">
                    ✓ déjà sur l'assiette
                  </span>
                {:else if c.deltaAas > 0}
                  <span class="shrink-0 text-[10px] tabular-nums font-medium text-emerald-700">
                    Δ +{Math.round(c.deltaAas)} si ajouté
                  </span>
                {:else if c.presentCount > 0}
                  <span class="shrink-0 text-[10px] tabular-nums text-stone-400">
                    {c.presentCount}/{c.items.length} présents
                  </span>
                {/if}
              {/if}
            </div>
            {#if c.seasonLabel}
              <p class="mt-1 text-[10px] text-stone-400">Saison&nbsp;: {c.seasonLabel}</p>
            {/if}
          </button>
          <button
            type="button"
            onclick={() => addCombo(c)}
            disabled={fullyPresent}
            class="shrink-0 border-l border-stone-100 px-3 transition-colors
              {fullyPresent
                ? 'cursor-default bg-stone-50 text-stone-300'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'}"
            aria-label={fullyPresent
              ? 'Combo déjà sur l\'assiette'
              : `Ajouter ${c.missingItems.length} ingrédient(s) manquant(s) du combo ${c.name}`}
            title={fullyPresent
              ? 'Tous les ingrédients sont déjà sur l\'assiette'
              : c.missingItems.length === c.items.length
                ? 'Ajouter le combo à l\'assiette'
                : `Ajouter les ${c.missingItems.length} ingrédient(s) manquant(s)`}
          >
            <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>

        {#if open}
          {@const totalMass = c.items.reduce((s, it) => s + it.grams, 0)}
          {@const massItems = c.items.map((it) => ({ label: it.label, value: it.grams }))}
          {@const proteinItems = c.items.map((it) => ({
            label: it.label,
            value: ((it.food.per_100g.protein_g ?? 0) * it.grams) / 100,
          }))}
          <div class="border-t border-stone-100 px-3 py-2.5 text-xs text-stone-600">
            <p class="text-stone-700">{c.subtitle}</p>

            <div class="mt-3 flex items-start gap-3">
              <div class="flex shrink-0 gap-2">
                <PieChart items={massItems} size={84} title="Masse" />
                <PieChart items={proteinItems} size={84} title="Protéines" />
              </div>
              <ul class="min-w-0 flex-1 space-y-1">
                {#each c.items as item, i}
                  {@const color = ['#059669', '#65a30d', '#d97706', '#0284c7', '#9333ea', '#e11d48'][i % 6]}
                  {@const protG = ((item.food.per_100g.protein_g ?? 0) * item.grams) / 100}
                  {@const onPlate = plateIds.has(item.food.id)}
                  <li class="flex items-baseline gap-2">
                    <span class="mt-0.5 inline-block h-2 w-2 shrink-0 rounded-sm" style="background:{color}"></span>
                    <span class="tabular-nums text-stone-500 w-10 shrink-0">{item.grams}&nbsp;g</span>
                    {#if onPlate}
                      <span class="min-w-0 flex-1 truncate text-stone-500">
                        <span class="text-emerald-600 mr-0.5">✓</span>{item.label}
                      </span>
                    {:else}
                      <button
                        type="button"
                        onclick={(e) => { e.stopPropagation(); onAddIngredient(item.food); }}
                        class="min-w-0 flex-1 text-left text-stone-800 hover:text-emerald-700 hover:underline truncate"
                        title="Ajouter {item.label} seul à l'assiette"
                      >
                        {item.label}
                      </button>
                    {/if}
                    <span class="tabular-nums text-[10px] text-stone-400 shrink-0">{protG.toFixed(1)}&nbsp;g prot</span>
                  </li>
                {/each}
              </ul>
            </div>

            <div class="mt-2.5 flex items-center justify-between text-[11px] text-stone-500">
              <span>Total : <span class="tabular-nums font-medium text-stone-800">{totalMass} g</span> · <span class="tabular-nums font-medium text-stone-800">{c.score.totalProtein.toFixed(1)} g prot</span></span>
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
