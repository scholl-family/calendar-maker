const p=require('puppeteer-core');
const ok=(c,m,x)=>console.log((c?'ok  ':'FAIL')+' '+m+(x!==undefined?' -> '+JSON.stringify(x):''));
(async()=>{const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));const C=async s=>{const e=await pg.waitForSelector(s,{timeout:4000});await e.click();await W(400)};
await pg.goto('file:///home/claude/cal/index.html');await W(1800);
ok(!(await pg.$eval('#box',e=>e.closest('.open,[open]')!==null||getComputedStyle(e).display!=='none'&&e.offsetHeight>0).catch(()=>false)),'no welcome popup on first load');
const cur=async()=>{await C('#calbtn');const r=await pg.$$eval('.calrow',x=>x.map(e=>e.querySelector('b').textContent+(e.classList.contains('cur')?' *':'')));await C('[data-x="close"]');return r};
let r=await cur();ok(r.length===1&&/^\d{4} calendar \*$/.test(r[0]),'starts on her own new calendar',r);
await pg.screenshot({path:'/home/claude/ded/start.png'});
const zp=await pg.$eval('.zoombar',e=>[getComputedStyle(e).position,e.parentElement.className]);ok(zp[0]==='static'&&zp[1]==='viewrow','zoom control sits in the row with the page buttons',zp);
await C('#calbtn');await C('[data-x="example"]');await W(800);
r=await cur();ok(r.includes('Example calendar *'),'example opens from My calendars',r);

await pg.reload();await W(2500);
r=await cur();ok(r.length===2&&r.some(x=>/^\d{4} calendar \*$/.test(x)),'reload goes back to her own calendar, both still listed',r);

await b.close()})();
