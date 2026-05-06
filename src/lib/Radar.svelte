<script>
  import { AA_LABELS, FAO_PATTERN_ADULT_2007 } from './aa.js';

  /** @type {{ ratios: Record<string, number>, limiting?: string|null, size?: number }} */
  let { ratios, limiting = null, size = 320 } = $props();

  const axes = Object.keys(FAO_PATTERN_ADULT_2007);
  const cx = $derived(size / 2);
  const cy = $derived(size / 2);
  // Rayon utile (laisse de la place pour les labels autour)
  const r = $derived(size / 2 - 48);

  // Angle de chaque axe (départ en haut, sens horaire)
  function angle(i) {
    return (-Math.PI / 2) + (i * 2 * Math.PI) / axes.length;
  }

  // Ratio plafonné à 1.5 (au-delà on coupe pour éviter d'écraser les autres)
  const MAX_RATIO = 1.5;

  function point(i, ratio) {
    const a = angle(i);
    const rr = Math.min(ratio, MAX_RATIO) * r;
    return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
  }

  function labelPos(i) {
    const a = angle(i);
    const rr = r + 22;
    return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
  }

  // Polygone du profil aliment
  const foodPath = $derived(
    axes
      .map((aa, i) => {
        const p = point(i, ratios[aa] ?? 0);
        return `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
      })
      .join(' ') + ' Z',
  );

  // Cercles de référence (50, 100, 150 %)
  const rings = [0.5, 1.0, 1.5];
</script>

<svg viewBox="0 0 {size} {size}" class="block w-full h-auto" role="img" aria-label="Profil acides aminés">
  <!-- Cercles concentriques -->
  {#each rings as ring}
    <circle
      cx={cx}
      cy={cy}
      r={ring * r}
      fill="none"
      stroke={ring === 1 ? '#10b981' : '#e7e5e4'}
      stroke-width={ring === 1 ? 1.5 : 1}
      stroke-dasharray={ring === 1 ? 'none' : '2 3'}
    />
  {/each}

  <!-- Axes -->
  {#each axes as aa, i}
    {@const p = point(i, MAX_RATIO)}
    <line
      x1={cx}
      y1={cy}
      x2={p.x}
      y2={p.y}
      stroke="#e7e5e4"
      stroke-width="1"
    />
  {/each}

  <!-- Polygone aliment -->
  <path
    d={foodPath}
    fill="rgb(16 185 129 / 0.25)"
    stroke="#059669"
    stroke-width="2"
    stroke-linejoin="round"
  />

  <!-- Points par AA -->
  {#each axes as aa, i}
    {@const p = point(i, ratios[aa] ?? 0)}
    {@const isLim = aa === limiting}
    <circle
      cx={p.x}
      cy={p.y}
      r={isLim ? 5 : 3}
      fill={isLim ? '#dc2626' : '#059669'}
      stroke="#fff"
      stroke-width="1.5"
    />
  {/each}

  <!-- Labels axes -->
  {#each axes as aa, i}
    {@const p = labelPos(i)}
    {@const a = angle(i)}
    {@const isLim = aa === limiting}
    {@const anchor = Math.cos(a) > 0.2 ? 'start' : Math.cos(a) < -0.2 ? 'end' : 'middle'}
    <text
      x={p.x}
      y={p.y}
      text-anchor={anchor}
      dominant-baseline="middle"
      class="text-[10px] sm:text-[11px]"
      fill={isLim ? '#b91c1c' : '#44403c'}
      font-weight={isLim ? '600' : '500'}
    >
      {AA_LABELS[aa]}
    </text>
    <text
      x={p.x}
      y={p.y + 12}
      text-anchor={anchor}
      dominant-baseline="middle"
      class="text-[9px]"
      fill={isLim ? '#dc2626' : '#78716c'}
    >
      {Math.round((ratios[aa] ?? 0) * 100)}%
    </text>
  {/each}

  <!-- Légende cercle 100% -->
  <text
    x={cx + 4}
    y={cy - r * 1 - 2}
    class="text-[9px]"
    fill="#059669"
    font-weight="600"
  >
    100% FAO
  </text>
</svg>
