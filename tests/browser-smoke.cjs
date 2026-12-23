const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
fs.mkdirSync('test-results',{recursive:true});
(async()=>{
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
 try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},acceptDownloads:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.TEST_URL||'http://127.0.0.1:8765/');
 await page.waitForSelector('.month:nth-child(12)');
 assert.equal(await page.locator('.month').count(),12);
 assert.equal(await page.locator('.day').count(),365);
 assert.equal(await page.locator('#group').inputValue(),'streda');
 assert.deepEqual(await page.locator('#group option').allTextContents(),[
  'Skuheř, Těptín, oblast Kaštanová, Korálová',
  'Kamenice, Nová Hospoda, Olešovice, Struhařov, Štiřín, Všedobrovice',
  'Ládví, Ládeves',
  'Sídliště Kamenice, sídliště Olešovice'
 ]);
 assert.deepEqual(await page.locator('.header-actions').locator('a,.unofficial').allTextContents(),['GitHub','🍕 Koupit mi pizzu','Neoficiální přehled']);
 assert.equal(await page.locator('footer a[href*="github.com"]').count(),0);
 assert.equal(await page.locator('footer a[href*="buymeacoffee.com"]').count(),0);

 assert.equal(await page.locator('.has-event').count(),16);
 assert.equal(await page.locator('.has-event .day-num').first().evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');
 assert.equal(await page.locator('.has-event .day-num').first().evaluate(el=>getComputedStyle(el).color),'rgb(10, 30, 16)');

 await page.screenshot({path:'test-results/desktop.png',fullPage:true});
 await page.locator('[data-date="2027-01-06"]').click();
 assert.match(await page.locator('#detail-content').innerText(),/Měsíční směsný odpad/);
 await page.locator('#close').click();
 for(const [id,file] of [['calendar-pdf','calendar.pdf'],['card-pdf','card.pdf'],['ics','selected.ics']]){
  const download=page.waitForEvent('download');await page.locator('#'+id).click();await (await download).saveAs(path.join('test-results',file));
 }
 await page.locator('#group').selectOption('ctvrtek-ladvi');
 await page.locator('#all').click();
 const tags=await page.locator('[data-date="2027-05-20"]').getAttribute('title');
 assert.match(tags,/Čtrnáctidenní/);assert.match(tags,/Měsíční/);assert.match(tags,/Chatařský/);
 assert.match(await page.locator('[data-date="2027-05-20"]').evaluate(el=>getComputedStyle(el).backgroundImage),/linear-gradient/);
 assert.equal(await page.locator('[data-date="2027-05-20"] .day-num').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');

 assert.match(await page.locator('[data-date="2027-05-18"]').getAttribute('title'),/BIO/);
 assert.doesNotMatch(await page.locator('[data-date="2027-05-17"]').getAttribute('title'),/BIO/);
 for(const [id,file] of [['calendar-pdf','all-calendar.pdf'],['card-pdf','all-card.pdf']]){
  const download=page.waitForEvent('download');await page.locator('#'+id).click();await (await download).saveAs(path.join('test-results',file));
 }
 for(const name of ['calendar.pdf','card.pdf','all-calendar.pdf','all-card.pdf'])assert.equal(fs.readFileSync(path.join('test-results',name)).subarray(0,8).toString(),'%PDF-1.4');
 assert.match(fs.readFileSync('test-results/selected.ics','utf8'),/BEGIN:VCALENDAR/);
 await page.reload();await page.waitForSelector('.month:nth-child(12)');
 assert.equal(await page.locator('#group').inputValue(),'ctvrtek-ladvi');
 assert.equal(await page.locator('#types input:checked').count(),7);
 await page.locator('#none').click();
 assert.equal(await page.locator('.has-event').count(),0);
 assert.equal(await page.locator('#calendar-pdf').isDisabled(),true);
 await page.setViewportSize({width:390,height:844});await page.locator('#all').click();
 await page.screenshot({path:'test-results/mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.deepEqual(errors,[]);
 console.log('Browser smoke: PASS (desktop, mobile, selection, overlap, persistence, detail, no events, PDF, ICS)');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
