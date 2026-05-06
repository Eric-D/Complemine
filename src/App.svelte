<script>
  import foodsData from './data/foods.json';
  import FoodList from './lib/FoodList.svelte';
  import FoodDetail from './lib/FoodDetail.svelte';
  import NeedsCalc from './lib/NeedsCalc.svelte';
  import Suggestions from './lib/Suggestions.svelte';
  import Combos from './lib/Combos.svelte';
  import PWAStatus from './lib/PWAStatus.svelte';
  import { loadNeeds, saveNeeds } from './lib/storage.js';

  const foods = foodsData.foods;

  // Sélection initiale : un classique de la complémentation (lentilles cuites)
  const initialFood =
    foods.find((f) => /lentil/i.test(f.name_en) && /cooked|boiled/i.test(f.name_en)) ??
    foods[0];

  let selected = $state(initialFood);
  let portion = $state(100);

  // Hydratation depuis localStorage (clé complemine.needs.v1).
  const persisted = loadNeeds();
  let weight = $state(persisted.weight);
  let sex = $state(persisted.sex);
  let activity = $state(persisted.activity);
  let life_stage = $state(persisted.life_stage);
  let dailyTarget = $state(persisted.weight); // recalculé via NeedsCalc.onChange

  // Sauvegarde auto à chaque changement de l'un des 4 paramètres.
  $effect(() => {
    saveNeeds({ weight, sex, activity, life_stage });
  });

  function onSelect(food) {
    selected = food;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      // Sur mobile : remonter en haut pour voir le détail
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  // Combo sélectionné = aliment synthétique avec id "combo:xxx".
  // Pour la mise en évidence dans la liste de combos, on extrait l'id brut.
  const selectedComboId = $derived(
    selected?.is_combo ? selected.combo_id : null,
  );
</script>

<div class="min-h-dvh">
  <header class="sticky top-0 z-10 border-b border-stone-200 bg-white/80 backdrop-blur">
    <div class="mx-auto flex max-w-7xl items-baseline justify-between px-4 py-3 lg:px-8">
      <div class="flex items-baseline gap-3">
        <h1 class="text-xl font-semibold tracking-tight text-emerald-700 lg:text-2xl">
          Complemine
        </h1>
        <span class="hidden text-sm text-stone-500 sm:inline">
          Complémentation des protéines végétales
        </span>
      </div>
      <span class="text-xs text-stone-400">{foods.length} aliments</span>
    </div>
  </header>

  <main class="mx-auto max-w-7xl px-4 py-4 lg:px-8 lg:py-8">
    <div class="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <!-- Mobile : détail en haut, liste en dessous, besoins en fin -->
      <!-- Desktop : liste à gauche, détail au centre, besoins à droite -->
      <section class="order-2 lg:order-1 lg:col-span-3">
        <FoodList foods={foods} selectedId={selected?.id} {onSelect} />
      </section>

      <section class="order-1 lg:order-2 lg:col-span-6">
        {#if selected}
          <FoodDetail
            food={selected}
            bind:portion
            dailyTarget={dailyTarget}
          />
        {:else}
          <div class="rounded-2xl bg-white p-8 text-center text-sm text-stone-500 shadow-sm ring-1 ring-stone-200">
            Sélectionne un aliment pour voir son profil.
          </div>
        {/if}
      </section>

      <aside class="order-3 lg:col-span-3 space-y-4">
        <NeedsCalc
          bind:weight
          bind:sex
          bind:activity
          bind:life_stage
          onChange={(s) => (dailyTarget = s.daily_g)}
        />
        {#if selected}
          <Suggestions food={selected} foods={foods} onSelect={onSelect} />
        {/if}
        <Combos
          foods={foods}
          selectedComboId={selectedComboId}
          onSelect={onSelect}
          onSelectCombo={onSelect}
        />
      </aside>
    </div>
  </main>

  <PWAStatus />

  <footer class="mx-auto max-w-7xl px-4 py-6 text-xs text-stone-400 lg:px-8">
    <p>
      Données : USDA FoodData Central — SR Legacy 2018-04 (domaine public). Pattern
      d'acides aminés : FAO/WHO/UNU 2007 adulte.
    </p>
    <p class="mt-1">
      Traductions FR par Complemine, encore approximatives sur certains aliments.
    </p>
  </footer>
</div>
