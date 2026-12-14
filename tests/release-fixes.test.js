const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/shots6';
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const setup=async pg=>{await pg.setViewport({width:1440,height:950});await pg.setRequestInterception(true);pg.on('request',r=>/^(file|blob|data):/.test(r.url())?r.continue():r.abort());pg.on('pageerror',e=>console.log('PAGEERR '+e.message))};
const pg=await b.newPage();await setup(pg);
const W=ms=>new Promise(r=>setTimeout(r,ms));const C=async s=>{const e=await pg.waitForSelector(s,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await e.click();await W(250)};
const T=async(l,f)=>{try{const r=await f();console.log((r===false?'FAIL ':'ok   ')+l+(r!==true&&r!==false&&r!==undefined?' -> '+JSON.stringify(r):''))}catch(e){console.log('FAIL '+l+' '+e.message.split('\n')[0])}};
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await C('[data-x="mine"]');await W(400);
await C('#libbtn');const [fc]=await Promise.all([pg.waitForFileChooser(),C('[data-x="addnew"]')]);await fc.accept(['/home/claude/photos/big_01.jpg','/home/claude/photos/big_02.jpg']);await W(3000);await C('[data-x="close"]');
await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(300);
await C('#side [data-a="fin"]');
await T('January finished',()=>pg.$eval('[data-m="0"] .pm',e=>e.className.includes('done')));
await pg.evaluate(()=>document.querySelector('#bot .day[data-d="9"]').click());await W(300);await C('[data-x="note"]');await pg.type('#nt','Dentist');await C('[data-x="savenote"]');await C('[data-x="close"]');
await T('editing un-finishes it',async()=>{const c=await pg.$eval('[data-m="0"] .pm',e=>e.className);const t=await pg.$eval('#side .fin',e=>e.innerText);return !c.includes('done')?t.slice(0,60):false});
await C('#side [data-a="fin"]');
await C('#calbtn');await C('[data-x="newyear"]');await C('[data-x="go"]');await W(1500);
await T('new year starts with nothing finished',()=>pg.evaluate(()=>[...document.querySelectorAll('.pm-done')].length===0));
// library remove asks first
await C('#libbtn');await pg.evaluate(()=>[...document.querySelectorAll('[data-x=rm]')][0].click());await W(200);
await T('remove asks first',()=>pg.evaluate(()=>[...document.querySelectorAll('[data-x=rm]')][0].textContent));
await pg.evaluate(()=>[...document.querySelectorAll('[data-x=rm]')][0].click());await W(400);
await T('removed after confirm',()=>pg.$$eval('.lp',l=>l.length));await C('[data-x="close"]');
// page view switch
await pg.evaluate(()=>document.querySelector('[data-m="2"]').click());await W(300);
await C('[data-pv="bot"]');await T('calendar page only',()=>pg.evaluate(()=>getComputedStyle(document.querySelector('#top').parentElement).display==='none'&&getComputedStyle(document.querySelector('#botwrap')).display!=='none'));
await pg.screenshot({path:OUT+'/botonly.png'});await C('[data-pv="both"]');
// overview closes when switching calendars
await C('#ovbtn');await W(1200);await C('#calbtn');await pg.evaluate(()=>[...document.querySelectorAll('[data-x=open]')][0].click());await W(1500);
await T('all pages closed after switching',()=>pg.evaluate(()=>!document.body.classList.contains('ovmode')));
// IndexedDB fails but localStorage works -> still "not saved"
await pg.evaluate(()=>{IDBDatabase.prototype.transaction=function(){throw new Error('broken')}});
await pg.evaluate(()=>document.querySelector('[data-m="4"]').click());await W(900);
await T('IDB failure reported',()=>pg.$eval('#saved',e=>e.textContent));
await pg.reload();await W(1800);
// welcome back after a few hours
await pg.evaluate(async()=>{const db=await new Promise(r=>{const q=indexedDB.open('calmaker',1);q.onsuccess=()=>r(q.result)});const cur=await new Promise(r=>{const q=db.transaction('kv').objectStore('kv').get('cur');q.onsuccess=()=>r(q.result)});const j=await new Promise(r=>{const q=db.transaction('kv').objectStore('kv').get('cal:'+cur);q.onsuccess=()=>r(q.result)});const st=JSON.parse(j);st.savedAt=Date.now()-2*86400e3;await new Promise(r=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(JSON.stringify(st),'cal:'+cur);t.oncomplete=r});localStorage.clear()});
await pg.reload();await W(2200);
await T('welcome back shown',()=>pg.$eval('#box',e=>e.innerText.replace(/\n+/g,' | ').slice(0,200)));
await pg.screenshot({path:OUT+'/welcomeback.png'});
// restore fails cleanly when picture storage fails
await pg.evaluate(()=>document.querySelector('#dlg').classList.remove('open'));
fs.writeFileSync('/tmp/bk2.json',fs.readFileSync('/tmp/allbk.json'));
await pg.evaluate(()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(String(k).startsWith('img:'))throw new Error('quota');return o.call(this,v,k)}});
const n0=await pg.evaluate(async()=>{document.querySelector('#calbtn').click();await new Promise(r=>setTimeout(r,300));const n=document.querySelectorAll('.calrow').length;document.querySelector('[data-x=close]').click();return n});
const inp=await pg.$('#bfile');await inp.uploadFile('/tmp/bk2.json');await W(3000);
await T('restore failure message',()=>pg.$eval('#box h3',e=>e.textContent));
await pg.evaluate(()=>document.querySelector('[data-x=close]').click());await W(200);
await T('no calendars added',()=>pg.evaluate(async n0=>{document.querySelector('#calbtn').click();await new Promise(r=>setTimeout(r,300));return document.querySelectorAll('.calrow').length===n0},n0));
await b.close()})();
