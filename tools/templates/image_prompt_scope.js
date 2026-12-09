// Build a single reusable image prompt from a recorded sheet and the current visual.
const imagePromptScope = (() => {
 const id='[A-Z][A-Z0-9_]*\\d{2,}[FP]?';
 const indexed='(?:(?:cell|panel|quadrant|tile)\\s*#?\\d+[.,:：\\s-]*|row\\s*\\d+\\s*[,/ ]+\\s*col(?:umn)?\\.?\\s*\\d+[.,:：\\s-]*|R\\d+\\s*C\\d+[.,:：\\s-]*|\\d+[.)]\\s+)?';
 const rowHeading='(?:row\\s*\\d+\\s*\\([^\\n)]*\\)\\s*[:：]\\s*)?';
 const idHeading=new RegExp('(?:^|[\\n;|]|\\b(?:in )?row[- ]major order[^\\n:：]*[:：])\\s*'+rowHeading+indexed+'(?:(?:exact )?(?:label|ID)\\s*[:：]?\\s*)?["“‘\'(\\[]?('+id+')["”’\')\\]]?(?![\\w-])\\s*(?:[:：–—-]\\s*|[ \\t]+|(?=\\S))','gim');
 const positionHeading=/(?:^|[\n;|:：]|\.\s+)\s*(?:case\s*\d+\s*\(\s*)?((?:top|upper|bottom|lower|middle)[ -]+(?:left|right|cent(?:er|re)|middle)|left|right|cent(?:er|re)|middle)(?:[ \t]+(?:figure|panel|cell|quadrant))?\s*\)?\s*(?:(?:\(?([A-Z][A-Z0-9_]*\d{2,}[FP]?)\)?\s*)?[:：–—]\s*|\(?([A-Z][A-Z0-9_]*\d{2,}[FP]?)\)?\s+|(?=[a-z0-9]))/gim;
 const castingHeading=/^(ACTOR|MAIN|FRONT|THREE_QUARTER|PERFORMANCE):[ \t]*/gm;
 const numberedHeadings=[/\[(\d+)\]\s+/g,/\((\d+)\)\s+(?=[A-Z][a-z])/g,/(?:^|[.!?]\s+|\n)(\d+)\s+(?=[A-Z]{2})/gm];
 const castingViews={object:'MAIN',auto:'MAIN',front:'FRONT','three-quarter':'THREE_QUARTER',performance:'PERFORMANCE'};
 const archiveLayout=/(?:contact[- ]sheet|row[- ]major|\bgrid(?:lines?)?\b|\b(?:columns|rows|gutters|midlines|midpoints)\b|\b(?:central|panel|cell|quadrant|vertical|horizontal)\s+(?:labels?|boundaries|separators|dividers)\b|\b(?:per|each|every|other|across|remaining|adjacent)\s+(?:[a-z-]+\s+)?(?:cells?|panels?|quadrants?|tiles?)\b|\b(?:exact|literal|small)\s+(?:short\s+)?(?:IDs?|identifier|code|labels?)\b|\b(?:both|all\s+(?:two|three|four|six|eight|\d+)|exactly\s+(?:two|three|four|six|eight|\d+)|(?:two|three|four|six|eight|\d+)\s+(?:equal|separate|independent))\s+(?:[\w-]+\s+){0,3}(?:panels?|tiles?|cells?|quadrants?|photographs?|comparison figures|pictures)\b|(?:多格|图鉴网格|格子编号|按行排列|逐格|每格|整页))/i;
 const groupDirections=/(?:\b(?:all|same|entire|every|each)\b[^.!?]{0,30}\b(?:examples|tiles|cells|panels|photos|figures|portraits|squares)\b|\b(?:the|all)\s+(?:two|three|four|six|eight|\d+)\b|\b(?:two|three|four|six|eight|\d+)\s+(?:[a-z-]+\s+){0,2}(?:women|subjects|separate figures|photos)\b|\b(?:layout instructions|separated cells|overall canvas|comparison figures|sequence of proportions|gradual decrease|when compared|in reading order)\b)/i;
 const outerDirections=/(?:^(?:(?:cells?|panels?) read|make this a clear gradual (?:decrease|increase)|(?:two|three|four|six|eight|\d+)\s+comparison figures)|\b(?:no overlapping cells|by grid position|corresponding clean square|panel insets|(?:each|every) square|dividing lines|exact cell ID|vertical separator exactly|(?:within|into) another quadrant|as requested within that quadrant)\b)/i;
 const sourceDependency=/(?:\b(?:supplied|attached|prior|existing|(?:the|this) (?:reference|original))\b[\w -]{0,30}\b(?:sheet|page|image|crop|plate)\b|\bimage \d+\b|\b(?:the reference|input) (?:for|in|is)\b|\b(?:corresponding|separate|adjacent) (?:source|example|variant)\b)/i;
 const boilerplate=/^(?:use case:|asset(?: type)?:|primary request:|(?:final )?layout(?: priority)?:|specific ordered cells:|order left to right|in exact reading order|from left to right|redraw all|edit the (?:exact|supplied)|keep identical characters across|purpose is to compare|reference (?:sheet|atlas)|do not copy the prior|(?:同一图页的)?三格对照的[左中右]幅[.。．]?$)/i;
 const trailingLayout=/(?:^|\n)\s*(?:layout priority|final layout|final check|critical constraints|general constraints):/i;
 const linkedPositions=/^(?:(?:upper|lower|top|bottom|middle)[ -]+(?:left|right|centre|center|middle)|left|middle|right|centre|center)\s+(?=(?:naturalistic|neutral|cinematic|straight|eye.level|gentle|warm|soft|profile))/i;

 function scan(text,pattern){
  return [...text.matchAll(pattern)].map(match=>({
   start:match.index,end:match.index+match[0].length,heading:match[1],code:match[2]||match[3],
  }));
 }
 function bodyOf(text,markers,index){
  return text.slice(markers[index].end,markers[index+1]?.start??text.length)
   .split(trailingLayout,1)[0].replace(/\brow\s*\d+\s*:\s*$/i,'').replace(/[;|,\s]+$/,'').trim();
 }
 function positionKey(heading){
  const words=heading.toLowerCase().replace(/upper/g,'top').replace(/lower/g,'bottom').replace(/centre/g,'center').split(/[ -]+/);
  return words.length===1&&words[0]==='middle'?'center':words.length===2?words[0]+' '+words[1].replace('middle','center'):words[0];
 }
 function positionFor(visual){
  const horizontal={1:[''],2:['left','right'],3:['left','center','right']}[visual.columns];
  const vertical={1:[''],2:['top','bottom'],3:['top','middle','bottom']}[visual.rows];
  if(!horizontal||!vertical)return [];
  const positions=vertical.flatMap(row=>horizontal.map(col=>[row,col].filter(Boolean).join(' ')));
  return [positions,positions[visual.row*visual.columns+visual.column]];
 }
 function selectCell(text,position,targets){
  const [examples,cameraViews]=text.split(/^Required camera views:\s*/im);
  const labeled=scan(examples,idHeading).map(marker=>({...marker,code:marker.heading}));
  const positions=scan(text,positionHeading).filter(marker=>marker.code||
   /[:：–—]\s*$/.test(text.slice(marker.start,marker.end))||/[ -]/.test(marker.heading));
  for(const markers of [labeled,positions]){
   const matches=markers.map((marker,index)=>targets.has(marker.code?.toUpperCase())?index:-1).filter(index=>index>=0);
   if(matches.length===1){
    const primary=markers===labeled?examples:text;
    const view=cameraViews?.split(/[;\n]/).map(value=>value.trim())
     .find(value=>targets.has(value.split(/\s+/,1)[0].toUpperCase()));
    const angle=view?.replace(/^\S+\s+/,'').trim();
    return {shared:primary.slice(0,markers[0].start),
     body:[bodyOf(primary,markers,matches[0]),angle&&'Camera angle: '+angle+'.'].filter(Boolean).join('\n')};
   }
  }
  if(position){
   const [expected,target]=positionFor(position);
   const keys=positions.map(marker=>positionKey(marker.heading));
   if(target&&expected.length===keys.length&&expected.every(key=>keys.includes(key))){
    return {shared:text.slice(0,positions[0].start),body:bodyOf(text,positions,keys.indexOf(target))};
   }
   const size=position.columns*position.rows;
   const index=position.row*position.columns+position.column;
   for(const pattern of numberedHeadings){
    const markers=scan(text,pattern);
    if(size>1&&markers.length===size&&markers.every((marker,offset)=>Number(marker.heading)===offset+1)){
     return {shared:text.slice(0,markers[0].start),body:bodyOf(text,markers,index)};
    }
   }
   const ordered=/\b(?:in (?:exact )?(?:reading order|order)|in exact (?:cell|panel) order)\s*:\s*/i.exec(text);
   if(ordered){
    const lastPart=text.slice(ordered.index+ordered[0].length);
    const [list]=pieces(lastPart);
    const items=list?.split(/;\s+/)||[];
    if(items.length===position.columns*position.rows&&items.length>1){
     return {shared:text.slice(0,ordered.index),body:items[position.row*position.columns+position.column]};
    }
   }
  }
  return null;
 }
 function pieces(text){
  return text.replace(/\\n/g,'\n').split(/\n+|(?<=[.!?])\s+|(?<=[。！？])/u)
   .map(part=>part.trim()).filter(Boolean);
 }
 function isolatedText(text,knownIds,shared=false){
  return pieces(text).map(part=>part
   .replace(/^in (?:each|every) (?:cell|panel|quadrant)[,:]?\s*/i,'Show ')
   .replace(/^(?:every|each) (?:big )?(?:cell|panel|quadrant) (?:contains|has|shows|features)\s*/i,'Show ')
   .replace(/^(?:all (?:two|three|four|six|eight|\d+)|everyone) wear\b/i,'The subject wears')
   .replace(/\b(?:in|inside|within) (?:(?:each|its(?: own)?|the) )?(?:big )?(?:cell|panel|quadrant)\b/gi,'in frame')
   .replace(/\bper (?:cell|panel|quadrant)\s*(?:,\s*same (?:adult )?(?:character|subject|woman) in all (?:two|three|four|six|eight),?\s*)?/gi,', ')
   .replace(/\bextremely legible separated cells,\s*/gi,'')
   .replace(/\s+for all so silhouettes can be compared\b/gi,'')
   .replace(/\b(?:within|in) every story\b/gi,'throughout the sequence')
   .replace(/\bwithin their own (?:cells|panels)\b/gi,'in frame')
   .replace(/\breference page\b/gi,'reference image')
   .replace(/^a reference sheet of camera photographs\b/i,'Create a reference photograph')
   .replace(/,\s*mirrored direction of panel \d+\b/gi,'')
   .replace(/^all primary subjects in every cell are women, female adult models\b/i,'Use an adult female model')
   .replace(/^no captions other than IDs\b/i,'No captions or IDs')
   .replace(/\b(?:rightmost|leftmost|middle) figure\b/gi,'figure')
   .replace(/\bin the corresponding clean square\b/gi,'in frame')
   .replace(/\bfor \d+(?:\s*to\s*\d+)? percent of each square\b/gi,'for a little headroom')
   .replace(/,\s*,/g,',')
   .replace(/,\s*(?:same pose and wardrobe|at consistent scale across all (?:images|examples))(?=[.!?]|$)/i,'')
   .replace(linkedPositions,'')
   .trim())
   .filter(part=>part&&!boilerplate.test(part)&&!archiveLayout.test(part)&&!outerDirections.test(part)&&!sourceDependency.test(part)&&
    ![...part.matchAll(/\b[A-Z][A-Z0-9_]*\d{2,}[FP]?\b/g)].some(match=>knownIds.has(match[0]))&&
    !(shared&&(groupDirections.test(part)||/^(?:two|three|four|six|eight|\d+)\s+|\b(?:compare|comparison of|differences among|several different examples|use a variety of)\b/i.test(part))))
   .join(' ');
 }
 function casting(text,kind){
  const markers=scan(text,castingHeading);
  const actor=markers.findIndex(marker=>marker.heading==='ACTOR');
  const view=markers.findIndex(marker=>marker.heading===castingViews[kind]);
  if(actor<0||view<0)return null;
  const description=bodyOf(text,markers,actor);
  const viewBrief=bodyOf(text,markers,view).replace(/^(?:upper|lower|top|bottom)[ -]+(?:left|right)[\s,.:–—-]*/i,'');
  return {shared:text.slice(0,markers[0].start),body:description+'\n\n'+viewBrief};
 }
 function make(records, options){
  const {entry,visual,board,kind,alternate,description,intro,fallback}=options;
  const ids=new Set(board.items.flatMap(item=>[item.entry_id,item.label]).filter(Boolean));
  const viewCode=entry.id+(kind==='fullbody'?'F':'P');
  const targets=new Set([entry.id,viewCode,...(!alternate?[visual.label]:[])].filter(Boolean).map(String));
  const base=records.find(([type])=>type!=='edit');
  const singleCell=board.columns===1&&board.rows===1;
  const isOriginalSingle=!alternate&&singleCell;
  // A true one-cell board may itself be a storyboard or a comparison plate.
  const explicitCellList=base&&/\b(?:row[- ]major order|specific ordered cells)\b/i.test(base[1]);
  const preserve=base&&!explicitCellList&&!sourceDependency.test(base[1])&&
   (isOriginalSingle||base[0]==='single'&&!/contact[- ]sheet/i.test(base[1]));
  if(preserve&&records.length===1)return {text:base[1],label:'single'};

  let content='', shared='';
  if(base){
   const original=base[1].replace(/\\n/g,'\n');
   const selected=entry.casting_views?casting(original,kind):selectCell(original,alternate?null:visual,targets);
   if(selected){
    content=isolatedText(selected.body,ids);
    shared=isolatedText(selected.shared,ids,true);
   }else if(preserve){
    content=base[1];
   }else{
    // Without a reliable cell boundary, don't reuse any unscoped description.
    shared=pieces(original).filter(part=>/^(?:style|art direction|lighting|background):/i.test(part))
     .map(part=>isolatedText(part,ids,true)).filter(Boolean).join(' ');
   }
  }
  const edits=records.filter(([type])=>type==='edit').map(([,text])=>{
   const selected=selectCell(text.replace(/\\n/g,'\n'),null,targets);
   if(selected)return isolatedText(selected.body,ids);
   const targetEdits=[...text.matchAll(/\bchange only (?:cell\s+)?([a-z][a-z0-9_]*\d{2,}[fp]?)(?:\s*\([^)]*\)|,\s*[^:!.?]{1,60})?\s*[:：]\s*/gi)];
   const edit=targetEdits[0];
   if(targetEdits.length===1&&targets.has(edit[1].toUpperCase()))
    return isolatedText(text.slice(edit.index+edit[0].length).replace(/^its\b/i,'The example’s'),ids);
   if(isOriginalSingle&&!archiveLayout.test(text)&&!sourceDependency.test(text))return text;
   return '';
  }).filter(Boolean);
  const context=content?(shared||fallback):[shared,fallback].filter(Boolean).join(' ');
  return {text:[intro,content||description,context,...new Set(edits)].filter(Boolean).join('\n\n'),
   label:content?'prepared':'reconstructed'};
 }
 return {make};
})();
