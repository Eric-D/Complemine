<script>
  // Notifications hors-ligne / mise à jour gérées par vite-plugin-pwa.
  // Le module virtuel n'est pas typé : on importe dynamiquement et on accepte
  // qu'en mode dev sans SW généré, l'import puisse échouer (catch silencieux).
  import { onMount } from 'svelte';

  let offlineReady = $state(false);
  let needRefresh = $state(false);
  let isOffline = $state(typeof navigator !== 'undefined' ? !navigator.onLine : false);
  let updateSW = null;

  let dismissed = $state(false);

  onMount(async () => {
    const online = () => (isOffline = false);
    const offline = () => (isOffline = true);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);

    try {
      // Module virtuel injecté par vite-plugin-pwa au build.
      const mod = await import(/* @vite-ignore */ 'virtual:pwa-register');
      updateSW = mod.registerSW({
        onOfflineReady() {
          offlineReady = true;
          setTimeout(() => (offlineReady = false), 5000);
        },
        onNeedRefresh() {
          needRefresh = true;
        },
      });
    } catch {
      // Pas de SW (dev sans devOptions.enabled, ou navigateur non compatible).
    }

    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  });

  function reload() {
    if (updateSW) updateSW(true);
    else location.reload();
  }
</script>

{#if isOffline && !dismissed}
  <div class="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-xl bg-stone-900/90 px-3 py-2 text-xs text-white shadow-lg backdrop-blur ring-1 ring-stone-700">
    <div class="flex items-center gap-2">
      <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M3 12a9 9 0 0118 0M3 12l9 9 9-9M3 12l9-9 9 9" />
      </svg>
      <span class="flex-1">Hors-ligne&nbsp;: données en cache.</span>
      <button class="text-stone-400 hover:text-white" onclick={() => (dismissed = true)} aria-label="Fermer">×</button>
    </div>
  </div>
{/if}

{#if offlineReady}
  <div class="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-xl bg-emerald-700 px-3 py-2 text-xs text-white shadow-lg ring-1 ring-emerald-600">
    <div class="flex items-center gap-2">
      <svg viewBox="0 0 24 24" class="h-4 w-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M5 13l4 4L19 7" />
      </svg>
      <span>Prêt à fonctionner hors-ligne.</span>
    </div>
  </div>
{/if}

{#if needRefresh}
  <div class="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-sm rounded-xl bg-emerald-700 px-3 py-2 text-xs text-white shadow-lg ring-1 ring-emerald-600">
    <div class="flex items-center gap-2">
      <span class="flex-1">Nouvelle version disponible.</span>
      <button class="rounded-md bg-white/20 px-2 py-0.5 font-medium hover:bg-white/30" onclick={reload}>
        Recharger
      </button>
      <button class="text-white/70 hover:text-white" onclick={() => (needRefresh = false)} aria-label="Plus tard">×</button>
    </div>
  </div>
{/if}
