const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/jf';fs.mkdirSync(OUT,{recursive:true});
const ok=(c,m,x)=>console.log((c?'ok  ':'FAIL')+' '+m+(x!==undefined?' -> '+JSON.stringify(x):''));
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));const C=async s=>{const e=await pg.waitForSelector(s,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await e.click();await W(250)};
const open=g=>pg.evaluate(g=>{const d=document.querySelector(`[data-g=${g}]`);if(d)d.open=true},g).then(()=>W(100));
const pick=async n=>{await pg.waitForSelector('.lp');await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l.querySelector('button').click()},n);await W(400)};
const typeSel=async t=>{await pg.keyboard.down('Control');await pg.keyboard.press('a');await pg.keyboard.up('Control');await pg.keyboard.type(t);await pg.evaluate(()=>document.activeElement.blur());await W(200)};
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await C('[data-x="mine"]');await W(400);
await C('#libbtn');const [fc]=await Promise.all([pg.waitForFileChooser(),C('[data-x="addnew"]')]);const ph=fs.readdirSync('/home/claude/photos').filter(f=>/^(big_01|big_02|big_03|m01_|m02_|face_)/.test(f)).map(f=>'/home/claude/photos/'+f);await fc.accept(ph);await W(6000);await C('[data-x="close"]');
await C('#datesbtn');await C('[data-x="paste"]');
await pg.type('#pl',`Ann & Bob anniversary, 2/14/1975\nOscar, 2/3/1980\nPepe, 2/9/1971\nAitor, 2/17/2005\nJon, 2/25/2007\nLucy, 1/12/1990`);
await C('[data-x="addlist"]');await C('[data-x="addok"]');await C('[data-x="close"]');
// ---------- January: two stacked pictures ----------
await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(400);
await C('[data-a="tlayout"]');await C('[data-x="stack"]');
let n=await pg.$$eval('#top .layer .slot',x=>x.length);ok(n===2,'January has two stacked picture spots',n);
for(const [i,f] of [[0,'big_01'],[1,'big_02']]){const sl=(await pg.$$('#top .layer .slot'))[i];await sl.click();await W(300);await C('#side [data-a="spick"]');await pick(f);await C('#side [data-a="done"]')}
await C('[data-a="frame"][data-v="fade"]');
n=await pg.$$eval('#top .layer .slot.full',x=>x.length);ok(n===2,'both stacked spots filled and kept after a frame change',n);
// arrangement keeps top pictures
await C('[data-a="layout"]');await C('[data-x="2"]');
n=await pg.$$eval('#top .layer .slot.full',x=>x.length);ok(n===2,'collage arrangement leaves the big-picture photos alone',n);
await C('#side [data-a="fill"]');for(const k of ['m01_1','m01_2','m01_3','m01_4','m01_5','m01_6']){await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l&&l.querySelector('button').click()},k);await W(60)}
await C('[data-x="usemany"]');await W(500);
await C('#side [data-a="addbot"]');await typeSel('Line up');await open('special');await C('[data-a="tvert"]');
let lines=await pg.$eval('#bot .tbox[contenteditable=false]',e=>e.textContent.split('\n').length).catch(()=>0);ok(lines>=7,'stacked letters, one per line',lines);
await open('color');await C('[data-a="tcolor"][data-v="#c2183a"]');await C('[data-a="toutline"][data-v="#ffffff"]');
await C('#side [data-a="done"]');
await C('#side [data-a="addbot"]');await typeSel('Say cheese!');{const g=await pg.$('.grip');const gb=await g.boundingBox();await pg.mouse.move(gb.x+10,gb.y+10);await pg.mouse.down();await pg.mouse.move(gb.x+160,gb.y-120,{steps:8});await pg.mouse.up();await W(200)}await open('special');await C('[data-a="tbub"]');
ok(await pg.$('#bot .tbox.bub')!==null,'speech bubble');
await C('#side [data-a="done"]');
// ---------- February: list box in the collage, grid settings ----------
await pg.evaluate(()=>document.querySelector('[data-m="1"]').click());await W(400);
await C('#tp');await pick('big_03');await C('#side [data-a="done"]');
await C('[data-a="frame"][data-v="float"]');
await C('#side [data-a="fill"]');for(const k of ['m02_1','m02_2','m02_3','m02_4','m02_5','m02_6']){await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l&&l.querySelector('button').click()},k);await W(60)}
await C('[data-x="usemany"]');await W(500);
const rows0=await pg.$eval('#bot .days',e=>getComputedStyle(e).gridTemplateRows.split(' ').length);
await C('[data-a="lists"]');await C('[data-a="lpos"][data-v="coll"]');
ok(await pg.$('#flist')!==null,'birthday list box on the collage',await pg.$eval('#flist',e=>e.textContent.slice(0,60)));
// drag it
{await pg.$eval('#flist',e=>e.scrollIntoView({block:'center'}));await W(200);const bb=await (await pg.$('#flist')).boundingBox();console.log('hit',await pg.evaluate((x,y)=>{const e=document.elementFromPoint(x,y);return e.id+' '+e.className+' '+e.tagName},bb.x+40,bb.y+15));await pg.mouse.move(bb.x+40,bb.y+15);await pg.mouse.down();await pg.mouse.move(bb.x+40,bb.y+15+150,{steps:8});await pg.mouse.up();await W(300);
 const ly=await pg.$eval('#flist',e=>parseInt(e.style.top));ok(ly>400,'list box can be dragged',ly)}
await C('[data-a="lsize"][data-v="1.5"]');await C('#side [data-a="done"]');
await open('gridset');await C('[data-a="gset"][data-v="num:l"]');await open('gridset');await C('[data-a="gset"][data-v="line:main"]');await open('gridset');await C('[data-a="gset"][data-v="paper:ivory"]');
await open('gridset');await C('[data-a="gset"][data-v="wide:w"]');
const gw=await pg.$eval('#bot .grid',e=>e.offsetWidth);ok(gw>600,'more room for the calendar',gw);
const maxR=await pg.$$eval('#bot .coll .slot',a=>Math.max(...a.map(e=>e.offsetLeft+e.offsetWidth)));const cwid=await pg.$eval('#bot #coll',e=>e.offsetWidth);ok(maxR<=cwid+2,'collage photos shrink to fit',[maxR,cwid]);
// finished status resets when a birthday changes
await C('[data-a="fin"]');let st=await pg.$eval('.mstrip [data-m="1"], [data-m="1"]',e=>e.className+' '+e.textContent).catch(()=>'');
await C('#datesbtn');await pg.evaluate(()=>{const r=[...document.querySelectorAll('.fam[data-f]')].find(r=>r.querySelector('[data-k=name]').value==='Pepe');const i=r.querySelector('[data-k=name]');i.value='Pepe G';i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}))});await W(300);await C('[data-x="close"]');
const fin=await pg.evaluate(()=>document.querySelector('[data-a="unfin"]')!==null);ok(!fin,'finished mark cleared after a birthday change');
// page view: picture page only, then make the PDF
await pg.evaluate(()=>document.querySelector('[data-pv="top"]').click());await W(200);
await pg.evaluate(()=>{const o=URL.createObjectURL;window._b=[];URL.createObjectURL=x=>{window._b.push(x);return o(x)}});
await pg.screenshot({path:OUT+'/editor.png'});
await C('#pdf');await W(2500);await C('[data-x="one"]');
for(let i=0;i<120;i++){await W(500);const t=await pg.$eval('#box h3',e=>e.textContent).catch(()=>'');if(/ready|wrong/.test(t)){console.log('pdf:',t);break}}
let b64=await pg.evaluate(async()=>{const bl=window._b.filter(x=>x.type==='application/pdf').pop();const buf=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(OUT+'/feb.pdf',Buffer.from(b64,'base64'));await C('[data-x="close"]').catch(()=>{});
await pg.evaluate(()=>document.querySelector('[data-pv="both"]').click());
await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(400);
await C('#pdf');await W(2500);await C('[data-x="one"]');
for(let i=0;i<120;i++){await W(500);const t=await pg.$eval('#box h3',e=>e.textContent).catch(()=>'');if(/ready|wrong/.test(t)){console.log('pdf:',t);break}}
b64=await pg.evaluate(async()=>{const bl=window._b.filter(x=>x.type==='application/pdf').pop();const buf=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(OUT+'/jan.pdf',Buffer.from(b64,'base64'));
await b.close()})();
