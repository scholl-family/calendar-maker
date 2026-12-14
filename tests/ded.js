const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/ded';fs.mkdirSync(OUT,{recursive:true});
const ok=(c,m,x)=>console.log((c?'ok  ':'FAIL')+' '+m+(x!==undefined?' -> '+JSON.stringify(x):''));
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));const C=async s=>{const e=await pg.waitForSelector(s,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await e.click();await W(250)};
const open=g=>pg.evaluate(g=>{const d=document.querySelector(`[data-g=${g}]`);if(d)d.open=true},g).then(()=>W(100));
const pick=async n=>{await pg.waitForSelector('.lp');await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l.querySelector('button').click()},n);await W(400)};
const typeSel=async t=>{await pg.keyboard.down('Control');await pg.keyboard.press('a');await pg.keyboard.up('Control');await pg.keyboard.type(t);await pg.evaluate(()=>document.activeElement.blur());await W(200)};
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await C('[data-x="mine"]');await W(400);
await C('#libbtn');const [fc]=await Promise.all([pg.waitForFileChooser(),C('[data-x="addnew"]')]);const ph=fs.readdirSync('/home/claude/photos').filter(f=>/^(big_0|m01_|m02_|face_)/.test(f)).map(f=>'/home/claude/photos/'+f);await fc.accept(ph);await W(6000);await C('[data-x="close"]');
await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(400);
await C('[data-a="tlayout"]');await C('[data-x="four"]');
for(const [i,f] of [[0,'big_01'],[1,'big_02'],[2,'big_03'],[3,'big_04']]){const sl=(await pg.$$('#top .layer .slot'))[i];await sl.click();await W(300);await C('#side [data-a="spick"]');await pick(f);
 if(i===1){await pg.$eval('#scap',e=>{e.value='Packs visit TX 2009';e.dispatchEvent(new Event('input',{bubbles:true}))});await W(100);await pg.evaluate(()=>document.activeElement.blur())}
 await C('#side [data-a="done"]')}
await C('[data-a="tlayout"]');await C('[data-x="stack"]');
let n=await pg.$$eval('#top .layer .slot.full',x=>x.length);ok(n===4,'four to two keeps all four pictures (two as small photos)',n);
let caps=await pg.$$eval('#top .layer .slot b',x=>x.map(e=>e.textContent));ok(caps.includes('Packs visit TX 2009'),'caption kept',caps);
await C('[data-a="tlayout"]');await C('[data-x="single"]');
n=await pg.$$eval('#top .layer .slot.full',x=>x.length);const big=await pg.$('#tp.photo:not(.empty)');ok(n===3&&big,'back to one big picture keeps the rest as small photos',n);
// finished cleared by grid setting
await C('[data-a="fin"]');await pg.evaluate(()=>{const d=document.querySelector('[data-g=gridset]');d.open=true});await W(100);await C('[data-a="gset"][data-v="num:l"]');
ok(!(await pg.$('[data-a="unfin"]')),'finished mark cleared after a calendar square setting changes');
// long list box stays on the page
await C('#datesbtn');await C('[data-x="paste"]');await pg.type('#pl',Array.from({length:30},(_,i)=>`Person ${i}, 1/${i%28+1}/1990`).join('\n'));await C('[data-x="addlist"]');await C('[data-x="addok"]');await C('[data-x="close"]');
await C('[data-a="lists"]');await C('[data-a="lpos"][data-v="free"]');
const fb=await pg.$eval('#flist',e=>[e.offsetTop,e.offsetHeight]);ok(fb[0]+fb[1]<=850,'long list box stays on the page',fb);
await C('#side [data-a="done"]');
// dedication page
await pg.evaluate(()=>document.querySelector('[data-m="13"]').click());await W(400);
await C('[data-a="dedtog"]');const t=await pg.$eval('#mtitle',e=>e.textContent);ok(/Dedication/.test(t),'dedication page added',t);
const strip=await pg.$$eval('#strip button',x=>x.map(e=>e.textContent.trim()));ok(strip[13]==='Dedication'&&strip[14]==='Back cover','dedication sits before the back cover',strip.slice(-3));
// print check in picture-page-only view
await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(300);
await pg.evaluate(()=>document.querySelector('[data-pv="top"]').click());await W(200);
await C('#pdf');await W(4000);const txt=await pg.$eval('#box',e=>e.innerText);ok(/27 pages/.test(txt),'whole calendar is now 27 pages',txt.match(/\(\d+ pages\)/));
await pg.evaluate(()=>{const o=URL.createObjectURL;window._b=[];URL.createObjectURL=x=>{window._b.push(x);return o(x)}});
await C('[data-x="all"]');
for(let i=0;i<300;i++){await W(1000);const t=await pg.$eval('#box h3',e=>e.textContent).catch(()=>'');if(/ready|wrong/.test(t)){console.log('pdf:',t);break}}
const b64=await pg.evaluate(async()=>{const bl=window._b.filter(x=>x.type==='application/pdf').pop();const buf=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(OUT+'/all.pdf',Buffer.from(b64,'base64'));
await b.close()})();
