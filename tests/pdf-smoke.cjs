// Optional local smoke check using a native Canvas implementation; no runtime dependency.
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
// The native harness does not inherit browser font aliases.
if(require('node:fs').existsSync('/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf')) GlobalFonts.registerFromPath('/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf','Arial');
const fs=require('node:fs/promises');
const assert=require('node:assert/strict');
global.document={createElement(tag){assert.equal(tag,'canvas');const c=createCanvas(1,1);c.toBlob=(cb,format,quality)=>cb(new Blob([c.toBuffer('image/jpeg',Math.round(quality*100))],{type:format}));return c;}};
(async()=>{
 const {selectSchedule,validateData}=await import('../web/core.js');
 const {calendarPDF,cardPDF}=await import('../web/pdf.js');
 const data=validateData(JSON.parse(await fs.readFile('web/data/2027.json','utf8')));
 await fs.mkdir('test-results',{recursive:true});
 for(const [name,group,types] of [['selected','streda',['monthly','bulky']],['all','ctvrtek-ladvi',data.types.map(t=>t.id)]]){
  const s=selectSchedule(data,group,types);
  for(const [kind,fn] of [['calendar',calendarPDF],['card',cardPDF]]){
   const b=Buffer.from(await (await fn(s)).arrayBuffer());assert.equal(b.subarray(0,8).toString(),'%PDF-1.4');
   await fs.writeFile('test-results/'+name+'-'+kind+'.pdf',b);
  }
 }
 console.log('PDF smoke: PASS');
})().catch(e=>{console.error(e);process.exit(1)});
