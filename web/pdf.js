// Standalone, client-side PDF export. Tables and text are drawn to 288 DPI
// canvas pages so Czech characters and multi-color day markers print consistently.
import {MONTHS,WEEKDAYS,monthGrid,shortDate} from './core.js';
const G='#21462c', L='#c8dfa9', Y='#fff47d', M='#607369', BG='#edf4e5';
const DPI_SCALE=4;
const MM=72/25.4;
const A4=[210*MM,297*MM], A6=[105*MM,148*MM];
function page(size){
  const [w,h]=size,c=document.createElement('canvas');
  c.width=Math.round(w*DPI_SCALE);c.height=Math.round(h*DPI_SCALE);
  const x=c.getContext('2d');x.scale(c.width/w,c.height/h);x.fillStyle='#fff';x.fillRect(0,0,w,h);
  return {c,x,w,h};
}
function box(x,a,b,w,h,color,r=0){x.fillStyle=color;x.beginPath();if(r)x.roundRect(a,b,w,h,r);else x.rect(a,b,w,h);x.fill();}
function txt(x,s,a,b,size=10,bold=false,color=G,align='left'){x.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';x.fillStyle=color;x.textAlign=align;x.textBaseline='alphabetic';x.fillText(s,a,b);}
function wrap(x,s,max,size=9,bold=false){
  x.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';const lines=[];let line='';
  for(const word of s.split(/\s+/)){const trial=line?line+' '+word:word;if(line&&x.measureText(trial).width>max){lines.push(line);line=word;}else line=trial;}
  if(line)lines.push(line);return lines;
}
function stripe(x,w){for(const [i,c] of [G,L,Y].entries())box(x,w*i/3,0,w/3,7,c);}
function header(p,s,size){
  const {x,w}=p;stripe(x,w);const m=17;
  txt(x,'KAMENICE · NEOFICIÁLNÍ PŘEHLED',m,23,size===A4?9:7.6,true,M);
  const title='Svoz odpadu',fs=size===A4?25:20;
  txt(x,title,m,49,fs,true);
  x.font='700 '+fs+'px Arial, sans-serif';
  let tx=m+x.measureText(title).width+8;
  const yw=x.measureText(String(s.year)).width+12;
  box(x,tx,49-fs+1,yw,fs+5,Y,4);txt(x,String(s.year),tx+6,49,fs,true);
  let y=64;
  txt(x,'Skupina: '+s.group.label,m,y,9.5,true);
  for(const line of wrap(x,s.group.areas,w-2*m,8.5)){y+=11;txt(x,line,m,y,8.5,false,M);}
  y+=11;return y;
}
function footer(p,s,extra=''){
  const {x,w,h}=p;const m=17;
  txt(x,'Zdroj: '+s.sourceTitle,m,h-18,7,false,M);
  txt(x,s.source,m,h-8,6,false,M);
  if(extra)txt(x,extra,w-m,h-8,6.5,true,M,'right');
}
function coloredDay(x,a,b,w,h,types,d){
  box(x,a,b,w,h,'#fff',3);
  if(types.length){
    x.save();x.beginPath();x.roundRect(a,b,w,h,3);x.clip();
    for(let i=0;i<types.length;i++)box(x,a,b+i*h/types.length,w,h/types.length+.3,types[i].color);
    x.restore();
    box(x,a+w/2-7.5,b+h/2-5.8,15,12,'#ffffffbd',3);
  }
  txt(x,String(Number(d.slice(-2))),a+w/2,b+h/2+3.1,8.3,types.length>0,G,'center');
}
export function renderCalendar(s){
  const p=page(A4);let y=header(p,s,A4);const {x,w,h}=p,m=17;
  let lx=m,ly=y+7;
  for(const t of s.types){x.font='700 8px Arial, sans-serif';const width=x.measureText(t.label).width+24;
    if(lx+width>w-m){lx=m;ly+=14;}
    box(x,lx,ly-8,10,10,t.color,2);txt(x,t.label,lx+15,ly,8,true);lx+=width;
  }
  y=ly+15;
  const bottom=h-29,gap=8,cw=(w-2*m-2*gap)/3,ch=(bottom-y-3*gap)/4;
  for(let i=0;i<12;i++){
    const a=m+(i%3)*(cw+gap),b=y+Math.floor(i/3)*(ch+gap);
    box(x,a,b,cw,ch,L,6);txt(x,MONTHS[i],a+8,b+15,11,true);
    const inner=cw-12, dw=inner/7, dh=(ch-35)/6;
    for(let k=0;k<7;k++)txt(x,WEEKDAYS[k],a+6+(k+.5)*dw,b+28,7,true,M,'center');
    for(const [j,d] of monthGrid(s.year,i+1).entries())if(d){
      coloredDay(x,a+6+j%7*dw,b+31+Math.floor(j/7)*dh,dw-2,dh-2,s.events.get(d)||[],d);
    }
  }
  footer(p,s);return [p];
}
export function renderCards(s){
  const pages=[];let p,y;
  const setup=()=>{p=page(A6);pages.push(p);y=header(p,s,A6)+8;};
  setup();
  const total=s.types.reduce((n,t)=>n+t.dates.length,0);
  const roomy=total<=18&&s.types.length<=3;
  const maxY=A6[1]-31,row=roomy?24:17.7,m=17;
  for(const t of s.types){
    let rest=t.dates.slice().sort(),continued=false;
    while(rest.length){
      if(maxY-y<43+(t.note?12:0))setup();
      const available=Math.max(1,Math.floor((maxY-y-20-(t.note?12:0))/row));
      const take=Math.min(rest.length,available*2),part=rest.splice(0,take);
      const n=Math.ceil(part.length/2),cw=(p.w-2*m-8)/2;
      box(p.x,m,y-8,9,10,t.color,2);txt(p.x,t.label+(continued?' (pokrač.)':''),m+14,y+1,10.2,true);
      y+=9;
      for(let col=0;col<2;col++){
        const entries=part.slice(col*n,(col+1)*n);
        if(!entries.length)continue;
        const a=m+col*(cw+8);
        box(p.x,a,y,cw,entries.length*row+3,t.color+'25',4);
        for(let i=0;i<entries.length;i++)txt(p.x,shortDate(entries[i]),a+cw/2,y+(roomy?17:13)+i*row,roomy?14:11.9,true,G,'center');
      }
      y+=n*row+13;
      if(t.note&&!rest.length){if(maxY-y<13)setup();txt(p.x,t.note,m,y,7.5,false,M);y+=12;}
      if(rest.length){continued=true;setup();}
    }
  }
  pages.forEach((v,i)=>footer(v,s,pages.length>1?(i+1)+' / '+pages.length:''));
  return pages;
}

// PDF 1.4 with one JPEG image XObject per page; offsets are byte lengths.
// No remote libraries, uploads, browser print dialog or external fonts required.
const enc=new TextEncoder();
const bytes=s=>enc.encode(s);
async function jpeg(c){return new Uint8Array(await (await new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('PDF image failed')),'image/jpeg',.97))).arrayBuffer());}
export async function makePDF(pages){
  const parts=[];let pos=0;const offsets=[0];
  const push=b=>{if(typeof b==='string')b=bytes(b);parts.push(b);pos+=b.length;};
  function obj(id,body,stream=null){
    offsets[id]=pos;push(id+' 0 obj\n'+body);
    if(stream){push('\nstream\n');push(stream);push('\nendstream');}
    push('\nendobj\n');
  }
  push('%PDF-1.4\n');push(Uint8Array.from([37,226,227,207,211,10]));
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
  obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+3*i)+' 0 R').join(' ')+'] >>');
  for(const [i,p] of pages.entries()){
    const n=3+i*3,img=await jpeg(p.c),w=p.w.toFixed(3),h=p.h.toFixed(3);
    const content=bytes('q\n'+w+' 0 0 '+h+' 0 0 cm\n/Im0 Do\nQ');
    obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>');
    obj(n+1,'<< /Type /XObject /Subtype /Image /Width '+p.c.width+' /Height '+p.c.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.length+' >>',img);
    obj(n+2,'<< /Length '+content.length+' >>',content);
    p.c.width=1;p.c.height=1;
  }
  const xref=pos;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
  for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
  push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
export const calendarPDF=s=>makePDF(renderCalendar(s));
export const cardPDF=s=>makePDF(renderCards(s));
export function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
