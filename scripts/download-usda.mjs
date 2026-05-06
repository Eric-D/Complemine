#!/usr/bin/env node
/**
 * Télécharge USDA FoodData Central — SR Legacy (JSON), source publique
 * du domaine public américain (17 U.S.C. § 105).
 *
 *   https://fdc.nal.usda.gov/
 *
 * Le fichier ZIP fait ~13 Mo, le JSON décompressé ~200 Mo. Ce dernier reste
 * dans data/raw/ ; le pipeline build-data.mjs en extrait un sous-ensemble
 * slim pour l'application.
 *
 * Usage :
 *   node scripts/download-usda.mjs            # télécharge si absent
 *   FORCE=1 node scripts/download-usda.mjs    # force le re-téléchargement
 *   USDA_URL=... node scripts/download-usda.mjs
 */

import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unzipSync } from 'fflate';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = join(__dirname, '..');

const USDA_URL =
  process.env.USDA_URL ??
  'https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_json_2018-04.zip';

const OUT_DIR = join(PROJECT_ROOT, 'data', 'raw');
const ZIP_FILE = join(OUT_DIR, 'usda-sr-legacy.zip');
const JSON_FILE = join(OUT_DIR, 'usda-sr-legacy.json');
const EXPECTED_MIN_ZIP = 10_000_000;

async function main() {
  await mkdir(OUT_DIR, { recursive: true });

  let needDownload = !!process.env.FORCE;
  if (!needDownload) {
    try {
      const s = await stat(ZIP_FILE);
      if (s.size < EXPECTED_MIN_ZIP) needDownload = true;
    } catch {
      needDownload = true;
    }
  }

  if (needDownload) {
    console.log(`[usda] Téléchargement : ${USDA_URL}`);
    const res = await fetch(USDA_URL, {
      redirect: 'follow',
      headers: { 'User-Agent': 'complemine-build-script/0.1' },
    });
    if (!res.ok) throw new Error(`[usda] HTTP ${res.status} ${res.statusText}`);
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(ZIP_FILE, buf);
    console.log(`[usda] ZIP sauvegardé : ${ZIP_FILE} (${(buf.length / 1024 / 1024).toFixed(1)} Mo)`);
  } else {
    console.log(`[usda] ZIP déjà présent. FORCE=1 pour re-télécharger.`);
  }

  // Extraction
  let needExtract = true;
  try {
    const zs = await stat(ZIP_FILE);
    const js = await stat(JSON_FILE);
    if (js.size > 100_000_000 && js.mtimeMs > zs.mtimeMs) needExtract = false;
  } catch {
    needExtract = true;
  }

  if (needExtract) {
    console.log(`[usda] Extraction…`);
    const zip = unzipSync(new Uint8Array(await readFile(ZIP_FILE)));
    const entry = Object.entries(zip).find(([k]) => k.endsWith('.json'));
    if (!entry) throw new Error('[usda] Aucun .json dans le ZIP.');
    await writeFile(JSON_FILE, entry[1]);
    console.log(`[usda] JSON : ${JSON_FILE} (${(entry[1].length / 1024 / 1024).toFixed(0)} Mo)`);
  }

  console.log(`[usda] Données USDA FoodData Central — domaine public.`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
