const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ls={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){toast('Could not save, storage is full or blocked')}if(k.startsWith('rs_')){fsQueue();bkQueue()}}};

/* ---- data file on disk (File System Access API) ---- */
const FS={h:null,ok:false,t:null};
const canFS=!!window.showSaveFilePicker;
const idb=()=>new Promise((res,rej)=>{const r=indexedDB.open('rs_fs',1);r.onupgradeneeded=()=>r.result.createObjectStore('k');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
async function idbGet(k){const d=await idb();return new Promise(r=>{const q=d.transaction('k').objectStore('k').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)})}
async function idbSet(k,v){const d=await idb();return new Promise(r=>{const t=d.transaction('k','readwrite');t.objectStore('k').put(v,k);t.oncomplete=()=>r()})}
function fsStatus(m,warn){const e=$('#fsb');e.textContent=m;e.className='fsb'+(warn?' warn':'')}
function fsQueue(){if(!FS.ok)return;clearTimeout(FS.t);FS.t=setTimeout(fsWrite,400)}
async function fsWrite(){if(!FS.h||!FS.ok)return;
 try{const w=await FS.h.createWritable();await w.write(JSON.stringify({settings:S,records:R},null,1));await w.close();fsStatus('✓ Data file connected: '+FS.h.name+' (saved '+new Date().toLocaleTimeString()+')')}
 catch(e){FS.ok=false;fsStatus('⚠ Could not write to the data file. Click here to reconnect.',true)}}
async function fsLoad(replace){try{const t=await (await FS.h.getFile()).text();if(!t.trim())return;const j=JSON.parse(t);if(!Array.isArray(j.records))return;
 if(replace)R=j.records;else{j.records.forEach(x=>{const i=R.findIndex(y=>y.id===x.id);if(i>=0)R[i]=x;else R.push(x)});R.sort((a,b)=>String(b.date).localeCompare(String(a.date)))}
 if(j.settings)S=Object.assign(S,j.settings,{jn:Math.max(S.jn||0,j.settings.jn||0)});
 try{localStorage.setItem('rs_rec',JSON.stringify(R));localStorage.setItem('rs_set',JSON.stringify(S))}catch(e){}}catch(e){}}
function fsRefresh(){initSettings();renderRec();update()}
async function fsConnect(mode){try{
 const types=[{description:'Repair slip data',accept:{'application/json':['.json']}}];
 const h=mode==='open'?(await showOpenFilePicker({types}))[0]:await showSaveFilePicker({suggestedName:'repair-slips-data.json',types});
 if(await h.requestPermission({mode:'readwrite'})!=='granted')return;
 FS.h=h;FS.ok=true;await idbSet('h',h);await fsLoad(false);fsRefresh();await fsWrite();toast('Data file connected')}catch(e){}}
function fsMsg(){if(FS.ok)fsStatus('✓ Data file connected: '+FS.h.name);else if(FS.h)fsStatus('Click here to reconnect your data file ('+FS.h.name+')',true);else fsStatus('⚠ Your data is only in this browser. Click here to choose a data file so it is never lost.',true)}
async function fsBanner(){let did=false;
 if(canFS&&BK.d&&!BK.ok){did=true;try{if(await BK.d.requestPermission({mode:'readwrite'})==='granted'){BK.ok=true;bkWrite()}}catch(e){}}
 if(canFS&&FS.h&&!FS.ok){did=true;try{if(await FS.h.requestPermission({mode:'readwrite'})==='granted'){FS.ok=true;await fsLoad(true);fsRefresh();await fsWrite()}}catch(e){}}
 if(!did)tab('Set');else if(!FS.h||FS.ok)fsMsg()}
async function fsInit(){
 if(!canFS){fsStatus('Data is stored on this phone only. Download a backup regularly: Settings, then Download backup.',true);return}
 try{FS.h=await idbGet('h')}catch(e){}
 if(!FS.h){fsStatus('⚠ Your data is only in this browser. Click here to choose a data file so it is never lost.',true);return}
 try{if(await FS.h.queryPermission({mode:'readwrite'})==='granted'){FS.ok=true;await fsLoad(true);fsRefresh();fsStatus('✓ Data file connected: '+FS.h.name)}
 else fsStatus('Click here to reconnect your data file ('+FS.h.name+')',true)}catch(e){fsStatus('Click here to reconnect your data file',true)}}

/* ---- automatic daily backups into a chosen folder ---- */
const BK={d:null,ok:false,t:null};
async function bkWrite(){if(!BK.d||!BK.ok)return;try{
 const fh=await BK.d.getFileHandle('repair-slips-backup-'+today()+'.json',{create:true});const w=await fh.createWritable();await w.write(JSON.stringify({settings:S,records:R},null,1));await w.close();
 const names=[];for await(const [n] of BK.d.entries())if(/^repair-slips-backup-\d{4}-\d{2}-\d{2}\.json$/.test(n))names.push(n);
 names.sort().reverse();for(const n of names.slice(30))await BK.d.removeEntry(n);
 $('#bkst').textContent='Last backup '+new Date().toLocaleString()+' in folder "'+BK.d.name+'". One file per day, the latest 30 are kept.'}
 catch(e){BK.ok=false;$('#bkst').textContent='Backup folder is not accessible. Choose it again.'}}
function bkQueue(){if(!BK.ok)return;clearTimeout(BK.t);BK.t=setTimeout(bkWrite,3000)}
async function bkChoose(){if(!window.showDirectoryPicker){toast('Use Chrome or Edge on a computer');return}try{const d=await showDirectoryPicker({mode:'readwrite'});BK.d=d;BK.ok=true;await idbSet('bk',d);await bkWrite();toast('Backup folder set')}catch(e){}}
async function bkInit(){if(!canFS){return}try{BK.d=await idbGet('bk')}catch(e){}
 if(!BK.d){$('#bkst').textContent='No backup folder chosen yet.';return}
 try{if(await BK.d.queryPermission({mode:'readwrite'})==='granted'){BK.ok=true;bkWrite()}
 else{$('#bkst').textContent='Click the yellow bar at the top to reconnect the backup folder ("'+BK.d.name+'").';if(!$('#fsb').classList.contains('warn'))fsStatus('Click here to reconnect your backup folder ("'+BK.d.name+'")',true)}}catch(e){}}
async function startup(){await fsInit();await bkInit()}
$('#fsb').addEventListener('click',fsBanner);
const DT={
tc:"We are not responsible for loss of data, apps, SIM or memory cards. Please back up before repair. We are not responsible for damage that existed before the repair and is not listed on this slip. Please keep this slip; it is needed to collect the device.",
t0:"This estimate is valid for {ev} days. No work starts until you approve it. The final price may change if more faults are found; we will tell you before doing any extra work.",
t1:"The device was received in the condition listed on this slip. The expected date is an estimate and may change if parts are delayed. Parts ordered specially for your device cannot be returned or refunded once ordered.",
t2:"We will contact you before doing any work that was not in the estimate. Phones with earlier water damage, earlier repairs or weak circuit boards can develop new faults during repair; we cannot guarantee against these. The expected date may change if parts are delayed.",
t3:"Your device is ready. Please collect it within {cd} days and pay the balance shown. Please check the device before you leave. After {cd} days a storage charge of {cur}{sf} per day applies.",
t4:"{warranty} By collecting the device you confirm it was returned working and with the items listed. Please bring this receipt for any warranty claim.",
t5:"This job was cancelled. The device is returned as received. Any advance paid is refunded after deducting the cost of parts already ordered for this job.",
twarr:"Items marked (W) carry a warranty of {warr} days from delivery. The warranty covers the marked part and our workmanship on it only, not physical damage, liquid damage, or opening or repair by anyone else. Other items carry no warranty.",
tnow:"No warranty is given on this repair unless it is stated on this slip.",
ev:"7",cd:"15",sf:"10"};
let S=Object.assign({...DT,insta:'',review:'',promo:'Hello {name}, this is {shop}. This month we have a special offer on screen and battery replacements. Show this message at the shop to claim it. Follow us on Instagram @{insta} for more offers!',cc:'91',shop:'Your Repair Shop',addr:'Shop address, City',ph:'',gst:'',cur:'₹',paper:'a5',jn:0,terms:'Estimate is valid for 7 days and may change if further faults are found. Please back up your data; we are not responsible for data loss. Devices not collected within 30 days of the ready notice may be disposed of. Warranty covers the replaced part only, not physical or liquid damage. Please bring this slip when collecting the device.'},ls.get('rs_set',{}));
let R=ls.get('rs_rec',[]);
let cur={id:null,no:null,date:null,items:[{d:'',q:1,p:'',w:false}]};
const F=['cname','cphone','brand','imei','issue','disc','adv','warr','eta','status','notes'];
const STATUS=['Estimate given','Received','In repair','Ready','Delivered','Cancelled'];
const money=n=>S.cur+(+n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const nextNo=()=>'JB-'+String((S.jn||0)+1).padStart(4,'0');
const hasW=d=>{const it=d.items||[];return it.some(i=>i.w)||(it.length>0&&it.every(i=>i.w===undefined)&&+d.warr>0)};
function termsFor(d,stageOnly){const i=Math.max(STATUS.indexOf(d.status),0),w=hasW(d);
 let st=(S['t'+i]||'').replace('{warranty}',w?S.twarr:S.tnow);
 if(w&&i<4)st+=' Items marked (W) carry a warranty of {warr} days from delivery.';
 return ((stageOnly?'':(S.tc||'')+' ')+st).replace(/\{cur\}/g,S.cur).replace(/\{warr\}/g,+d.warr||0).replace(/\{cd\}/g,S.cd).replace(/\{sf\}/g,S.sf).replace(/\{ev\}/g,S.ev).replace(/\s+/g,' ').trim()}
const titleOf=d=>d.status==='Delivered'?'REPAIR RECEIPT':(d.status==='Estimate given'?'REPAIR ESTIMATE':'REPAIR JOB SLIP');
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return ymd(d)};
const daysBetween=(a,b)=>Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/864e5);
const fmtD=s=>{if(!s)return '';const d=new Date(s+'T00:00:00');return isNaN(d)?s:d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})};
const pk=p=>String(p||'').replace(/\D/g,'').slice(-10);
function toast(t){const e=$('#toast');e.textContent=t;e.className='s';setTimeout(()=>e.className='',1800)}
function read(){const d={};F.forEach(k=>d[k]=$('#'+k).value);d.acc=$$('.acc:checked').map(x=>x.value);d.cond=$$('.cond:checked').map(x=>x.value);d.items=cur.items.map(i=>({...i}));d.id=cur.id;d.date=cur.date||today();d.deliveredOn=d.status==='Delivered'?(cur.deliveredOn||today()):'';d.no=cur.no||nextNo();return d}
function totals(d){const sub=d.items.reduce((a,i)=>a+(+i.q||0)*(+i.p||0),0),disc=+d.disc||0,adv=+d.adv||0;return{sub,disc,adv,tot:Math.max(sub-disc,0),bal:Math.max(sub-disc-adv,0)}}
function slipHTML(d){
 const t=totals(d),q=d.status!=='Delivered';
 const rows=d.items.filter(i=>i.d||+i.p).map((i,n)=>`<tr><td>${n+1}</td><td>${esc(i.d)}${i.w?' <b>(W)</b>':''}</td><td class="r">${+i.q||0}</td><td class="r">${money(i.p)}</td><td class="r">${money((+i.q||0)*(+i.p||0))}</td></tr>`).join('')||'<tr><td colspan="5">—</td></tr>';
 return `<div class="sh"><b>${esc(S.shop)}</b><div>${esc(S.addr)}</div><div>${S.ph?'Ph: '+esc(S.ph):''}${S.gst?' · GSTIN '+esc(S.gst):''}</div></div>
<div class="tt">${titleOf(d)}</div>
<div class="row"><span>No: <b>${esc(d.no)}</b></span><span>Date: ${esc(d.date)}</span></div>
<div class="bx"><div>Customer: <b>${esc(d.cname)||'—'}</b> ${esc(d.cphone)}</div><div>Device: <b>${esc(d.brand)||'—'}</b>${d.imei?' · IMEI '+esc(d.imei):''}</div><div>Problem: ${esc(d.issue)||'—'}</div>${d.acc.length?`<div>Received with: ${d.acc.map(esc).join(', ')}</div>`:''}${(d.cond&&d.cond.length)?`<div>Condition at drop-off: ${d.cond.map(esc).join(', ')}</div>`:''}</div>
<table><tr><th>#</th><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr>${rows}</table>
<table class="tot"><tr><td class="r">Subtotal</td><td class="r" style="width:90px">${money(t.sub)}</td></tr>
${t.disc?`<tr><td class="r">Discount</td><td class="r">− ${money(t.disc)}</td></tr>`:''}
<tr class="big"><td class="r">${q?'Estimated total':'Total'}</td><td class="r">${money(t.tot)}</td></tr>
${t.adv?`<tr><td class="r">Paid so far</td><td class="r">${money(t.adv)}</td></tr>`:''}
${t.adv||!q?`<tr><td class="r"><b>Balance due</b></td><td class="r"><b>${money(t.bal)}</b></td></tr>`:''}</table>
${!q&&t.tot>0&&t.bal===0?'<div class="stamp">PAID IN FULL</div>':''}
<div style="margin-top:6px">Status: <b>${esc(d.status)}</b>${d.eta?' · Expected: '+fmtD(d.eta):''}${hasW(d)&&+d.warr?(q?' · Warranty: '+esc(d.warr)+' days from delivery':' · Warranty valid until '+fmtD(addDays(d.deliveredOn||d.date,+d.warr))):''}</div>
${d.notes?`<div>Note: ${esc(d.notes)}</div>`:''}
<div class="tm"><b>Terms</b> · ${esc(termsFor(d))}</div>
<div class="sg"><span>${q?'Customer signature':'Customer signature (received in working condition)'}</span><span>Authorised signatory</span></div>`}
function update(){const e=$('#slip');e.className='p-'+S.paper;e.innerHTML=slipHTML(read());renderHist();$('#pgs').textContent='@page{margin:8mm;size:'+({a5:'A5',a4:'A4',th:'80mm auto'}[S.paper]||'A5')+'}'}
function rows(){$('#items').innerHTML=cur.items.map((it,i)=>`<div class="ir"><input list="rl" data-i="${i}" data-k="d" value="${esc(it.d)}" placeholder="Repair / part"><input type="number" min="1" data-i="${i}" data-k="q" value="${esc(it.q)}"><input type="number" min="0" data-i="${i}" data-k="p" value="${esc(it.p)}" placeholder="Price"><input type="checkbox" data-i="${i}" data-k="w"${it.w?' checked':''} title="Under warranty (W)"><button type="button" data-del="${i}">✕</button></div>`).join('')}
function fill(d){cur={id:d.id||null,no:d.no||null,date:d.date||null,deliveredOn:d.deliveredOn||null,items:(d.items&&d.items.length?d.items:[{d:'',q:1,p:'',w:false}]).map(i=>({...i}))};
 F.forEach(k=>$('#'+k).value=d[k]!=null?d[k]:(k==='warr'?'30':(k==='status'?'Received':'')));
 $$('.acc').forEach(c=>c.checked=(d.acc||[]).includes(c.value));$$('.cond').forEach(c=>c.checked=(d.cond||[]).includes(c.value));rows();update()}
function save(){const d=read();if(!d.cname&&!d.brand){toast('Add a customer or device first');return false}
 {const o=R.find(r=>r.id===d.id);d.readyOn=d.status==='Ready'?((o&&o.readyOn)||today()):''}
 d.total=totals(d).tot;d.bal=totals(d).bal;
 if(!cur.id){d.id=Date.now().toString(36);S.jn=(S.jn||0)+1;ls.set('rs_set',S)}
 const i=R.findIndex(r=>r.id===d.id);if(i>=0)R[i]=d;else R.unshift(d);
 ls.set('rs_rec',R);cur.id=d.id;cur.no=d.no;cur.date=d.date;cur.deliveredOn=d.deliveredOn;renderRec();update();toast('Saved '+d.no);return true}
function renderRec(){
 $('#cnt').textContent=R.length?'('+R.length+')':'';
 const q=$('#q').value.toLowerCase();
 const L=R.filter(r=>!q||[r.no,r.cname,r.cphone,r.brand].join(' ').toLowerCase().includes(q));
 $('#list').innerHTML=L.length?L.map(r=>`<div class="rec"><div class="i"><b>${esc(r.no)}</b> · ${esc(r.cname)||'—'}<br><small>${esc(r.brand)} · ${esc(r.date)} · ${money(r.total)}${r.bal?' · due '+money(r.bal):''}</small></div>
 <select data-st="${r.id}">${STATUS.map(s=>`<option${s===r.status?' selected':''}>${s}</option>`).join('')}</select>
 <button data-open="${r.id}">Open</button><button data-wa="${r.id}">WhatsApp</button>${r.status==='Delivered'?`<button data-thx="${r.id}">Thank you + Instagram</button>`:''}<button data-rm="${r.id}">Delete</button></div>`).join(''):'<p class="note">No records yet. Save a slip and it will appear here.</p>';renderPending();renderCust()}

/* ---- pending list, customers, marketing ---- */
const PEND=['Estimate given','Received','In repair','Ready'];
function readyText(d){const t=totals(d);return 'Hello '+(d.cname||'')+', your '+(d.brand||'phone')+' is ready for pickup at '+S.shop+'.'+(t.bal?' Balance to pay: '+money(t.bal)+'.':'')+' Slip no: '+d.no+'. Thank you!'}
function remindText(r){const t=today(),n=r.cname||'';
 if(r.status==='Ready')return readyText(r);
 if(r.status==='Estimate given')return 'Hello '+n+', the repair estimate for your '+(r.brand||'phone')+' is '+money(totals(r).tot)+' (slip '+r.no+'). Please let us know if you would like us to go ahead. - '+S.shop;
 if(r.eta&&r.eta<t)return 'Hello '+n+', sorry for the delay with your '+(r.brand||'phone')+' (slip '+r.no+'). We are still working on it and will update you shortly. Thank you for your patience. - '+S.shop;
 return 'Hello '+n+', a quick update on your '+(r.brand||'phone')+' (slip '+r.no+'): it is currently '+r.status.toLowerCase()+(r.eta?'. Expected: '+fmtD(r.eta):'')+'. - '+S.shop}
function thankText(r){return 'Thank you '+(r.cname||'')+' for choosing '+S.shop+'! '+(hasW(r)&&+r.warr?'Your repair is covered by warranty until '+fmtD(addDays(r.deliveredOn||r.date,+r.warr))+'. ':'')+(S.insta?'Follow us on Instagram @'+S.insta.replace(/^@/,'')+' for offers and repair tips. ':'')+(S.review?'If you were happy with our service, please leave a quick review: '+S.review:'')}
function promoText(c){let t=S.promo||'';if(!S.insta)t=t.replace(/\s*[^.!]*@\{insta\}[^.!]*[.!]/,'');
 return t.replace(/\{name\}/g,c.name||'there').replace(/\{shop\}/g,S.shop).replace(/\{insta\}/g,(S.insta||'').replace(/^@/,''))}
function renderPending(){const t=today();
 const od=r=>r.status!=='Ready'&&r.eta&&r.eta<t;
 const P=R.filter(r=>PEND.includes(r.status));
 P.sort((a,b)=>(od(b)-od(a))||String(a.eta||'9999').localeCompare(String(b.eta||'9999')));
 const nOd=P.filter(od).length,nRd=P.filter(r=>r.status==='Ready').length,nDue=P.filter(r=>r.eta===t&&r.status!=='Ready').length;
 $('#pcnt').textContent=nOd?'('+nOd+' overdue)':(P.length?'('+P.length+')':'');
 $('#psum').innerHTML='<b>'+P.length+'</b> in shop · <b style="color:#b42318">'+nOd+'</b> overdue · <b>'+nDue+'</b> due today · <b>'+nRd+'</b> ready for pickup';
 $('#plist').innerHTML=P.length?P.map(r=>{let b='';
  if(od(r)){const n=daysBetween(r.eta,t);b='<span class="bd red">Overdue '+n+' day'+(n>1?'s':'')+'</span>'}
  else if(r.status==='Ready'){const n=r.readyOn?daysBetween(r.readyOn,t):0;const ex=n-(+S.cd||15);b='<span class="bd '+(ex>0?'red':'grn')+'">Ready'+(n?', waiting '+n+' day'+(n>1?'s':''):'')+(ex>0?' · storage due '+money(ex*(+S.sf||0)):'')+'</span>'}
  else if(r.eta===t)b='<span class="bd amb">Due today</span>';
  else if(r.eta)b='<span class="bd">Due '+fmtD(r.eta)+'</span>';
  return `<div class="rec"><div class="i"><b>${esc(r.no)}</b> · ${esc(r.cname)||'—'} ${b}<br><small>${esc(r.brand)} · ${esc(r.cphone)} · ${esc((r.items||[]).map(i=>i.d).filter(Boolean).join(', '))}${r.bal?' · due '+money(r.bal):''}</small></div>
  <select data-st="${r.id}">${STATUS.map(s=>`<option${s===r.status?' selected':''}>${s}</option>`).join('')}</select>
  <button data-open="${r.id}">Open</button><button data-rem="${r.id}">WhatsApp update</button></div>`}).join(''):'<p class="note">Nothing pending. Phones with status Received, In repair or Ready appear here.</p>'}
function customers(){const m={};R.forEach(r=>{const k=pk(r.cphone)||('n:'+(r.cname||'').toLowerCase());if(k==='n:')return;
 const c=m[k]||(m[k]={name:r.cname,phone:r.cphone,jobs:0,spent:0,last:'',dev:[]});
 if(r.status!=='Cancelled'&&r.status!=='Estimate given'){c.jobs++;if(r.status==='Delivered')c.spent+=+r.total||0}
 if(String(r.date)>=c.last){c.last=r.date;c.name=r.cname||c.name;c.phone=r.cphone||c.phone}
 if(r.brand&&!c.dev.includes(r.brand))c.dev.push(r.brand)});
 return Object.values(m).sort((a,b)=>String(b.last).localeCompare(String(a.last)))}
let CL=[];
function renderCust(){const q=($('#cq').value||'').toLowerCase();
 CL=customers().filter(c=>!q||[c.name,c.phone,c.dev.join(' ')].join(' ').toLowerCase().includes(q));
 $('#ccnt').textContent=CL.length+' customer'+(CL.length===1?'':'s');
 $('#clist').innerHTML=CL.length?CL.map((c,i)=>`<div class="rec"><div class="i"><b>${esc(c.name)||'—'}</b> · ${esc(c.phone)}<br><small>${esc(c.dev.join(', '))} · ${c.jobs?c.jobs+' repair'+(c.jobs>1?'s':'')+' · '+money(c.spent):'no completed jobs'} · last visit ${fmtD(c.last)}</small></div><button data-promo="${i}"${pk(c.phone).length<10?' disabled':''}>Send offer</button></div>`).join(''):'<p class="note">Customers appear here after you save slips.</p>'}
function exportCSV(){const rows=[['Name','Phone','Devices','Repairs','Total spent','Last visit']].concat(customers().map(c=>[c.name,c.phone,c.dev.join('; '),c.jobs,c.spent,c.last]));
 const csv=rows.map(r=>r.map(v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv'}));a.download='customers-'+today()+'.csv';document.body.appendChild(a);a.click();a.remove()}
function renderHist(){const box=$('#hist');if(!box)return;const k=pk($('#cphone').value);
 const all=k.length<10?[]:R.filter(r=>pk(r.cphone)===k&&r.id!==cur.id);
 if(!all.length){box.className='hist hide';box.innerHTML='';return}
 const nm=all[0].cname,H=all.slice(0,4);box.className='hist';
 box.innerHTML='<b>Returning customer'+(nm?': '+esc(nm):'')+'</b> · '+all.length+' earlier slip'+(all.length>1?'s':'')+(!$('#cname').value&&nm?' <button type="button" data-usename="'+esc(nm)+'">Use this name</button>':'')+H.map(r=>{
  const we=r.status==='Delivered'&&hasW(r)&&+r.warr?addDays(r.deliveredOn||r.date,+r.warr):'';
  const w=we?(we>=today()?'<span class="bd grn">Warranty till '+fmtD(we)+'</span>':'<span class="bd">Warranty ended '+fmtD(we)+'</span>'):'';
  return '<div class="hl">'+esc(r.no)+' · '+fmtD(r.date)+' · '+esc(r.brand)+' · '+esc((r.items||[]).map(i=>i.d).filter(Boolean).join(', '))+' · '+money(r.total)+' '+w+'</div>'}).join('')}
/* WhatsApp */
function waText(d){const t=totals(d),q=d.status!=='Delivered';
 const L=['*'+S.shop+'*',S.addr+(S.ph?' | Ph: '+S.ph:''),'','*'+titleOf(d)+'* '+d.no,'Date: '+d.date,'','Customer: '+(d.cname||'-'),'Device: '+(d.brand||'-')+(d.imei?' (IMEI '+d.imei+')':''),'Problem: '+(d.issue||'-'),''];
 d.items.filter(i=>i.d||+i.p).forEach((i,n)=>L.push((n+1)+'. '+i.d+' x'+(+i.q||0)+' = '+money((+i.q||0)*(+i.p||0))));
 L.push('');if(t.disc)L.push('Discount: -'+money(t.disc));
 L.push('*'+(q?'Estimated total':'Total')+': '+money(t.tot)+'*');
 if(t.adv)L.push('Paid so far: '+money(t.adv));
 if(t.adv||!q)L.push(t.bal?'Balance due: '+money(t.bal):'PAID IN FULL');
 L.push('','Status: '+d.status+(d.eta?' | Expected: '+fmtD(d.eta):'')+(hasW(d)&&+d.warr?(q?' | Warranty: '+d.warr+' days from delivery':' | Warranty valid until '+fmtD(addDays(d.deliveredOn||d.date,+d.warr))):''));
 if(d.notes)L.push('Note: '+d.notes);
 L.push('','Terms: '+termsFor(d,true),'','Thank you!');return L.join('\n')}
function openWA(d,msg){let n=(d.cphone||'').replace(/\D/g,'');
 if(n.length===10)n=S.cc+n;else if(n.length===11&&n[0]==='0')n=S.cc+n.slice(1);
 window.open('https://wa.me/'+n+'?text='+encodeURIComponent(msg),'_blank')}
/* backup */
function exportBackup(){const b=new Blob([JSON.stringify({settings:S,records:R},null,1)],{type:'application/json'});
 const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='repair-slips-backup-'+today()+'.json';document.body.appendChild(a);a.click();a.remove();toast('Backup downloaded')}
function importBackup(f){const r=new FileReader();r.onload=()=>{try{const j=JSON.parse(r.result);if(!Array.isArray(j.records))throw 0;
 if(!confirm('Restore '+j.records.length+' records? Records with the same ID will be replaced.'))return;
 j.records.forEach(x=>{const i=R.findIndex(y=>y.id===x.id);if(i>=0)R[i]=x;else R.push(x)});
 R.sort((a,b)=>String(b.date).localeCompare(String(a.date)));
 if(j.settings){S=Object.assign(S,j.settings,{jn:Math.max(S.jn||0,j.settings.jn||0)})}
 ls.set('rs_rec',R);ls.set('rs_set',S);initSettings();renderRec();update();toast('Backup restored')}catch(e){toast('That file is not a valid backup')}};r.readAsText(f)}
function tab(n){['New','Pend','Rec','Cust','Set'].forEach(x=>{$('#pg'+x).classList.toggle('hide',x!==n)});$$('nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===n))}
function initSettings(){['shop','ph','addr','gst','cur','cc','insta','review','promo','paper','ev','cd','sf','tc','t0','t1','t2','t3','t4','t5','twarr','tnow'].forEach(k=>$('#s_'+k).value=S[k])}
document.addEventListener('input',e=>{const t=e.target;
 if(t.dataset.i!=null){const it=cur.items[+t.dataset.i],k=t.dataset.k;
  if(k==='w'){it.w=t.checked;it.wt=true}
  else{it[k]=t.value;if(k==='d'&&!it.wt){const on=/batter/i.test(t.value);it.w=on;const cb=t.closest('.ir').querySelector('[data-k="w"]');if(cb)cb.checked=on}}}
 if(t.id==='q'){renderRec();return}
 if(t.id==='cq'){renderCust();return}
 if(t.id&&t.id.startsWith('s_')){S[t.id.slice(2)]=t.value;ls.set('rs_set',S)}
 if(t.dataset.st){const r=R.find(x=>x.id===t.dataset.st);r.status=t.value;r.readyOn=t.value==='Ready'?(r.readyOn||today()):'';r.deliveredOn=t.value==='Delivered'?(r.deliveredOn||today()):'';ls.set('rs_rec',R);renderPending();renderCust();return}
 update()});
document.addEventListener('change',e=>{if(e.target.id==='imp'&&e.target.files[0]){importBackup(e.target.files[0]);e.target.value=''}});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.tab){tab(b.dataset.tab);return}
 if(b.dataset.del!=null){cur.items.splice(+b.dataset.del,1);if(!cur.items.length)cur.items=[{d:'',q:1,p:'',w:false}];rows();update();return}
 if(b.dataset.open){fill(R.find(r=>r.id===b.dataset.open));tab('New');return}
 if(b.dataset.wa){const r=R.find(x=>x.id===b.dataset.wa);openWA(r,r.status==='Ready'?readyText(r):waText(r));return}
 if(b.dataset.rm){if(confirm('Delete this record?')){R=R.filter(r=>r.id!==b.dataset.rm);ls.set('rs_rec',R);renderRec()}return}
 if(b.dataset.usename){$('#cname').value=b.dataset.usename;update();return}
 if(b.dataset.rem){const r=R.find(x=>x.id===b.dataset.rem);openWA(r,remindText(r));return}
 if(b.dataset.thx){const r=R.find(x=>x.id===b.dataset.thx);openWA(r,thankText(r));return}
 if(b.dataset.promo!=null){const c=CL[+b.dataset.promo];openWA({cphone:c.phone},promoText(c));return}
 if(b.id==='csv'){exportCSV();return}
 if(b.id==='trst'){if(confirm('Replace all terms and conditions with the defaults?')){Object.assign(S,DT);ls.set('rs_set',S);initSettings();update();toast('Terms reset')}return}
 if(b.id==='bkset'){bkChoose();return}
 if(b.id==='addItem'){cur.items.push({d:'',q:1,p:'',w:false});rows();return}
 if(b.id==='save')save();
 if(b.id==='wa'){if(!cur.id&&!save())return;const d=read();openWA(d,waText(d));return}
 if(b.id==='print'){update();window.print()}
 if(b.id==='exp')exportBackup();
 if(b.id==='fsnew')fsConnect('new');
 if(b.id==='fsopen')fsConnect('open');
 if(b.id==='impb')$('#imp').click();
 if(b.id==='new')fill({})});
initSettings();fill({});renderRec();startup();
