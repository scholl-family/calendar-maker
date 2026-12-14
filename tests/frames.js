const p=require('puppeteer-core'),fs=require('fs');
(async()=>{const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await pg.evaluate(()=>document.querySelector('[data-x="close"]').click());await W(300);
await pg.addScriptTag({path:'/home/claude/cal/lib/html2canvas.min.js'});
for(const f of ['fade','float','stripes','thin']){await pg.evaluate(()=>document.querySelector('[data-m="11"]').click());await W(300);
 await pg.evaluate(f=>document.querySelector(`[data-a="frame"][data-v="${f}"]`).click(),f);await W(600);
 const d=await pg.evaluate(async()=>{document.body.classList.add('exp');document.querySelector('#stage').style.setProperty('--s','1');await new Promise(r=>setTimeout(r,200));const c=await html2canvas(document.querySelector('#top'),{scale:.5,width:1100,height:850,windowWidth:1400});document.body.classList.remove('exp');return c.toDataURL('image/png')});
 fs.writeFileSync('/home/claude/dec/f_'+f+'.png',Buffer.from(d.split(',')[1],'base64'))}
await b.close()})();
