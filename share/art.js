import { TYPES,SIZES,fmt,pctText,dateText } from './data.js';
import { dow } from '../logic.js';
export const PALETTES={
 lavender:['Lavender Dream','#F0EDFF','#DCD5FF','#A99BEF','#51458C','#242044','#F9DFE8','#412137'],
 ivory:['Ivory & Sage','#F5F5EC','#DFE8D8','#A9BE9B','#526B50','#263A2B','#F5E1B5','#412A16'],
 ocean:['Ocean Mist','#EAF7FA','#CBE9EF','#86C5D4','#367E91','#173D50','#DCE3FF','#263065'],
 rose:['Rose Quartz','#FFF0F3','#F7D9E1','#E9A9BB','#A85D79','#542D43','#FFE4BF','#4B301B'],
 champagne:['Champagne Gold','#FBF5E9','#F0E1C5','#D6B77C','#98733D','#49351F','#DAEDE7','#213D38'],
 midnight:['Midnight Blue','#EDF2FC','#D5E0F5','#9EB4E0','#536DAB','#202D50','#DAF4FF','#194354']};
const mix=(a,b,f)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-f)+parseInt(b.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
export const ACCENTS=[['lavender','Lavender','#A78BFA'],['midnight','Midnight','#27345B'],['sage','Sage','#91A995'],['rose','Rose','#D995A5'],['ocean','Ocean','#65A9C8'],['sand','Sand','#D4B58A'],['cherry','Cherry','#B65B68'],['mint','Mint','#70BFA8']];
export const TYPOS=[['editorial','Editorial'],['modern','Modern'],['minimal','Minimal'],['bold','Bold']];
export const BACKGROUNDS=[['solid','Solid'],['gradient','Gradient'],['radial','Radial'],['mesh','Mesh'],['paper','Paper'],['pattern','Pattern']];
const rgbOf=h=>{const t=String(h||'#A78BFA').replace('#','');const f=t.length===3?t.split('').map(x=>x+x).join(''):t.padEnd(6,'0').slice(0,6);return [0,2,4].map(i=>parseInt(f.slice(i,i+2),16)||0);};
const hexOf=arr=>'#'+arr.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
const hslOf=h=>{let [r,g,b]=rgbOf(h).map(v=>v/255);const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,dd=mx-mn;let hh=0,ss=0;if(dd){ss=l>.5?dd/(2-mx-mn):dd/(mx+mn);hh=mx===r?((g-b)/dd+(g<b?6:0)):mx===g?((b-r)/dd+2):((r-g)/dd+4);hh*=60;}return [hh,ss,l];};
const hslHex=([hh,ss,l])=>{hh=((hh%360)+360)%360;const c=(1-Math.abs(2*l-1))*ss,x=c*(1-Math.abs((hh/60)%2-1)),m=l-c/2;const seg=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(hh/60)%6];return hexOf(seg.map(v=>(v+m)*255));};
const lumOf=h=>{const [r,g,b]=rgbOf(h).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*r+.7152*g+.0722*b;};
export function derivePalette(accent){const [h,s]=hslOf(accent),S=Math.min(.9,s);
 return ['Custom',hslHex([h,Math.min(.62,S*.55),.965]),hslHex([h,Math.min(.6,S*.5),.915]),hslHex([h,Math.min(.55,S*.42),.82]),accent,hslHex([h,Math.min(.4,S*.34),.16]),hslHex([h+152,Math.min(.5,S*.38),.94]),hslHex([h+152,Math.min(.45,S*.3),.19])];}
const paletteOf=theme=>theme&&typeof theme==='object'&&theme.accent?derivePalette(theme.accent):PALETTES[theme]||PALETTES.lavender;
export function cardTheme(style,theme){let [,paper,surface,detail,a,ink,dp,di]=paletteOf(theme);let block=a;
 const dark=typeof theme==='string'?(theme==='midnight'||theme==='rose'):lumOf(theme?.accent||a)<.42;
 if(style==='mono'){paper=dark?'#2e2e2e':'#ececec';detail=dark?'#454545':'#f7f7f7';surface=dark?'#363636':'#e2e2e2';ink=dark?'#ffffff':'#111111';block=a=ink;}
 if(style==='duo'){const der=derivePalette(a);dp=der[6];di=der[7];paper=dp;block=mix(ink,a,.3);ink=di;surface=mix(dp,di,.09);detail=mix(dp,di,.27);a=block;}
 const th={paper,surface,detail,ink,a,block,dp,di,muted:mix(ink,paper,.23),rule:mix(paper,ink,.25)};
 if(style==='mono'){th.muted=dark?'#9a9a9a':'#6b6b6b';th.rule=dark?'#4a4a4a':'#d4d4d4';}
 return th;}
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], TAU=Math.PI*2;
export const FONTS={fraunces:'"SA Fraunces",Georgia,serif',dmsans:'"SA DM Sans",Arial,sans-serif',grotesk:'"SA Space Grotesk","SA DM Sans",Arial,sans-serif',manrope:'"SA Manrope",Arial,sans-serif'};
const TYPO={editorial:{serif:FONTS.fraunces,sans:FONTS.dmsans,hero:430,heroSans:380,stat:470,statSans:400,label:660,strong:720,track:.09,statTrack:.01},
 modern:{serif:FONTS.grotesk,sans:FONTS.grotesk,hero:540,heroSans:520,stat:640,statSans:600,label:620,strong:700,track:.02,statTrack:0},
 minimal:{serif:FONTS.manrope,sans:FONTS.manrope,hero:280,heroSans:280,stat:360,statSans:360,label:480,strong:600,track:.16,statTrack:.02},
 bold:{serif:FONTS.dmsans,sans:FONTS.dmsans,hero:860,heroSans:840,stat:820,statSans:800,label:760,strong:800,track:0,statTrack:-.01}};
let F={serif:TYPO.editorial.serif,sans:TYPO.editorial.sans}, W={...TYPO.editorial}, BG='gradient';
export function paintCard(canvas,type,editor,d){
 const H=SIZES[editor.size]||1350, mini=canvas.dataset.mini==='true', k=mini?.375:1, y=n=>n*H;
 canvas.width=1080*k;canvas.height=Math.round(H*k);const c=canvas.getContext('2d');c.scale(k,k);
 const {paper,surface,detail,ink,a,block,dp,muted,rule}=cardTheme(editor.style,editor.theme);
 const T=TYPO[editor.typo]||TYPO.editorial;F={serif:T.serif,sans:T.sans};W=T;BG=editor.bg||'gradient';
 const C=editor.style==='colorful', M=editor.style==='mono', D=editor.style==='duo', left=76,right=1004,center=540;
 const rect=(x,v,w,h,b)=>{c.fillStyle=b;c.fillRect(x,v,w,h);};
 function poly(points,{stroke,fill,w=2,close=false,dash=[]}={}){if(!points.length)return;c.beginPath();points.forEach(([x,v],i)=>i?c.lineTo(x,v):c.moveTo(x,v));if(close)c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.setLineDash(dash);c.stroke();c.setLineDash([]);}}
 const line=(x,v,xx,vv,stroke=rule,w=2,dash=[])=>poly([[x,v],[xx,vv]],{stroke,w,dash});
 function circle(x,v,r,{fill,stroke,w=2,start=0,end=TAU}={}){c.beginPath();c.arc(x,v,r,start,end);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke();}}
 function text(value,x,v,{size=30,f='sans',weight=500,align='left',color=ink,max=920,track=0}={}){if(value==null||value==='')return;let msg=String(value);c.textAlign=align;c.textBaseline='alphabetic';c.fillStyle=color;
   const sp=()=>{try{c.letterSpacing=(track*size).toFixed(2)+'px';}catch(e){}};
   sp();
   for(;size>18;size-=2){sp();c.font=`${weight} ${size}px ${F[f]}`;if(c.measureText(msg).width<=max)break;}
   if(c.measureText(msg).width>max){const s=Array.from(msg);while(s.length>1&&c.measureText(s.join('')+'…').width>max)s.pop();msg=s.join('')+'…';}sp();c.font=`${weight} ${size}px ${F[f]}`;c.fillText(msg,x,v);try{c.letterSpacing='0px';}catch(e){}}
 const label=(s,x,v,o={})=>text(s?.toLocaleUpperCase(),x,v,{size:25,weight:W.label,color:muted,track:W.track,...o});
 const hero=(s,x,v,o={})=>text(s,x,v,{size:170,f:M?'sans':'serif',weight:M?W.heroSans:W.hero,color:M?ink:mix(a,ink,.42),...o});
 const row=TYPES.find(r=>r[0]===type), raw=d.values[d.conf.lead], number=raw??'–', title=row[2].find(r=>r[0]===d.conf.lead)?.[1]||row[2][0][1];
 const showCount=d.show.a&&d.current.c?`${fmt(d.current.a)} / ${fmt(d.current.c)}`:null;
 const target=d.show.pct?d.target:null,p=d.show.pct?d.current.p:null;
 const caption=(title||'').toLowerCase()+(d.values.days?` across ${d.values.days} logged days`:'');
 function lead(x,v,align='left',size=167,color=ink,max=786){hero(number,x,v,{align,size,color,max});label(title,x,v+46,{align,color:color===paper?paper:muted,max,size:27});}
 function rr(x,v,w,h,r){c.beginPath();c.moveTo(x+r,v);c.arcTo(x+w,v,x+w,v+h,r);c.arcTo(x+w,v+h,x,v+h,r);c.arcTo(x,v+h,x,v,r);c.arcTo(x,v,x+w,v,r);c.closePath();}
 function pill(s,v,x=center,align='center'){if(!s)return;const t=Math.max(21,Math.min(30,y(.021))),h=y(.052),dot=Math.max(4,h*.095),pad=h*.54,gap=h*.25;
  c.font=`${W.label} ${t}px ${F.sans}`;const tw=c.measureText(String(s)).width,w=pad*2+dot*2+gap+tw,x0=align==='left'?x:x-w/2;
  rr(x0,v-h/2,w,h,h/2);c.fillStyle=C?mix(paper,'#ffffff',.74):M?mix(paper,ink,.09):mix(paper,'#ffffff',.58);c.fill();c.strokeStyle=mix(paper,ink,.12);c.lineWidth=1.5;c.stroke();
  circle(x0+pad+dot,v,dot,{fill:a});text(s,x0+pad+dot*2+gap,v+t*.35,{size:t,weight:W.label,color:ink,max:tw+4});}
 function panel(items,{top,height=y(.118),x=88,w=901}={}){const ok=items.filter(([n])=>n!=null);if(!ok.length)return;
  const h=height,fill=C?mix(paper,'#ffffff',.62):M?mix(paper,ink,.045):mix(paper,'#ffffff',.40),r=Math.min(44,h*.30);
  rr(x,top,w,h,r);c.fillStyle=fill;c.fill();c.strokeStyle=mix(paper,ink,.14);c.lineWidth=1.6;c.stroke();
  const n=ok.length,cw=w/n;
  for(let i=1;i<n;i++){const xx=x+cw*i;line(xx,top+h*.20,xx,top+h*.80,mix(paper,ink,.20),1.6);}
  ok.forEach(([v,l],i)=>{const cx=x+cw*(i+.5),max=cw-30;
   text(v,cx,top+h*.50,{f:M?'sans':'serif',size:Math.min(66,h*.40),weight:M?W.statSans:W.stat,align:'center',max});
   text(l??'',cx,top+h*.80,{size:Math.min(26,h*.155),weight:530,align:'center',color:muted,max});});}
 function glow(x,v,r){const g=c.createRadialGradient(x-r*.23,v-r*.29,r*.04,x,v,r);g.addColorStop(0,mix(paper,'#ffffff',.45));g.addColorStop(.68,surface);g.addColorStop(1,detail);return g;}
 function star(x,v,r){for(let i=0;i<8;i++){const s=TAU*i/8;line(x+Math.cos(s)*r*.26,v+Math.sin(s)*r*.26,x+Math.cos(s)*r,v+Math.sin(s)*r,a,2);}}
 function track(v){if(!d.show.pct)return;line(left,v,right,v,rule,4);if(p!=null)line(left,v,left+928*p/100,v,a,9);if(target!=null){const z=left+928*target/100;line(z,v-17,z,v+17,ink,3);}}
 function background(){
  if(M){const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,detail);g.addColorStop(1,paper);rect(0,0,1080,H,g);
   let z=20261214;for(let i=0;i<11000;i++){z=(1664525*z+1013904223)>>>0;const gx=z/4294967296*1080;z=(1664525*z+1013904223)>>>0;const gv=z/4294967296*H;z=(1664525*z+1013904223)>>>0;const t=(z%100)/100;const gcol=(z%3)?mix(paper,'#000000',.10+t*.25):mix(paper,'#ffffff',.04+t*.10);rect(gx,gv,2.4,2.4,gcol);}
   return;}
  const light=mix(paper,'#ffffff',.70), deep=mix(paper,detail,.92), alt=mix(dp,paper,.55), edge=mix(paper,ink,.10);
  if(BG==='gradient'){const g=c.createLinearGradient(0,0,1080,H);g.addColorStop(0,light);g.addColorStop(.52,paper);g.addColorStop(1,deep);rect(0,0,1080,H,g);}
  else if(BG==='radial'){rect(0,0,1080,H,mix(paper,detail,.5));const g=c.createRadialGradient(center,H*.40,20,center,H*.40,H*.82);g.addColorStop(0,'#ffffff');g.addColorStop(.42,light);g.addColorStop(.72,mix(paper,detail,.45));g.addColorStop(1,'rgba(0,0,0,0)');rect(0,0,1080,H,g);}
  else if(BG==='mesh'){rect(0,0,1080,H,paper);[[.10,.06,.8,alt],[.94,.18,.72,detail],[.46,1.02,.9,surface],[.0,.58,.6,mix(dp,paper,.42)]].forEach(([bx,by,br,col])=>{const g=c.createRadialGradient(1080*bx,H*by,8,1080*bx,H*by,H*br);g.addColorStop(0,mix(col,'#ffffff',.30));g.addColorStop(.55,mix(col,paper,.55));g.addColorStop(1,mix(col,paper,1));c.fillStyle=g;c.fillRect(0,0,1080,H);});}
  else if(BG==='paper'){rect(0,0,1080,H,paper);let z=20261214;for(let i=0;i<6200;i++){z=(1664525*z+1013904223)>>>0;const x=z/4294967296*1080;z=(1664525*z+1013904223)>>>0;rect(x,z/4294967296*H,1.7,1.7,mix(paper,ink,.075));}const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,mix(paper,'#ffffff',.22));g.addColorStop(1,mix(paper,detail,.22));rect(0,0,1080,H,g);}
  else if(BG==='pattern'){rect(0,0,1080,H,paper);const step=56;c.strokeStyle=mix(paper,ink,.085);c.lineWidth=1.8;for(let gy=0;gy<H+step;gy+=step)for(let gx=0;gx<1080+step;gx+=step){c.beginPath();c.arc(gx+((Math.round(gy/step)%2)?step/2:0),gy,step*.18,0,TAU);c.stroke();}}
  else rect(0,0,1080,H,paper);}
 function base(){background();
    label(`0${TYPES.indexOf(row)+1} / ${row[1]}`,left,y(.088));label(d.range,right,y(.088),{align:'right',size:22,max:508});line(left,y(.126),right,y(.126));}
 function mark(x,v,size){const s=size/256,r=56*s;
  c.save();c.beginPath();c.moveTo(x+r,v);c.arcTo(x+size,v,x+size,v+size,r);c.arcTo(x+size,v+size,x,v+size,r);c.arcTo(x,v+size,x,v,r);c.arcTo(x,v,x+size,v,r);c.closePath();c.fillStyle='#5E1F22';c.fill();
  c.lineCap='round';c.strokeStyle='#F4EFE6';c.lineWidth=36*s;c.beginPath();c.arc(x+128*s,v+128*s,96*s,-Math.PI/2,Math.PI*1.2);c.stroke();
  c.lineWidth=24*s;c.beginPath();c.moveTo(x+168*s,v+86*s);c.lineTo(x+88*s,v+170*s);c.stroke();
  c.beginPath();c.arc(x+102*s,v+100*s,24*s,0,TAU);c.fillStyle='#F2A93B';c.fill();
  c.beginPath();c.arc(x+154*s,v+156*s,24*s,0,TAU);c.fillStyle='#1FB5A6';c.fill();
  c.restore();}
 function footer(){const items=[];
  if(type!=='identity'&&d.identity.length)items.push(d.identity.slice(0,2).join(' / '));
  if(d.gpa!=null)items.push(`Recorded CGPA ${fmt(d.gpa,2)}`);
  if(d.subjects.length){const names=d.subjects.slice(0,3).map(s=>s.name+(d.show.a?` (${s.a}/${s.c})`:''));items.push(names.slice(0,2).join('  /  '));if(names[2]||d.subjects.length>3)items.push([names[2],d.subjects.length>3?`+${d.subjects.length-3} more`:null].filter(Boolean).join('  /  '));}
  if(items.length){line(left,y(.845),right,y(.845));items.forEach((s,i)=>text(s,left,y(.866+i*.019),{size:22,color:muted}));}
  line(left,y(.890),right,y(.890));
  const bc=y(.938), markText=d.sampleData?'Sample data':(!d.current.c?'No attendance recorded':null);
  const gap=fs=>fs*1.2, bs=fs=>fs*.85;
  let fs=Math.min(58,Math.max(34,y(.030))), ms=Math.min(fs*1.6,y(.086)), nw=0, tw=0, sw=0;
  for(;fs>24;fs-=1){ms=Math.min(fs*1.6,y(.086));
    c.font=`${W.strong} ${fs}px ${F.sans}`;nw=c.measureText('SmartAttend').width;
    c.font=`${Math.round(W.label*.84)} ${fs}px ${F.sans}`;tw=c.measureText('Tracked with').width*1.1;
    sw=0;if(markText){c.font=`${W.strong} ${bs(fs)}px ${F.sans}`;sw=c.measureText(markText.toLocaleUpperCase()).width*1.1;}
    if(left+ms+fs*.55+nw<=right&&left+tw+gap(fs)+sw<=right)break;}
  const tx=left+ms+fs*.55, l1=bc-fs*.58, l2=bc+fs*.60;
  mark(left,bc-ms/2+fs*.12,ms);
  if(markText)label(markText,right,l1,{align:'right',size:bs(fs),color:d.sampleData?ink:muted,weight:W.strong,max:Math.max(120,right-tx-tw-gap(fs))});
  text('Tracked with',tx,l1,{size:fs,weight:Math.round(W.label*.84),color:muted,max:right-tx});
  text('SmartAttend',tx,l2,{size:fs,weight:W.strong,color:ink,max:right-tx});}
 function journey(){const goal=target==null?null:`${fmt(target)}%`;
  if(C){const pillC=y(.178),pillB=pillC+y(.026),panelTop=y(.730),capY=panelTop-y(.042);
    const hSize=Math.min(y(.125),Math.max(152,y(.100)));
    const heroTop=capY-y(.040)-hSize*.72, orbTop=pillB+y(.042);
    const r=Math.min(200,Math.max(130,(heroTop-y(.048)-orbTop)/2)), orbC=orbTop+r+Math.max(0,(heroTop-y(.048)-orbTop-2*r)/2);
    const hg=c.createRadialGradient(center,orbC,r*.55,center,orbC,r*2.05);hg.addColorStop(0,mix(paper,'#ffffff',.60));hg.addColorStop(.52,mix(surface,paper,.62));hg.addColorStop(1,paper);
    circle(center,orbC,r*2.05,{fill:hg});
    circle(center,orbC,r,{fill:glow(center,orbC,r)});circle(center,orbC,r,{stroke:mix(paper,'#ffffff',.60),w:1.8});
    for(let i=0;i<60;i++){const q=TAU*i/60;if(i%6===3)continue;circle(center+Math.cos(q)*r*.74,orbC+Math.sin(q)*r*.74,Math.max(1.6,r*.012),{fill:mix(paper,ink,.26)});}
    circle(center,orbC,Math.max(5,r*.05),{fill:a});
    [[-.60,-.80,.34],[-.28,-.96,.20],[.12,-1,.36],[.54,-.84,.22],[.88,-.48,.30],[-.92,-.40,.26],[-1,.06,.18],[.98,.20,.28],[-.72,.68,.22],[.60,.78,.32]].forEach(([ux,uy,len])=>{const q=Math.atan2(uy,ux),n1=r*(1.16+len*.45),n2=r*(1.16+len);line(center+Math.cos(q)*n1,orbC+Math.sin(q)*n1,center+Math.cos(q)*n2,orbC+Math.sin(q)*n2,mix(paper,ink,.42),2.6);});
    pill(d.pill,pillC);
    hero(number,center,capY-y(.040),{size:hSize,align:'center',max:700});
    text(caption,center,capY,{size:Math.min(28,y(.021)),weight:520,align:'center',color:muted,max:640});}
  if(M){[left,309,541,774,right].forEach(x=>line(x,y(.196),x,y(.70),surface));lead(left,y(.357),'left',241);line(left,y(.449),right,y(.449),ink,4);if(d.show.pct){label('Progress toward target',left,y(.553));track(y(.608));}}
  if(D){let cut=y(.399),top=y(.178);rect(0,top,1080,cut-top,block);circle(908,cut,133,{fill:block});circle(908,cut,90,{stroke:paper});line(left,cut,right,cut,paper);for(let i=0;i<2;i++){c.save();c.beginPath();c.rect(0,i?cut:top,800,i?H-cut:cut-top);c.clip();if(raw!=null)hero(number,left,cut+61,{size:225,color:i?ink:paper,max:695});c.restore();}if(raw==null)hero(number,left,cut-56,{size:152,color:paper});label(title,left,cut+111);track(y(.626));}
  panel([[showCount,'Attended'],[d.values.days,'Days logged'],[goal,'Target'],[d.values.subs,'Subjects']],{top:D?y(.700):(C?y(.730):y(.672)),height:D?y(.108):y(.115)});}
 function milestone(){const v=y(.432);
  const award=d.conf.lead==='milestone'?(raw?'Milestone reached':'No milestone yet'):d.conf.lead==='target'?(raw?'Target reached':'Target not reached'):title;
  if(C){const rr=Math.min(y(.221),264);const seal=(rad)=>Array.from({length:12},(_,i)=>{const g=i*TAU/12-TAU/4, n=i%2?rad*.87:rad;return [center+Math.cos(g)*n,v+Math.sin(g)*n]});
    poly([[411,v+rr*.45],[491,v+rr*.53],[470,v+rr*1.22],[407,v+rr],[349,v+rr*1.08]],{fill:detail,close:true});poly([[669,v+rr*.45],[589,v+rr*.53],[610,v+rr*1.22],[672,v+rr],[731,v+rr*1.08]],{fill:detail,close:true});
    poly(seal(rr),{fill:glow(center,v,rr),stroke:a,w:3,close:true});poly(seal(rr-18),{stroke:rule,w:2,close:true});star(center,v-rr*.57,22);hero(number,center,v+44,{size:190,align:'center',max:rr*1.55});label(award,center,v+92,{align:'center',max:rr*1.72});}
  if(M){line(left,y(.218),right,y(.218),ink,5);label(award,left,y(.286));hero(number,right,y(.547),{align:'right',size:268,max:722});for(let i=0;i<5;i++)line(left+i*26,y(.441),left+i*26,y(.57),rule,i%2?2:5);line(left,y(.615),right,y(.615),ink,5);}
  if(D){poly([[0,y(.172)],[1080,y(.172)],[1080,y(.557)],[0,y(.655)]],{fill:block,close:true});poly([[925,y(.16)],[992,y(.16)],[753,y(.58)],[677,y(.59)]],{fill:paper,close:true});label(award,left,y(.251),{color:paper});hero(number,left,y(.515),{size:250,color:paper,max:595});}
  panel([[d.values.a,'Lectures attended'],[d.values.run,'Best streak'],[d.values.pct,'Attendance']],{top:y(.712),height:y(.112)});}
 const heatOn=d.show.a&&d.show.pct;
 const emptyCell=mix(paper,ink,.10);
 const zeroCell=mix(paper,ink,.40);
 const heat=s=>!s?.c?emptyCell:s.a===0?zeroCell:s.a===s.c?a:mix(paper,a,.68);
 function legend(v){const l=[['No class log',emptyCell],['None attended',zeroCell],['Some attended',mix(paper,a,.68)],['All attended',a]];l.forEach(([name,col],i)=>{const x=left+i*233;rect(x,v-18,21,21,col);if(i===0){c.strokeStyle=rule;c.lineWidth=1.7;c.strokeRect(x,v-18,21,21);}text(name,x+30,v,{size:23,max:194});});}
 function practice(){if(C)lead(center,y(.287),'center',142);if(M){lead(left,y(.267),'left',146);poly([[829,y(.144)],[right,y(.144)],[right,y(.316)]],{stroke:ink,w:4});}if(D){rect(0,y(.148),1080,y(.195),block);lead(right,y(.253),'right',135,paper);}
  if(!heatOn){label('Activity hidden',left,y(.55));return;}
  const sx=183,dx=119,dy=y(.064),v=y(.433);const offset=d.show.date?dow(d.practice[0].date):0;
  DAYS.forEach((s,i)=>label(d.show.date?s:`Day ${i+1}`,sx+i*dx,v-43,{align:'center',size:21}));
  d.practice.forEach((s,i)=>{const j=i+offset,x=sx+j%7*dx,yy=v+Math.floor(j/7)*dy;
   if(C)circle(x,yy,27,{fill:heat(s)});
   if(M){rect(x-27,yy-19,54,38,heat(s));if(s.c&&!s.a)line(x-13,yy+9,x+13,yy-9,ink,2);}
   if(D)poly([[x-33,yy+18],[x-19,yy-18],[x+33,yy-18],[x+19,yy+18]],{fill:heat(s),close:true});});legend(y(.766));}
 function writeQuote(s,x,v,{size=102,align='left',color=ink,max=843,f='serif'}={}){const parts=s.split(/\s+/);let lines;for(;size>33;size-=4){c.font=`450 ${size}px ${F[f]}`;lines=[''];for(const word of parts){const i=lines.length-1;const q=lines[i]?lines[i]+' '+word:word;if(lines[i]&&c.measureText(q).width>max)lines.push(word);else lines[i]=q;}if(lines.length<=4&&lines.length*size<=y(.31))break;}lines.slice(0,4).forEach((g,i)=>text(g+(i===3&&lines.length>4?'…':''),x,v+i*size*1.08,{size,align,color,max,f,weight:450}));}
 function words(){if(C){circle(842,y(.429),Math.min(y(.177),219),{fill:surface,stroke:rule});star(875,y(.243),42);text('“',left,y(.327),{size:266,f:'serif',color:a});writeQuote(d.quote,left,y(.397),{size:106});}
  if(M){line(left,y(.22),505,y(.22),ink,5);label('On showing up',left,y(.272));writeQuote(d.quote,left,y(.401),{size:106,f:'sans'});line(714,y(.672),right,y(.672),ink,4);}
  if(D){poly([[0,y(.180)],[1080,y(.144)],[1080,y(.626)],[0,y(.694)]],{fill:block,close:true});text('“',left,y(.328),{f:'serif',size:230,color:paper});writeQuote(d.quote,right,y(.376),{align:'right',color:paper,size:96});}
  panel([[raw,title]],{top:y(.700),height:y(.108),x:D?550:left,w:D?450:901});}
 function identity(){const v=y(.321),r=Math.min(y(.123),172),nm=d.studentName||'Student edition';
   function seal(x){circle(x,v,r,{stroke:a,w:3});circle(x,v,r-15,{stroke:rule});poly([[x-r*.51,v],[x,v-r*.5],[x+r*.51,v],[x,v+r*.5]],{stroke:a,fill:surface,w:4,close:true});line(x-r*.31,v,x+r*.31,v,ink);line(x,v-r*.31,x,v+r*.31,ink);star(x,v+r*.69,r*.12);}
   if(C){seal(center);label('Academic profile',center,y(.523),{align:'center'});text(nm,center,y(.607),{size:100,f:'serif',align:'center'});}
   if(M){seal(843);label('Academic profile',left,y(.246));line(left,y(.284),640,y(.284),ink,4);text(nm,left,y(.445),{size:100,max:601,f:'serif'});}
   if(D){rect(0,y(.176),320,y(.451),block);circle(200,v,r*.76,{fill:paper});star(200,v,r*.4);label('Academic profile',374,y(.278));text(nm,374,y(.42),{size:100,max:628,f:'serif'});}
   if(d.profile.length)text(d.profile.join(' / '),C?center:D?374:left,C?y(.646):y(.516),{size:29,align:C?'center':'left',max:D?625:920,color:muted});
   panel([[raw,title],[d.conf.lead!=='pct'?d.values.pct:null,'Attendance'],[d.conf.lead!=='a'?showCount:null,'Attended / total']],{top:C?y(.700):y(.690),height:C?y(.100):y(.112)});}
 function chart(){const x=146,w=858,top=y(.376),bottom=y(.694);
   if(C){lead(left,y(.255),'left',145);const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,surface);g.addColorStop(1,paper);rect(x,top,w,bottom-top,g);}
   if(M){lead(right,y(.256),'right',145);line(left,y(.318),right,y(.318),ink,4);label(d.conf.trend==='daily'?'Daily trend':'Cumulative trend',left,y(.237),{max:395});}
   if(D){rect(0,y(.148),1080,y(.192),block);lead(left,y(.246),'left',137,paper);}
   if(!M)label(d.conf.trend==='daily'?'Daily trend':'Cumulative trend',right,y(.353),{align:'right',size:21});
   if(!d.show.pct){label('Trend hidden',x,y(.53));return;}
   const pos=v=>bottom-v/100*(bottom-top);
   const grid=()=>{[0,25,50,75,100].forEach(v=>{line(x,pos(v),x+w,pos(v));label(`${v}%`,x-17,pos(v)+6,{align:'right',size:22});});if(target!=null)line(x,pos(target),x+w,pos(target),ink,2,[8,10]);};
   const day=s=>Date.parse(`${s}T00:00:00Z`)/86400000,t0=day(d.start),span=Math.max(1,day(d.until)-t0);
   const points=d.chart.map((v,i)=>[x+(d.show.date?(day(v.date)-t0)/span:d.chart.length>1?i/(d.chart.length-1):.5)*w,pos(v.p)]);
   if(C&&points.length>1){const g=c.createLinearGradient(0,top,0,bottom);g.addColorStop(0,detail);g.addColorStop(1,paper);poly([...points,[points.at(-1)[0],bottom],[points[0][0],bottom]],{fill:g,close:true});}
   grid();
   if(D&&d.conf.trend==='daily'){const bw=Math.max(1,Math.min(26,w*.66/Math.max(points.length,span)));points.forEach(([xx,v])=>rect(Math.min(x+w-bw,Math.max(x,xx-bw/2)),v,bw,Math.max(3,bottom-v),a));}
   else {poly(points,{stroke:a,w:M?4:7});if(points.length)circle(...points.at(-1),9,{fill:a});}
   if(!points.length)label('No trend for this range',center,y(.553),{align:'center'});
   if(target!=null)label(`Dashed line: ${target}% target`,center,y(.756),{align:'center',size:21,max:324});
   label(d.show.date?dateText(d.start):'Start',x,y(.756),{size:22});label(d.show.date?dateText(d.until):'End',right,y(.756),{align:'right',size:22});}
 function weekly(){lead(M?left:center,y(.255),M?'left':'center',140);const val=s=>s.c?d.show.pct?pctText(s.p):fmt(s.a):'–';const denom=Math.max(1,...d.weeks.map(s=>s.a));const q=s=>d.show.pct?(s.p??0)/100:s.a/denom;
   if(!d.show.pct&&!d.show.a){label('Weekly activity hidden',left,y(.55));return;}
   if(C){const v=y(.555),r=Math.min(240,y(.167));d.weeks.forEach((s,i)=>{const g=i/7*TAU-TAU/4,x=center+Math.cos(g)*r,yy=v+Math.sin(g)*r;circle(x,yy,48,{fill:s.c?surface:paper,stroke:s.c?a:rule,w:3});label(DAYS[i],x,yy-4,{align:'center',size:23});text(val(s),x,yy+23,{align:'center',max:84,size:22});});circle(center,v,r*.31,{stroke:rule});star(center,v,r*.21);}
   if(M){d.weeks.forEach((s,i)=>{const v=y(.38+i*.052);line(left,v+12,right,v+12,rule);label(DAYS[i],left,v,{size:23});if(s.c)line(216,v-7,216+q(s)*599,v-7,ink,9);text(s.c?val(s):'No class log',right,v,{align:'right',size:23});});}
   if(D){rect(0,y(.36),1080,y(.355),block);d.weeks.forEach((s,i)=>{const x=left+i*134,v=y(.643),h=y(.208)*q(s);if(s.c)rect(x,v-h,67,Math.max(3,h),paper);else line(x,v,x+67,v,detail,3,[8,7]);label(DAYS[i],x+33,v+36,{align:'center',color:paper,size:21});text(val(s),x+33,v-h-13,{align:'center',color:paper,size:21,max:105});});}
   label(d.eligible.length?(d.show.pct?'Attendance by weekday':'Classes attended by weekday'):'No class logs by weekday',left,y(.774),{size:22});
   if(d.show.pct&&d.show.a&&d.current.c)label(`${showCount} classes`,right,y(.774),{align:'right',size:22});}
 function year(){if(C)lead(left,y(.246),'left',142);if(M){lead(right,y(.247),'right',143);label('12-month activity atlas',left,y(.213),{max:430});line(left,y(.318),right,y(.318),ink,5);}if(D){poly([[0,y(.152)],[1080,y(.152)],[1080,y(.313)],[0,y(.35)]],{fill:block,close:true});lead(left,y(.245),'left',137,paper);}
  const cols=M?2:C?3:4,dx=930/cols,dy=y(.365)/Math.ceil(12/cols),count=M?16:7;
  d.months.forEach((m,i)=>{const x=left+i%cols*dx,v=y(.392)+Math.floor(i/cols)*dy,cw=M?15:C?19:16,ch=Math.min(cw-3,(dy-35)/Math.ceil(31/count)-3);label(d.show.date?`${m.label} ${m.date.slice(2,4)}`:`Month ${i+1}`,x,v,{size:21,max:dx-17});
    if(heatOn)m.cells.forEach((s,i)=>rect(x+(i%count)*cw,v+17+Math.floor(i/count)*(ch+3),cw-3,Math.max(3,ch),heat(s)));
    if(d.show.a&&m.c)text(`${m.a}/${m.c}`,x+dx-16,v,{align:'right',size:20,max:92});});if(heatOn)legend(y(.777));else label('Activity hidden',left,y(.777));}
 base();({journey,milestone,practice,words,identity,chart,weekly,year})[type]();footer();
}
