const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {launchBrowser} = require('./runtime.cjs');
const {boards, entries} = require('../../data/catalog.json');

const base = process.env.ATLAS_TEST_URL || pathToFileURL(path.resolve(process.env.ATLAS_PROMPT_PAGE || 'index.html'));
const disclosure = 'details[data-image-generation]';

async function openEntry(page, id) {
 const url = new URL(base);
 url.search = new URLSearchParams({lang: 'zh', entry: id});
 await page.goto(url.href);
 const chooser = page.locator('#image-style-dialog');
 if (await chooser.isVisible()) await chooser.locator('[data-image-style="drawing"]').click();
 const dialog = page.locator('#detail-dialog');
 await dialog.locator(`figure[data-visual-entry="${id}"]`).first().waitFor();
 return dialog;
}

async function readPrompt(panel) {
 assert.equal(await panel.getAttribute('open'), null, 'Prompt should start collapsed');
 assert.equal(await panel.locator('pre').count(), 0, 'Prompt should be loaded on demand');
 await panel.locator('summary').click();
 await panel.locator('pre').first().waitFor();
 return panel.locator('pre').allTextContents();
}

async function individual(dialog, kind) {
 const [prompt, ...extra] = await readPrompt(dialog.locator(`[data-visual-kind="${kind}"] ${disclosure}`));
 assert.equal(extra.length, 0, 'Each image gets one ready-to-use prompt');
 return prompt;
}

async function fullSheet(dialog, id, slot = 'visual') {
 const entry = entries.find(entry => entry.id === id);
 const board = boards.find(board => board.id === entry[slot].board);
 await dialog.locator(`.detail-copy button[data-board="${board.id}"]`).first().click();
 const panel = dialog.locator(`${disclosure}[data-image-prompt-board="${board.id}"]`);
 assert.equal(await panel.locator('summary').textContent(), '生成提示词（所属总图）');
 return {board, prompts: await readPrompt(panel)};
}

async function main() {
 const browser = await launchBrowser();
 try {
  const page = await browser.newPage({viewport: {width: 1300, height: 900}});
  const dialog = await openEntry(page, 'HC001');
  const buzzCut = await individual(dialog, 'auto');
  assert.match(buzzCut, /buzz cut/i);
  assert.match(buzzCut, /anime production reference drawings/i);
  assert.doesNotMatch(buzzCut, /\bHC00[2-9]\b|row-major|contact sheet|\bcolumns\b/i);
  const {board, prompts} = await fullSheet(dialog, 'HC001');
  assert.equal(prompts[0], board.original_generation_prompt || board.prompt);
  assert.match(prompts[0], /HC003/);

  await openEntry(page, 'HC005');
  const bob = await individual(dialog, 'auto');
  assert.match(bob, /chin-length blunt bob/i);
  assert.doesNotMatch(bob, /pixie cut|wolf cut|\bH02\b/i);

  await openEntry(page, 'HPA019');
  const portrait = await individual(dialog, 'auto');
  assert.match(portrait, /age 35|black low knot/i);
  assert.doesNotMatch(portrait, /age 28|age 49|SIX DIFFERENT/i);

  await openEntry(page, 'FCA050');
  const main = await individual(dialog, 'object');
  const front = await individual(dialog, 'front');
  const side = await individual(dialog, 'three-quarter');
  const performance = await individual(dialog, 'performance');
  for (const prompt of [main, front, side, performance]) {
   assert.match(prompt, /sunflower-yellow crewneck/);
   assert.doesNotMatch(prompt, /contact sheet|\bUPPER LEFT\b|\bLOWER RIGHT\b/i);
  }
  assert.match(main, /genuine half-smile/);
  assert.match(front, /straight-on identity reference/);
  assert.match(side, /42 degrees/);
  assert.match(performance, /broad spontaneous smile/);
  assert.doesNotMatch(main + front + side, /broad spontaneous smile/);
  assert.doesNotMatch(performance, /42 degrees|straight-on identity reference/);

  await openEntry(page, 'XA001');
  const fullbody = await individual(dialog, 'fullbody');
  const closeup = await individual(dialog, 'object');
  assert.match(fullbody, /standing straight.*trousers/);
  assert.match(closeup, /head-and-shoulders portrait/);
  assert.doesNotMatch(closeup, /1990s hand-painted|light-novel|standing straight/);

  await openEntry(page, 'NS001');
  const storyboard = await individual(dialog, 'auto');
  assert.match(storyboard, /THREE-FRAME horizontal storyboard/);
  assert.match(storyboard, /third returns/);
  assert.doesNotMatch(storyboard, /OBJECTIVE OBSERVER|ESTABLISHING SEQUENCE|BIG CELLS/);

  await openEntry(page, 'SK026');
  const [lightPlate] = await readPrompt(dialog.locator(disclosure));
  const skin = entries.find(entry => entry.id === 'SK026');
  const skinBoard = boards.find(board => board.id === skin.visual.board);
  assert.equal(lightPlate, skinBoard.original_generation_prompt || skinBoard.prompt);

  await openEntry(page, 'EC036');
  const revised = await individual(dialog, 'auto');
  assert.match(revised, /model's KNEES or just below knees/);
  const revisedSheet = await fullSheet(dialog, 'EC036');
  assert(revisedSheet.prompts.includes(revisedSheet.board.edit_prompt));

  await openEntry(page, 'HC001');
  const photoControl = dialog.locator('[data-image-version="photoreal"]');
  if (await photoControl.count()) {
   const panel = dialog.locator(disclosure);
   const [drawing] = await readPrompt(panel);
   await photoControl.click();
   await panel.locator('pre').filter({hasText: /photographic reference|full head photography/i}).waitFor();
   const [photo] = await panel.locator('pre').allTextContents();
   assert.notEqual(photo, drawing);
   assert.match(photo, /buzz cut/i);
   assert.doesNotMatch(photo, /ear-length short hair|blunt-cut hair|contact sheet|\b4 columns\b/i);
   const style = page.locator('#image-display-select');
   await dialog.locator('.close').click();
   await style.selectOption('photoreal');
   await openEntry(page, 'HC001');
   await dialog.locator('[data-image-version="photoreal"][aria-pressed="true"]').waitFor();
   const archive = await fullSheet(dialog, 'HC001');
   const source = await dialog.locator(disclosure).getAttribute('data-image-prompt-source');
   const originals = await page.evaluate(source => {
    const original = globalThis.__atlasLocalImagePrompts;
    const ids = [...new Set(Object.values(original.images[source]).flat())];
    return ids.map(id => original.records[id][1]);
   }, source);
   assert.deepEqual(archive.prompts, originals);
   assert.match(archive.prompts[0], /ear-length short hair/i);

   await openEntry(page, 'XE001');
   const photoCloseup = await individual(dialog, 'object');
   const photoFullbody = await individual(dialog, 'fullbody');
   for (const prompt of [photoCloseup, photoFullbody]) assert.match(prompt, /plain color-block wall/);
   assert.match(photoCloseup, /head and shoulders actual camera photo/i);
   assert.doesNotMatch(photoCloseup, /full length showing both shoes/);
   assert.match(photoFullbody, /full length showing both shoes/i);
   assert.doesNotMatch(photoFullbody, /head and shoulders actual camera photo/);
  }
  console.log('Image prompt disclosures passed: individual examples, views, full sheets, and scoped edits.');
 } finally {
  await browser.close();
 }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
