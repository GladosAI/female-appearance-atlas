// Decode an origin-clean source so local file pages can export their cropped tiles.
const exportImageCache=new Map(),imageExportTimers=new WeakMap();
function getExportImage(image){
 if(exportImageCache.has(image)){const pending=exportImageCache.get(image);exportImageCache.delete(image);exportImageCache.set(image,pending);return pending}
 const pending=(async()=>{
  let src=image;
  if(location.protocol==='file:'){
   const file=D.image_exports?.[image]||window.ATLAS_LOCAL_PHOTOREAL?.exports?.[image];if(!file)throw Error('缺少离线图片数据，请确认图鉴文件完整。');
   src=await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=file;
    script.onload=()=>{const data=globalThis.__atlasImageData?.[image];if(globalThis.__atlasImageData)delete globalThis.__atlasImageData[image];script.remove();data?resolve(data):reject(Error('离线图片数据读取失败。'))};
    script.onerror=()=>{script.remove();reject(Error('图片读取失败，请确认图鉴文件完整。'))};document.head.append(script);
   });
  }
  const img=new Image();if(location.protocol!=='file:')img.crossOrigin='anonymous';img.src=src;await img.decode();return img;
 })();
 exportImageCache.set(image,pending);pending.catch(()=>{if(exportImageCache.get(image)===pending)exportImageCache.delete(image)});
 while(exportImageCache.size>8)exportImageCache.delete(exportImageCache.keys().next().value);
 return pending;
}
const photorealEntries=window.ATLAS_LOCAL_PHOTOREAL?.entries;
const imageDisplayKey='female-appearance-atlas-local-image-display-v2';
const imageStyles=['photoreal','drawing'];
const imageDisplayLabels={
 zh:{label:'图片风格',title:'选择图片风格',tip:'优先显示所选风格，缺图时显示已有图例。',switchHint:'之后可随时在页面右上角的「图片风格」菜单切换。',photoreal:'写实风格',drawing:'绘画风格'},
 en:{label:'Image style',title:'Choose an image style',tip:'Your preferred style is shown when available.',switchHint:'You can switch anytime using the Image style menu in the upper-right corner.',photoreal:'Photorealistic',drawing:'Illustrated'},
 ja:{label:'画像スタイル',title:'画像スタイルを選択',tip:'選んだスタイルの画像を優先し、ない場合は収録済みの画像を表示します。',switchHint:'ページ右上の「画像スタイル」メニューからいつでも切り替えられます。',photoreal:'写実スタイル',drawing:'イラストスタイル'},
};
let savedImageStyle=null;
let imageDisplayMode=photorealEntries?'photoreal':'drawing';
if(photorealEntries){
 try{
  const saved=localStorage.getItem(imageDisplayKey);
  if(imageStyles.includes(saved)){
   savedImageStyle=saved;
   imageDisplayMode=saved;
  }else if(localStorage.getItem('female-appearance-atlas-local-image-display')==='original'){
   imageDisplayMode='drawing';
  }
 }catch{}
}
function photorealVisual(e,kind='auto'){
 const original=entryVisual(e,kind);
 if(!original)return null;
 if(e.casting_views?.[kind])return original;
 const slot=original===e.fullbody_visual?'fullbody_visual':original===e.wearing_visual?'wearing_visual':'visual';
 const variant=photorealEntries?.[e.id]?.[slot];
 if(variant?.board===original.board)return variant;
 return e.photographic_reference===true&&original===e.visual?original:null;
}
function displayedEntryVisual(e,kind){
 return (imageDisplayMode==='photoreal'?photorealVisual(e,kind):null)||entryVisual(e,kind);
}
function comparisonImage(entry,originalCrop){
 const visual=displayedEntryVisual(entry,'object');
 if(visual?.comparison_crop)return {image:visual.image,crop:visual.comparison_crop};
 return {image:entry.visual.image,crop:originalCrop};
}
function comparisonBackground(image,crop){
 const {x,y,width,height,sheet_width,sheet_height,flip_x,top_left_cut}=crop;
 const left=width===sheet_width?0:x/(sheet_width-width)*100;
 const top=height===sheet_height?0:y/(sheet_height-height)*100;
 let style=`background-image:url('${esc(image)}');background-size:${sheet_width/width*100}% ${sheet_height/height*100}%;background-position:${left}% ${top}%${flip_x?';scale:-1 1':''}`;
 if(top_left_cut){
  const [cutWidth,cutHeight]=top_left_cut;
  const dx=cutWidth/width*100,dy=cutHeight/height*100;
  style+=`;clip-path:polygon(${dx}% 0,100% 0,100% 100%,0 100%,0 ${dy}%,${dx}% ${dy}%)`;
 }
 return style;
}
function displayedBoard(b,items=b.items,preference=imageDisplayMode){
 const original={image:b.image,items,version:'original'};
 if(preference!=='photoreal'||!items.length)return original;

 // A sheet uses one image for all its cells. Fall back to the full original
 // sheet when a photographic version would leave any of its items out.
 let image;
 for(const item of b.items){
  const entry=E.get(item.entry_id);
  const variant=Object.values(photorealEntries?.[item.entry_id]||{}).find(v=>v.board===b.id);
  const native=entry?.photographic_reference===true&&entry.visual?.board===b.id?entry.visual:null;
  if(!variant&&!native)return original;
  image??=(variant||native).image;
 }
 return image?{image,items,version:'photoreal'}:original;
}
function showImageStyleChoice(labels,choose){
 const sample=[E.get('GR001'),...D.entries].find(entry=>
  entry?.visual && photorealEntries[entry.id]?.visual?.board===entry.visual.board);
 const dialog=document.createElement('dialog');
 dialog.id='image-style-dialog';
 dialog.setAttribute('aria-labelledby','image-style-heading');
 dialog.setAttribute('aria-describedby','image-style-tip');
 dialog.setAttribute('data-i18n-skip','');
 const choices=imageStyles.map(style=>{
  const label=labels[style];
  const visual=style==='photoreal'?photorealEntries[sample?.id]?.visual:sample?.visual;
  const image=sample&&visual?thumb(sample,'object',visual,label):'';
  return `<button type="button" class="image-style-choice" data-image-style="${style}" ${style===imageDisplayMode?'autofocus':''}><span class="image-style-example" aria-hidden="true">${image}</span><strong>${label}</strong></button>`;
 }).join('');
 dialog.innerHTML=`<h2 id="image-style-heading">${labels.title}</h2><p id="image-style-tip">${labels.tip}<strong>${labels.switchHint}</strong></p><div class="image-style-choices">${choices}</div>`;
 dialog.addEventListener('click',event=>{
  const button=event.target.closest('button[data-image-style]');
  if(!button)return;
  dialog.close();
  choose(button.dataset.imageStyle);
 });
 // A direct entry link can already have its detail dialog open underneath.
 dialog.addEventListener('cancel',event=>{
  event.preventDefault();
  dialog.close();
 });
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 dialog.querySelectorAll('[data-thumb-image]').forEach(loadThumbnail);
 dialog.showModal();
}
function initImageDisplayPicker(){
 if(!photorealEntries)return;
 const labels=imageDisplayLabels[AtlasI18n.locale]||imageDisplayLabels.zh;
 const picker=document.createElement('label');
 picker.className='theme-picker image-display-picker';
 picker.setAttribute('data-i18n-skip','');
 picker.innerHTML=`<span>${labels.label}</span><select id="image-display-select" aria-label="${labels.label}">${imageStyles.map(style=>`<option value="${style}">${labels[style]}</option>`).join('')}</select>`;
 document.querySelector('.topline-actions').prepend(picker);
 const control=$('image-display-select');
 control.value=imageDisplayMode;
 const choose=style=>{
  if(!imageStyles.includes(style))return;
  imageDisplayMode=control.value=style;
  try{localStorage.setItem(imageDisplayKey,style)}catch{}
  if(view==='terms'||view==='boards'){hideSuggestions();renderTerms()}
  else if(view==='card')renderCard();
  if($('detail-dialog').open&&currentEntryId)showDetailContent(currentEntryId);
 };
 control.addEventListener('change',()=>choose(control.value));
 if(!savedImageStyle)showImageStyleChoice(labels,choose);
}
async function entryImagePNG(e,kind,version){
 const visual=version==='photoreal'?photorealVisual(e,kind):entryVisual(e,kind);if(!visual)throw Error('这个词条没有可导出的图片。');
 const image=await getExportImage(visual.image),r=visual.crop;
 const xScale=r?image.naturalWidth/r.sheet_width:1,yScale=r?image.naturalHeight/r.sheet_height:1;
 const x=r?r.x*xScale:visual.column*image.naturalWidth/visual.columns,y=r?r.y*yScale:visual.row*image.naturalHeight/visual.rows;
 const w=r?r.width*xScale:image.naturalWidth/visual.columns,h=r?r.height*yScale:image.naturalHeight/visual.rows;
 const left=Math.round(x),top=Math.round(y),width=Math.round(x+w)-left,height=Math.round(y+h)-top;
 if(width<=0||height<=0||left<0||top<0||left+width>image.naturalWidth||top+height>image.naturalHeight)throw Error('图片裁切范围无效。');
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 canvas.getContext('2d').drawImage(image,left,top,width,height,0,0,width,height);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('图片导出失败。')),'image/png'));
}
function detailImageActions(e,kind,version){return `<div class="detail-image-actions"><button type="button" class="small-btn" data-image-export="download" data-image-entry="${e.id}" data-image-kind="${kind}" data-export-version="${version}">下载图片</button><button type="button" class="small-btn" data-image-export="copy" data-image-entry="${e.id}" data-image-kind="${kind}" data-export-version="${version}">复制图片</button><span class="image-export-status" role="status" aria-live="polite" hidden></span></div>`}
const detailVersionLabels={
 zh:['图像版本','原图','真人写实','动画风格'],
 en:['Image version','Original','Photorealistic','Animation style'],
 ja:['画像のバージョン','原図','写実版','アニメ風'],
};
const imagePromptLabels={
 zh:{title:'生成提示词',single:'单图提示词',sheet:'整张图页提示词',edit:'修图提示词',loading:'正在读取提示词…',empty:'这张图暂无已保存的生成提示词。',failed:'提示词加载失败，可收起后重新展开。'},
 en:{title:'Generation prompt',single:'Individual image prompt',sheet:'Full sheet prompt',edit:'Editing prompt',loading:'Loading prompt…',empty:'No saved generation prompt is available for this image.',failed:'Could not load the prompt. Close and reopen to retry.'},
 ja:{title:'生成プロンプト',single:'個別画像のプロンプト',sheet:'シート全体のプロンプト',edit:'編集プロンプト',loading:'プロンプトを読み込み中…',empty:'この画像の生成プロンプトは残っていません。',failed:'読み込みに失敗しました。閉じてから開き直してください。'},
};
const imagePromptLoads=new Map();
const imagePromptRequests=new WeakMap();
const imagePromptBoards=new Map(D.boards.map(board=>[board.id,board]));
function loadImagePromptScript(path){
 if(imagePromptLoads.has(path))return imagePromptLoads.get(path);
 const pending=new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=path;
  script.onload=()=>{script.remove();resolve()};
  script.onerror=()=>{script.remove();reject(Error('Image prompt records could not be loaded'))};
  document.head.append(script);
 });
 imagePromptLoads.set(path,pending);
 pending.catch(()=>{if(imagePromptLoads.get(path)===pending)imagePromptLoads.delete(path)});
 return pending;
}
async function imagePromptRecords(entry,visual){
 if(!visual)return [];
 if(visual.image.startsWith('.work/local-photoreal/assets/')||visual.image.startsWith('images/photo-atlas/')){
  const path=window.ATLAS_LOCAL_PHOTOREAL?.generationPrompts;
  if(!path)return [];
  await loadImagePromptScript(path);
  const local=globalThis.__atlasLocalImagePrompts;
  const ids=local?.images[visual.image]?.[entry.id]||[];
  return ids.map(id=>local.records[id]);
 }
 const board=imagePromptBoards.get(visual.board);
 if(!board)return [];
 let record=board;
 const web=window.ATLAS_WEB;
 if(web){
  const first=E.get(board.items[0]?.entry_id);
  const domain=web.detailDomains[first?.category]||'other';
  const path=web.imagePromptChunks?.[domain];
  if(!path)return [];
  await loadImagePromptScript(path);
  record=globalThis.__atlasImagePrompts?.[domain]?.[board.id]||{};
 }
 const text=record.original_generation_prompt||record.prompt;
 const records=text?[[board.columns*board.rows===1?'single':'sheet',text]]:[];
 if(record.edit_prompt){
  const ids=new Set(record.edit_prompt.match(/\b[A-Z][A-Z0-9_]*\d{3,}\b/g)||[]);
  const affected=board.items.filter(item=>ids.has(item.entry_id)||ids.has(item.label));
  if(!affected.length||affected.some(item=>item.entry_id===entry.id))
   records.push(['edit',record.edit_prompt]);
 }
 for(const edit of record.edit_history||[]){
  if(edit.image===board.image&&edit.affected_entries?.includes(entry.id)&&edit.prompt&&edit.prompt!==record.edit_prompt)
   records.push(['edit',edit.prompt]);
 }
 return records;
}
function imagePromptDisclosure(){
 const labels=imagePromptLabels[AtlasI18n.locale]||imagePromptLabels.zh;
 return `<details data-image-generation class="image-generation" data-i18n-skip><summary>${labels.title}</summary><div class="image-generation-content" aria-live="polite"></div></details>`;
}
async function refreshImagePrompt(disclosure){
 if(!disclosure?.open)return;
 const figure=disclosure.closest('.detail-image-item')||disclosure.closest('.detail-image')?.querySelector('.detail-image-item');
 if(!figure)return;
 const entry=E.get(figure.dataset.visualEntry);
 const kind=figure.dataset.visualKind;
 const version=figure.querySelector('[data-image-export]').dataset.exportVersion;
 if(disclosure.dataset.promptVersion===version)return;
 const visual=version==='photoreal'?photorealVisual(entry,kind):entryVisual(entry,kind);
 const content=disclosure.querySelector('.image-generation-content');
 const labels=imagePromptLabels[AtlasI18n.locale]||imagePromptLabels.zh;
 const request={};
 imagePromptRequests.set(disclosure,request);
 content.textContent=labels.loading;
 try{
  const records=await imagePromptRecords(entry,visual);
  if(!disclosure.isConnected||imagePromptRequests.get(disclosure)!==request)return;
  const scope=entry.category==='female_head_appearance'&&records.some(([kind])=>kind==='sheet')
   ? `<p class="image-generation-scope">${esc(uiFormat('原始提示词用于整张图页。当前头像对应第 {row} 行第 {column} 列。',{row:visual.row+1,column:visual.column+1}))}</p>`:'';
  content.innerHTML=records.length?scope+records.map(([kind,text])=>
   `<div class="image-generation-kind">${labels[kind]}</div><pre>${esc(text)}</pre>`).join(''):esc(labels.empty);
  disclosure.dataset.promptVersion=version;
 }catch{
  if(disclosure.isConnected&&imagePromptRequests.get(disclosure)===request)content.textContent=labels.failed;
 }
}
document.addEventListener('toggle',event=>{
 if(event.target.matches?.('details[data-image-generation]'))refreshImagePrompt(event.target);
},true);
function detailImageFigure(e,kind,label='',includePrompt=true){
 const original=entryVisual(e,kind),variant=photorealVisual(e,kind);
 const hasAlternate=Boolean(variant&&variant!==original);
 const labels=detailVersionLabels[AtlasI18n.locale]||detailVersionLabels.zh;
 const photo=hasAlternate&&imageDisplayMode==='photoreal';
 const version=photo?'photoreal':'original';
 const animated=original?.presentation==='animation';
 const originalLabel=labels[animated?3:1];
 const toggle=hasAlternate?`<div class="detail-image-version" role="group" aria-label="${labels[0]}" data-i18n-skip><button type="button" aria-pressed="${!photo}" data-image-version="original">${originalLabel}</button><button type="button" aria-pressed="${photo}" data-image-version="photoreal">${labels[2]}</button></div>`:'';
 const image=thumb(e,kind,photo?variant:original,photo?labels[2]:animated?originalLabel:label);
 const art=hasAlternate?`<div class="detail-image-tile">${image}</div>`:image;
 const zoom=isCostumePlate(e)&&original?`<button type="button" class="image-button costume-plate-zoom" data-board="${esc(original.board)}" aria-label="${esc(uiFormat('放大{name}',{name:entryName(e)}))}">${art}</button>`:art;
 return `<figure class="detail-image-item" data-visual-entry="${e.id}" data-visual-kind="${kind}">${label?`<figcaption>${esc(label)}</figcaption>`:''}${toggle}${zoom}${detailImageActions(e,kind,version)}${includePrompt?imagePromptDisclosure():''}</figure>`;
}
function switchDetailImageVersion(button){
 if(button.getAttribute('aria-pressed')==='true')return;
 const figure=button.closest('.detail-image-item'),entry=E.get(figure.dataset.visualEntry);
 if(!entry)return;
 const kind=figure.dataset.visualKind,version=button.dataset.imageVersion;
 const visual=version==='photoreal'?photorealVisual(entry,kind):entryVisual(entry,kind);
 if(!visual)return;
 const labels=detailVersionLabels[AtlasI18n.locale]||detailVersionLabels.zh;
 figure.querySelector('.detail-image-tile').innerHTML=thumb(entry,kind,visual,labels[version==='photoreal'?2:visual.presentation==='animation'?3:1]);
 for(const control of figure.querySelectorAll('[data-image-version]'))control.setAttribute('aria-pressed',String(control===button));
 for(const action of figure.querySelectorAll('[data-image-export]'))action.dataset.exportVersion=version;
 showImageExportStatus(figure.querySelector('.image-export-status'),'');
 const disclosure=figure.querySelector('[data-image-generation]');
 delete disclosure.dataset.promptVersion;
 refreshImagePrompt(disclosure);
}
function showImageExportStatus(status,message,success=false){
 if(!status?.isConnected)return;clearTimeout(imageExportTimers.get(status));status.textContent=message;status.hidden=!message;
 if(success)imageExportTimers.set(status,setTimeout(()=>{status.textContent='';status.hidden=true},2500));
}
async function exportDetailImage(button){
 const e=E.get(button.dataset.imageEntry),kind=button.dataset.imageKind,version=button.dataset.exportVersion;if(!e||button.disabled)return;
 const status=button.closest('.detail-image-item')?.querySelector('.image-export-status');button.disabled=true;
 showImageExportStatus(status,'正在准备图片…');
 try{
  if(button.dataset.imageExport==='copy'){
   if(!navigator.clipboard?.write||typeof ClipboardItem==='undefined')throw Error('当前浏览器不支持复制图片，请使用下载图片。');
   // Pass the PNG promise immediately to preserve the user gesture during decoding.
   await navigator.clipboard.write([new ClipboardItem({'image/png':entryImagePNG(e,kind,version)})]);
   showImageExportStatus(status,'图片已复制',true);
  }else{
   const blob=await entryImagePNG(e,kind,version),url=URL.createObjectURL(blob),a=document.createElement('a');
   const clothing=isClothingWearingReference(e);
   const suffix=(e.casting_views?castingImageLabels:{fullbody:'全身',object:e.fullbody_visual?'近景':e.wearing_visual?(clothing?'结构':'物件'):'',wearing:clothing?'上身':'佩戴'})[kind]||'';
   a.href=url;a.download=(e.id+'-'+e.name+(suffix?'-'+suffix:'')+(version==='photoreal'?'-真人写实':'')).replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')+'.png';
   (button.closest('dialog')||document.body).append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
   showImageExportStatus(status,'下载已开始',true);
  }
 }catch(error){showImageExportStatus(status,error?.name==='NotAllowedError'?'复制失败，请允许剪贴板权限，或使用下载图片。':error.message||'图片操作失败，请重试。')}
 finally{button.disabled=false}
}
document.addEventListener('click',ev=>{
 const version=ev.target.closest('button[data-image-version]');
 if(version){switchDetailImageVersion(version);return}
 const button=ev.target.closest('button[data-image-export]');
 if(button)exportDetailImage(button);
});
