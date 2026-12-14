const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/dec';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));const C=async s=>{const e=await pg.waitForSelector(s,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await e.click();await W(250)};
const pick=async n=>{await pg.waitForSelector('.lp');await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l.querySelector('button').click()},n);await W(400)};
const typeSel=async t=>{await pg.keyboard.down('Control');await pg.keyboard.press('a');await pg.keyboard.up('Control');await pg.keyboard.type(t);await pg.evaluate(()=>document.activeElement.blur());await W(200)};
const setText=async(props)=>pg.evaluate(()=>0);
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await C('[data-x="mine"]');await W(400);
await C('#libbtn');const [fc]=await Promise.all([pg.waitForFileChooser(),C('[data-x="addnew"]')]);const ph=fs.readdirSync('/home/claude/photos').filter(f=>/^(big_12|big_06|big_09|m12_|m11_|face_)/.test(f)).map(f=>'/home/claude/photos/'+f);await fc.accept(ph);await W(6000);await C('[data-x="close"]');
await C('#datesbtn');await C('[data-x="paste"]');
await pg.type('#pl',`Daniel & Erika anniversary, 12/28/2002\nKen & Carolyn anniversary, 12/31/1983\nOscar, 12/1/1980\nPepe, 12/2/1971\nAitor, 12/4/2005\nJon, 12/23/2007\nGrandpa, 12/28/1948\nGrandma, 12/31/1950`);
await C('[data-x="addlist"]');await C('[data-x="addok"]');
for(const [n,f] of [['Oscar','face_1'],['Pepe','face_2'],['Aitor','face_3'],['Jon','face_4'],['Grandpa','face_5'],['Grandma','face_6']]){await pg.evaluate(n=>{const r=[...document.querySelectorAll('.fam[data-f]')].find(r=>r.querySelector('[data-k=name]').value===n);r.querySelector('[data-x=pic]').click()},n);await W(200);await pick(f)}
await C('[data-x="close"]');
await pg.evaluate(()=>document.querySelector('[data-m="11"]').click());await W(400);
await C('[data-a="frame"][data-v="double"]');
await C('#tp');await pick('big_12');await C('#side [data-a="done"]');
await C('[data-a="addinset"]');await pick('big_06');await C('#side [data-a="done"]');
await C('[data-a="addinset"]');await pick('big_09');
await pg.evaluate(()=>0);
// move 2nd inset to the right of the first by nudging via data (drag)
const sl=await pg.$$('#top .layer .slot');const bb=await sl[1].boundingBox();await pg.mouse.move(bb.x+50,bb.y+50);await pg.mouse.down();await pg.mouse.move(bb.x+50+220*0.87,bb.y+50,{steps:10});await pg.mouse.up();await W(300);await C('#side [data-a="done"]');
// title
await C('#top .tbox');await typeSel('THE VISIT OF THE MAGI');
await C('#side [data-a="tfont"][data-v="slab"]');
await pg.evaluate(()=>document.querySelector('[data-g=color]').open=true);await W(100);
await C('[data-a="tcolor"][data-v="#c2183a"]');await C('[data-a="toutline"][data-v="#ffffff"]');
await pg.evaluate(()=>document.querySelector('[data-g=color]').open=true);await W(100);
const g=await pg.$('.grip');const gb=await g.boundingBox();await pg.mouse.move(gb.x+20,gb.y+10);await pg.mouse.down();await pg.mouse.move(gb.x+20+260,gb.y+40,{steps:10});await pg.mouse.up();await W(200);
await C('#side [data-a="done"]');
await C('#side [data-a="addtop"]');await typeSel('Family visits = Fun\n1st Visit of Jesus = Salvation!\n2nd Visit of Jesus = Eternal King!');
await C('#side [data-a="tfont"][data-v="tall"]');await pg.evaluate(()=>document.querySelector('[data-g=color]').open=true);await W(100);await C('[data-a="tcolor"][data-v="#c2183a"]');await C('[data-a="toutline"][data-v="#ffffff"]');await C('#side [data-a="tsmall"]');
const g2=await pg.$('.grip');const g2b=await g2.boundingBox();await pg.mouse.move(g2b.x+20,g2b.y+10);await pg.mouse.down();await pg.mouse.move(g2b.x+20+240,g2b.y-90,{steps:10});await pg.mouse.up();await W(200);
await C('#side [data-a="done"]');
await C('#cap');await typeSel('Wylie house in snow, Texas (2010); [Inserts: Arches NP, UT (2020) / Rhode Island, 2008]');
// month title style
await pg.evaluate(()=>document.querySelector('[data-g=mtitle]').open=true);await W(100);await C('[data-a="tfontm"][data-v="comic"]');
// verse on collage
await C('#side [data-a="addbot"]');await typeSel('“Where is he who has been born king of the Jews?”\nWhen the wise men saw the star again\nthey were filled with joy!\n– Matthew 2:2,11');
await C('#side [data-a="tsmall"]');await C('#side [data-a="tsmall"]');await C('#side [data-a="tsmall"]');
await pg.evaluate(()=>document.querySelector('[data-g=pos]').open=true);await W(100);await C('[data-a="tcenter"]');await pg.evaluate(()=>{const g=document.querySelector('[data-g=color]');if(g)g.open=true});await W(100);await C('[data-a="toutline"][data-v="main"]');
await C('#side [data-a="done"]');
await C('#side [data-a="fill"]');for(const n of ['m12_1','m12_2','m12_3','m12_4','m12_5','m12_6','m11_1']){await pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>x.querySelector('span').textContent===n);l.querySelector('button').click()},n);await W(60)}
await C('[data-x="usemany"]');await W(500);
// captions on two photos with box
const s0=(await pg.$$('#bot .coll .slot'))[0];const s0b=await s0.boundingBox();await pg.mouse.click(s0b.x+s0b.width/2,s0b.y+s0b.height/2);await W(300);
await pg.$eval('#scap',e=>{e.value='June 2025';e.dispatchEvent(new Event('input',{bubbles:true}))});await W(100);await pg.evaluate(()=>document.activeElement.blur());await W(200);
await C('[data-a="scappos"][data-v="bottom"]');await C('[data-a="scapbg"][data-v="main"]');await C('#side [data-a="done"]');
// photo in the blank cells
await C('[data-a="addpage"]');await pick('m11_2');await C('#side [data-a="done"]');
{const el=await pg.$('#bot .layer .slot');const bb=await el.boundingBox();await pg.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await pg.mouse.down();for(let k=1;k<=8;k++){await pg.mouse.move(bb.x+bb.width/2+33*k/8,bb.y+bb.height/2+97*k/8);await W(30)}await pg.mouse.up();await W(300)}
await pg.evaluate(()=>{document.querySelector('[data-pv="both"]').click()});
await pg.screenshot({path:OUT+'/editor.png',fullPage:false});
await pg.evaluate(()=>{const o=URL.createObjectURL;window._b=[];URL.createObjectURL=x=>{window._b.push(x);return o(x)}});
await C('#pdf');await W(2500);await C('[data-x="one"]');
for(let i=0;i<120;i++){await W(500);const t=await pg.$eval('#box h3',e=>e.textContent).catch(()=>'');if(/ready|wrong/.test(t)){console.log('pdf:',t);break}}
const b64=await pg.evaluate(async()=>{const bl=window._b.filter(x=>x.type==='application/pdf').pop();const buf=new Uint8Array(await bl.arrayBuffer());let s='';for(let i=0;i<buf.length;i+=8192)s+=String.fromCharCode.apply(null,buf.subarray(i,i+8192));return btoa(s)});
fs.writeFileSync(OUT+'/dec.pdf',Buffer.from(b64,'base64'));
await b.close()})();
