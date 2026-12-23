export const MONTHS = ['Leden','Únor','Březen','Duben','Květen','Červen','Červenec','Srpen','Září','Říjen','Listopad','Prosinec'];
export const WEEKDAYS = ['Po','Út','St','Čt','Pá','So','Ne'];
export const DEFAULT_TYPES = ['monthly','bulky'];
const pad = n => String(n).padStart(2,'0');
export const isoDate = (y,m,d) => y+'-'+pad(m)+'-'+pad(d);
export const weekday = date => { const [y,m,d] = date.split('-').map(Number); return new Date(Date.UTC(y,m-1,d)).getUTCDay(); };
export const formatDate = date => {const [y,m,d]=date.split('-').map(Number); return d+'. '+m+'. '+y;};
export const shortDate = date => {const [,m,d]=date.split('-').map(Number);return d+'. '+m+'.';};
export const humanDay = date => ['neděle','pondělí','úterý','středa','čtvrtek','pátek','sobota'][weekday(date)];
export const todayISO = (d=new Date()) => {
  const part= new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Prague',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
  return ['year','month','day'].map(k=>part.find(p=>p.type===k).value).join('-');
};
export function monthGrid(year, month) {
  const n = new Date(Date.UTC(year,month,0)).getUTCDate();
  const offset = (weekday(isoDate(year,month,1))+6)%7;
  return Array.from({length:42},(_,i)=>i>=offset&&i<offset+n?isoDate(year,month,i-offset+1):null);
}
export function eligibleDates(type, group) {
  const day = type.scope==='mixed'?group.mixedDay:type.scope==='bio'?group.bioDay:null;
  return type.dates.filter(d=>day===null||weekday(d)===day);
}
export function selectSchedule(data, groupId, selectedIds) {
  const group=data.groups.find(g=>g.id===groupId);
  if(!group) throw new Error('Neznámá skupina osad');
  const types=data.types.filter(t=>selectedIds.includes(t.id))
    .map(t=>({...t,dates:eligibleDates(t,group)}));
  const events=new Map();
  for(const type of types) for(const date of type.dates) {
    if(!events.has(date)) events.set(date,[]);
    events.get(date).push(type);
  }
  return {year:data.year,group,types,events,source:data.source,sourceTitle:data.sourceTitle};
}
export function validateData(data) {
  if(!Number.isInteger(data.year)||data.year<2000||data.year>2100||!Array.isArray(data.groups)||!data.groups.length||!Array.isArray(data.types)) throw new Error('Neplatná data kalendáře');
  const ids = new Set();
  for(const g of data.groups){
    if(ids.has(g.id)||!g.id||!g.areas||![2,3,4].includes(g.mixedDay)||![1,2].includes(g.bioDay)) throw new Error('Neplatná skupina');
    ids.add(g.id);
  }
  ids.clear();
  for(const t of data.types) {
    if(!t.id||ids.has(t.id)||!['mixed','bio','all'].includes(t.scope)||!/^#[0-9a-f]{6}$/i.test(t.color)||!Array.isArray(t.dates)||new Set(t.dates).size!==t.dates.length) throw new Error('Neplatný typ svozu: '+t.id);
    ids.add(t.id);
    for(const d of t.dates){
      if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!d.startsWith(data.year+'-')||new Date(d+'T00:00:00Z').toISOString().slice(0,10)!==d) throw new Error('Neplatné datum: '+d);
      if(t.scope==='mixed'&&![2,3,4].includes(weekday(d))) throw new Error('Nesprávný den směsného odpadu');
      if(t.scope==='bio'&&![1,2].includes(weekday(d))) throw new Error('Nesprávný den BIO odpadu');
    }
  }
  return data;
}
const escapeICS = s=>String(s).replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
export function foldICS(line) {
  let result='', bytes=0;
  const encoder=new TextEncoder();
  for(const ch of line) {
    const n=encoder.encode(ch).length;
    if(bytes+n>75) {result+='\r\n '; bytes=1;}
    result+=ch; bytes+=n;
  }
  return result;
}
const stamp=d=>d.toISOString().replace(/[-:]|\.\d{3}/g,'');
const compact=d=>d.replace(/-/g,'');
export function createICS(schedule, now=new Date()) {
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//odpady-kamenice//Svoz odpadu//CS','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:Svoz odpadu Kamenice '+schedule.year];
  for(const [date,types] of [...schedule.events].sort(([a],[b])=>a.localeCompare(b))) {
    const next=new Date(date+'T00:00:00Z'); next.setUTCDate(next.getUTCDate()+1);
    // One all-day event per collection date, including all enabled types.
    lines.push('BEGIN:VEVENT','UID:'+schedule.group.id+'-'+date+'-'+types.map(t=>t.id).sort().join('-')+'@odpady-kamenice',
      'DTSTAMP:'+stamp(now),'DTSTART;VALUE=DATE:'+compact(date),'DTEND;VALUE=DATE:'+compact(next.toISOString().slice(0,10)),
      'SUMMARY:'+escapeICS(types.map(t=>t.short).join(' + ')+' - svoz odpadu'),
      'DESCRIPTION:'+escapeICS(schedule.group.areas+'\n'+types.map(t=>t.label+(t.note?' ('+t.note+')':'')).join('\n')+'\nZdroj: '+schedule.source),
      'TRANSP:TRANSPARENT','END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldICS).join('\r\n')+'\r\n';
}
