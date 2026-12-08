const fs = require('fs');
const path = require('path');

const HOST = 'www.doctransfer.app';
const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_SITEMAP = path.join(ROOT_DIR, 'dist', 'sitemap.xml');
const PUBLIC_SITEMAP = path.join(PUBLIC_DIR, 'sitemap.xml');
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const BATCH_SIZE = 10000;

function resolveKeyFile() {
  const envKey = (process.env.INDEXNOW_KEY || '').trim();
  if (envKey) {
    return {
      key: envKey,
      keyLocation: (process.env.INDEXNOW_KEY_LOCATION || `https://${HOST}/${envKey}.txt`).trim(),
    };
  }
  const files = fs.readdirSync(PUBLIC_DIR).filter((name) => /^[a-f0-9]{32,128}\.txt$/i.test(name));
  if (files.length === 0) {
    throw new Error('No IndexNow key file (<hex>.txt) found in public/.');
  }
  const filename = files[0];
  const key = fs.readFileSync(path.join(PUBLIC_DIR, filename), 'utf8').trim();
  return {
    key,
    keyLocation: `https://${HOST}/${filename}`,
  };
}

function loadSitemapUrls() {
  const sitemapPath = fs.existsSync(DIST_SITEMAP) ? DIST_SITEMAP : PUBLIC_SITEMAP;
  if (!fs.existsSync(sitemapPath)) {
    throw new Error(`Sitemap not found at ${sitemapPath}. Run npm run build first.`);
  }
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const urls = [];
  const locRegex = /<loc>([^<]+)<\/loc>/g;
  let match;
  while ((match = locRegex.exec(xml)) !== null) {
    urls.push(match[1].trim());
  }
  return { sitemapPath, urls };
}

async function verifyKeyLive(key, keyLocation) {
  const res = await fetch(keyLocation, { method: 'GET' });
  const body = (await res.text()).trim();
  return { ok: res.ok && body === key, status: res.status, matches: body === key };
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const verifyOnly = args.includes('--verify-only');

  const { key, keyLocation } = resolveKeyFile();
  const { sitemapPath, urls } = loadSitemapUrls();

  console.log(`IndexNow host: https://${HOST}`);
  console.log(`Key location:  ${keyLocation}`);
  console.log(`Sitemap:       ${path.relative(ROOT_DIR, sitemapPath)} (${urls.length} URLs)`);

  if (dryRun) {
    console.log('[DRY RUN] Ready to submit in', Math.ceil(urls.length / BATCH_SIZE), 'batch(es).');
    console.log('[DRY RUN] First 5 URLs:', urls.slice(0, 5));
    return;
  }

  const verification = await verifyKeyLive(key, keyLocation);
  if (!verification.ok) {
    console.error(
      `Pre-flight failed: ${keyLocation} returned HTTP ${verification.status} (keyMatch=${verification.matches}).`
    );
    console.error('Deploy public/' + path.basename(keyLocation) + ' to production before submitting IndexNow.');
    process.exit(1);
  }

  console.log(`Key verified live (HTTP ${verification.status}).`);
  if (verifyOnly) return;

  for (let i = 0; i < urls.length; i += BATCH_SIZE) {
    const batch = urls.slice(i, i + BATCH_SIZE);
    const res = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: HOST,
        key,
        keyLocation,
        urlList: batch,
      }),
    });
    const text = await res.text();
    if (res.status !== 200 && res.status !== 202) {
      console.error(`Batch ${i / BATCH_SIZE + 1} failed: HTTP ${res.status} — ${text.slice(0, 300)}`);
      process.exit(1);
    }
    console.log(`Batch ${i / BATCH_SIZE + 1}: submitted ${batch.length} URLs (HTTP ${res.status}).`);
  }
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
