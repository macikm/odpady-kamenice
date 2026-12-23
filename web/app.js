import {MONTHS,WEEKDAYS,DEFAULT_TYPES,monthGrid,selectSchedule,validateData,formatDate,humanDay,todayISO,createICS} from './core.js';
import {calendarPDF,cardPDF,download} from './pdf.js';

const $=id=>document.getElementById(id);
const ui=Object.fromEntries(['year','group','types','group-info','year-heading','source','summary','next','calendar','error','all','none','calendar-pdf','card-pdf','ics','detail','detail-title','detail-content','close'].map(k=>[k,$(k)]));
const KEY='odpady-kamenice-selection-v1';
let data, schedule, years=[], activeGroup, selected=[], loadToken=0;
function getPrefs(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{}}catch{return {}}}
function save(){try{localStorage.setItem(KEY,JSON.stringify({year:data.year,group:activeGroup,selected}))}catch{}}
function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function option(value,text){const el=node('option','',text);el.value=value;return el;}
function fail(msg){ui.error.textContent=msg;ui.error.hidden=false;}
function disableExports(disabled){for(const k of ['calendar-pdf','card-pdf','ics'])ui[k].disabled=disabled;}
function clearError(){ui.error.hidden=true;}
async function loadJSON(url){
  const res=await fetch(url,{cache:'no-cache'});
  if(!res.ok)throw new Error('HTTP '+res.status);
  return res.json();
}
async function loadYear(year,prefs=getPrefs()){
  const token=++loadToken;
  clearError();disableExports(true);ui.group.disabled=true;ui.all.disabled=true;ui.none.disabled=true;
  ui.types.replaceChildren();ui.calendar.replaceChildren();ui.summary.textContent='Načítání kalendáře…';ui.next.textContent='';
  try{
    const next=validateData(await loadJSON('data/'+year+'.json'));
    if(next.year!==Number(year))throw new Error('Nesouhlasí rok kalendáře.');
    if(token!==loadToken)return;
    data=next;ui.year.value=String(year);
    activeGroup=data.groups.some(g=>g.id===prefs.group)?prefs.group:(data.groups.find(g=>g.id==='streda')||data.groups[0]).id;
    selected=Array.isArray(prefs.selected)?data.types.filter(t=>prefs.selected.includes(t.id)).map(t=>t.id):data.types.filter(t=>DEFAULT_TYPES.includes(t.id)).map(t=>t.id);
    ui.group.replaceChildren(...data.groups.map(g=>option(g.id,g.label+' - '+g.areas)));
    ui.group.value=activeGroup;ui.group.disabled=false;ui.all.disabled=false;ui.none.disabled=false;
    ui['year-heading'].textContent=data.year;ui.source.href=data.source;ui.source.textContent=data.sourceTitle;
    renderTypes();render();save();
  }catch(e){if(token!==loadToken)return;data=null;schedule=null;fail('Kalendář nelze načíst. Obnovte stránku nebo zkuste jiný rok.');ui.summary.textContent='Data nejsou dostupná';console.error(e);}
}
function renderTypes(){
  ui.types.replaceChildren(...data.types.map(t=>{
    const label=node('label','type-option');label.style.setProperty('--type-color',t.color);
    const input=node('input'); input.type='checkbox';input.value=t.id;input.checked=selected.includes(t.id);
    const swatch=node('span','swatch');swatch.setAttribute('aria-hidden','true');
    const name=node('span','',t.label);
    input.addEventListener('change',()=>{selected=[...ui.types.querySelectorAll('input:checked')].map(e=>e.value);render();save();});
    label.append(input,swatch,name);return label;
  }));
}
function selectionUpdate(ids){selected=ids;renderTypes();render();save();}
function stripe(types){if(types.length===1)return types[0].color;const step=100/types.length;return 'linear-gradient(to bottom,'+types.map((t,i)=>t.color+' '+(i*step)+'% '+((i+1)*step)+'%').join(',')+')';}
function render(){
  schedule=selectSchedule(data,activeGroup,selected);
  const g=schedule.group;
  ui['group-info'].textContent='Směsný odpad a chatařský svoz: '+g.label.toLowerCase()+' · BIO: '+(g.bioDay===1?'pondělí':'úterý')+'.';
  const dateKeys=[...schedule.events.keys()].sort(), today=todayISO();
  ui.summary.textContent=dateKeys.length+' '+(dateKeys.length===1?'vybraný den svozu':dateKeys.length>=2&&dateKeys.length<=4?'vybrané dny svozu':'vybraných dní svozu')+' · '+data.year;
  const next=dateKeys.find(d=>d>=today);
  ui.next.textContent=next?'Nejbližší: '+formatDate(next)+' - '+schedule.events.get(next).map(t=>t.short).join(', '):selected.length?'Žádný další vybraný termín v tomto roce.':'Vyberte alespoň jeden druh odpadu.';
  disableExports(dateKeys.length===0);
  ui.calendar.replaceChildren();
  for(let m=1;m<=12;m++){
    const month=node('article','month');month.setAttribute('aria-label',MONTHS[m-1]+' '+data.year);
    month.append(node('h2','',MONTHS[m-1]));
    const grid=node('div','days');
    for(const d of WEEKDAYS)grid.append(node('div','week-day',d));
    for(const [i,d] of monthGrid(data.year,m).entries()){
      if(!d){const blank=node('span','blank');blank.setAttribute('aria-hidden','true');grid.append(blank);continue;}
      const events=schedule.events.get(d)||[];
      const button=node('button','day'+(i%7>=5?' weekend':'')+(events.length?' has-event':'')+(d===today?' today':''));
      button.type='button';button.dataset.date=d;button.append(node('span','day-num',String(Number(d.slice(-2)))));
      if(events.length)button.style.background=stripe(events);
      button.title=formatDate(d)+(events.length?' - '+events.map(t=>t.label).join(', '):' - bez vybraného svozu');
      button.setAttribute('aria-label',button.title);
      if(d===today)button.setAttribute('aria-current','date');
      button.addEventListener('click',()=>showDetail(d));grid.append(button);
    }
    month.append(grid);ui.calendar.append(month);
  }
}
function showDetail(d){
  ui['detail-title'].textContent=formatDate(d)+' · '+humanDay(d);
  const types=schedule.events.get(d)||[];
  ui['detail-content'].replaceChildren(node('p','helper',schedule.group.areas));
  if(!types.length) ui['detail-content'].append(node('p','','Pro tento den není ve výběru naplánován svoz.'));
  for(const t of types){
    const row=node('div','detail-item');row.style.setProperty('--type-color',t.color);
    const s=node('span','swatch');const txt=node('div');txt.append(node('strong','',t.label));if(t.note)txt.append(node('small','',t.note));row.append(s,txt);ui['detail-content'].append(row);
  }
  ui.detail.showModal();
}
async function exportPDF(button,kind){
  if(!schedule?.events.size)return;const snap=schedule,old=[...button.childNodes];
  button.disabled=true;button.textContent='Připravuji PDF…';clearError();
  try{const blob=await(kind==='calendar'?calendarPDF(snap):cardPDF(snap));download(blob,'odpady-kamenice-'+snap.year+'-'+snap.group.id+'-'+kind+'.pdf');}
  catch(e){console.error(e);fail('PDF se nepodařilo vytvořit. Zkuste to znovu.');}
  finally{button.replaceChildren(...old);button.disabled=!schedule?.events.size;}
}
ui.group.addEventListener('change',()=>{activeGroup=ui.group.value;render();save();});
ui.year.addEventListener('change',()=>{loadYear(Number(ui.year.value));});
ui.all.addEventListener('click',()=>selectionUpdate(data.types.map(t=>t.id)));
ui.none.addEventListener('click',()=>selectionUpdate([]));
ui['calendar-pdf'].addEventListener('click',()=>exportPDF(ui['calendar-pdf'],'calendar'));
ui['card-pdf'].addEventListener('click',()=>exportPDF(ui['card-pdf'],'karticka'));
ui.ics.addEventListener('click',()=>{if(schedule?.events.size)download(new Blob([createICS(schedule)],{type:'text/calendar;charset=utf-8'}),'odpady-kamenice-'+schedule.year+'-'+schedule.group.id+'.ics');});
ui.close.addEventListener('click',()=>ui.detail.close());ui.detail.addEventListener('click',e=>{if(e.target===ui.detail)ui.detail.close();});
async function init(){
  try{
    const manifest=await loadJSON('data/index.json');
    years=[...new Set(manifest.years)].filter(y=>Number.isInteger(y)&&y>=2000&&y<=2100).sort((a,b)=>b-a);
    if(!years.length)throw new Error('Žádný rok v seznamu kalendářů.');
    const prefs=getPrefs();
    const year=years.includes(prefs.year)?prefs.year:years.includes(Number(todayISO().slice(0,4)))?Number(todayISO().slice(0,4)):years[0];
    ui.year.replaceChildren(...years.map(y=>option(y,String(y))));ui.year.disabled=false;
    await loadYear(year,prefs);
  }catch(e){fail('Seznam kalendářů není dostupný. Zkuste stránku obnovit.');ui.summary.textContent='Data nejsou dostupná';console.error(e);}
}
init();
