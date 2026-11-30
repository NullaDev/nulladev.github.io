import { readdir, readFile, access } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve('_site');
async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? walk(path.join(dir, e.name)) : path.join(dir, e.name)))).flat();
}
const pages = (await walk(root)).filter(file => file.endsWith('.html'));
const errors = [];
for (const page of pages) {
  const html = await readFile(page, 'utf8');
  for (const match of html.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    const value = match[1];
    if (/^(?:[a-z]+:|\/\/)/i.test(value)) continue;
    const url = new URL(value, `https://local.test/${path.relative(root, page).replaceAll('\\', '/')}`);
    let target = path.join(root, decodeURIComponent(url.pathname));
    if (url.pathname.endsWith('/')) target = path.join(target, 'index.html');
    try { await access(target); } catch { errors.push(`${path.relative(root, page)} → ${value}`); continue; }
    if (url.hash && target.endsWith('.html')) {
      const text = target === page ? html : await readFile(target, 'utf8');
      const id = decodeURIComponent(url.hash.slice(1));
      if (!text.includes(`id="${id}"`) && !text.includes(`id='${id}'`)) errors.push(`${path.relative(root, page)} → missing anchor ${value}`);
    }
  }
  if (html.includes('{{') || html.includes('{%')) errors.push(`${page}: unresolved Liquid`);
}
for (const original of ['res/cg.png', 'res/mascot.png']) {
  try { await access(path.join(root, original)); errors.push(`Original image in output: ${original}`); } catch {}
}
if (errors.length) { console.error(errors.join('\n')); process.exitCode = 1; }
else console.log(`Validated local links, anchors and templates in ${pages.length} HTML pages; full-size artwork excluded.`);
