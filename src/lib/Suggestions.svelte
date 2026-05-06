<script>
  import { findComplements, AA_LABELS, score } from './aa.js';
  import ScoreTrio from './ScoreTrio.svelte';

  /**
   * @type {{
   *   food: any,
   *   foods: Array<any>,
   *   onSelect: (food: any) => void,
   * }}
   */
  let { food, foods, onSelect } = $props();

  let ratio = $state(0.5);

  const baseScores = $derived(score(food));

  const suggestions = $derived(
    findComplements(food, foods, { ratio, topN: 8 }),
  );
</script>

<section class="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
  <h2 class="text-sm font-medium text-stone-700">Compléments suggérés</h2>
  <p class="mt-1 text-[11px] text-stone-500">
    Combinés à <span class="font-medium text-stone-700">{food.name}</span>, classés par AAS du mélange.
  </p>

  <!-- Slider ratio -->
  <div class="mt-3">
    <label class="flex items-baseline justify-between text-[11px] text-stone-600" for="ratio">
      <span>Ratio (en protéines)</span>
      <span class="tabular-nums">{Math.round(ratio * 100)}% / {Math.round((1 - ratio) * 100)}%</span>
    </label>
    <input
      id="ratio"
      type="range"
      min="0.2"
      max="0.8"
      step="0.05"
      bind:value={ratio}
      class="mt-1 w-full accent-emerald-600"
    />
  </div>

  <ul class="mt-3 space-y-2">
    {#each suggestions as s, i (s.food.id)}
      <li>
        <button
          type="button"
          onclick={() => onSelect(s.food)}
          class="w-full rounded-xl border border-stone-100 bg-stone-50/60 p-2.5 text-left transition-colors hover:bg-stone-50 hover:border-stone-200
            {i === 0 ? 'ring-1 ring-emerald-200 border-emerald-200 bg-emerald-50/40' : ''}"
        >
          <div class="flex items-baseline justify-between gap-2">
            <span class="min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
              {#if i === 0}<span class="mr-1 text-xs">★</span>{/if}{s.food.name}
            </span>
          </div>
          <p class="text-[11px] text-stone-500 truncate">{s.food.category}</p>

          <div class="mt-1.5">
            <ScoreTrio aas={s.aas} pdcaas={s.pdcaas} diaas={s.diaas} compact={true} />
          </div>

          <div class="mt-1 flex items-baseline gap-2 text-[10px] tabular-nums text-stone-400">
            <span>vs seul&nbsp;:</span>
            <span class={s.delta_aas >= 0 ? 'text-emerald-600' : 'text-stone-400'}>
              {s.delta_aas >= 0 ? '+' : ''}{Math.round(s.delta_aas)} AAS
            </span>
            <span class={s.delta_pdcaas >= 0 ? 'text-emerald-600' : 'text-stone-400'}>
              {s.delta_pdcaas >= 0 ? '+' : ''}{Math.round(s.delta_pdcaas)} PDCAAS
            </span>
          </div>

          {#if s.coversOriginalLimiting && s.originalLimiting}
            <span class="mt-1.5 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
              Couvre {AA_LABELS[s.originalLimiting]}
            </span>
          {/if}
        </button>
      </li>
    {:else}
      <li class="rounded-lg bg-stone-50 px-3 py-4 text-center text-xs text-stone-400">
        Pas de suggestion calculable.
      </li>
    {/each}
  </ul>

  <p class="mt-3 text-[10px] text-stone-400">
    Aliment seul&nbsp;: AAS {Math.round(baseScores.aas)}% · PDCAAS {Math.round(baseScores.pdcaas)}% · DIAAS {Math.round(baseScores.diaas)}%.
  </p>
</section>
