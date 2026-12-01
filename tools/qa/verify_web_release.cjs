const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {playwright:{chromium},sharp,browserOptions}=require('./runtime.cjs');
const root=path.resolve(__dirname,'../..'),web=path.resolve(process.env.ATLAS_WEB_ROOT||path.join(root,'dist/web-preview'));
const expectedApp=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8')).version;
const basePath=process.env.ATLAS_WEB_BASE_PATH||'/';assert(basePath.startsWith('/')&&basePath.endsWith('/'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
(async()=>{
 const catalog=JSON.parse(fs.readFileSync(path.join(web,'data/catalog.json'),'utf8'));
 for(const e of catalog.entries)for(const field of ['visual','wearing_visual','fullbody_visual'])if(e[field])assert(fs.existsSync(path.join(web,e[field].image)),e[field].image);
 const server=http.createServer((request,response)=>{try{const parsed=new URL(request.url,'http://localhost'),pathname=decodeURIComponent(parsed.pathname);if(!pathname.startsWith(basePath))throw Error('Outside project path');const relative=pathname.slice(basePath.length)||'index.html',file=path.resolve(web,relative);if(!file.startsWith(web+path.sep)||!fs.statSync(file).isFile())throw Error('Not found');response.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(response)}catch{response.writeHead(404);response.end('Not found')}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port+basePath.slice(0,-1);
 const browser=await chromium.launch({...browserOptions,headless:true});
 try{
 const page=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:900}}),errors=[];page.on('pageerror',error=>errors.push(error.message));const detailRequests=[];page.on('request',request=>{if(request.url().includes('/details-'))detailRequests.push(request.url())});
 await page.goto(base+'/index.html?section=hair_with_accessories');await page.locator('#entry-grid .entry').first().waitFor();
 if(await page.locator('#image-display-select').count()){
  const chooser=page.locator('dialog:has([data-image-style])');
  const examples=chooser.locator('.image-style-example .thumb');
  assert.equal(await examples.count(),2,'Show one example for each style');
  await examples.evaluateAll(tiles=>Promise.all(tiles.map(async tile=>{
   const url=getComputedStyle(tile).backgroundImage.match(/^url\("(.+)"\)$/)?.[1];
   if(!url)throw Error('Style example has no image URL');
   const image=new Image();
   image.src=url;
   await image.decode();
  })));
  const alternateImages=await page.evaluate(()=>[...new Set(Object.values(window.ATLAS_LOCAL_PHOTOREAL.entries)
   .flatMap(variants=>Object.values(variants).map(visual=>visual.image)))]);
  for(const image of alternateImages)assert(fs.existsSync(path.join(web,image)),image);
  await chooser.locator('[data-image-style="drawing"]').click();
  assert.equal(await page.locator('#image-display-select').inputValue(),'drawing');
 }
 assert(await page.locator('script[src*="runtime-"]').count());assert.equal(await page.locator('#atlas-data').textContent(),'');assert.equal(await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/details-')).length),0);
 await page.locator('[data-detail="AH020"]').first().click();await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();
 const report=new URL(await page.locator('#detail-dialog [data-entry-feedback]').getAttribute('href'));assert.equal(report.searchParams.get('entries'),'AH020');assert(report.searchParams.get('details').includes('程序版本：'+expectedApp));assert(report.searchParams.get('details').includes('section=hair_with_accessories'));assert(!report.searchParams.get('details').includes('file:'));const button=page.locator('#detail-dialog [data-image-export="download"]').first();assert((await button.innerText()).includes('预览'));
 const pending=page.waitForEvent('download');await button.click();const download=await pending,bytes=fs.readFileSync(await download.path());const metadata=await sharp(bytes).metadata();assert.equal(metadata.format,'png');assert.equal(metadata.width,256);assert.equal(metadata.height,376);
 await page.locator('#close-dialog').click();const loadedDetails=detailRequests.length;await page.locator('[data-detail="AH017"]').first().click();await page.locator('[data-entry-feedback="AH017"]').waitFor();assert.equal(detailRequests.length,loadedDetails,'Reuse the already loaded domain');await page.locator('#close-dialog').click();const study=catalog.entries.find(e=>e.study_reference&&e.fixed_conditions);
 await page.goto(base+'/index.html?section='+study.category+'&entry='+study.id);await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();assert((await page.locator('#detail-content').innerText()).includes(study.fixed_conditions));
 const output=path.join(root,'.work/qa');fs.mkdirSync(output,{recursive:true});await page.screenshot({path:path.join(output,'web-preview-detail.png')});
 await page.goto(base+'/index.html?view=card');await page.locator('#import-file').setInputFiles({name:'sorting.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({schema:'female-appearance-card/v1',name:'排序检查',notes:'PRIVATE_NOTES_DO_NOT_SEND',selected:['AH020','SO093','AH031']}))});
 const order=()=>page.locator('#selected-grid > .entry').evaluateAll(elements=>elements.map(element=>element.querySelector('[data-detail]').dataset.detail));
 await page.locator('#selected-grid [data-detail="AH020"]').first().click();await page.locator('[data-entry-feedback="AH020"]').waitFor();const privateReport=new URL(await page.locator('[data-entry-feedback="AH020"]').getAttribute('href'));assert(!privateReport.searchParams.get('details').includes('PRIVATE_NOTES_DO_NOT_SEND'));assert(!privateReport.searchParams.get('details').includes('view=card'));assert(!privateReport.searchParams.get('details').includes(new URL(page.url()).searchParams.get('card')));await page.locator('#close-dialog').click();assert.equal(await page.locator('#selected-grid > section').count(),0);assert.deepEqual(await order(),['AH031','SO093','AH020']);await page.locator('#card-entry-sort').click();assert.deepEqual(await order(),['AH031','AH020','SO093']);
 await page.locator('#open-card-synthesis').click();await page.locator('#synthesis-prompt').fill('Keep this custom prompt.');await page.locator('#synthesis-entry-sort').click();assert.equal(await page.locator('#synthesis-prompt').inputValue(),'Keep this custom prompt.');
 await page.locator('#close-card-synthesis').click();await page.goto(base+'/index.html?section=branch_camera_language&entry=ZT004');await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();
 assert((await page.locator('#detail-dialog .sequence-note').innerText()).includes('前景清晰'));
 const cinematicDownload=page.waitForEvent('download');await page.locator('#detail-dialog [data-image-export="download"]').first().click();const cinematicMetadata=await sharp(fs.readFileSync(await (await cinematicDownload).path())).metadata();assert.equal(cinematicMetadata.width,768);assert.equal(cinematicMetadata.height,512);
 await page.locator('#close-dialog').click();await page.goto(base+'/index.html?view=card&card_tab=examples');
 const examples=catalog.combinations.filter(card=>!card.archived);assert.equal(await page.locator('[data-open-system-card]').count(),examples.length);
 await page.locator('[data-example-topic="recommended"]').click();await page.locator('[data-open-system-card]').first().click();assert(await page.locator('#system-example-navigation').isVisible());assert(new URL(page.url()).searchParams.get('example').startsWith('character-'));
 await page.goto(base+'/index.html?section=branch_film_visual_development&entry=FK008');await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();assert((await page.locator('#detail-content').innerText()).includes('画面设计要点'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);
 const frameDownload=page.waitForEvent('download');await page.locator('#detail-dialog [data-image-export="download"]').first().click();const frameMetadata=await sharp(fs.readFileSync(await (await frameDownload).path())).metadata();assert.equal(frameMetadata.width,768);assert.equal(frameMetadata.height,512);
 await page.locator('#close-dialog').click();await page.goto(base+'/index.html?section=branch_game_character_design&entry=GP001');await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();assert((await page.locator('#detail-content').innerText()).includes('正侧背三视'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);
 const gameDownload=page.waitForEvent('download');await page.locator('#detail-dialog [data-image-export="download"]').first().click();const gameMetadata=await sharp(fs.readFileSync(await (await gameDownload).path())).metadata();const gameVisual=catalog.entries.find(entry=>entry.id==='GP001').visual;assert.equal(gameMetadata.width,gameVisual.crop.width);assert.equal(gameMetadata.height,gameVisual.crop.height);
 await page.locator('#close-dialog').click();await page.goto(base+'/index.html?section=comic_panel_effects&dimension='+encodeURIComponent('语气气泡与图像对白')+'&entry=MX027');await page.locator('#detail-dialog').waitFor({state:'visible'});await page.locator('#detail-dialog [data-entry-feedback]').waitFor();assert((await page.locator('#detail-content').innerText()).includes('画外对白入框格'));assert.equal(await page.locator('#detail-dialog .sequence-note').count(),0);
 const comicDownload=page.waitForEvent('download');await page.locator('#detail-dialog [data-image-export="download"]').first().click();const comicMetadata=await sharp(fs.readFileSync(await (await comicDownload).path())).metadata();const comicVisual=catalog.entries.find(entry=>entry.id==='MX027').visual;assert.equal(comicMetadata.width,comicVisual.crop.width);assert.equal(comicMetadata.height,comicVisual.crop.height);
 const deliveredPolicy=await (await fetch(base+'/source/license-policy.json')).json();const deliveredManifest=await (await fetch(base+'/release-manifest.json')).json();assert.equal(deliveredPolicy.code.spdx,'MIT');assert.equal(deliveredManifest.code_license,'MIT');
 const pendingContent=['editorial_content','ai_images','brand_artwork'].some(key=>deliveredPolicy[key].status!=='selected'||!deliveredPolicy[key].license);assert.equal(deliveredManifest.content_license_status,pendingContent?'pending-owner-decision':'selected');if(pendingContent)assert.equal(deliveredManifest.license_status,'partial-code-only');
 for(const key of ['editorial_content','ai_images','brand_artwork'])assert.equal(deliveredManifest.content_licenses[key],deliveredPolicy[key].license);
 const deliveredRights=await(await fetch(base+'/source/rights-review.json')).json();assert(deliveredRights.assets.every(asset=>asset.status==='cleared'));assert(deliveredRights.assets.filter(asset=>asset.kind==='third-party-museum-photo').every(asset=>asset.license==='CC0-1.0'));
 for(const file of ['LICENSE','CONTENT-LICENSE','LICENSE-SCOPE.md','THIRD_PARTY_NOTICES.md','docs/material-rights-audit.md','source/rights-review.json','source/rights-evidence.json','source/rights-provenance.json'])assert.equal((await fetch(base+'/'+file)).status,200,file);
 const qualityFiles=fs.readdirSync(path.join(root,'source/quality-reviews')).filter(name=>name.endsWith('.json')).map(name=>'source/quality-reviews/'+name);
 qualityFiles.push(...fs.readdirSync(path.join(root,'source')).filter(name=>/^material-quality-prompts-.*\.json$/.test(name)).map(name=>'source/'+name));
 qualityFiles.push(...fs.readdirSync(path.join(root,'source')).filter(name=>/^scene-.*\.json$/.test(name)).map(name=>'source/'+name));
 qualityFiles.push(...fs.readdirSync(path.join(root,'source/contributions')).filter(name=>/^scenes-v.*\.json$/.test(name)).map(name=>'source/contributions/'+name));
 const rightsHistory=path.join(root,'source/rights-history');
 if(fs.existsSync(rightsHistory))qualityFiles.push(...fs.readdirSync(rightsHistory).filter(name=>name.endsWith('.json')).map(name=>'source/rights-history/'+name));
 for(const name of fs.readdirSync(path.join(root,'source')).filter(name=>/^scene-plan-v\d+\.json$/.test(name)))qualityFiles.push('prompts/image-prompts-v'+name.match(/v(\d+)/)[1]+'.json');
 for(const file of qualityFiles){const response=await fetch(base+'/'+file);assert.equal(response.status,200,file+' public quality record');assert.deepEqual(await response.json(),JSON.parse(fs.readFileSync(path.join(root,file),'utf8')),file+' review identity')}
 await page.route('**/assets/details-*.js',route=>route.abort());
 await page.goto(base+'/index.html?section=hair_with_accessories&entry=AH020');await page.locator('#detail-dialog [role=alert]').waitFor();
 await page.unroute('**/assets/details-*.js');await page.getByRole('button',{name:'重新加载',exact:true}).click();await page.locator('[data-entry-feedback="AH020"]').waitFor();
 assert((await page.locator('#detail-content').innerText()).includes('角色设计要点'));
 const buildInfo=await(await fetch(base+'/build-info.json')).json();assert.equal(buildInfo.app_version,expectedApp);assert.equal(buildInfo.content_version,catalog.meta.version);assert.equal(deliveredManifest.build.source_commit,buildInfo.source_commit);
 for(const script of ['verify_repository_workflows.cjs','verify_system_examples.cjs','verify_community_tools.cjs','verify_scenes.cjs','verify_i18n.cjs','verify_material_quality.cjs'])await new Promise((resolve,reject)=>{const child=require('node:child_process').spawn(process.execPath,[path.join(__dirname,script)],{env:{...process.env,ATLAS_TEST_URL:base+'/index.html'},stdio:'inherit'});child.on('error',reject);child.on('exit',code=>code===0?resolve():reject(Error(script+' failed with '+code)))});
 assert.deepEqual(errors,[]);console.log(JSON.stringify({passed:true,all_visual_paths:true,external_cached_runtime:true,lazy_domain_details:true,detail_retry:true,entry_feedback:true,preview_png_download:[metadata.width,metadata.height],cinematic_triptych_download:[cinematicMetadata.width,cinematicMetadata.height],single_film_frame_download:[frameMetadata.width,frameMetadata.height],game_concept_download:[gameMetadata.width,gameMetadata.height],new_comic_panel_download:[comicMetadata.width,comicMetadata.height],scoped_license_and_audit_links:true,system_examples:true,study_comparison_preserved:true}));
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
})().catch(error=>{console.error(error);process.exitCode=1});
