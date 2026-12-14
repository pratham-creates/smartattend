import { TYPES,SHOW,RANGES,newEditor,snapshot,SIZES,dateText,QUOTES } from './data.js';
import { PALETTES,ACCENTS,TYPOS,BACKGROUNDS,paintCard,cardTheme } from './art.js';
const svg=(body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const icons={close:svg('<path d="m6 6 12 12M18 6 6 18"/>'),save:svg('<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>'),share:svg('<path d="M12 15V4m-4 4 4-4 4 4m-10 4v7h12v-7"/>'),story:`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><defs><linearGradient id="ajIg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#FEDA75"/><stop offset=".35" stop-color="#FA7E1E"/><stop offset=".62" stop-color="#D62976"/><stop offset=".85" stop-color="#962FBF"/><stop offset="1" stop-color="#4F5BD5"/></linearGradient></defs><g stroke="url(#ajIg)" stroke-width="1.9" stroke-linecap="round"><rect x="3.1" y="3.1" width="17.8" height="17.8" rx="5.2"/><circle cx="12" cy="12" r="4.1"/></g><circle cx="17.3" cy="6.8" r="1.15" fill="url(#ajIg)"/></svg>`};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={colorful:'Colorful',mono:'Mono',duo:'Duo'};
const sizes={story:['Story','9:16',12,21],post:['Portrait','4:5',15,19],square:['Square','1:1',17,17]};
const encode=(canvas)=>new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('PNG unavailable')),'image/png'));
const fineMotion=()=>!matchMedia('(prefers-reduced-motion: reduce)').matches;
function requestDownload(blob,file){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=file;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000);}
function labeledSelect(label,key,opts,current){return `<label class="aj-field"><span>${label}</span><select data-field="${key}">${opts.map(([id,v])=>`<option value="${id}" ${id===current?'selected':''}>${v}</option>`).join('')}</select></label>`;}
const texts={name:'Add your name (optional)',college:'College (optional)',course:'Course (optional)',academicYear:'Academic year (optional)'};
function input(key,label,value){return `<label class="aj-field aj-text-field"><span>${label}</span><input type="text" maxlength="56" data-field="${key}" placeholder="${texts[key]}" value="${esc(value)}"></label>`;}
function date(key,label,value,today){return `<label class="aj-field"><span>${label}</span><input type="date" data-field="${key}" value="${esc(value)}" max="${esc(today)}" required></label>`;}
function artSize(n,w,h){return svg(`<rect x="${(24-w)/2}" y="${(24-h)/2}" width="${w}" height="${h}" rx="2"/>`);}
const readyFonts=()=>Promise.allSettled(['380 100px "SA DM Sans"','660 25px "SA DM Sans"','450 100px "SA Fraunces"','520 100px "SA Space Grotesk"','300 100px "SA Manrope"'].map(f=>document.fonts.load(f)));

// Editor is deliberately self-contained: no storage writes, no API, no global style changes.
export function openJourney({state,subjects,today}){
 const settings=newEditor(today), previous=document.activeElement;
 const paletteByCard=Object.fromEntries(TYPES.map(([id])=>[id,settings.theme]));
 const dlg=document.createElement('dialog');dlg.className='aj-editor';dlg.setAttribute('aria-label','Share Your Journey');
 dlg.innerHTML=`<div class="aj-top"><button data-command="close" class="aj-close" aria-label="Close">${icons.close}</button><h2>Share Your Journey</h2></div>
 <div class="aj-body"><div class="aj-stage"><div class="aj-carousel" aria-label="Card templates" tabindex="0">${TYPES.map(([id,name],i)=>`<button type="button" data-card="${id}" class="aj-slide" aria-label="${name}" aria-current="${i===0?'true':'false'}"><span class="aj-frame"><canvas data-type="${id}" aria-label="${name} preview" role="img"></canvas></span><span class="aj-slide-name">${name}</span></button>`).join('')}</div>
 <div class="aj-current" aria-live="polite">Journey</div><div class="aj-dots" aria-hidden="true">${TYPES.map(([id],i)=>`<span data-dot="${id}" data-active="${i===0}"></span>`).join('')}</div></div>
 <div class="aj-scroll"><div class="aj-controls">
 <section class="aj-group" aria-label="Style"><h3>Style</h3><div class="aj-tiles">${Object.entries(names).map(([id,label])=>`<button type="button" data-style="${id}" aria-pressed="${id==='colorful'}"><span class="aj-aa">Aa</span>${label}</button>`).join('')}</div>
 <div class="aj-swatches" role="group" aria-label="Card palette">${Object.entries(PALETTES).map(([id,[name,,,,a]])=>`<button data-theme="${id}" aria-label="${name}" title="${name}" style="--swatch:${a}" aria-pressed="${id==='lavender'}"><i></i></button>`).join('')}</div><p class="aj-hint aj-palette-note" hidden>Mono converts the palette to neutral greys.</p></section>
 <section class="aj-group aj-accent-group" aria-label="Accent colour"><h3>Accent colour</h3>
 <div class="aj-accents" role="group" aria-label="Accent presets">${ACCENTS.map(([id,name,hex])=>`<button data-accent="${hex}" aria-label="${name}" title="${name}" style="--swatch:${hex}" aria-pressed="false"><i></i><span>${name}</span></button>`).join('')}</div>
 <label class="aj-field aj-colour"><span>Custom accent</span><input type="color" data-accent-input value="${settings.accent}" aria-label="Custom accent colour"><output data-accent-value>${settings.accent.toUpperCase()}</output></label>
 <p class="aj-hint">Builds a coordinated palette from one colour: background, borders, highlights and text.</p></section>
 <section class="aj-group" aria-label="Typography"><h3>Typography</h3><div class="aj-tiles aj-typos">${TYPOS.map(([id,name])=>`<button data-typo="${id}" aria-pressed="${id===settings.typo}"><span class="aj-aa aj-aa-${id}">Aa</span>${name}</button>`).join('')}</div></section>
 <section class="aj-group" aria-label="Background"><h3>Background</h3><div class="aj-tiles aj-bgs">${BACKGROUNDS.map(([id,name])=>`<button data-bg="${id}" aria-pressed="${id===settings.bg}"><span class="aj-bg-swatch" data-bg-swatch="${id}"></span>${name}</button>`).join('')}</div></section>
 <section class="aj-group" aria-label="Size"><h3>Size</h3><div class="aj-tiles aj-sizes">${Object.entries(sizes).map(([id,[n,r,w,h]])=>`<button data-size="${id}" aria-pressed="${id==='post'}">${artSize(n,w,h)}<span>${n}<small>${r}</small></span></button>`).join('')}</div></section>
 <section class="aj-group" aria-label="This card"><h3>This card</h3><div class="aj-config" data-config></div></section>
 <section class="aj-group" aria-label="Your name"><h3>Your name</h3><div class="aj-config">${input('name','Name','')}</div><p class="aj-hint">Hidden unless Student details is on for this card.</p></section>
 <section class="aj-group" aria-label="Show on this card"><h3>Show on this card</h3><div class="aj-config" data-visibility></div><p class="aj-hint">Nothing leaves this device unless you share it.</p></section>
 </div></div></div>
 <div class="aj-actions"><div class="aj-feedback" role="status"></div><div class="aj-pills"><button data-command="save" data-ph-event="card_save" disabled>${icons.save} Save</button><button data-command="share" data-ph-event="card_share" disabled>${icons.share} Share</button><button data-command="story" data-ph-event="card_story" disabled>${icons.story} Story</button></div></div>`;
 const car=dlg.querySelector('.aj-carousel'), slides=[...car.children], status=dlg.querySelector('.aj-feedback'), buttons=[...dlg.querySelectorAll('.aj-pills button')];
 let pageTimer, stamp=0, waiting=0, exportState=null, fontReady=false;
 const conf=()=>settings.cards[settings.type];
 const limits=text=>text.trim().slice(0,56);
 function config(){const p=conf(), type=settings.type, leads=TYPES.find(x=>x[0]===type)[2];
  let s=labeledSelect('Main Number','lead',leads,p.lead);
  if(type==='chart')s+=`<div class="aj-field"><span>Chart</span><div class="aj-segment" role="group" aria-label="Chart mode"><button data-trend="daily" aria-pressed="${p.trend==='daily'}">Daily</button><button data-trend="total" aria-pressed="${p.trend==='total'}">Total</button></div></div>`;
  if(type==='chart'||type==='weekly'){s+=labeledSelect('Range','range',RANGES,p.range);if(p.range==='custom')s+=date('start','Starting On',p.start,p.until);s+=date('until','Ending On',p.until,today);}
  else s+=date('until','Progress Up To',p.until,today);
  if(type==='year')s+='<p class="aj-hint aj-profile-note">The 12-month view includes records from all semesters on this device.</p>';
  if(type==='words')s+=`<div class="aj-field"><span>Words</span><button class="aj-chip" data-command="next">Next <span aria-hidden="true">↻</span></button></div><label class="aj-field"><span>Custom message</span><input type="checkbox" data-field="customOn" ${p.customOn?'checked':''}></label>${p.customOn?`<label class="aj-custom"><span class="aj-visually-hidden">Write a message</span><textarea maxlength="130" placeholder="Write a short message" data-field="custom">${esc(p.custom)}</textarea></label>`:''}`;
  if(type==='identity')s+=`<p class="aj-hint aj-profile-note">Profile fields only appear when Student details is on.</p>${input('college','College',settings.college)}${input('course','Course',settings.course)}${input('academicYear','Academic year',settings.academicYear)}`;
  dlg.querySelector('[data-config]').innerHTML=s;
  dlg.querySelector('[data-visibility]').innerHTML=SHOW.map(([key,name])=>`<label class="aj-field aj-switch"><span>${name}</span><input type="checkbox" role="switch" data-show="${key}" ${p.show[key]?'checked':''}></label>`).join('');
 }
 function themeTiles(){for(const b of dlg.querySelectorAll('[data-style]')){const t=cardTheme(b.dataset.style,settings.theme);b.style.setProperty('--tile-paper',t.paper);b.style.setProperty('--tile-ink',t.ink);b.style.setProperty('--tile-surface',b.dataset.style==='duo'?t.block:t.detail);b.setAttribute('aria-pressed',String(b.dataset.style===settings.style));}
  for(const b of dlg.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',String(b.dataset.theme===settings.theme));
  const custom=settings.theme&&typeof settings.theme==='object';
  for(const b of dlg.querySelectorAll('[data-accent]'))b.setAttribute('aria-pressed',String(custom&&b.dataset.accent.toLowerCase()===String(settings.accent).toLowerCase()));
  for(const b of dlg.querySelectorAll('[data-typo]'))b.setAttribute('aria-pressed',String(b.dataset.typo===settings.typo));
  for(const b of dlg.querySelectorAll('[data-bg]'))b.setAttribute('aria-pressed',String(b.dataset.bg===settings.bg));
  const note=dlg.querySelector('.aj-colour output');if(note&&custom)note.textContent=String(settings.accent).toUpperCase();
  for(const b of dlg.querySelectorAll('[data-size]'))b.setAttribute('aria-pressed',String(b.dataset.size===settings.size));dlg.querySelector('.aj-palette-note').hidden=settings.style!=='mono';const ag=dlg.querySelector('.aj-accent-group');if(ag)ag.hidden=settings.style==='mono';}
 function checkButtons(ok){buttons.forEach(b=>b.disabled=!ok);}
 function render(){if(!fontReady||!dlg.isConnected)return;
   const version=++stamp;exportState=null;checkButtons(false);
   const mode=settings.size,H=SIZES[mode];dlg.style.setProperty('--aj-ratio',String(1080/H));
   const active=TYPES.findIndex(x=>x[0]===settings.type);let canvas, d;
   slides.forEach((slide,i)=>{const node=slide.querySelector('.aj-frame')||slide;let cv=node.tagName==='CANVAS'?node:node.querySelector('canvas');if(!cv){console.error('SmartAttend share: slide has no canvas',slide.dataset.card);return;}cv.dataset.mini=String(i!==active);const type=slide.dataset.card;
      if(Math.abs(i-active)>1){return;}
      const data=snapshot(state,subjects,settings,type);paintCard(cv,type,{...settings,theme:paletteByCard[type]},data);if(i===active){canvas=cv;d=data;}
   });
   const pngStory=mode==='story'?canvas:document.createElement('canvas');if(mode!=='story')paintCard(pngStory,settings.type,{...settings,size:'story'},d);
   Promise.all([encode(canvas),mode==='story'?Promise.resolve(null):encode(pngStory)]).then(([image,story])=>{
     if(!dlg.isConnected||version!==stamp)return;exportState={image,story:story||image,base:`smartattend-${settings.type}`};checkButtons(true);
   }).catch(()=>{if(version===stamp)status.textContent='Image could not be prepared. Try a different size.';});
 }
 function schedulePaint(){if(!fontReady)return;exportState=null;checkButtons(false);stamp++;cancelAnimationFrame(waiting);waiting=requestAnimationFrame(render);}
 const refresh=()=>{themeTiles();schedulePaint();};
 function markActive(){for(const s of slides)s.setAttribute('aria-current',String(s.dataset.card===settings.type));for(const p of dlg.querySelectorAll('[data-dot]'))p.dataset.active=String(p.dataset.dot===settings.type);
   dlg.querySelector('.aj-current').textContent=TYPES.find(x=>x[0]===settings.type)[1];}
 function centre(id,smooth){const e=slides.find(x=>x.dataset.card===id);if(!e)return;const r=e.getBoundingClientRect(), v=car.getBoundingClientRect();car.scrollTo({left:car.scrollLeft+r.left+r.width/2-v.left-v.width/2,behavior:smooth&&fineMotion()?'smooth':'instant'});}
 function choose(id,go){if(settings.type!==id){settings.type=id;settings.theme=paletteByCard[id];config();markActive();refresh();}if(go){centre(id,true);}}
 function settle(){if(!dlg.open)return;const r=car.getBoundingClientRect();const x=r.left+r.width/2;const [e]=slides.map(s=>{const b=s.getBoundingClientRect();return [s,Math.abs(b.left+b.width/2-x)];}).sort((a,b)=>a[1]-b[1])[0];choose(e.dataset.card,false);}
 car.addEventListener('scroll',()=>{clearTimeout(pageTimer);pageTimer=setTimeout(settle,100);},{passive:true});
 car.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const i=TYPES.findIndex(x=>x[0]===settings.type);const n=e.key==='Home'?0:e.key==='End'?7:Math.min(7,Math.max(0,i+(e.key==='ArrowLeft'?-1:1)));choose(TYPES[n][0],true);});
 dlg.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||b.disabled)return;
   const {style,size,theme,card,trend,command,accent,typo,bg}=b.dataset;
   if(style){settings.style=style;refresh();return;}
   if(size){settings.size=size;refresh();requestAnimationFrame(()=>centre(settings.type,false));return;}
   if(theme){settings.theme=theme;paletteByCard[settings.type]=theme;refresh();return;}
   if(accent){settings.theme='custom';settings.accent=accent;paletteByCard[settings.type]={accent};refresh();return;}
   if(typo){settings.typo=typo;refresh();return;}
   if(bg){settings.bg=bg;refresh();return;}
   if(card){choose(card,true);return;}
   if(trend){conf().trend=trend;dlg.querySelectorAll('[data-trend]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.trend===trend)));schedulePaint();return;}
   if(command==='close'){dlg.close();return;}
   if(command==='next'){const cf=conf();cf.quote=(cf.quote+1)%QUOTES.length;cf.customOn=false;config();dlg.querySelector('[data-command="next"]')?.focus();schedulePaint();return;}
   if(!exportState||!['save','share','story'].includes(command))return;
   const {image,story,base}=exportState;
   try{
    if(command==='story'){requestDownload(story,`${base}-story.png`);status.textContent='Story download started. Upload the PNG from Instagram Stories.';return;}
    if(command==='share'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'){
      const file=new File([image],`${base}.png`,{type:'image/png'});
      if(navigator.canShare({files:[file]}))try{await navigator.share({files:[file]});status.textContent='Share sheet finished.';return;}catch(err){if(err.name==='AbortError')return;}
    }
    requestDownload(image,`${base}.png`);status.textContent=command==='share'?'Image sharing unavailable. PNG download started.':'PNG download started.';
   }catch{status.textContent='Could not save this image.';}
 });
 dlg.addEventListener('input',ev=>{const el=ev.target,p=conf(),key=el.dataset.field;
   if(el.dataset.accentInput!==undefined){const v=el.value;settings.theme='custom';settings.accent=v;paletteByCard[settings.type]={accent:v};const out=dlg.querySelector('[data-accent-value]');if(out)out.textContent=v.toUpperCase();refresh();return;}
   if(el.dataset.show){p.show[el.dataset.show]=el.checked;schedulePaint();return;}
   if(!key)return;
   if(Object.hasOwn(texts,key))settings[key]=limits(el.value);
   else if(key==='custom')p.custom=el.value.slice(0,130);
   else if(key==='customOn'){p.customOn=el.checked;config();dlg.querySelector(p.customOn?'textarea':'[data-field="customOn"]')?.focus();}
   else if(key==='range'){p.range=el.value;config();dlg.querySelector('[data-field="range"]')?.focus();}
   else if(key==='lead')p.lead=el.value;
   else if(key==='until'||key==='start'){if(!el.value||!el.checkValidity())return;p[key]=el.value;if(key==='until'&&p.range==='custom'){p.start=p.start>p.until?p.until:p.start;const start=dlg.querySelector('[data-field="start"]');if(start){start.max=p.until;start.value=p.start;}}}
   schedulePaint();
 });
 dlg.addEventListener('close',()=>{stamp++;cancelAnimationFrame(waiting);clearTimeout(pageTimer);dlg.remove();previous?.focus();},{once:true});
 config();themeTiles();document.body.append(dlg);dlg.showModal();dlg.querySelector('.aj-close').focus();centre(settings.type,false);readyFonts().then(()=>{fontReady=true;schedulePaint();});
 return dlg;
}
