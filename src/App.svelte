<script>
  import foodsData from './data/foods.json';
  import FoodList from './lib/FoodList.svelte';
  import Plate from './lib/Plate.svelte';
  import NeedsCalc from './lib/NeedsCalc.svelte';
  import Combos from './lib/Combos.svelte';
  import PWAStatus from './lib/PWAStatus.svelte';
  import {
    loadNeeds, saveNeeds, hasPersistedNeeds,
    loadPlate, savePlate,
  } from './lib/storage.js';
  import { dailyProteinNeeds } from './lib/needs.js';
  import { defaultPortionForFirst, bestPortionForBlend } from './lib/aa.js';

  const foods = foodsData.foods;
  const foodsById = new Map(foods.map((f) => [f.id, f]));
  const currentMonth = new Date().getMonth() + 1;

  // === Besoins ===
  const persisted = loadNeeds();
  let weight = $state(persisted.weight);
  let sex = $state(persisted.sex);
  let activity = $state(persisted.activity);
  let life_stage = $state(persisted.life_stage);

  const dailyTarget = $derived(
    dailyProteinNeeds({ weight_kg: weight, sex, activity, life_stage }).daily_g,
  );

  $effect(() => {
    saveNeeds({ weight, sex, activity, life_stage });
  });

  let needsOpen = $state(!hasPersistedNeeds());
  function closeNeeds() { needsOpen = false; }

  // === Assiette ===
  let plate = $state(loadPlate(foodsById));

  $effect(() => {
    savePlate(plate);
  });

  const plateIds = $derived(new Set(plate.map((it) => it.food.id)));

  function addFood(food, grams) {
    if (plateIds.has(food.id)) return;
    let g = grams;
    if (g == null) {
      g = plate.length === 0
        ? defaultPortionForFirst(food, dailyTarget)
        : bestPortionForBlend(plate, food);
    }
    plate = [...plate, { food, grams: g }];
  }

  function removeAt(idx) {
    plate = plate.filter((_, i) => i !== idx);
  }

  function setGramsAt(idx, grams) {
    plate = plate.map((it, i) => (i === idx ? { ...it, grams } : it));
  }

  function clearPlate() {
    plate = [];
  }

  function addCombo(items) {
    // On garde l'ordre des items du combo, et on saute ceux déjà sur l'assiette
    // (pour éviter qu'un même aliment apparaisse deux fois).
    const existing = new Set(plate.map((it) => it.food.id));
    const newcomers = items.filter((it) => !existing.has(it.food.id));
    plate = [...plate, ...newcomers];
  }

  function onKeydown(e) {
    if (e.key === 'Escape' && needsOpen) closeNeeds();
  }
</script>

<svelte:window onkeydown={onKeydown} />

<div class="min-h-dvh">
  <header class="sticky top-0 z-10 border-b border-stone-200 bg-white/80 backdrop-blur">
    <div class="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 lg:px-8">
      <div class="flex items-baseline gap-3">
        <h1 class="text-xl font-semibold tracking-tight text-emerald-700 lg:text-2xl">
          Complemine
        </h1>
        <span class="hidden text-sm text-stone-500 sm:inline">
          Complémentation des protéines végétales
        </span>
      </div>
      <div class="flex items-center gap-3">
        <span class="hidden text-xs tabular-nums text-emerald-700 sm:inline">
          {dailyTarget} g prot/jour
        </span>
        <button
          type="button"
          onclick={() => (needsOpen = true)}
          class="rounded-full p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-300"
          aria-label="Régler mes besoins protéiques"
          title="Mes besoins ({dailyTarget} g prot/jour)"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 15a3 3 0 100-6 3 3 0 000 6z" />
            <path d="M19.4 15a1.7 1.7 0 00.34 1.87l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.7 1.7 0 00-1.87-.34 1.7 1.7 0 00-1.04 1.56V21a2 2 0 01-4 0v-.09A1.7 1.7 0 009 19.34a1.7 1.7 0 00-1.87.34l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.7 1.7 0 004.66 15 1.7 1.7 0 003.1 13.96H3a2 2 0 010-4h.09A1.7 1.7 0 004.66 9 1.7 1.7 0 004.32 7.13l-.06-.06a2 2 0 112.83-2.83l.06.06A1.7 1.7 0 009 4.66 1.7 1.7 0 0010.04 3.1V3a2 2 0 014 0v.09c0 .67.39 1.27 1.04 1.56a1.7 1.7 0 001.87-.34l.06-.06a2 2 0 112.83 2.83l-.06.06a1.7 1.7 0 00-.34 1.87c.29.65.89 1.04 1.56 1.04H21a2 2 0 010 4h-.09c-.67 0-1.27.39-1.51 1z" />
          </svg>
        </button>
      </div>
    </div>
  </header>

  <main class="mx-auto max-w-7xl px-4 py-4 lg:px-8 lg:py-8">
    <div class="grid gap-4 lg:grid-cols-12 lg:gap-6">
      <!-- Mobile : assiette en haut, suggestions, liste, combos -->
      <!-- Desktop : liste à gauche, assiette au centre, suggestions+combos à droite -->
      <section class="order-2 lg:order-1 lg:col-span-4">
        <FoodList
          foods={foods}
          plate={plate}
          plateIds={plateIds}
          dailyTarget={dailyTarget}
          seasonMonth={currentMonth}
          onAdd={addFood}
        />
      </section>

      <section class="order-1 lg:order-2 lg:col-span-5">
        <Plate
          plate={plate}
          dailyTarget={dailyTarget}
          onChangeGrams={setGramsAt}
          onRemove={removeAt}
          onClear={clearPlate}
        />
      </section>

      <aside class="order-3 lg:col-span-3">
        <Combos
          foods={foods}
          plate={plate}
          onAddIngredient={addFood}
          onAddCombo={addCombo}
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
      Traductions FR par Complemine. Les noms de variétés (navy, kidney…) restent en anglais.
    </p>
  </footer>
</div>

{#if needsOpen}
  <button
    type="button"
    onclick={closeNeeds}
    aria-label="Fermer"
    class="fixed inset-0 z-40 bg-stone-900/40 backdrop-blur-sm"
  ></button>

  <div
    role="dialog"
    aria-modal="true"
    aria-label="Mes besoins protéiques"
    class="fixed inset-x-0 bottom-0 z-50 mx-auto w-full max-w-md sm:inset-x-3 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2"
  >
    <div class="rounded-t-2xl bg-white shadow-2xl ring-1 ring-stone-200 max-h-[92dvh] overflow-y-auto sm:rounded-2xl">
      <div class="sticky top-0 flex items-center justify-between border-b border-stone-100 bg-white px-4 py-3">
        <div>
          <p class="text-[11px] uppercase tracking-wide text-stone-500">Réglages</p>
          <h2 class="text-base font-semibold text-stone-900">Mes besoins protéiques</h2>
        </div>
        <button
          type="button"
          onclick={closeNeeds}
          class="rounded-md p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900 focus:outline-none focus:ring-2 focus:ring-emerald-300"
          aria-label="Fermer"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      </div>

      <div class="px-3 pb-4 pt-3 sm:px-4">
        <NeedsCalc
          bind:weight
          bind:sex
          bind:activity
          bind:life_stage
        />
        <button
          type="button"
          onclick={closeNeeds}
          class="mt-3 w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-300"
        >
          OK
        </button>
      </div>
    </div>
  </div>
{/if}
