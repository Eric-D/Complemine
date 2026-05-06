#!/usr/bin/env node
/**
 * Télécharge la table CIQUAL (composition nutritionnelle, ANSES) au format XLS.
 *
 * Source de données : Table Ciqual 2020 (mise à jour 2020-07-03), distribuée
 * par l'ANSES via data.gouv.fr.
 *   https://www.data.gouv.fr/fr/datasets/table-de-composition-nutritionnelle-des-aliments-ciqual/
 *
 * Licence : Licence Ouverte / Open Licence v2.0 (Etalab). Réutilisation libre,
 * y compris commerciale, sous réserve de citer la source et de ne pas altérer
 * les données. Voir data/SOURCES.md.
 *
 * Usage :
 *   node scripts/download-ciqual.mjs            # télécharge si absent
 *   CIQUAL_URL=... node scripts/download-ciqual.mjs   # URL personnalisée
 *   FORCE=1 node scripts/download-ciqual.mjs    # force le re-téléchargement
 */

import { mkdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');

const CIQUAL_URL =
  process.env.CIQUAL_URL ??
  'https://www.data.gouv.fr/api/1/datasets/r/bcdb7fec-875c-42aa-ba6e-460adf97aad3';

const OUT_DIR = join(PROJECT_ROOT, 'data', 'raw');
const OUT_FILE = join(OUT_DIR, 'ciqual-2020.xls');
const EXPECTED_MIN_BYTES = 1_500_000;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  if (!process.env.FORCE) {
    try {
      const existing = await stat(OUT_FILE);
      if (existing.size > EXPECTED_MIN_BYTES) {
        const mb = (existing.size / 1024 / 1024).toFixed(1);
        console.log(`[ciqual] Déjà présent (${mb} Mo) → ${OUT_FILE}`);
        console.log(`[ciqual] FORCE=1 pour re-télécharger.`);
        return;
      }
    } catch {
      // n'existe pas → on télécharge
    }
  }

  console.log(`[ciqual] Téléchargement : ${CIQUAL_URL}`);
  const res = await fetch(CIQUAL_URL, {
    redirect: 'follow',
    headers: { 'User-Agent': 'complemine-build-script/0.1 (+https://github.com/)' },
  });
  if (!res.ok) {
    throw new Error(
      `[ciqual] HTTP ${res.status} ${res.statusText}. ` +
        `Vérifie l'URL ou définis CIQUAL_URL. Page de référence : ` +
        `https://www.data.gouv.fr/fr/datasets/table-de-composition-nutritionnelle-des-aliments-ciqual/`,
    );
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < EXPECTED_MIN_BYTES) {
    console.warn(
      `[ciqual] Attention : fichier reçu (${buf.length} octets) plus petit qu'attendu (~3.5 Mo).`,
    );
  }

  await writeFile(OUT_FILE, buf);
  const mb = (buf.length / 1024 / 1024).toFixed(1);
  console.log(`[ciqual] Sauvegardé : ${OUT_FILE} (${mb} Mo)`);
  console.log(
    `[ciqual] Données ANSES — Licence Ouverte Etalab. Non altérées (cf. data/SOURCES.md).`,
  );
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
