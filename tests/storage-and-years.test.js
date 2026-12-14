const p=require('puppeteer-core'),fs=require('fs');const OUT='/home/claude/shots5';
(async()=>{
const b=await p.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--allow-file-access-from-files'],headless:'new'});
const pg=await b.newPage();await pg.setViewport({width:1440,height:950});
await pg.setRequestInterception(true);pg.on('request',r=>r.url().startsWith('file:')?r.continue():r.abort());
const errs=[];pg.on('pageerror',e=>errs.push('ERR '+e.message));
const W=ms=>new Promise(r=>setTimeout(r,ms));
const C=async sel=>{const e=await pg.waitForSelector(sel,{timeout:4000});await e.evaluate(x=>x.scrollIntoView({block:'center'}));await W(60);await e.click();await W(200)};
const T=async(l,f)=>{try{const r=await f();console.log((r===false?'FAIL ':'ok   ')+l+(r!==true&&r!==false&&r!==undefined?' -> '+JSON.stringify(r):''))}catch(e){console.log('FAIL '+l+' '+e.message.split('\n')[0])}};
// legacy single-calendar data from the first version
await pg.goto('file:///home/claude/cal/index.html');await W(1500);await pg.keyboard.press('Escape');await pg.evaluate(()=>{document.querySelector('#dlg').classList.remove('open');document.querySelector('[data-m="2"]').click()});await W(900);
await pg.evaluate(async()=>{const st=JSON.parse(localStorage.getItem('calmaker-state'));st.year=2025;st.demo=undefined;st.own=1;st.months[0].texts[0].text='Legacy January 2025';delete st.demo;
 await new Promise(r=>{const q=indexedDB.open('calmaker',1);q.onsuccess=()=>{const t=q.result.transaction('kv','readwrite');const o=t.objectStore('kv');o.clear();o.put(JSON.stringify(st),'state');t.oncomplete=r}});localStorage.clear()});
await pg.reload();await W(1800);
await T('legacy calendar loads',()=>pg.evaluate(()=>document.querySelector('#calbtn').textContent.includes('2025')));
await T('saved status text',async()=>{await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(900);return pg.$eval('#saved',e=>e.textContent)});
await pg.screenshot({path:OUT+'/h1440.png',clip:{x:0,y:0,width:1440,height:200}});
// new year from this one
await C('#calbtn');await pg.screenshot({path:OUT+'/cals1.png'});
await C('[data-x="newyear"]');await C('[data-x="go"]');await W(1200);
await T('new calendar is 2026',()=>pg.$eval('#calbtn',e=>e.textContent));
await T('cover year token updated',()=>pg.evaluate(()=>[...document.querySelectorAll('#top .tbox')].map(e=>e.textContent).join('|')));
await C('#calbtn');await pg.screenshot({path:OUT+'/cals2.png'});
await T('two calendars listed',()=>pg.$$eval('.calrow',l=>l.length));
await C('[data-x="open"]');await W(1200);
await T('old calendar intact',async()=>{await pg.evaluate(()=>document.querySelector('[data-m="0"]').click());await W(300);return pg.evaluate(()=>[...document.querySelectorAll('#top .tbox')].map(e=>e.textContent).join('|'))});
await pg.reload();await W(1800);
await T('after reload still 2025 and 2 calendars',async()=>{await C('#calbtn');const n=await pg.$$eval('.calrow',l=>l.length);const t=await pg.$eval('#calbtn',e=>e.textContent);await C('[data-x="close"]');return t+' / '+n});
// dates: Feb 31 and Feb 29
await C('#datesbtn');await C('[data-x="add"]');
await pg.evaluate(()=>{const r=[...document.querySelectorAll('.fam[data-f]')].pop();const set=(k,v)=>{const e=r.querySelector(`[data-k=${k}]`);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};set('name','Leap Larry');set('m','1');set('d','31')});await W(200);
await T('Feb 31 flagged',()=>pg.$eval('#famerr',e=>e.textContent));
await pg.screenshot({path:OUT+'/dates.png'});
await pg.evaluate(()=>{const r=[...document.querySelectorAll('.fam[data-f]')].pop();const e=r.querySelector('[data-k=d]');e.value='29';e.dispatchEvent(new Event('change',{bubbles:true}))});
await C('[data-x="close"]');await pg.evaluate(()=>document.querySelector('[data-m="1"]').click());await W(400);
await T('Feb 29 shows on 28 in 2025',()=>pg.evaluate(()=>{const d=document.querySelector('#bot .day[data-d="28"]');return [...document.querySelectorAll('#bot .lists')].map(x=>x.textContent).join(' / ')}));
await T('season dates 2025',()=>pg.evaluate(()=>[2,5,8,11].map(m=>{document.querySelector(`[data-m="${m}"]`).click();const d=[...document.querySelectorAll('#bot .day')].find(x=>/First day of/.test(x.textContent));return m+1+'/'+(d&&d.dataset.d)})));
// paste preview with duplicate + bad line
await C('#datesbtn');await C('[data-x="paste"]');await pg.type('#pl','Leap Larry, 2/29\nAunt May, 4/31/1950\nUncle Bob, 7/4/1960\nnonsense');await C('[data-x="addlist"]');
await T('paste preview',()=>pg.$eval('#pastebox',e=>e.innerText.replace(/\n/g,' | ')));
await pg.screenshot({path:OUT+'/paste.png'});await C('[data-x="close"]');
// save failure shows honestly
await pg.evaluate(()=>{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(){throw new Error('quota')};Storage.prototype.setItem=function(){throw new Error('quota')}});
await pg.evaluate(()=>document.querySelector('[data-m="3"]').click());await W(900);
await T('failure shown',()=>pg.$eval('#saved',e=>e.className+' : '+e.textContent));
await pg.screenshot({path:OUT+'/fail.png',clip:{x:0,y:0,width:1440,height:120}});
await pg.reload();await W(1500);
// widths
for(const w of [1280,1024]){await pg.setViewport({width:w,height:900});await W(500);await pg.screenshot({path:OUT+`/h${w}.png`})}
await pg.setViewport({width:390,height:844,isMobile:true});await W(600);await pg.screenshot({path:OUT+'/m390.png'});
await pg.setViewport({width:1440,height:950});await W(400);
await C('#libbtn');await pg.screenshot({path:OUT+'/lib.png'});await C('[data-x="close"]');
await C('#pdf');await W(1500);await pg.screenshot({path:OUT+'/print.png'});
console.log(errs.join('\n'));await b.close()})();
