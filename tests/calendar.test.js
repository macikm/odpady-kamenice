import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {monthGrid,selectSchedule,validateData,weekday,createICS,todayISO,foldICS} from '../web/core.js';

const data=validateData(JSON.parse(readFileSync(new URL('../web/data/2027.json',import.meta.url))));
const typeIds=data.types.map(t=>t.id);
test('The official 2027 Wednesday monthly dates, including January exception',()=>{
 const s=selectSchedule(data,'streda',['monthly']);
 assert.deepEqual(s.types[0].dates,['2027-01-06','2027-01-27','2027-02-24','2027-03-24','2027-04-21','2027-05-19','2027-06-16','2027-07-14','2027-08-11','2027-09-08','2027-10-06','2027-11-03','2027-12-01','2027-12-29']);
});
test('All groups get the appropriate weekday for mixed, cottage, BIO; special dates independent',()=>{
 for(const g of data.groups){
  const s=selectSchedule(data,g.id,typeIds);
  for(const t of s.types) {
   if(t.scope==='mixed')assert.ok(t.dates.every(d=>weekday(d)===g.mixedDay));
   if(t.scope==='bio')assert.ok(t.dates.every(d=>weekday(d)===g.bioDay));
  }
  assert.equal(s.types.find(t=>t.id==='fortnightly').dates.length,27);
  assert.equal(s.types.find(t=>t.id==='bio').dates.length,21);
  assert.equal(s.types.find(t=>t.id==='cottages').dates.length,6);
  assert.deepEqual(s.types.find(t=>t.id==='bulky').dates,['2027-04-11','2027-10-10']);
  assert.deepEqual(s.types.find(t=>t.id==='hazardous').dates,['2027-04-10','2027-10-09']);
  assert.deepEqual(s.types.find(t=>t.id==='trees').dates,['2027-01-04','2027-01-18']);
 }
});
test('Overlapping categories are all preserved; no types yields no events',()=>{
 const s=selectSchedule(data,'utery',typeIds);
 assert.deepEqual(s.events.get('2027-05-18').map(t=>t.id),['fortnightly','monthly','cottages']);
 const x=selectSchedule(data,'ctvrtek-ladvi',['bio']);
 assert.ok(x.events.has('2027-05-18'));assert.ok(!x.events.has('2027-05-17'));
 assert.equal(selectSchedule(data,'streda',[]).events.size,0);
});
test('Grid contains all dates in correct Monday-first cells and handles leap year',()=>{
 assert.equal(monthGrid(2027,1)[4],'2027-01-01');
 assert.equal(monthGrid(2027,1).filter(Boolean).length,31);
 assert.equal(monthGrid(2028,2).filter(Boolean).length,29);
 const all=Array.from({length:12},(_,i)=>monthGrid(2027,i+1)).flat().filter(Boolean);
 assert.equal(new Set(all).size,365);
});
test('ICS dates are all-day, have exclusive next day and unique UID, CRLF and byte folding',()=>{
 const s=selectSchedule(data,'streda',['monthly','bulky']);
 const ics=createICS(s,new Date('2026-12-23T12:00:00Z'));
 assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,16);
 assert.match(ics,/DTSTART;VALUE=DATE:20270106\r\nDTEND;VALUE=DATE:20270107/);
 assert.match(ics,/DTSTAMP:20261223T120000Z/);
 assert.match(ics,/DTSTART;VALUE=DATE:20271229\r\nDTEND;VALUE=DATE:20271230/);
 assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
 assert.ok(ics.split('\r\n').every(l=>Buffer.byteLength(l,'utf8')<=75));
 const uids=ics.match(/^UID:.*$/gm);assert.equal(new Set(uids).size,16);
 assert.ok(foldICS('SUMMARY:'+'ř'.repeat(100)).split('\r\n').every(l=>Buffer.byteLength(l,'utf8')<=75));
});
test('Prague local date across UTC midnight',()=>assert.equal(todayISO(new Date('2027-01-05T23:15:00Z')),'2027-01-06'));
