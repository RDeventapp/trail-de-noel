// Accueil, création d'événement, sauvegarde dans le téléphone et partage par lien
const $=i=>document.getElementById(i),fr=n=>String(n).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jour=(d,m='long')=>/^\d{4}-\d\d-\d\d$/.test(d||'')?new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:m,year:'numeric'}):'';
// Un événement dure d'une journée à une semaine : date = premier jour, fin = dernier jour
const ISO=/^\d{4}-\d\d-\d\d$/,D12=d=>new Date(d+'T12:00');
const days=e=>{const n=ISO.test(e.date)&&ISO.test(e.fin)?Math.round((D12(e.fin)-D12(e.date))/864e5)+1:1;return Math.max(1,Math.min(7,n||1))};
const dayOf=(e,j,o={weekday:'short',day:'numeric'})=>{const d=D12(e.date);d.setDate(d.getDate()+j);return d.toLocaleDateString('fr-FR',o)};
function dates(e,m='long'){if(days(e)<2)return jour(e.date,m);const a=D12(e.date),b=D12(e.fin),s=a.getMonth()===b.getMonth();
  return(s?a.getDate():a.toLocaleDateString('fr-FR',{day:'numeric',month:m}))+(days(e)===2?' et ':' au ')+jour(e.fin,m)}
// Kilomètres des ravitos, lus dans le texte saisi (« km 5,5 et 10 »)
// ou « Pichauris 36, Lascours 70 ». Rend [{k,n}]
const ravs=c=>[...String(c.r||'').matchAll(/([^\d]*?)(\d+(?:[.,]\d+)?)/g)].map(m=>({k:parseFloat(m[2].replace(',','.')),n:m[1].replace(/\bkm\b/gi,' ').replace(/^[\s,;]*(et\s)?\s*|[\s:(,;]+$/gi,'').trim()})).filter(o=>o.k>0&&o.k*1000<c.len);
const ravAt=(c,k)=>ravs(c).find(o=>Math.abs(o.k-k)<.3);
const COL=['#E4002B','#0B5CFF','#FF8A00','#8A1FC8','#00915A','#D6007F','#007C91','#7A4B1E'];
let tt=0;const toast=(t,ms=3500)=>{clearTimeout(tt);$('toast').textContent=t;$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,ms)};

// --- Sauvegarde : un événement = {id,nom,lieu,date,fin,teams,cs:[{n,c,h,j,r,f,fj,b,p,len,up,dn,hi,lo}]}
const PRE='traceteam:';
const STORE={
  all(){const a=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(PRE))try{a.push(check(JSON.parse(localStorage.getItem(k))))}catch{}}}catch{}return a.sort((x,y)=>(y.date||'').localeCompare(x.date||'')||y.id.localeCompare(x.id))},
  get(id){try{return check(JSON.parse(localStorage.getItem(PRE+id)))}catch{return null}},
  put(e){localStorage.setItem(PRE+e.id,JSON.stringify({...e,cs:e.cs.map(c=>({...c,p:pack(c.p)}))}))},
  del(id){localStorage.removeItem(PRE+id)}
};
// Points compressés : écarts successifs, au format « polyline »
function pack(p){let s='',a=[0,0,0];const w=v=>{v=v<0?~(v<<1):v<<1;while(v>=32){s+=String.fromCharCode((32|v&31)+63);v>>>=5}s+=String.fromCharCode(v+63)};
  for(const q of p){const b=[Math.round(q[0]*1e5),Math.round(q[1]*1e5),Math.round(q[2])];b.forEach((v,i)=>w(v-a[i]));a=b}return s}
function unpack(s){const p=[],a=[0,0,0];let i=0;while(i<s.length){for(let k=0;k<3;k++){let r=0,b=0,v;do{v=s.charCodeAt(i++)-63;r|=(v&31)<<b;b+=5}while(v>=32);a[k]+=r&1?~(r>>1):r>>1}p.push([a[0]/1e5,a[1]/1e5,a[2]])}return p}
// Un événement reçu par lien n'est pas de confiance : on ne garde que ce qui a la bonne forme
function check(e){
  const J=j=>Number.isInteger(j)&&j>=0&&j<7?j:null,HH=h=>/^\d\d:\d\d$/.test(h)?h:'',t=(v,n)=>String(v??'').slice(0,n),num=v=>Number.isFinite(v)?v:null;
  if(!e||!/^[a-z0-9]{4,20}$/.test(e.id)||!Array.isArray(e.cs)||!e.cs.length)throw Error('événement invalide');
  return{id:e.id,ro:e.ro?1:0,ok:(Array.isArray(e.ok)?e.ok:[]).slice(0,300).filter(k=>/^[ep][-\d.,]{5,40}$/.test(k)),refl:!!e.refl,rev:e.rev>1&&e.rev<5?e.rev:1,msg:(Array.isArray(e.msg)?e.msg:[]).slice(0,40).map(m=>t(m,240).trim()).filter(Boolean),src:/^[a-z0-9]{4,20}$/.test(e.src)?e.src:'',teams:Number.isInteger(e.teams)&&e.teams>0?Math.min(15,e.teams):null,nom:t(e.nom,80),lieu:t(e.lieu,60),date:ISO.test(e.date)?e.date:'',fin:ISO.test(e.fin)?e.fin:'',cs:e.cs.slice(0,20).map((c,i)=>{
    const p=typeof c.p==='string'?unpack(c.p):c.p;
    if(!Array.isArray(p)||p.length<2||!p.every(q=>q.length===3&&q.every(Number.isFinite)&&Math.abs(q[0])<=85&&Math.abs(q[1])<=180))throw Error('tracé invalide');
    return{n:t(c.n,60),c:/^#[0-9a-f]{6}$/i.test(c.c)?c.c:COL[i%COL.length],h:/^\d\d:\d\d$/.test(c.h)?c.h:'',r:t(c.r,200),v:c.v>0&&c.v<20?c.v:null,j:J(c.j)??0,f:HH(c.f),fj:J(c.fj),fe:c.fe?1:0,b:(Array.isArray(c.b)?c.b:[]).slice(0,20).map(x=>[num(x?.[0]),HH(x?.[1]),J(x?.[2]),x?.[3]?1:0]),p,...(typeof c.o==='string'&&c.o.length<9e5&&!/[^?-~]/.test(c.o)?{o:c.o}:{}),...(Array.isArray(c.oi)&&c.oi.length===5&&c.oi[0]>0?{oi:c.oi.map(num)}:{}),...(Array.isArray(c.os)&&c.os.length===4?{os:c.os.map(x=>t(x,3000))}:{}),...(c.d0>0?{d0:+c.d0}:{}),len:num(c.len)||1,up:num(c.up),dn:num(c.dn),hi:num(c.hi),lo:num(c.lo)}})};
}
const heure=h=>h?h.replace(':','h'):'';
// Étiquette courte d'un parcours : sa distance, arrondie
// (une petite correction de trace ne change pas le nom du parcours)
function labels(cs){cs=cs.map(c=>({len:c.d0&&Math.abs(c.len-c.d0)<c.d0*.03?c.d0:c.len}));const f=c=>{const k=c.len/1000;return k<9.95?fr(k.toFixed(1).replace('.0','')):String(Math.round(k))},a=cs.map(f);
  return a.map((x,i)=>a.filter(y=>y===x).length>1&&cs[i].len>=9950?fr((cs[i].len/1000).toFixed(1)):x)}

// --- Partage : tout l'événement tient dans le lien
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pipe=async(u,T,k)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new T(k))).arrayBuffer());
// clé du lien : p = copie modifiable, v = lecture seule ; cassis et cassis-v pour le dossier déjà dans le site
const toLink=(e,ro)=>enc(ro||e.ro?'v':'p',{...e,...(ro||e.ro?{ro:1}:{}),cs:e.cs.map(({o,oi,os,...c})=>({...c,p:pack(c.p)}))});
async function enc(k,o){
  const u=new TextEncoder().encode(JSON.stringify(o)),z=self.CompressionStream;
  return location.origin+location.pathname+'#'+k+'='+(z?'z'+b64(await pipe(u,z,'deflate-raw')):'j'+b64(u))}
async function dec(s){const u=unb(s.slice(1));return JSON.parse(new TextDecoder().decode(s[0]==='z'?await pipe(u,DecompressionStream,'deflate-raw'):u))}
const fromLink=async s=>check(await dec(s));
// Choix du partage : les équipes reçoivent une lecture seule, un autre organisateur une copie modifiable
async function shareBox(title,mk,ro){
  const v=await mk(1);if(ro)return share(title,v);$('sh-gpx').hidden=$('carte').hidden;const p=await mk(0);
  $('sh-ro').onclick=()=>{$('shb').hidden=true;share(title,v)};$('sh-ed').onclick=()=>{$('shb').hidden=true;share(title,p)};
  $('shb').onclick=e=>{if(e.target===$('shb')||e.target.id==='sh-x')$('shb').hidden=true};$('shb').hidden=false}
async function share(title,url){
  if(navigator.share){try{await navigator.share({title,url});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);toast('Lien copié')}catch{toast('Le partage ne marche pas dans ce navigateur')}}

// --- Accueil
const IC={ed:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',rm:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',sh:'<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>'};
const ib=(k,a,id)=>`<button class="ib" data-a="${k}" data-id="${id}" aria-label="${a}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></button>`;
function home(){
  $('home').hidden=false;
  const row=(id,nom,sub,ds,own,ro)=>`<div class="ev"><a class="l1" href="#${id}"><b>${esc(nom)}</b><span>${esc(sub)}</span></a><div class="l2"><a href="#${id}" tabindex="-1" aria-hidden="true"><span class="ds">${ds.map(([l,c])=>`<em style="--c:${c}">${l}</em>`).join('')}</span></a>${own?ib('sh','Partager',own)+(ro?'<i>lecture seule</i>':ib('ed','Modifier',own))+ib('rm','Supprimer',own):''}</div></div>`;
  $('evs').innerHTML=STORE.all().map(e=>{const l=labels(e.cs);return row('ev-'+e.id,e.nom,dates(e,'short'),e.cs.map((c,i)=>[l[i],c.c]),e.id,e.ro)}).join('')
    +row('cassis','Trail de Noël','19 déc. 2026',[['21',COL[0]],['15',COL[1]],['10',COL[2]],['9,5',COL[3]]]);
  // L'app ajoutée à l'écran d'accueil a sa propre mémoire et pas de barre d'adresse : on y colle le lien de partage
  $('paste').onclick=async()=>{
    const ex=s=>/#((?:p|v|cassis|cassis-v)=[zj][\w-]+|import-[a-z0-9-]+|cassis)/.exec(String(s||''))?.[1];let h;
    try{h=ex(await navigator.clipboard.readText())}catch{}
    if(!h){const t=prompt('Colle ici le lien de partage');if(t===null)return;h=ex(t)}
    if(!h)return toast('Ce n’est pas un lien de partage TraceTeam');
    location.hash=h};
  $('evs').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const ev=STORE.get(b.dataset.id);
    if(b.dataset.a==='ed')location.hash='edit-'+b.dataset.id;
    if(b.dataset.a==='rm'&&confirm(`Supprimer « ${ev?.nom||'cet événement'} » de ce téléphone ?`)){STORE.del(b.dataset.id);home()}
    if(b.dataset.a==='sh'&&ev)shareBox(ev.nom,ro=>toLink(ev,ro),ev.ro)};
}

// Barrières manquantes, calculées comme celles d'un règlement : allure de base, arrondie au quart d'heure supérieur.
// Un parcours qui a déjà ses barrières ne reçoit que celle de l'arrivée. Les heures calculées sont marquées (4e valeur, ou fe).
const BASE=4.75;
function fillB(e){let n=0;e.cs.forEach(c=>{if(!c.h)return;const v=c.v||BASE,[H,M]=c.h.split(':'),t0=+H*60+ +M+1440*(c.j||0),nd=days(e);
  c.b=(c.b||[]).filter(b=>b[0]&&b[1]).sort((a,b)=>a[0]-b[0]);let k0=0,t=t0;
  const next=k=>{t+=(k-k0)/v*60;k0=k;const q=Math.ceil(t/15-.01)*15,d=Math.floor(q/1440);return[`${String(Math.floor(q%1440/60)).padStart(2,'0')}:${String(q%60).padStart(2,'0')}`,d<nd?d:null]};
  if(!c.b.length)ravs(c).forEach(o=>{const[h,j]=next(o.k);c.b.push([o.k,h,j,1]);n++});
  else c.b.forEach(b=>{const[h,m]=b[1].split(':');let x=+h*60+ +m+1440*(b[2]??c.j??0);while(x<=t)x+=1440;t=x;k0=b[0]});
  if(!c.f){const[h,j]=next(c.len/1000);c.f=h;c.fj=j;c.fe=1;n++}});return n}
const ap=x=>x?'≈ ':'';

// --- Horaires d'un parcours : départ, ravitos, barrières. Même bloc à la création et dans l'écran Balisage
function horaires(e,c){
  const n=days(e),sel=(v,k)=>n<2?'':`<select data-h="${k}" aria-label="Jour">${Array.from({length:n},(_,j)=>`<option value="${j}" ${j===(v??c.j??0)?'selected':''}>${dayOf(e,j)}</option>`).join('')}</select>`;
  return`<div class="hz"><b>Départ</b>${sel(c.j,'j')}<input type="time" data-h="h" aria-label="Heure de départ" value="${c.h||''}"></div>
<div class="hz"><b>Ravitos</b><input data-h="r" aria-label="Kilomètres des ravitos" value="${esc(c.r||'')}" placeholder="km 5,5 et 10" maxlength="200"></div>
<div class="hs"><b>Barrières horaires</b>
${(c.b||[]).map((b,i)=>`<div class="hz"><span class="kmi">km<input inputmode="decimal" data-h="b${i}k" aria-label="Kilomètre de la barrière" value="${b[0]?fr(b[0]):''}"></span>${sel(b[2],`b${i}j`)}<input type="time" class="${b[3]?'ca':''}" data-h="b${i}h" aria-label="Heure de la barrière" value="${b[1]||''}"><button class="x" data-hx="${i}" aria-label="Retirer cette barrière">✕</button></div>`).join('')}
<div class="hz"><span class="kmi">Arrivée</span>${sel(c.fj,'fj')}<input type="time" class="${c.fe?'ca':''}" data-h="f" aria-label="Barrière à l’arrivée" value="${c.f||''}"><i class="x"></i></div>
<button class="lk" data-hx="+">+ Ajouter une barrière</button>
<div class="hz"><span>Allure de base (facultatif)</span><span class="kmi"><input inputmode="decimal" data-h="v" aria-label="Allure de base en km/h" value="${c.v?fr(c.v):''}">km/h</span></div></div>`}
function setH(c,k,v){
  if(k==='f'||k==='fj')c.fe=0;if(k==='j'||k==='fj')c[k]=+v;else if(k==='v'){const n=parseFloat(v.replace(',','.'));c.v=n>0&&n<20?n:null}else if(k==='h'||k==='f'||k==='r')c[k]=v;
  else{const m=/^b(\d+)([khj])$/.exec(k),b=c.b[+m[1]];b[3]=0;if(m[2]==='k'){const n=parseFloat(v.replace(',','.'));b[0]=n>0&&n*1000<c.len?n:null}else if(m[2]==='h')b[1]=v;else b[2]=+v}}
// Une barrière se trouve souvent à un ravito : on propose le premier qui n'en a pas
function hx(c,x){c.b??=[];if(x==='+')c.b.push([ravs(c).find(o=>!c.b.some(b=>b[0]===o.k))?.k??null,'',null]);else c.b.splice(+x,1)}

// --- Création et modification
function form(old){
  $('form').hidden=false;
  const e=old||{id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),nom:'',lieu:'',date:'',fin:'',msg:[],cs:[]};
  if(old){$('ft').textContent='Modifier l’événement';$('f-ok').textContent='Enregistrer'}
  $('f-nom').value=e.nom;$('f-lieu').value=e.lieu;$('f-date').value=e.date;$('f-fin').value=e.fin||e.date;$('f-refl').checked=!!e.refl;
  const ready=()=>$('f-ok').disabled=!$('f-nom').value.trim()||!e.cs.length;
  const err=t=>{$('f-err').textContent=t;$('f-err').hidden=!t};
  const draw=()=>{
    $('cos').innerHTML=e.cs.map((c,i)=>`<div class="co" data-i="${i}" style="--c:${c.c}"><div class="hd"><button class="sw" data-a="col" aria-label="Changer la couleur"></button><input data-k="n" value="${esc(c.n)}" aria-label="Nom du parcours" placeholder="Nom du parcours" maxlength="60">${ib('rm','Retirer ce parcours','')}</div>
<p class="mt"><span><b>${fr((c.len/1000).toFixed(1))}</b> km</span>${c.up==null?'<span>Pas d’altitude dans ce GPX</span>':`<span><b>${c.up}</b> m D+</span><span><b>${c.dn}</b> m D−</span>`}</p>
${horaires(e,c)}</div>`).join('');ready()};
  $('cos').oninput=v=>{const{k,h}=v.target.dataset,c=e.cs[+v.target.closest('.co').dataset.i];if(k)c[k]=v.target.value;if(h)setH(c,h,v.target.value)};
  $('cos').onclick=v=>{const b=v.target.closest('button');if(!b)return;const d=b.closest('.co'),i=+d.dataset.i;
    if(b.dataset.hx){hx(e.cs[i],b.dataset.hx);draw()}
    else if(b.dataset.a==='rm'){e.cs.splice(i,1);draw()}
    else{const c=e.cs[i];c.c=COL[(COL.indexOf(c.c)+1)%COL.length];d.style.setProperty('--c',c.c)}};
  ['f-nom','f-lieu'].forEach(k=>$(k).oninput=ready);
  $('f-date').onchange=$('f-fin').onchange=v=>{const was=e.date;e.date=$('f-date').value;
    if(!$('f-fin').value||$('f-fin').value<e.date||$('f-fin').value===was)$('f-fin').value=e.date;
    e.fin=$('f-fin').value;const m=days(e)-1;if(ISO.test(e.date)&&m===6&&D12(e.fin)-D12(e.date)>6.5*864e5){const d=D12(e.date);d.setDate(d.getDate()+6);e.fin=$('f-fin').value=d.toLocaleDateString('sv');toast('Un événement dure 7 jours au plus')}
    e.cs.forEach(c=>{c.j=Math.min(c.j||0,m);if(c.fj>m)c.fj=m;(c.b||[]).forEach(b=>{if(b[2]>m)b[2]=m})});draw()};
  $('f-gpx').onchange=async v=>{err('');const bad=[];
    for(const f of v.target.files){try{
      const ts=GEO.parse(await f.text());
      ts.forEach(t=>{const used=e.cs.map(c=>c.c),m=GEO.measure(t.p);
        e.cs.push({n:(t.name||f.name.replace(/\.gpx$/i,'')).replace(/[-_ ]+\d{6,}$/,'').replace(/ sur Trace ?De ?Trail.*$/i,'').replace(/_+/g,' ').trim().slice(0,60),c:COL.find(c=>!used.includes(c))||COL[e.cs.length%COL.length],h:'',r:t.w.map(w=>(w.n?w.n+' ':'')+fr(w.k.toFixed(1))).join(', ').slice(0,200),p:GEO.light(t.p),...m})});
    }catch(x){bad.push(`${f.name} : ${x.message}`)}}
    v.target.value='';e.cs.sort((a,b)=>b.len-a.len);draw();if(bad.length)err('Impossible de lire '+bad.join(', ')+'.')};
  $('f-ok').onclick=()=>{
    e.nom=$('f-nom').value.trim();e.lieu=$('f-lieu').value.trim();e.refl=$('f-refl').checked;e.cs.forEach((c,i)=>c.n=c.n.trim()||'Parcours '+(i+1));
    try{STORE.put(e)}catch{return err('La mémoire du navigateur est pleine ou bloquée. Supprime un ancien événement, ou quitte la navigation privée.')}
    location.hash='ev-'+e.id};
  draw();
}

// --- Carte
// Safari grossit toute la page au pincement ou au double toucher : on le bloque ici, la carte garde son propre zoom
function stage(){$('carte').hidden=false;document.documentElement.classList.add('ev');['gesturestart','gesturechange'].forEach(k=>document.addEventListener(k,e=>e.preventDefault(),{passive:false}))}
async function show(e){
  stage();if(!e.ro)await known(e);$('event').textContent='Analyse des parcours…';
  setTimeout(()=>{
    const lab=labels(e.cs),r=GEO.analyse(e.cs),again=v=>{try{STORE.put(e)}catch{return toast('Sauvegarde impossible sur ce téléphone')}try{sessionStorage.setItem('tt:tool',v?'map':'fix');if(v)sessionStorage.setItem('tt:view',JSON.stringify(v))}catch{}location.reload()},
      // nouvelle trace : ravitos et barrières restent au même endroit, leurs kilomètres suivent
      trace=(c,p,len)=>{const k=DESSIN.follow(c.p,c.len,p,len);c.r=c.r.replace(/\d+(?:[.,]\d+)?/g,v=>{const x=parseFloat(v.replace(',','.')),y=x*1000<c.len?k(x):x;return y===x?v:fr(y)});c.b=c.b.map(b=>b[0]?[k(b[0]),...b.slice(1)]:b);c.p=p;c.len=len};
    const E={...e,NET:r.NET,INTER:r.INTER,cs:e.cs.map((c,i)=>({...c,...r.path[i],d:String(i),lab:lab[i],b:(c.b||[]).map(b=>[...b])}))};
    // corrections de traces : la trace d'origine (o) est gardée, pour pouvoir revenir en arrière
    if(!e.ro)E.tr={cs:e.cs,list:TRACES.find(e.cs,r).filter(x=>!e.ok.includes(x.k)),done:e.cs.some(c=>c.o),
      save(ops,keep,near){toast('Enregistrement…',2e4);e.ok=[...e.ok,...keep];setTimeout(()=>{
        // une fusion dans un lacet peut en révéler une autre au même endroit : elle est traitée dans la foulée
        for(let n=0;ops.length&&n<3;n++){const N=TRACES.apply(e.cs,ops),hit=new Set(ops.map(o=>o.ci));e.cs.forEach((c,i)=>{if(!hit.has(i))return;c.o??=pack(c.p);c.p=N[i]});
          if(near.length)ops=TRACES.find(e.cs,GEO.analyse(e.cs)).filter(x=>x.t==='ecart'&&!e.ok.includes(x.k)&&near.some(q=>GEO.step(q,x.ll)<60)).flatMap(x=>x.opt[0].ops);else ops=[]}
        again()},30)},
      put(N,v){for(const i in N){const c=e.cs[i],a=GEO.measure(c.p),b=GEO.measure(N[i].p);c.o??=pack(c.p);const s=()=>[c.r,JSON.stringify(c.b)],u=s();if(!c.oi)c.os=[...u,...u];else if(c.os&&(c.os[2]!==u[0]||c.os[3]!==u[1]))delete c.os;c.oi??=[c.len,c.up,c.dn,c.hi,c.lo];c.d0??=c.len;trace(c,N[i].p,N[i].len);if(c.os)c.os=[c.os[0],c.os[1],...s()];if(c.up!=null&&b.up!=null)['up','dn','hi','lo'].forEach(k=>c[k]=Math.max(0,c[k]+b[k]-a[k]))}again(v)},
      undo(){e.cs.forEach(c=>{if(!c.o)return;const i=c.oi||[c.len,c.up,c.dn,c.hi,c.lo];const s=c.os&&c.os[2]===c.r&&c.os[3]===JSON.stringify(c.b)?c.os:null;trace(c,unpack(c.o),i[0]);if(s){c.r=s[0];c.b=JSON.parse(s[1])}delete c.os;[,c.up,c.dn,c.hi,c.lo]=i;delete c.o;delete c.oi});e.ok=[];again()}};
    E.save=()=>{e.teams=E.teams;e.msg=E.msg;E.cs.forEach((c,i)=>Object.assign(e.cs[i],{h:c.h,j:c.j,r:c.r,f:c.f,fj:c.fj,fe:c.fe,b:c.b,v:c.v}));try{STORE.put(e)}catch{toast('Sauvegarde impossible sur ce téléphone')}};openMap(E);
    $('share').onclick=()=>shareBox(e.nom,ro=>toLink(e,ro),e.ro)},30);
}
const script=s=>new Promise((ok,ko)=>{const x=document.createElement('script');x.src=s;x.onload=ok;x.onerror=ko;document.body.append(x)});
// horaires reçus par lien : mêmes contrôles que pour un événement
const HR=h=>/^\d\d:\d\d$/.test(h)?h:'',plan=c=>({h:HR(c?.h),r:String(c?.r??'').slice(0,200),f:HR(c?.f),fe:c?.fe?1:0,v:c?.v>0&&c.v<20?+c.v:null,b:(Array.isArray(c?.b)?c.b:[]).slice(0,20).map(x=>[Number.isFinite(x?.[0])?x[0]:null,HR(x?.[1]),null,x?.[3]?1:0])});
async function cassis(got,ro){
  stage();await Promise.all([script('data.js'),script('net.js')]);
  const K={Jonction:'Collision','Séparation et jonction':'Séparation et collision'};
  let o={};try{o=JSON.parse(localStorage.getItem('plan:cassis'))||{}}catch{}
  if(got){o={teams:Number.isInteger(got.teams)&&got.teams>0?Math.min(15,got.teams):null,msg:(Array.isArray(got.msg)?got.msg:[]).slice(0,40).map(m=>String(m).slice(0,240)),cs:(Array.isArray(got.cs)?got.cs:[]).slice(0,4).map(plan)};if(!ro)try{localStorage.setItem('plan:cassis',JSON.stringify(o));history.replaceState(null,'','#cassis')}catch{}}
  const E={id:'cassis',ro:ro?1:0,teams:o.teams||null,msg:o.msg||[],nom:'Trail de Noël',lieu:'Cassis',date:'2026-12-19',tiles:HI,NET,INTER:INTER.map(x=>({...x,k:K[x.k]||x.k})),
    cs:COURSES.map((c,i)=>({...c,h:c.h.replace('h',':'),j:0,f:'',b:[],len:GEO.measure(c.p).len,...(o.cs?.[i]?.h!==undefined?o.cs[i]:{}),lab:c.d,up:+c.dp,dn:GEO.measure(c.p).dn,hi:Math.max(...c.p.map(p=>p[2])),lo:Math.min(...c.p.map(p=>p[2]))}))};
  const my=()=>({teams:E.teams,msg:E.msg,cs:E.cs.map(c=>({h:c.h,r:c.r,f:c.f,fe:c.fe,b:c.b,v:c.v}))});
  E.save=()=>{if(!ro)try{localStorage.setItem('plan:cassis',JSON.stringify(my()))}catch{}};openMap(E);
  $('share').onclick=()=>shareBox('Trail de Noël',r=>enc(r?'cassis-v':'cassis',my()),ro);
}

// Le téléphone a déjà les mêmes tracés : on complète cet événement (horaires, ravitos, barrières, noms) sans toucher aux traces ni aux couleurs
const same=(a,b)=>Math.abs(a.len-b.len)<b.len*.03&&Math.hypot(a.p[0][0]-b.p[0][0],(a.p[0][1]-b.p[0][1])*.73)<.006;
const match=(e,n)=>e.cs.length===n.cs.length&&n.cs.every(c=>e.cs.some(o=>same(o,c)));
const MSG=['Zone Natura 2000 : aucune marque au sol, jalons réutilisables uniquement','À pied ou en VTT uniquement : Baume Sourne, Défens et Pichauris','Route des Thermes : traversée de route à surveiller','Avant de retirer : prévenir les coureurs hors délai qui finissent sans dossard'];
function apply(e,n){
  const first=e.src!==n.id;
  e.cs.forEach(o=>{const c=n.cs.find(c=>same(o,c));if(!c)return;const{n:nn,h,j,r,v,up,dn}=c;if(first)Object.assign(o,{n:nn,h,j,r,v,up,dn});
    // seules les barrières du tableau officiel comptent : on retire celles que l'outil avait calculées
    o.b=c.b.map(b=>[...b]);if(first||o.fe){o.f=c.f;o.fj=c.fj;o.fe=0}});
  if(first)Object.assign(e,{date:n.date,fin:n.fin,refl:n.refl,teams:null,src:n.id});
  if(e.rev<3&&!e.msg.length)e.msg=[...MSG];e.rev=4;return e}
function merge(n){
  const all=STORE.all(),e=all.find(e=>e.src===n.id||e.id===n.id)||all.find(e=>match(e,n));
  if(!e)return{...n,src:n.id,rev:4,msg:[...MSG]};return e.src===n.id&&e.rev>3?e:apply(e,n)}
// Courses dont on a le roadbook : reconnues à leur point de départ, complétées toutes seules
const KNOWN=[{f:'atdp-2026',id:'atdp2026',q:[43.365,5.542]}];
async function known(e){
  const k=KNOWN.find(k=>(e.src!==k.id||e.rev<4)&&e.cs.some(c=>Math.hypot(c.p[0][0]-k.q[0],c.p[0][1]-k.q[1])<.03));if(!k)return;
  try{const r=await fetch(`events/${k.f}.json`);if(!r.ok)return;const n=check(await r.json());if(!match(e,n))return;apply(e,n);try{STORE.put(e)}catch{}toast('Horaires et barrières du roadbook ajoutés')}catch{}}

// --- Navigation : chaque écran a son adresse
(async()=>{
  const h=location.hash.slice(1);let skip=false;
  addEventListener('hashchange',()=>{if(!skip)location.reload()});
  const bad=()=>{home();toast('Ce lien est incomplet ou abîmé. Demande à le recevoir à nouveau.',7000)};
  const cm=/^cassis(-v)?=(.+)$/.exec(h);if(cm){let g;try{g=await dec(cm[2])}catch{return bad()}return cassis(g,!!cm[1])}
  // lecture seule : rangée à part, pour ne jamais remplacer un événement modifiable. L'adresse garde tout l'événement.
  if(h.startsWith('v=')){
    try{const e=await fromLink(h.slice(2));e.ro=1;if(e.id[0]!=='v'||e.id.length<13)e.id=('v'+e.id).slice(0,20);try{STORE.put(e)}catch{}return show(e)}catch{return bad()}}
  if(h.startsWith('p=')){
    try{const e=await fromLink(h.slice(2));try{STORE.put(e);history.replaceState(null,'','#ev-'+e.id)}catch{}return show(e)}
    catch{home();return toast('Ce lien est incomplet ou abîmé. Demande à le recevoir à nouveau.',7000)}}
  // infos d'un règlement, rangées dans events/ : complètent une seule fois l'événement du téléphone, qui reste modifiable
  if(/^import-[a-z0-9-]+$/.test(h)){
    try{const r=await fetch(`events/${h.slice(7)}.json`);if(!r.ok)throw Error(r.status);const n=check(await r.json()),e=merge(n);
      try{STORE.put(e);history.replaceState(null,'','#ev-'+e.id)}catch{}return show(e)}
    catch{home();return toast('Cet événement n’a pas pu être chargé. Vérifie ta connexion.',7000)}}
  if(h==='new')return form();
  if(h==='cassis')return cassis();
  const m=/^(ev|edit)-([a-z0-9]+)$/.exec(h),e=m&&STORE.get(m[2]);
  if(e)return m[1]==='ev'||e.ro?show(e):form(e);
  home();if(m)toast('Cet événement n’est pas ici. Importe-le avec son lien de partage.',7000);
})();
