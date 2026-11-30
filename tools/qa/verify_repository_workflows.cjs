const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {launchBrowser}=require('./runtime.cjs');
const root=path.resolve(__dirname,'../..'),output=path.join(root,'.work/qa');fs.mkdirSync(output,{recursive:true});
const key='female-beauty-appearance-library-v2',historyKey='female-beauty-prompt-history-v1';
const payload={schema:'female-appearance-library/v2',cards:[{id:'qa-reference-card',name:'素材组合测试',notes:'不自动导出此备注',selected:['AH020','SO093','AH031']},{id:'qa-other-card',name:'另一张独立卡',notes:'',selected:['TO086']}],lastAddedCardId:'qa-reference-card'};
(async()=>{
 const browser=await launchBrowser();
 try{
 const page=await browser.newPage({viewport:{width:1365,height:950}}),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.addInitScript(()=>{Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{window.lastCopiedPrompt=value}},configurable:true})});
 const base=process.env.ATLAS_TEST_URL||pathToFileURL(path.join(root,'index.html')).href;
 // Exercise delayed domain details so HTTP checks cannot depend on local response speed.
 if(/^https?:/.test(base))await page.route('**/assets/details-*.js',async route=>{await new Promise(resolve=>setTimeout(resolve,250));await route.continue()});
 const waitForEntryDetail=id=>page.locator(`#detail-dialog [data-entry-feedback="${id}"]`).waitFor({state:'visible'});
 await page.goto(base);await page.evaluate(({key,payload})=>localStorage.setItem(key,JSON.stringify(payload)),{key,payload});
 const waitForSavedSelection=(selected,prompt)=>page.waitForFunction(({historyKey,selected,prompt})=>{
  const latest=JSON.parse(localStorage.getItem(historyKey)||'[]').find(snapshot=>snapshot.cardKey==='qa-reference-card');
  return latest&&latest.prompt===prompt&&JSON.stringify([...latest.selected].sort())===JSON.stringify([...selected].sort());
 },{historyKey,selected,prompt},{timeout:10000});
 const waitForRenderedSelection=(selected,prompt)=>page.waitForFunction(({selected,prompt})=>{
  const dialog=document.getElementById('card-synthesis-dialog');
  const actual=[...dialog.querySelectorAll('input[type="checkbox"]:checked')].map(input=>input.value).sort();
  return dialog.open&&document.getElementById('synthesis-prompt').value===prompt&&JSON.stringify(actual)===JSON.stringify([...selected].sort());
 },{selected,prompt},{timeout:10000}).catch(async error=>{
  const diagnostic=await page.evaluate(key=>({url:location.href,history:JSON.parse(localStorage.getItem(key)||'[]'),prompt:document.getElementById('synthesis-prompt').value,checkboxes:[...document.querySelectorAll('#synthesis-references input')].map(input=>({id:input.value,checked:input.checked}))}),historyKey);
  fs.writeFileSync(path.join(output,'restore-failure.json'),JSON.stringify(diagnostic,null,2));
  console.error('Restore-state diagnostic: '+JSON.stringify(diagnostic));throw error;
 });
 await page.goto(base+'?view=card&card=qa-reference-card');
 const galleryOrder=()=>page.locator('#selected-grid > .entry').evaluateAll(elements=>elements.map(element=>element.querySelector('[data-detail]').dataset.detail));
 const originalLibrary=await page.evaluate(key=>localStorage.getItem(key),key);
 assert.equal(await page.locator('#selected-grid > section').count(),0);
 assert.deepEqual(await galleryOrder(),['AH031','SO093','AH020']);
 assert((await page.locator('#card-entry-sort').innerText()).includes('加入时间'));
 await page.locator('#card-entry-sort').click();assert.deepEqual(await galleryOrder(),['AH031','AH020','SO093']);
 assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),originalLibrary,'Sorting must not rewrite collection order');
 await page.screenshot({path:path.join(output,'continuous-card-gallery.png')});
 await page.locator('#open-card-synthesis').click();
 const dialog=page.locator('#card-synthesis-dialog');
 assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),3);
 assert.equal(await page.locator('[data-synthesis-group],.synthesis-category').count(),0);
 assert.deepEqual(await page.locator('[data-synthesis-entry]').evaluateAll(elements=>elements.map(element=>element.dataset.synthesisEntry)),['AH031','AH020','SO093']);
 await page.locator('#synthesis-entry-sort').click();assert.deepEqual(await page.locator('[data-synthesis-entry]').evaluateAll(elements=>elements.map(element=>element.dataset.synthesisEntry)),['AH031','SO093','AH020']);
 await page.locator('[data-synthesis-entry="AH031"] input').uncheck();
 const manual='我修改的方案：保留发型与袜子。\nDo not overwrite this wording.';
 assert.equal(await page.locator('#synthesis-save-snapshot').count(),0);
 await page.locator('#synthesis-prompt').fill(manual);
 await page.locator('#synthesis-entry-sort').click();assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);assert(!(await page.locator('[data-synthesis-entry="AH031"] input').isChecked()));
 await page.locator('#synthesis-entry-sort').click();assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);
 await waitForSavedSelection(['AH020','SO093'],manual);
 await page.locator('#close-card-synthesis').click();
 assert.deepEqual(JSON.parse(await page.evaluate(key=>localStorage.getItem(key),key)).cards[0].selected,payload.cards[0].selected);
 await page.reload();await page.locator('#open-card-synthesis').click();
 await waitForRenderedSelection(['AH020','SO093'],manual);
 assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),2,'Opening restores saved selection automatically');
 assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),2);
 assert(!(await page.locator('[data-synthesis-entry="AH031"] input').isChecked()));
 await page.locator('#synthesis-select-none').click();await waitForSavedSelection([],'');await page.reload();await page.locator('#open-card-synthesis').click();
 await waitForRenderedSelection([],'');
 assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),0);assert.equal(await page.locator('#synthesis-prompt').inputValue(),'');
 const manualSnapshot=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).find(snapshot=>snapshot.prompt.includes('Do not overwrite')),historyKey);
 await page.locator('#synthesis-history-count').click();await page.locator('#synthesis-history-list').selectOption(manualSnapshot.id);await page.locator('#synthesis-history-restore').click();
 await page.locator('#synthesis-prompt').fill('');await waitForSavedSelection(['AH020','SO093'],'');await page.reload();await page.locator('#open-card-synthesis').click();
 assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),2);assert.equal(await page.locator('#synthesis-prompt').inputValue(),'');assert(await page.locator('#synthesis-copy-prompt').isDisabled());
 await page.locator('#synthesis-prompt').fill(manual);await page.locator('#synthesis-copy-prompt').click();assert.equal(await page.evaluate(()=>window.lastCopiedPrompt),manual);
 await page.locator('[data-synthesis-entry="AH020"] .synthesis-reference-name').click();await waitForEntryDetail('AH020');await page.locator('#close-dialog').click();
 assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);
 await page.screenshot({path:path.join(output,'reference-groups-and-history-desktop.png')});
 await page.setViewportSize({width:390,height:844});assert.equal(await page.locator('#synthesis-references').evaluate(element=>getComputedStyle(element).gridTemplateColumns.split(' ').length),3);assert(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth+1));
 await page.screenshot({path:path.join(output,'reference-groups-and-history-mobile.png')});await page.locator('#close-card-synthesis').click();
 await page.goto(base+'?view=card&card=qa-other-card');await page.locator('#open-card-synthesis').click();assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),1);assert(!(await page.locator('#synthesis-prompt').inputValue()).includes('Do not overwrite'));await page.locator('#close-card-synthesis').click();
 async function addToOtherCard(id){await page.goto(base+'?section=all&q='+id);await page.locator(`[data-save="${id}"]`).first().click();await page.locator('#appearance-picker input[value="qa-other-card"]').check();await page.locator('#appearance-picker-add').click()}
 await addToOtherCard('SO093');await page.goto(base+'?view=card&card=qa-other-card');assert.deepEqual(await galleryOrder(),['SO093','TO086']);
 await page.locator('[data-remove-card-entry="TO086"]').click();await addToOtherCard('TO086');await page.goto(base+'?view=card&card=qa-other-card');assert.deepEqual(await galleryOrder(),['TO086','SO093']);
 await page.goto(base+'?view=card&card=qa-reference-card');await page.locator('#open-card-synthesis').click();assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);await page.locator('#close-card-synthesis').click();
 const downloadEvent=page.waitForEvent('download');await page.locator('[data-card-action="export-card"]').click();const backup=JSON.parse(fs.readFileSync(await (await downloadEvent).path(),'utf8'));assert(backup.prompt_history.some(snapshot=>snapshot.prompt===manual));
 await page.locator('[data-card-action="back"]').click();await page.locator('#import-file').setInputFiles({name:'card-with-history.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(backup))});
 await page.locator('#open-card-synthesis').click();assert.equal(await page.locator('#synthesis-prompt').inputValue(),manual);assert.equal(await dialog.locator('input[type=checkbox]:checked').count(),2);await page.locator('#close-card-synthesis').click();
 await page.setViewportSize({width:1365,height:950});await page.goto(base+'?section=all');
 await page.locator('#entry-grid .entry').first().waitFor();
 await page.waitForFunction(()=>document.querySelector('#entry-grid .thumb')?.style.backgroundImage);
 const pending=await page.locator('#entry-grid [data-thumb-image]').count();assert(pending>0,'Offscreen sheet thumbnails are deferred');
 await page.locator('#entry-grid .entry').nth(50).scrollIntoViewIfNeeded();await page.waitForFunction(()=>!document.querySelectorAll('#entry-grid .entry')[50].querySelector('[data-thumb-image]'));
 // Categories with many subdivisions expose every choice without a second action.
 const fashionEntries=JSON.parse(fs.readFileSync(path.join(root,'data/catalog.json'),'utf8')).entries.filter(entry=>entry.category==='fashion_outfits');
 const fashionDimensions=[...new Set(fashionEntries.map(entry=>entry.dimension))];assert(fashionDimensions.length>8);
 for(const viewport of [{width:1365,height:950},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  for(const browseView of ['terms','boards']){
   await page.goto(base+'?section=fashion_outfits&view='+browseView);
   const panel=page.locator(browseView==='boards'?'#board-subdivisions':'#category-subdivisions');await panel.waitFor({state:'visible'});
   const choices=panel.locator('[data-dimension-choice]');
   assert.deepEqual(await choices.evaluateAll(buttons=>buttons.map(button=>button.dataset.dimensionChoice)),['all',...fashionDimensions]);
   for(const button of await choices.all())assert(await button.isVisible(),'Every subdivision must be visible without expanding');
   assert.equal(await page.locator('[data-expand-subdivisions]').count(),0);
   assert(await panel.evaluate(element=>element.scrollWidth<=element.clientWidth+1),'Subdivision choices wrap within the panel');
   await panel.screenshot({path:path.join(output,`all-subdivisions-${browseView}-${viewport.width}.png`)});
   await choices.last().click();assert.equal(await page.locator('#dimension-filter').inputValue(),fashionDimensions.at(-1));
   assert.equal(await panel.locator('[aria-pressed="true"]').getAttribute('data-dimension-choice'),fashionDimensions.at(-1));
   await panel.locator('[data-dimension-choice="all"]').click();assert.equal(await page.locator('#dimension-filter').inputValue(),'all');
  }
 }
 // Comparison panels and galleries remain visible together at each screen size.
 for(const viewport of [{width:1365,height:950},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  const cases=[
   {section:'body',route:'body_view',panel:'#body-dimensions',figure:'.body-dimension-art'},
   {section:'female_life_stages',route:'age_view',panel:'#age-stage-comparison',figure:'.life-scene'},
  ];
  for(const {section,route,panel,figure} of cases){
   await page.goto(base+'?section='+section);
   const comparison=page.locator(panel),grid=page.locator('#entry-grid');
   const subdivisions=page.locator('#category-subdivisions'),jump=page.locator('#jump-reference-entries');
   await comparison.locator(figure).first().waitFor();
   assert(await grid.locator('.entry').first().isVisible());
   assert(await subdivisions.isVisible());
   assert(await page.evaluate(({panel})=>document.querySelector(panel).compareDocumentPosition(document.querySelector('#entry-grid'))&Node.DOCUMENT_POSITION_FOLLOWING,{panel}));
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Comparison stays within the viewport');
   if(section==='body'){
    await comparison.locator('[data-body-axis="height"]').click();
    assert.equal(await comparison.locator('[data-body-axis="height"]').getAttribute('aria-pressed'),'true');
    assert.equal(new URL(page.url()).searchParams.get('body_axis'),'height');
    await page.reload();
    assert.equal(await comparison.locator('[data-body-axis="height"]').getAttribute('aria-pressed'),'true');
   }else{
    assert(await comparison.locator('#recumbent-comparison .life-scene').first().isVisible());
    await comparison.locator('[data-age-zoom="large"]').click();
    assert.equal(await comparison.getAttribute('data-zoom'),'large');
   }
   await jump.click();
   await page.waitForFunction(()=>document.activeElement.id==='reference-entries-title');
   const choice=subdivisions.locator('[data-dimension-choice]').nth(1);
   const dimension=await choice.getAttribute('data-dimension-choice');
   await choice.click();
   assert.equal(await page.locator('#dimension-filter').inputValue(),dimension);
   assert(await comparison.locator(figure).first().isVisible());
   assert(await grid.locator('.entry').first().isVisible());
   await page.goto(base+'?section='+section+'&'+route+'=compare');
   assert(await comparison.locator(figure).first().isVisible());
   assert(await grid.locator('.entry').first().isVisible());
   await page.goto(base+'?section='+section+'&'+route+'=entries');
   await page.waitForFunction(()=>document.activeElement.id==='reference-entries-title');
   assert(await comparison.locator(figure).first().isVisible());
  }
 }
 await page.setViewportSize({width:1365,height:950});
 const denierIds=[1,161].flatMap(start=>Array.from({length:16},(_,i)=>'SO'+String(start+i).padStart(3,'0')));
 await page.goto(base+'?section=hosiery');
 const hosieryCards=page.locator('#entry-grid .title-button[data-detail]');
 await hosieryCards.nth(denierIds.length).waitFor();
 assert.deepEqual(await hosieryCards.evaluateAll((cards,count)=>cards.slice(0,count).map(card=>card.dataset.detail),denierIds.length),denierIds);
 await page.goto(base+'?section=hosiery&view=boards');
 const hosieryBoards=page.locator('#board-list [data-board]');
 await hosieryBoards.first().waitFor();
 const hosieryBoardIds=await hosieryBoards.evaluateAll(boards=>boards.map(board=>board.dataset.board));
 const blackDenierIndex=hosieryBoardIds.indexOf('sheet-so001-so016');
 assert(blackDenierIndex>=0);
 assert.equal(hosieryBoardIds[blackDenierIndex+1],'sheet-so161-so176');
 await page.goto(base.replace(/index\.html$/, '')+'view-relations.html');
 await page.waitForURL(/section=branch_camera_viewpoints/);await page.locator('#entry-grid .entry').first().waitFor();
 assert((await page.locator('#category-title').innerText()).includes('视角、机位与景别'));await page.screenshot({path:path.join(output,'camera-gallery-main-directory.png')});
 await page.goto(base+'?view=card');await page.locator('#import-file').setInputFiles({name:'camera-references.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'摄影方案',selected:['VD001','VH001','VS007','VC004','DF001','VX003']}))});
 await page.locator('#open-card-synthesis').click();const cameraPrompt=await page.locator('#synthesis-prompt').inputValue();for(const heading of ['观察方向','机位高度与俯仰','景别与取景范围','画面构图','景深与对焦','镜头与透视'])assert(cameraPrompt.includes(heading+'：'),heading);assert(!cameraPrompt.includes('配饰与道具：'));
 await page.locator('#close-card-synthesis').click();
 await page.goto(base+'?section=branch_camera_language');await page.locator('#entry-grid .entry').first().waitFor();
 assert((await page.locator('#category-title').innerText()).includes('镜头语言与叙事'));
 assert(await page.locator('#entry-grid .sequence-note').count()>0);
 await page.locator('[data-detail="MV004"]').first().click();await waitForEntryDetail('MV004');assert((await page.locator('#detail-dialog .sequence-note').innerText()).includes('→'));
 await page.screenshot({path:path.join(output,'cinematic-storyboard-detail.png')});await page.locator('#close-dialog').click();
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?section=editing_language');await page.locator('#entry-grid .entry').first().waitFor();
 assert(await page.locator('#main').evaluate(element=>element.scrollWidth<=element.clientWidth+1));await page.locator('#entry-grid .entry').first().scrollIntoViewIfNeeded();await page.screenshot({path:path.join(output,'cinematic-storyboards-mobile.png')});
 await page.goto(base+'?view=card');await page.locator('#import-file').setInputFiles({name:'cinematic-references.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'镜头叙事方案',selected:['MV002','ZT003','NS004','SE001']}))});
 await page.locator('#open-card-synthesis').click();const cinematicPrompt=await page.locator('#synthesis-prompt').inputValue();for(const heading of ['镜头运动与拍摄方式','光学与时间表现','叙事功能与视点','剪辑与连续性语言'])assert(cinematicPrompt.includes(heading+'：'),heading);assert(!cinematicPrompt.includes('三格分镜'));assert(!cinematicPrompt.includes('配饰与道具：'));
 await page.locator('#close-card-synthesis').click();await page.setViewportSize({width:1365,height:950});
 await page.goto(base+'?section=branch_comic_panel_language');await page.locator('#entry-grid .entry').first().waitFor();assert((await page.locator('#category-title').innerText()).includes('漫画单格'));
 await page.locator('[data-detail="MC003"]').first().click();await waitForEntryDetail('MC003');assert((await page.locator('#detail-content').innerText()).includes('画面设计要点'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);assert.equal(await page.locator('#detail-dialog [data-image-export]').count(),2);await page.screenshot({path:path.join(output,'comic-panel-detail.png')});await page.locator('#close-dialog').click();
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?section=film_keyframes');await page.locator('#entry-grid .entry').first().scrollIntoViewIfNeeded();assert(await page.locator('#main').evaluate(element=>element.scrollWidth<=element.clientWidth+1));await page.screenshot({path:path.join(output,'film-keyframes-mobile.png')});
 await page.goto(base+'?view=card');await page.locator('#import-file').setInputFiles({name:'visual-language.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'漫画与影视表现',selected:['MC003','MX012','SB006','FK005']}))});await page.locator('#open-card-synthesis').click();
 const visualPrompt=await page.locator('#synthesis-prompt').inputValue();for(const heading of ['漫画格框、用墨与气氛','漫画动势、符号与气泡','影视分镜与预演手稿','影视概念关键帧'])assert(visualPrompt.includes(heading+'：'),heading);assert(!visualPrompt.includes('配饰与道具：'));assert(!visualPrompt.includes('仅作排版示例'));
 await page.locator('#close-card-synthesis').click();await page.setViewportSize({width:1365,height:950});
 await page.goto(base+'?section=branch_game_character_design');await page.locator('#entry-grid .entry').first().waitFor();assert((await page.locator('#category-title').innerText()).includes('游戏角色原稿与设计方法'));
 await page.locator('[data-detail="GP001"]').first().click();await waitForEntryDetail('GP001');assert((await page.locator('#detail-content').innerText()).includes('正侧背三视'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);assert.equal(await page.locator('#detail-dialog [data-image-export]').count(),2);await page.screenshot({path:path.join(output,'game-concept-turnaround-detail.png')});await page.locator('#close-dialog').click();
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?section=game_otome_design');await page.locator('#entry-grid .entry').first().scrollIntoViewIfNeeded();assert(await page.locator('#main').evaluate(element=>element.scrollWidth<=element.clientWidth+1));await page.screenshot({path:path.join(output,'game-otome-design-mobile.png')});
 await page.goto(base+'?view=card');await page.locator('#import-file').setInputFiles({name:'game-design.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'原稿方法参考',selected:['GX002','GA002','GO002','GP001']}))});await page.locator('#open-card-synthesis').click();
 const gamePrompt=await page.locator('#synthesis-prompt').inputValue();for(const heading of ['角色概念探索','3A角色服装与功能设计','乙游立绘与表演设计','角色设定与制作交接'])assert(gamePrompt.includes(heading+'：'),heading);assert(!gamePrompt.includes('配饰与道具：'));assert(!gamePrompt.includes('storm surveyor'));assert(!gamePrompt.includes('25岁'));assert(gamePrompt.includes('character silhouette exploration sheet'));
 await page.locator('#close-card-synthesis').click();await page.setViewportSize({width:1365,height:950});
 await page.goto(base+'?section=comic_panel_art&dimension='+encodeURIComponent('框形与画幅'));await page.locator('#entry-grid .entry').first().waitFor();
 assert.deepEqual(await page.locator('#entry-grid .entry > .image-button').evaluateAll(elements=>elements.map(element=>element.dataset.detail)),['MC013','MC014','MC015','MC016']);
 await page.locator('[data-detail="MC014"]').first().click();await waitForEntryDetail('MC014');assert((await page.locator('#detail-content').innerText()).includes('竖长格全身展示'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);assert.equal(await page.locator('#detail-dialog [data-image-export]').count(),2);await page.screenshot({path:path.join(output,'comic-panel-v70-detail.png')});await page.locator('#close-dialog').click();
 await page.setViewportSize({width:390,height:844});await page.goto(base+'?section=comic_panel_effects&dimension='+encodeURIComponent('语气气泡与图像对白'));await page.locator('#entry-grid .entry').first().scrollIntoViewIfNeeded();assert(await page.locator('#main').evaluate(element=>element.scrollWidth<=element.clientWidth+1));await page.screenshot({path:path.join(output,'comic-panel-v70-mobile.png')});
 await page.goto(base+'?view=card');await page.locator('#import-file').setInputFiles({name:'comic-panels-v70.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'漫画单格扩展参考',selected:['MC014','MC026','MX017','MX027']}))});await page.locator('#open-card-synthesis').click();
 const newComicPrompt=await page.locator('#synthesis-prompt').inputValue();for(const heading of ['漫画格框、用墨与气氛','漫画动势、符号与气泡'])assert(newComicPrompt.includes(heading+'：'));for(const name of ['竖长格全身展示','回忆意象叠画格','灵魂出窍打击格','画外对白入框格'])assert(newComicPrompt.includes(name));assert(!newComicPrompt.includes('这边！'));assert(!newComicPrompt.includes('配饰与道具：'));
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({passed:true,checks:['continuous grid, no category blocks','newest-first and adjacent-category sorting','real additions and re-additions first','sorting preserves collections and prompt edits','automatic reopen/reload state','empty selection/text persistence','per-card isolation','mobile 3-column layout','history export/import','offscreen thumbnails deferred','all subdivisions visible and selectable on desktop/mobile in both browse views','comparison and gallery visible together on desktop/mobile with a list shortcut','adjacent black and nude denier sequences in cards and boards','main camera gallery and prompt groups'],deferred_thumbnails:pending}));
 }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
