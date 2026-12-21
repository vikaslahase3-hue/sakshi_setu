const $=s=>document.querySelector(s), app=$('#app'), S=window.STATIONS;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let user=null, stop=null, db;

/* ---------- data layer: Firebase or demo ---------- */
function demo(){
  const get=()=>JSON.parse(localStorage.getItem('q')||'[]'), put=a=>localStorage.setItem('q',JSON.stringify(a));
  return {
    async login(id,pw){const n=+(id.match(/^court([1-8])$/)||[])[1];
      if(pw!=='demo123'||!(n||id==='sdpo'))throw 1;
      return n?{role:'court',station:S[n-1]}:{role:'police'}},
    logout(){},
    async add(q){put([...get(),{...q,id:Date.now()+''}])},
    async done(id){put(get().map(q=>q.id===id?{...q,status:'done'}:q));onstorage()},
    watch(u,cb){const f=()=>cb(get().filter(q=>u.role==='police'||q.station===u.station));
      window.onstorage=f;f();return()=>window.onstorage=null}
  };
}
async function firebase(cfg){
  const B='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [A,Au,F]=await Promise.all(['app','auth','firestore'].map(m=>import(B+m+'.js')));
  const fb=A.initializeApp(cfg), au=Au.getAuth(fb), fs=F.getFirestore(fb), col=F.collection(fs,'queries');
  return {
    async login(e,p){const c=await Au.signInWithEmailAndPassword(au,e,p);
      return (await F.getDoc(F.doc(fs,'users',c.user.uid))).data()},
    logout:()=>Au.signOut(au),
    add:q=>F.addDoc(col,q),
    done:id=>F.updateDoc(F.doc(col,id),{status:'done'}),
    watch:(u,cb)=>F.onSnapshot(u.role==='police'?col:F.query(col,F.where('station','==',u.station)),
      s=>cb(s.docs.map(d=>({id:d.id,...d.data()}))))
  };
}

/* ---------- login ---------- */
function loginView(){
  $('#out').hidden=true;
  const card=(t,h)=>`<form class="card"><h2>${t}</h2><label>User ID / Email<input name="id" required placeholder="${h}"></label>
  <label>Password<input name="pw" type="password" required></label><button>Login</button><p role="alert"></p></form>`;
  app.innerHTML=`<div class="logins">${card('न्यायालय कर्मचारी (Court)','court1')}${card('पोलीस अधिकारी (SDPO)','sdpo')}</div>
  ${window.FIREBASE_CONFIG?'':'<p>Demo mode: court1 to court8, or sdpo. Password: demo123</p>'}`;
  app.querySelectorAll('form').forEach((f,i)=>f.onsubmit=async e=>{e.preventDefault();
    try{const u=await db.login(f.elements.id.value.trim(),f.elements.pw.value);
      if(u.role!==['court','police'][i]){await db.logout();throw 1}
      user=u;$('#out').hidden=false;i?policeView():courtView()}
    catch{f.querySelector('[role=alert]').textContent='Login failed. Check ID, password and login box.'}});
}

/* ---------- court: Annexure A ---------- */
const table=(key,heads,cols)=>`<div class="scroll"><table data-k="${key}"><tr><th>अ.क्र.</th>${heads.map(h=>`<th>${h}</th>`).join('')}</tr>
${[1,2,3,4,5].map(n=>`<tr class="r"><td>${n}</td>${cols.map((t,i)=>`<td><input type="${t}" aria-label="${heads[i]} ${n}"></td>`).join('')}</tr>`).join('')}</table></div>`;
function courtView(){
  app.innerHTML=`<form class="card" lang="mr"><h2 style="text-align:center">परिशिष्ट “अ”</h2><p><b>${esc(user.station)}</b></p>
  <div class="row"><label>CR. No.<input name="cr" required></label><label>कलम<input name="kalam"></label>
  <label>C.C. No.<input name="cc"></label><label>सुनावणीची तारीख<input name="date" type="date" required></label></div>
  <label>फिर्यादीचे नाव<input name="complainant"></label><label>आरोपींचे नावे<textarea name="accused"></textarea></label>
  <h3>गुन्ह्यातील एकूण साक्षीदार / पंच</h3>${table('all',['नावे','भेट घेतल्याचा दिनांक','मोबाईल क्रमांक'],['text','date','tel'])}
  <h3>अ) न्यायालयात साक्ष होणे आवश्यक</h3>${table('need',['साक्षीदारांची नावे','मोबाईल क्रमांक'],['text','tel'])}
  <h3>ब) साक्ष सरकारी पक्षास पूरक वाटत नाही</h3>${table('hostile',['साक्षीदारांची नावे'],['text'])}
  <h3>संपूर्ण तपशील / विनंती</h3><textarea name="note" placeholder="येथे मराठीत संपूर्ण माहिती लिहा"></textarea>
  <button>Save and send to SDPO</button></form><div id="sent"></div>`;
  const f=app.querySelector('form');
  f.onsubmit=async e=>{e.preventDefault();const q=Object.fromEntries(new FormData(f));
    f.querySelectorAll('table').forEach(t=>q[t.dataset.k]=[...t.querySelectorAll('.r')]
      .map(r=>[...r.querySelectorAll('input')].map(i=>i.value).join(' | ')).filter(s=>s.replace(/[ |]/g,'')));
    try{await db.add({...q,station:user.station,status:'pending',at:Date.now()});f.reset();alert('Saved and sent to SDPO')}
    catch{alert('Not saved. Check the connection and try again.')}};
  stop=db.watch(user,a=>$('#sent').innerHTML=a.length?'<h2>पाठवलेल्या विनंत्या</h2>'+a.map(q=>item(q)).join(''):'');
}

/* ---------- police dashboard ---------- */
const days=d=>Math.round((new Date(d+'T00:00')-new Date().setHours(0,0,0,0))/864e5);
const label=n=>n<0?'तारीख उलटली':n===0?'आज':n===1?'उद्या':n+' दिवस बाकी';
function item(q,police){const n=days(q.date), list=(t,a)=>a?.length?`<p><b>${t}</b><br>${a.map(esc).join('<br>')}</p>`:'';
  return `<div class="card"><span class="tag ${n>=0&&n<=2?'hot':''}">${label(n)}</span> <span class="tag">${q.status==='done'?'पूर्ण':'प्रलंबित'}</span>
  <h3>CR ${esc(q.cr)} · ${esc(q.station)} · ${esc(q.date)}</h3><details><summary>तपशील पहा</summary>
  <p>कलम: ${esc(q.kalam)} | C.C.: ${esc(q.cc)}<br>फिर्यादी: ${esc(q.complainant)}<br>आरोपी: ${esc(q.accused)}</p>
  ${list('एकूण साक्षीदार',q.all)}${list('हजर राहणे आवश्यक',q.need)}${list('पूरक नाही',q.hostile)}<p style="white-space:pre-wrap">${esc(q.note)}</p></details>
  ${police&&q.status!=='done'?`<p><button data-done="${esc(q.id)}">साक्षीदार हजर ठेवण्याची कार्यवाही पूर्ण</button></p>`:''}</div>`}
function policeView(){
  let pick='', all=[], seen=null;
  app.innerHTML=`<div class="stats"></div><label>पोलीस ठाणे<select><option value="">सर्व</option>${S.map(s=>`<option>${esc(s)}</option>`).join('')}</select></label><div id="list"></div>`;
  const draw=()=>{const a=all.filter(q=>!pick||q.station===pick).sort((x,y)=>x.date.localeCompare(y.date));
    const open=a.filter(q=>q.status!=='done');
    $('.stats').innerHTML=[['आज',0,0],['उद्या',1,1],['2 दिवसांत',2,2],['3–7 दिवस',3,7],['8–15 दिवस',8,15],['उलटलेल्या',-1e9,-1]]
      .map(([t,l,h])=>{const c=open.filter(q=>days(q.date)>=l&&days(q.date)<=h).length;return `<div class="stat ${c&&h<3?'hot':''}">${t}<b>${c}</b></div>`}).join('');
    $('#list').innerHTML=a.map(q=>item(q,true)).join('')||'<div class="card">No requests yet. New court requests appear here.</div>'};
  $('select').onchange=e=>{pick=e.target.value;draw()};
  $('#list').onclick=e=>{const id=e.target.dataset.done;if(id)db.done(id)};
  const toast=m=>{const t=$('#toast');t.textContent=m;t.hidden=false;setTimeout(()=>t.hidden=true,6000)};
  stop=db.watch(user,a=>{all=a;draw();
    if(seen===null){const n=a.filter(q=>q.status!=='done'&&days(q.date)>=0&&days(q.date)<=15).length;if(n)toast(n+' सुनावण्या 15 दिवसांत आहेत')}
    else if(a.some(q=>!seen.has(q.id)))toast('न्यायालयाकडून नवीन विनंती आली आहे');
    seen=new Set(a.map(q=>q.id))});
  setInterval(()=>$('.stats')&&draw(),36e5);
}
$('#out').onclick=async()=>{stop?.();await db.logout();location.reload()};
db=window.FIREBASE_CONFIG?await firebase(window.FIREBASE_CONFIG):demo();
loginView();
