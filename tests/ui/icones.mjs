// Fabrique les icônes PNG de l'appli à partir de icone.svg (lancé dans l'image Playwright).
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
const svg = readFileSync('/w/public/icone.svg', 'utf8');
const b = await chromium.launch();
for (const t of [192, 512]) {
  const p = await b.newPage({ viewport: { width: t, height: t } });
  await p.setContent(`<html><body style="margin:0">${svg.replace('<svg ', `<svg width="${t}" height="${t}" `)}</body></html>`);
  await p.screenshot({ path: `/w/public/icone-${t}.png`, omitBackground: true });
}
await b.close();
console.log('icônes faites');
