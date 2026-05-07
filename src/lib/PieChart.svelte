<script>
  /**
   * Camembert SVG simple. Items : [{ label, value, color? }].
   * Si une seule part, on dessine un disque plein.
   *
   * @type {{
   *   items: Array<{label:string, value:number, color?:string}>,
   *   size?: number,
   *   title?: string,
   * }}
   */
  let { items, size = 120, title = '' } = $props();

  const PALETTE = ['#059669', '#65a30d', '#d97706', '#0284c7', '#9333ea', '#e11d48'];

  const total = $derived(items.reduce((s, x) => s + (x.value > 0 ? x.value : 0), 0));

  const slices = $derived.by(() => {
    if (total <= 0) return [];
    const cx = size / 2;
    const cy = size / 2;
    const r = size / 2 - 1;
    // Cas d'une seule part : un disque (impossible à dessiner via path arc).
    if (items.length === 1 || items.filter((x) => x.value > 0).length === 1) {
      const only = items.find((x) => x.value > 0);
      return [
        {
          isCircle: true,
          cx, cy, r,
          color: only.color ?? PALETTE[0],
          label: only.label,
          pct: 100,
        },
      ];
    }
    let cumul = 0;
    return items.map((item, i) => {
      const v = Math.max(0, item.value);
      const startAngle = (cumul / total) * 2 * Math.PI - Math.PI / 2;
      cumul += v;
      const endAngle = (cumul / total) * 2 * Math.PI - Math.PI / 2;
      const x1 = cx + r * Math.cos(startAngle);
      const y1 = cy + r * Math.sin(startAngle);
      const x2 = cx + r * Math.cos(endAngle);
      const y2 = cy + r * Math.sin(endAngle);
      const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
      const path = `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
      return {
        isCircle: false,
        path,
        color: item.color ?? PALETTE[i % PALETTE.length],
        label: item.label,
        value: v,
        pct: Math.round((v / total) * 100),
      };
    });
  });
</script>

<figure class="flex flex-col items-center">
  {#if title}
    <figcaption class="mb-1 text-[10px] font-medium uppercase tracking-wide text-stone-500">
      {title}
    </figcaption>
  {/if}
  {#if total > 0}
    <svg viewBox="0 0 {size} {size}" class="block" style="width: {size}px; height: {size}px;" role="img" aria-label={title || 'camembert des proportions'}>
      {#each slices as s}
        {#if s.isCircle}
          <circle cx={s.cx} cy={s.cy} r={s.r} fill={s.color} stroke="white" stroke-width="1.5" />
        {:else}
          <path d={s.path} fill={s.color} stroke="white" stroke-width="1.5">
            <title>{s.label} — {s.pct} %</title>
          </path>
        {/if}
      {/each}
    </svg>
  {:else}
    <div class="flex items-center justify-center rounded-full bg-stone-100" style="width: {size}px; height: {size}px;">
      <span class="text-[10px] text-stone-400">∅</span>
    </div>
  {/if}
</figure>
