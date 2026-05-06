<script>
  import { SCORE_INFO } from './aa.js';

  /**
   * @type {{
   *   aas: number, pdcaas: number, diaas: number,
   *   compact?: boolean,
   *   showInfo?: boolean,
   * }}
   */
  let { aas, pdcaas, diaas, compact = false, showInfo = true } = $props();

  let infoOpen = $state(false);

  function band(s) {
    if (s >= 100) return 'emerald';
    if (s >= 85) return 'lime';
    if (s >= 70) return 'amber';
    return 'rose';
  }

  const scores = $derived([
    { key: 'aas', value: aas, label: SCORE_INFO.aas.short },
    { key: 'pdcaas', value: pdcaas, label: SCORE_INFO.pdcaas.short },
    { key: 'diaas', value: diaas, label: SCORE_INFO.diaas.short },
  ]);
</script>

{#if compact}
  <!-- Compact : 3 chiffres en ligne sans label complet -->
  <div class="flex items-baseline gap-1.5 text-[10px] tabular-nums">
    {#each scores as s}
      {@const c = band(s.value)}
      <span class="inline-flex items-baseline gap-0.5">
        <span class="text-stone-400">{s.label}</span>
        <span class="font-semibold
          {c === 'emerald' ? 'text-emerald-700' : ''}
          {c === 'lime' ? 'text-lime-700' : ''}
          {c === 'amber' ? 'text-amber-700' : ''}
          {c === 'rose' ? 'text-rose-700' : ''}">{Math.round(s.value)}%</span>
      </span>
    {/each}
  </div>
{:else}
  <div>
    <div class="grid grid-cols-3 gap-2">
      {#each scores as s}
        {@const c = band(s.value)}
        <div class="rounded-lg p-2.5 ring-1
          {c === 'emerald' ? 'bg-emerald-50 ring-emerald-100' : ''}
          {c === 'lime' ? 'bg-lime-50 ring-lime-100' : ''}
          {c === 'amber' ? 'bg-amber-50 ring-amber-100' : ''}
          {c === 'rose' ? 'bg-rose-50 ring-rose-100' : ''}">
          <p class="text-[10px] font-medium uppercase tracking-wide
            {c === 'emerald' ? 'text-emerald-700' : ''}
            {c === 'lime' ? 'text-lime-700' : ''}
            {c === 'amber' ? 'text-amber-700' : ''}
            {c === 'rose' ? 'text-rose-700' : ''}">
            {s.label}
          </p>
          <p class="mt-0.5 text-lg font-semibold tabular-nums
            {c === 'emerald' ? 'text-emerald-900' : ''}
            {c === 'lime' ? 'text-lime-900' : ''}
            {c === 'amber' ? 'text-amber-900' : ''}
            {c === 'rose' ? 'text-rose-900' : ''}">
            {Math.round(s.value)}%
          </p>
        </div>
      {/each}
    </div>

    {#if showInfo}
      <button
        type="button"
        onclick={() => (infoOpen = !infoOpen)}
        class="mt-1.5 flex items-baseline gap-1 text-[10px] text-stone-500 hover:text-stone-700"
      >
        <svg viewBox="0 0 24 24" class="h-3 w-3" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 8v.01M12 11v5" />
        </svg>
        <span>Que signifient ces 3 scores&nbsp;?</span>
      </button>

      {#if infoOpen}
        <ul class="mt-2 rounded-lg bg-stone-50 p-3 ring-1 ring-stone-200 space-y-1.5 text-[11px] leading-snug text-stone-700">
          {#each scores as s}
            <li>
              <span class="font-semibold text-stone-900">{SCORE_INFO[s.key].label}</span>
              — {SCORE_INFO[s.key].description}
            </li>
          {/each}
        </ul>
      {/if}
    {/if}
  </div>
{/if}
