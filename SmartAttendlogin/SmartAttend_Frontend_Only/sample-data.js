import { addDays, blankState, dow, recKey } from './logic.js';
export const SAMPLE_KEY = 'smartattend7.sample.v1';
export function makeSample(today, theme) {
  const s = blankState();
  const start = addDays(today, -355);
  s.theme = theme; s.sampleData = true; s.useWeekly = true;
  s.semesters[0].name = 'Sample semester';
  s.subjects = ['Statistics','Web Development','Database Systems','Computer Networks','Technical Writing','Programming Lab'].map((name,i)=>({id:`sample-subject-${i}`,name,code:`DEMO${101+i}`,credits:i===5?2:3,sem:s.sem,faculty:''}));
  for(let day=0;day<5;day++) for(let period=0;period<3;period++) {
    const subject=s.subjects[(day+period*2)%s.subjects.length];
    s.slots.push({id:`sample-slot-${day}-${period}`,subjectId:subject.id,dow:day,from:start,to:null,start:`${String(9+period).padStart(2,'0')}:00`,end:`${String(9+period).padStart(2,'0')}:50`,room:`Room ${101+period}`});
  }
  for(let day=0;day<356;day++) {
    const date=addDays(start,day);
    if((day>=149&&day<172)||(day>=299&&day<309))continue;
    s.slots.filter(sl=>sl.dow===dow(date)).forEach((slot,i)=>{
      const x=(day*17+i*29+Math.floor(day/7)*3)%101;
      const status=day%53===0?'holiday':x<5?'cancelled':x<(day<175?24:19)?'absent':'present';
      s.records[recKey(date,slot.id)]={date,slotId:slot.id,subjectId:slot.subjectId,status,start:slot.start,end:slot.end,room:slot.room};
    });
  }
  s.gpa.seedSubjects=1;
  s.gpa.prev=[{id:'sample-gpa',name:'Sample previous semester',credits:18,sgpa:8.4}];
  s.gpa.courses=s.subjects.map((x,i)=>({id:`sample-course-${i}`,name:x.name,credits:x.credits,maxInternal:40,maxExternal:60,expInternal:29+i,expExternal:40+i}));
  return s;
}
