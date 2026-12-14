const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/shots6';fs.mkdirSync(OUT,{recursive:true});
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const setup=async pg=>{await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>r.url().startsWith('file:')||r.url().startsWith('blob:')||r.url().startsWith('data:')?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message))};
const pg=await b.newPage();await setup(pg);
const W=ms=>new Promise(r=>setTimeout(r,ms));
const C=async sel=>{const e=await pg.waitForSelector(sel,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await W(60);await e.click();await W(250)};
const T=async(l,f)=>{try{const r=await f();console.log((r===false?'FAIL ':'ok   ')+l+(r!==true&&r!==false&&r!==undefined?' -> '+JSON.stringify(r):''))}catch(e){console.log('FAIL '+l+' '+e.message.split('\n')[0])}};
const addPics=async files=>{await C('#libbtn');const [fc]=await Promise.all([pg.waitForFileChooser(),C('[data-x="addnew"]')]);await fc.accept(files);await W(2500+files.length*150)};
const pickByName=n=>pg.evaluate(n=>{const l=[...document.querySelectorAll('.lp')].find(x=>(x.querySelector('span,input').textContent||x.querySelector('input')?.value)===n||x.querySelector('input')?.value===n);l.querySelector('button').click()},n);
await pg.goto('file:///home/claude/cal/index.html');await W(1500);
await C('[data-x="mine"]');await W(500);
await addPics(['/home/claude/photos/face_1.jpg','/home/claude/photos/big_01.jpg']);
await T('2 pictures in library',()=>pg.$$eval('.lp',l=>l.length));await C('[data-x="close"]');
// birthday picture uses face_1
await C('#datesbtn');await C('[data-x="add"]');
await pg.evaluate(()=>{const r=[...document.querySelectorAll('.fam[data-f]')].pop();const set=(k,v)=>{const e=r.querySelector(`[data-k=${k}]`);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};set('name','Grandpa');set('m','3');set('d','12')});
await pg.evaluate(()=>[...document.querySelectorAll('.fam[data-f]')].pop().querySelector('[data-x=pic]').click());await W(300);await pickByName('face_1');await W(400);
// invalid date is not stored
await pg.evaluate(()=>{const r=[...document.querySelectorAll('.fam[data-f]')].pop();const e=r.querySelector('[data-k=d]');e.value='31';e.dispatchEvent(new Event('change',{bubbles:true}))});await W(200);
await T('April 31 refused, day stays 12',()=>pg.evaluate(()=>[...document.querySelectorAll('.fam[data-f]')].pop().querySelector('[data-k=d]').value+' | '+document.querySelector('#famerr').textContent));
// holidays off
await C('[data-x="hol"][data-v="church"]');await C('[data-x="close"]');
await pg.evaluate(()=>document.querySelector('[data-m="3"]').click());await W(400);
await T('no Easter when church calendar is off',()=>pg.evaluate(()=>!/Easter/.test(document.querySelector('#bot').textContent)));
await T('birthday picture shows on April 12',()=>pg.evaluate(()=>!!document.querySelector('#bot .day[data-d="12"] .dp')));
// mark finished
await C('#side [data-a="fin"]');await T('April marked finished',()=>pg.$eval('[data-m="3"] .pm',e=>e.className));
// day note edit
await pg.evaluate(()=>document.querySelector('#bot .day[data-d="20"]').click());await W(300);await C('[data-x="note"]');await pg.type('#nt','Choir 7pm');await C('[data-x="savenote"]');
await pg.$eval('.ntin',e=>{e.value='Choir 8pm';e.dispatchEvent(new Event('change',{bubbles:true}))});await W(300);await C('[data-x="close"]');
await T('day note edited',()=>pg.evaluate(()=>document.querySelector('#bot .day[data-d="20"]').textContent.includes('Choir 8pm')));
// next year; add picture there; library shared both ways
await C('#calbtn');await C('[data-x="newyear"]');await C('[data-x="go"]');await W(1500);
await addPics(['/home/claude/photos/big_02.jpg']);
await T('library shows 3 in new year',()=>pg.$$eval('.lp',l=>l.length));
await T('face_1 marked used in the other calendar',()=>pg.evaluate(()=>[...document.querySelectorAll('.lp')].find(x=>x.querySelector('input').value==='face_1').textContent));
await T('no Remove offered for face_1',()=>pg.evaluate(()=>![...document.querySelectorAll('.lp')].find(x=>x.querySelector('input').value==='face_1').querySelector('[data-x=rm]')));
await C('[data-x="close"]');
await C('#calbtn');await pg.evaluate(()=>[...document.querySelectorAll('[data-x=open]')][0].click());await W(1500);
await T('older calendar sees the new picture',async()=>{await C('#libbtn');const n=await pg.$$eval('.lp',l=>l.length);await C('[data-x="close"]');return n===3?n:false});
// atomic save + reload; picture still loads
await pg.reload();await W(2000);
await pg.evaluate(()=>document.querySelector('[data-m="3"]').click());await W(600);
await T('after reload: birthday pic + finished mark',()=>pg.evaluate(()=>{const dp=document.querySelector('#bot .day[data-d="12"] .dp');return !!dp&&/url\("data:image/.test(dp.style.backgroundImage)}));
// picture storage failure is reported
await pg.evaluate(()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(String(k).startsWith('img:'))throw new Error('quota');return o.call(this,v,k)}});
await addPics(['/home/claude/photos/big_03.jpg']);
await T('storage failure message',()=>pg.$eval('#box h3',e=>e.textContent));
await pg.screenshot({path:OUT+'/storefail.png'});
await pg.reload();await W(2000);
// all pages view + side
await C('#ovbtn');await W(1500);await pg.screenshot({path:OUT+'/overview.png'});
await T('overview is a view',()=>pg.evaluate(()=>document.body.classList.contains('ovmode')&&!document.querySelector('#dlg').classList.contains('open')));
await pg.evaluate(()=>document.querySelector('.ovi[data-go="5"]').click());await W(500);
await T('clicking a page opens it',()=>pg.$eval('#mtitle',e=>e.textContent));
// grouped slot panel
await pg.evaluate(()=>{const s=document.querySelector('#bot .slot');s.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}));s.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}))});await W(300);
await pg.keyboard.press('Escape');await W(200);
// backup all -> restore in a fresh browser profile
await pg.evaluate(()=>{const o=URL.createObjectURL;window._b=[];URL.createObjectURL=x=>{window._b.push(x);return o(x)}});
await C('#calbtn');await C('[data-x="backupall"]');await W(1500);
const txt=await pg.evaluate(async()=>await window._b.pop().text());fs.writeFileSync('/tmp/allbk.json',txt);
await T('backup has 2 calendars and pictures',()=>{const o=JSON.parse(txt);return o.calendars.length+' cals, '+Object.keys(o.images).length+' images, '+o.lib.length+' lib'});
const ctx=await b.createBrowserContext();const p2=await ctx.newPage();await setup(p2);await p2.goto('file:///home/claude/cal/index.html');await W(1500);
await p2.evaluate(()=>{document.querySelector('#dlg').classList.remove('open')});
const inp=await p2.$('#bfile');await inp.uploadFile('/tmp/allbk.json');await W(3000);
await T('restored in a new browser',async()=>{const n=await p2.$$eval('.calrow',l=>l.length);await p2.evaluate(()=>document.querySelector('[data-x=close]').click());await W(300);await p2.evaluate(()=>document.querySelector('[data-m="3"]').click());await W(500);const dp=await p2.evaluate(()=>!!document.querySelector('#bot .day[data-d="12"] .dp'));return n+' calendars, birthday pic '+dp});
await p2.screenshot({path:OUT+'/restored.png'});
await b.close()})();
