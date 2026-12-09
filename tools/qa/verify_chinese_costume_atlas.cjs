const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {playwright, sharp, browserOptions} = require('./runtime.cjs');

const mainDimension = '中国古代衣冠与定妆';
const card = '#entry-grid .title-button[data-detail]';
const detailSelector = '#detail-dialog';

function url(params = {}) {
 const base = process.env.ATLAS_TEST_URL || pathToFileURL(path.resolve('index.html'));
 const target = new URL(base);
 target.search = new URLSearchParams({section: 'fashion_history', dimension: mainDimension, lang: 'zh', ...params});
 return target.href;
}

async function chooseStyle(page) {
 const dialog = page.locator('#image-style-dialog');
 if (await dialog.isVisible()) await dialog.locator('[data-image-style="photoreal"]').click();
}

async function checkComparison(page, catalog) {
 await page.goto(url());
 await chooseStyle(page);
 const panel = page.locator('#costume-comparisons');
 await panel.waitFor();
 const actual = await panel.getByRole('heading').allTextContents();
 assert.deepEqual(actual, catalog.costume_atlas.comparisons.map(group => group.title));
 for (const group of catalog.costume_atlas.comparisons) {
  const table = panel.locator(`#costume-${group.id} table`);
  assert.deepEqual(await table.locator('thead [data-detail]').evaluateAll(nodes => nodes.map(node => node.dataset.detail)),
    group.items.map(item => item.id));
  assert.deepEqual(await table.locator('tbody th').allTextContents(), catalog.costume_atlas.fields);
 }
 const button = panel.locator('#costume-weddings button[data-detail="FH178"]');
 await button.click();
 const dialog = page.locator(detailSelector);
 await dialog.getByRole('heading', {name: '唐代花钗大袖连裳婚服', exact: true}).waitFor();
 await dialog.locator('.close').click();
 await dialog.waitFor({state: 'hidden'});
 await page.locator('#jump-reference-entries').click();
 await page.waitForFunction(() => document.activeElement?.id === 'reference-entries-title');
}

async function checkSections(page, catalog) {
 const nav = page.locator('#costume-atlas-nav');
 for (const track of catalog.costume_atlas.tracks) {
  const expected = catalog.entries.filter(entry => entry.history_track === track.id)
    .sort((a, b) => a.history_order - b.history_order).map(entry => entry.id);
  assert(expected.length);
  await nav.getByRole('link', {name: track.name, exact: true}).click();
  await page.locator(`${card}[data-detail="${expected[0]}"]`).waitFor();
  assert.deepEqual(await page.locator(card).evaluateAll(nodes => nodes.map(node => node.dataset.detail)), expected);
  await nav.getByRole('link', {name: track.name, exact: true}).waitFor();
  assert.equal(await nav.getByRole('link', {name: track.name, exact: true}).getAttribute('aria-current'), 'page');
  assert.equal(await page.locator('#costume-comparisons').isVisible(), false);
 }
 await page.goto(url({q: '女童'}));
 await page.locator(`${card}[data-detail="FH182"]`).waitFor();
 const children = await page.locator(card).evaluateAll(nodes => nodes.map(node => node.dataset.detail).sort());
 assert.deepEqual(children, ['FH182', 'FH183', 'FH184']);
 assert.equal(await page.locator('#costume-comparisons').isVisible(), false);
}

async function checkReciprocalImages(page, catalog, local, hasImages) {
 await page.goto(url({entry: 'FH160'}));
 await chooseStyle(page);
 const dialog = page.locator(detailSelector);
 const related = dialog.locator('.costume-related');
 await related.waitFor();
 const ids = await related.locator('button[data-detail]').evaluateAll(nodes => nodes.map(node => node.dataset.detail));
 assert.deepEqual(ids, catalog.costume_atlas.links.FH160);
 await related.locator('[data-detail="FH185"]').click();
 await dialog.getByRole('heading', {name: '汉代曲裾展开与绕襟', exact: true}).waitFor();
 await related.locator('[data-detail="FH160"]').waitFor();
 const plate = catalog.entries.find(entry => entry.id === 'FH185');
 const board = catalog.boards.find(item => item.id === plate.visual.board);
 if (local) {
  const prompt = dialog.locator('[data-image-generation]');
  await prompt.locator('summary').click();
  assert.equal(await prompt.locator('pre').textContent(), board.prompt);
 }
 // The Pages build installs original images and uses HTTP for exports. A
 // file:// export also needs the separate offline image data package.
 const offlineExport = catalog.image_exports?.[board.image];
 const hasOfflineExport = local && hasImages && offlineExport && await fs.stat(offlineExport).then(
  stats => stats.isFile(),
  error => { if (error.code === 'ENOENT') return false; throw error; },
 );
 if (hasOfflineExport) {
  const [download] = await Promise.all([
   page.waitForEvent('download'), dialog.locator('[data-image-export="download"]').click(),
  ]);
  const canonical = await sharp(board.image).removeAlpha().raw().toBuffer();
  const delivered = await sharp(await download.path()).removeAlpha().raw().toBuffer();
  assert(canonical.equals(delivered), 'Downloaded plate should retain the full image');
 }
 await dialog.locator('.costume-plate-zoom').click();
 const image = dialog.locator('.big-board img');
 await image.waitFor({state: 'attached'});
 if (hasImages) {
  const dimensions = await image.evaluate(async img => {
   await img.decode();
   return [img.naturalWidth, img.naturalHeight];
  });
  assert(Math.abs(dimensions[0] / dimensions[1] - board.width / board.height) < 0.01);
 }
 await dialog.locator('.close').click();
}

async function checkComparisonThumbnail(page, groupId, id) {
 const selector = `#costume-${groupId} [data-detail="${id}"] .thumb`;
 const thumbnail = page.locator(selector);
 await thumbnail.scrollIntoViewIfNeeded();
 await page.waitForFunction(selector => Boolean(document.querySelector(selector)?.style.backgroundImage), selector);
 assert(await thumbnail.evaluate(async node => {
  const source = node.style.backgroundImage.match(/^url\("(.*)"\)$/)[1];
  const image = new Image();
  image.src = source;
  await image.decode();
  return image.naturalWidth > 0;
 }), `Comparison thumbnail ${id} must load`);
}

async function main() {
 const catalog = JSON.parse(await fs.readFile('data/catalog.json', 'utf8'));
 const local = url().startsWith('file:');
 const hasImages = !local || await fs.stat('images').then(
  stats => stats.isDirectory(),
  error => { if (error.code === 'ENOENT') return false; throw error; },
 );
 const browser = await playwright.chromium.launch({...browserOptions, headless: true});
 try {
  const context = await browser.newContext({offline: local, acceptDownloads: true, viewport: {width: 1580, height: 1050}});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await checkComparison(page, catalog);
  await checkSections(page, catalog);
  await checkReciprocalImages(page, catalog, local, hasImages);
  await page.goto(url({lang: 'en'}));
  const english = page.getByRole('heading', {name: "Women's everyday dress across periods", exact: true});
  await english.waitFor();
  assert.equal(await page.locator('#costume-daywear tbody tr:nth-child(1) td').first().textContent(), 'Crossed short jacket');
  await page.goto(url({lang: 'ja'}));
  await page.getByRole('heading', {name: '時代別の女性婚礼服', exact: true}).waitFor();
  await page.setViewportSize({width: 390, height: 844});
  await page.goto(url());
  const region = page.locator('#costume-daywear .costume-compare-scroll');
  await region.waitFor();
  const canScroll = await region.evaluate(node => {
   node.scrollLeft = 400;
   return node.scrollLeft > 0 && document.documentElement.scrollWidth <= window.innerWidth + 1;
  });
  assert(canScroll, 'Comparison must scroll inside the panel on a phone');
  if (hasImages) {
   for (const group of catalog.costume_atlas.comparisons) {
    for (const item of group.items) await checkComparisonThumbnail(page, group.id, item.id);
   }
  }
  if (process.env.ATLAS_COSTUME_SCREENSHOTS) {
   await fs.mkdir('.work', {recursive: true});
   await region.evaluate(node => { node.scrollLeft = 0; });
   await region.scrollIntoViewIfNeeded();
   await page.screenshot({path: '.work/chinese-costume-mobile.png'});
   await page.setViewportSize({width: 1580, height: 1050});
   await page.goto(url());
   await page.locator('#costume-daywear h2').scrollIntoViewIfNeeded();
   await page.screenshot({path: '.work/chinese-costume-desktop.png'});
   await page.goto(url({entry: 'FH185', dimension: catalog.costume_atlas.tracks[0].name}));
   await page.locator(`${detailSelector} .costume-plate-zoom`).waitFor();
   await page.screenshot({path: '.work/chinese-costume-plate.png'});
  }
  assert.deepEqual(errors, []);
  console.log('Verified Chinese dress comparisons, catalog sections, reversible links and multilingual mobile browsing.'
   + (hasImages ? ' Verified image loading and full-size plates.' : ' Source-only run without the image pack.'));
 } finally { await browser.close(); }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
