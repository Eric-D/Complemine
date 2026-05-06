<script>
  import {
    ACTIVITY_LEVELS,
    LIFE_STAGE,
    SEX_OPTIONS,
    dailyProteinNeeds,
  } from './needs.js';

  /**
   * @type {{
   *   weight: number,
   *   sex: keyof typeof SEX_OPTIONS,
   *   activity: keyof typeof ACTIVITY_LEVELS,
   *   life_stage: keyof typeof LIFE_STAGE,
   *   onChange: (state: {weight:number, sex:string, activity:string, life_stage:string, daily_g:number}) => void,
   * }}
   */
  let {
    weight = $bindable(),
    sex = $bindable(),
    activity = $bindable(),
    life_stage = $bindable(),
    onChange,
  } = $props();

  let infoOpen = $state(false);

  const result = $derived(
    dailyProteinNeeds({ weight_kg: weight, sex, activity, life_stage }),
  );

  $effect(() => {
    onChange?.({ weight, sex, activity, life_stage, daily_g: result.daily_g });
  });

  // Si on bascule sur Homme, on remet life_stage à 'none' (les modificateurs ne s'appliquent pas).
  $effect(() => {
    if (sex === 'male' && life_stage !== 'none') {
      life_stage = 'none';
    }
  });
</script>

<section class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
  <div class="flex items-baseline justify-between">
    <h2 class="text-sm font-medium text-stone-700">Mes besoins protéiques</h2>
    <button
      type="button"
      onclick={() => (infoOpen = !infoOpen)}
      class="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
      aria-label="Explication"
    >
      <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v.01M12 11v5" />
      </svg>
    </button>
  </div>

  {#if infoOpen}
    <p class="mt-2 rounded-lg bg-stone-50 p-2.5 text-[11px] leading-relaxed text-stone-600 ring-1 ring-stone-200">
      Pour un adulte non-enceinte/non-allaitant, le coefficient g/kg est
      <span class="font-medium">identique entre homme et femme</span> (EFSA 2012).
      Le sexe ne change le résultat que via les modificateurs grossesse / allaitement.
      Coefficients d'activité&nbsp;: 0.83 (sédentaire) à 1.8 g/kg (sport force).
    </p>
  {/if}

  <div class="mt-3 space-y-3">
    <!-- Sexe -->
    <div>
      <p class="text-xs text-stone-600">Sexe</p>
      <div class="mt-1.5 grid grid-cols-2 gap-1.5">
        {#each Object.values(SEX_OPTIONS) as s}
          <button
            type="button"
            onclick={() => {
              sex = s.key;
              // Suggestion : aligner le poids sur la valeur par défaut si l'utilisateur n'a pas bougé le slider.
            }}
            class="rounded-md px-2 py-1.5 text-xs font-medium ring-1 transition-colors
              {sex === s.key
                ? 'bg-emerald-600 text-white ring-emerald-600'
                : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'}"
          >
            {s.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Poids -->
    <div>
      <label class="flex items-baseline justify-between text-xs text-stone-600" for="weight">
        <span>Poids</span>
        <span class="tabular-nums text-stone-900">{weight} kg</span>
      </label>
      <input
        id="weight"
        type="range"
        min="35"
        max="150"
        step="1"
        bind:value={weight}
        class="mt-1 w-full accent-emerald-600"
      />
    </div>

    <!-- Activité -->
    <div>
      <p class="text-xs text-stone-600">Niveau d'activité</p>
      <div class="mt-1.5 grid grid-cols-2 gap-1.5">
        {#each Object.values(ACTIVITY_LEVELS) as lvl}
          <button
            type="button"
            onclick={() => (activity = lvl.key)}
            title={lvl.description}
            class="rounded-md px-2 py-1.5 text-xs font-medium ring-1 transition-colors
              {activity === lvl.key
                ? 'bg-emerald-600 text-white ring-emerald-600'
                : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'}"
          >
            {lvl.label}
          </button>
        {/each}
      </div>
    </div>

    <!-- Grossesse / lactation (femmes uniquement) -->
    {#if sex === 'female'}
      <div>
        <p class="text-xs text-stone-600">Stade de vie</p>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          {#each Object.values(LIFE_STAGE) as stage}
            <button
              type="button"
              onclick={() => (life_stage = stage.key)}
              class="rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 transition-colors
                {life_stage === stage.key
                  ? 'bg-emerald-600 text-white ring-emerald-600'
                  : 'bg-white text-stone-700 ring-stone-200 hover:bg-stone-50'}"
            >
              {stage.label}{stage.addition_g ? ` · +${stage.addition_g} g` : ''}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </div>

  <div class="mt-4 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
    <p class="text-xs text-emerald-700">Apport recommandé / jour</p>
    <p class="mt-0.5 text-2xl font-semibold text-emerald-900 tabular-nums">
      {result.daily_g} g
    </p>
    <p class="mt-1 text-[11px] text-emerald-700">
      = {result.base_g} g (base {result.g_per_kg} g/kg · {result.activity.label.toLowerCase()})
      {#if result.addition_g > 0}
        + {result.addition_g} g ({result.life_stage.label.toLowerCase()})
      {/if}
    </p>
  </div>
</section>
