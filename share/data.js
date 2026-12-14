import { allRecords, tally, pct, safeToSkip, addDays, dow, parse, ymd, cgpa, EPS } from '../logic.js';

export const TYPES = [
  ['journey','Journey',[['pct','Overall attendance'],['a','Lectures attended'],['days','Days logged'],['avg','Average per day'],['skip','Can safely skip']]],
  ['milestone','Milestone',[['milestone','Lectures milestone'],['target','Attendance target'],['days','Days logged'],['run','Best streak'],['bestDay','Best day'],['yearDays','Days in 12 months']]],
  ['practice','Daily Practice',[['practice','Days in four weeks'],['days','All days logged']]],
  ['words','Words',[['a','Lectures attended'],['pct','Overall attendance'],['days','Days logged'],['avg','Average per day']]],
  ['identity','Student Identity',[['pct','Overall attendance'],['a','Lectures attended'],['subs','Subject count']]],
  ['chart','Chart',[['pct','Attendance in range'],['a','Lectures attended'],['avg','Average per day']]],
  ['weekly','Weekly Rhythm',[['avg','Average per day'],['a','Lectures attended'],['days','Days logged']]],
  ['year','Year',[['yearDays','Days in 12 months'],['yearA','Lectures in 12 months'],['a','Lectures attended']]],
];
export const SHOW = [['pct','Attendance percentage',true],['a','Classes attended',true],['date','Date',true],['identity','Student details',false],['gpa','GPA / CGPA',false],['subjects','Subject details',false]];
export const QUOTES = ['Show up. See what grows.','Some days count more because they were harder.','Make a practice of beginning again.','Small acts of attention add up.'];
export const SIZES = {story:1920,post:1350,square:1080};
export const RANGES = [['7','Last 7 days'],['28','Last 4 weeks'],['90','Last 90 days'],['all','All records'],['custom','Custom range']];
export function newEditor(today) {
  return {type:'journey',style:'colorful',size:'post',theme:'lavender',accent:'#A78BFA',typo:'editorial',bg:'gradient',name:'',college:'',course:'',academicYear:'', cards:Object.fromEntries(TYPES.map(([key,,leads])=>[key, {until:today, lead:leads[0][0], show:Object.fromEntries(SHOW.map(([k,,on])=>[k,on])), start:addDays(today,-27), range:'28', trend:'daily', quote:0, custom:'', customOn:false}]))};
}
export const dateText = (d) => d ? new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'short',year:'numeric'}).format(parse(d)) : '';
export const fmt = (value, places=0) => value == null ? null : Number.isFinite(value) ? value.toLocaleString('en-IN',{ maximumFractionDigits:places, minimumFractionDigits:places }) : null;
export const pctText = value => value == null ? null : fmt(value,1)+'%';
function withDate(row, records=[]) { const t=tally(records); return {date:row, a:t.attended,c:t.conducted,p:pct(t.attended,t.conducted)}; }
function listDays(until,len,logged) {return Array.from({length:len},(_,i)=>{const d=addDays(until,i-len+1);return logged.get(d) || withDate(d);});}
const sum = (rows,date='') => { let a=0,c=0; for(const v of rows){a+=v.a;c+=v.c;}return {date,a,c,p:pct(a,c)}; };
export function snapshot(state,subs,editor,type) {
  const conf=editor.cards[type], {until,show}=conf;
  const scope=type==='year'?state.subjects:subs;
  const rows=allRecords(state,scope).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.date<=until);
  const byDate=new Map(), bySubject=new Map();
  for(const r of rows){ if(!byDate.has(r.date))byDate.set(r.date,[]);byDate.get(r.date).push(r);if(!bySubject.has(r.subjectId))bySubject.set(r.subjectId,[]);bySubject.get(r.subjectId).push(r);}
  const dailies=[...byDate].sort(([a],[b])=>a.localeCompare(b)).map(([d,r])=>withDate(d,r)).filter(x=>x.c);
  const logged=new Map(dailies.map(x=>[x.date,x]));
  const rangeMode=type==='chart'||type==='weekly';
  const first=dailies[0]?.date || until;
  const start=rangeMode ? conf.range==='all' ? first : conf.range==='custom' ? (conf.start<=until?conf.start:until) : addDays(until,1-Number(conf.range)) : first;
  const eligible=dailies.filter(d=>d.date>=start);
  const current=sum(eligible);
  const practice=listDays(until,28,logged);
  const months=[]; const monthIndex=new Map();
  const right=parse(until);
  for(let n=11;n>=0;n--){const d=new Date(right.getFullYear(),right.getMonth()-n,1);const key=ymd(d).slice(0,7);monthIndex.set(key,months.length);months.push({label:new Intl.DateTimeFormat('en-GB',{month:'short'}).format(d), date:key, cells:Array(new Date(d.getFullYear(),d.getMonth()+1,0).getDate()).fill(null),a:0,c:0,days:0});}
  let run=0,bestRun=0,bestDay=0;
  for(const d of dailies){const m=months[monthIndex.get(d.date.slice(0,7))];if(m){m.a+=d.a;m.c+=d.c;m.days++;m.cells[Number(d.date.slice(-2))-1]=d;} run=d.a===d.c?run+1:0;bestRun=Math.max(run,bestRun);bestDay=Math.max(d.a,bestDay);}
  const weeks=Array.from({length:7},(_,i)=>({...sum(eligible.filter(d=>dow(d.date)===i)), days:eligible.filter(d=>dow(d.date)===i).length}));
  const total=conf.trend==='total';let ra=0,rc=0;
  const chart=eligible.map(x=>{ra+=x.a;rc+=x.c;return {date:x.date,p:total?pct(ra,rc):x.p};});
  const attendanceMilestone=[1000,500,200,100,50].find(n=>current.a>=n);
  const target=Number.isFinite(state.target)?state.target:null;
  const met=current.p!=null && target!=null && current.p+EPS>=target;
  const values={pct:pctText(current.p),a:current.c?fmt(current.a):null,days:eligible.length?fmt(eligible.length):null,avg:eligible.length?fmt(current.a/eligible.length,1):null,skip: current.c && target!=null ? fmt(safeToSkip(current.a,current.c,target/100)):null,
    milestone:fmt(attendanceMilestone),target:met?fmt(target)+'%':null,run:dailies.length?fmt(bestRun):null,bestDay:dailies.length?fmt(bestDay):null,practice:current.c?fmt(practice.filter(x=>x.a).length):null,subs:scope.length?fmt(scope.length):null,yearDays:months.some(x=>x.days)?fmt(months.reduce((s,x)=>s+x.days,0)):null,yearA:months.some(x=>x.c)?fmt(months.reduce((s,x)=>s+x.a,0)):null};
  const gated = {pct:'pct',target:'pct',a:'a',avg:'a',skip:'a',milestone:'a',bestDay:'a',yearA:'a',practice:'a',run:'pct',days:'a',yearDays:'a'};
  for(const [k,gate] of Object.entries(gated)) if(!show[gate])values[k]=null;
  const periodStart=type==='practice'?addDays(until,-27):type==='year'?months[0].date+'-01':start;
  return {sampleData:state.sampleData === true, values, current, target, met, eligible, practice, weeks, chart, months, conf, start, until, show,
    range:show.date ? (rangeMode || current.c || type==='practice' || type==='year' ? `${dateText(periodStart)} / ${dateText(until)}` : dateText(until)) : '',
    studentName:show.identity ? editor.name : '',
    profile:show.identity ? [editor.college,editor.course,state.semesters.find(s=>s.id===state.sem)?.name,editor.academicYear].filter(Boolean) : [],
    identity:show.identity ? [editor.name,editor.college,editor.course,state.semesters.find(s=>s.id===state.sem)?.name,editor.academicYear].filter(Boolean) : [],
    gpa: show.gpa ? cgpa(state.gpa.prev) : null,
    subjects: show.subjects ? scope.map(s=>({...withDate('',(bySubject.get(s.id)||[]).filter(r=>r.date>=start)),name:s.name})).filter(s=>s.c) : [],
    quote: conf.customOn && conf.custom.trim() ? conf.custom.trim() : QUOTES[conf.quote % QUOTES.length],
    pill: ((show.identity && editor.name) ? editor.name : '') || (state.semesters?.find?.(s=>s.id===state.sem)?.name || '')
  };
}
