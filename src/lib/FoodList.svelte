<script>
  /**
   * @type {{
   *   foods: Array<any>,
   *   selectedId: number|null,
   *   onSelect: (food: any) => void,
   * }}
   */
  let { foods, selectedId, onSelect } = $props();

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

  const filtered = $derived.by(() => {
    const q = normalize(query.trim());
    return foods.filter((f) => {
      if (activeCategory !== 'Tous' && f.category !== activeCategory) return false;
      if (!q) return true;
      const hay = normalize(`${f.name} ${f.name_en ?? ''}`);
      return hay.includes(q);
    });
  });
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
          class="rounded-full px-2.5 py-1 text-xs font-medium transition-colors {activeCategory ===
          cat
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
    <p class="px-2 pb-1 text-xs text-stone-500">
      {filtered.length} aliment{filtered.length > 1 ? 's' : ''}
    </p>
    <ul class="max-h-[60vh] lg:max-h-[70vh] overflow-y-auto">
      {#each filtered as food (food.id)}
        <li>
          <button
            type="button"
            onclick={() => onSelect(food)}
            class="w-full text-left rounded-lg px-2.5 py-2 text-sm transition-colors {selectedId ===
            food.id
              ? 'bg-emerald-50 ring-1 ring-emerald-200'
              : 'hover:bg-stone-50'}"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="truncate {selectedId === food.id ? 'font-medium text-emerald-900' : 'text-stone-800'}">
                {food.name}
              </span>
              <span class="shrink-0 text-xs text-stone-500">
                {food.per_100g.protein_g} g
              </span>
            </div>
          </button>
        </li>
      {:else}
        <li class="px-3 py-6 text-center text-sm text-stone-400">
          Aucun aliment ne correspond.
        </li>
      {/each}
    </ul>
  </div>
</section>
