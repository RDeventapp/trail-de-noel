// Accueil, création d'événement, sauvegarde dans le téléphone et partage par lien
const $=i=>document.getElementById(i),fr=n=>String(n).replace('.',',');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const jour=(d,m='long')=>/^\d{4}-\d\d-\d\d$/.test(d||'')?new Date(d+'T12:00').toLocaleDateString('fr-FR',{day:'numeric',month:m,year:'numeric'}):'';
const COL=['#E4002B','#0B5CFF','#FF8A00','#8A1FC8','#00915A','#D6007F','#007C91','#7A4B1E'];
let tt=0;const toast=(t,ms=3500)=>{clearTimeout(tt);$('toast').textContent=t;$('toast').hidden=false;tt=setTimeout(()=>$('toast').hidden=true,ms)};

// --- Sauvegarde : un événement = {id,nom,lieu,date,cs:[{n,c,h,r,p,len,up,dn,hi,lo}]}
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
  const HH=h=>/^\d\d:\d\d$/.test(h)?h:'',t=(v,n)=>String(v??'').slice(0,n),num=v=>Number.isFinite(v)?v:null;
  if(!e||!/^[a-z0-9]{4,20}$/.test(e.id)||!Array.isArray(e.cs)||!e.cs.length)throw Error('événement invalide');
  return{id:e.id,teams:Number.isInteger(e.teams)?Math.max(1,Math.min(8,e.teams)):2,nom:t(e.nom,80),lieu:t(e.lieu,60),date:/^\d{4}-\d\d-\d\d$/.test(e.date)?e.date:'',cs:e.cs.slice(0,20).map((c,i)=>{
    const p=typeof c.p==='string'?unpack(c.p):c.p;
    if(!Array.isArray(p)||p.length<2||!p.every(q=>q.length===3&&q.every(Number.isFinite)&&Math.abs(q[0])<=85&&Math.abs(q[1])<=180))throw Error('tracé invalide');
    return{n:t(c.n,60),c:/^#[0-9a-f]{6}$/i.test(c.c)?c.c:COL[i%COL.length],h:/^\d\d:\d\d$/.test(c.h)?c.h:'',r:t(c.r,60),j:[1,2].includes(c.j)?c.j:0,f:HH(c.f),b:(Array.isArray(c.b)?c.b:[]).slice(0,20).map(x=>[num(x?.[0]),HH(x?.[1])]),p,len:num(c.len)||1,up:num(c.up),dn:num(c.dn),hi:num(c.hi),lo:num(c.lo)}})};
}
const heure=h=>h?h.replace(':','h'):'';
// Étiquette courte d'un parcours : sa distance, arrondie
function labels(cs){const f=c=>{const k=c.len/1000;return k<9.95?fr(k.toFixed(1).replace('.0','')):String(Math.round(k))},a=cs.map(f);
  return a.map((x,i)=>a.filter(y=>y===x).length>1&&cs[i].len>=9950?fr((cs[i].len/1000).toFixed(1)):x)}

// --- Partage : tout l'événement tient dans le lien
const b64=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const unb=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const pipe=async(u,T,k)=>new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new T(k))).arrayBuffer());
async function toLink(e){
  const u=new TextEncoder().encode(JSON.stringify({...e,cs:e.cs.map(c=>({...c,p:pack(c.p)}))})),z=self.CompressionStream;
  return location.origin+location.pathname+'#p='+(z?'z'+b64(await pipe(u,z,'deflate-raw')):'j'+b64(u))}
async function fromLink(s){const u=unb(s.slice(1));return check(JSON.parse(new TextDecoder().decode(s[0]==='z'?await pipe(u,DecompressionStream,'deflate-raw'):u)))}
async function share(title,url){
  if(navigator.share){try{await navigator.share({title,url});return}catch(e){if(e.name==='AbortError')return}}
  try{await navigator.clipboard.writeText(url);toast('Lien copié')}catch{toast('Le partage ne marche pas dans ce navigateur')}}

// --- Accueil
const IC={ed:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',rm:'<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',sh:'<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>'};
const ib=(k,a,id)=>`<button class="ib" data-a="${k}" data-id="${id}" aria-label="${a}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg></button>`;
function home(){
  $('home').hidden=false;
  const row=(id,nom,sub,ds,own)=>`<div class="ev"><a href="#${id}"><b>${esc(nom)}</b><small>${esc(sub)}</small><span class="ds">${ds.map(([l,c])=>`<em style="--c:${c}">${l} km</em>`).join('')}</span></a>${own?ib('sh','Partager',own)+ib('ed','Modifier',own)+ib('rm','Supprimer',own):''}</div>`;
  $('evs').innerHTML=STORE.all().map(e=>{const l=labels(e.cs);return row('ev-'+e.id,e.nom,[e.lieu,jour(e.date)].filter(Boolean).join(', '),e.cs.map((c,i)=>[l[i],c.c]),e.id)}).join('')
    +row('cassis','Trail de Noël','Cassis, 19 décembre 2026',[['21',COL[0]],['15',COL[1]],['10',COL[2]],['9,5',COL[3]]]);
  $('evs').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const ev=STORE.get(b.dataset.id);
    if(b.dataset.a==='ed')location.hash='edit-'+b.dataset.id;
    if(b.dataset.a==='rm'&&confirm(`Supprimer « ${ev?.nom||'cet événement'} » de ce téléphone ?`)){STORE.del(b.dataset.id);home()}
    if(b.dataset.a==='sh'&&ev)share(ev.nom,await toLink(ev))};
}

// --- Création et modification
function form(old){
  $('form').hidden=false;
  const e=old||{id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),nom:'',lieu:'',date:'',cs:[]};
  if(old){$('ft').textContent='Modifier l’événement';$('f-ok').textContent='Enregistrer'}
  $('f-nom').value=e.nom;$('f-lieu').value=e.lieu;$('f-date').value=e.date;
  const ready=()=>$('f-ok').disabled=!$('f-nom').value.trim()||!e.cs.length;
  const err=t=>{$('f-err').textContent=t;$('f-err').hidden=!t};
  const draw=()=>{
    $('cos').innerHTML=e.cs.map((c,i)=>`<div class="co" data-i="${i}" style="--c:${c.c}"><div class="hd"><button class="sw" data-a="col" aria-label="Changer la couleur"></button><input data-k="n" value="${esc(c.n)}" aria-label="Nom du parcours" placeholder="Nom du parcours" maxlength="60">${ib('rm','Retirer ce parcours','')}</div>
<p class="mt"><span><b>${fr((c.len/1000).toFixed(1))}</b> km</span>${c.up==null?'<span>Pas d’altitude dans ce GPX</span>':`<span><b>${c.up}</b> m D+</span><span><b>${c.dn}</b> m D−</span>`}</p>
<div class="two"><label>Départ<input data-k="h" type="time" value="${c.h}"></label><label>Barrière arrivée<input data-k="f" type="time" value="${c.f||''}"></label></div><label>Ravitos (facultatif)<input data-k="r" value="${esc(c.r)}" placeholder="km 5,5 et 10" maxlength="60"></label></div>`).join('');ready()};
  $('cos').oninput=v=>{const k=v.target.dataset.k;if(k)e.cs[+v.target.closest('.co').dataset.i][k]=v.target.value};
  $('cos').onclick=v=>{const b=v.target.closest('button');if(!b)return;const d=b.closest('.co'),i=+d.dataset.i;
    if(b.dataset.a==='rm'){e.cs.splice(i,1);draw()}
    else{const c=e.cs[i];c.c=COL[(COL.indexOf(c.c)+1)%COL.length];d.style.setProperty('--c',c.c)}};
  ['f-nom','f-lieu','f-date'].forEach(k=>$(k).oninput=ready);
  $('f-gpx').onchange=async v=>{err('');const bad=[];
    for(const f of v.target.files){try{
      const ts=GEO.parse(await f.text());
      ts.forEach(t=>{const used=e.cs.map(c=>c.c),m=GEO.measure(t.p);
        e.cs.push({n:(t.name||f.name.replace(/\.gpx$/i,'')).replace(/[-_ ]+\d{6,}$/,'').replace(/_+/g,' ').trim().slice(0,60),c:COL.find(c=>!used.includes(c))||COL[e.cs.length%COL.length],h:'',r:'',p:GEO.light(t.p),...m})});
    }catch(x){bad.push(`${f.name} : ${x.message}`)}}
    v.target.value='';e.cs.sort((a,b)=>b.len-a.len);draw();if(bad.length)err('Impossible de lire '+bad.join(', ')+'.')};
  $('f-ok').onclick=()=>{
    e.nom=$('f-nom').value.trim();e.lieu=$('f-lieu').value.trim();e.date=$('f-date').value;e.cs.forEach((c,i)=>c.n=c.n.trim()||'Parcours '+(i+1));
    try{STORE.put(e)}catch{return err('La mémoire du navigateur est pleine ou bloquée. Supprime un ancien événement, ou quitte la navigation privée.')}
    location.hash='ev-'+e.id};
  draw();
}

// --- Carte
function show(e){
  $('carte').hidden=false;$('event').textContent='Analyse des parcours…';
  setTimeout(()=>{
    const lab=labels(e.cs),r=GEO.analyse(e.cs);
    const E={...e,NET:r.NET,INTER:r.INTER,cs:e.cs.map((c,i)=>({...c,d:String(i),lab:lab[i],t:c.h,h:heure(c.h),sh:r.shared[i]}))};
    E.save=()=>{e.teams=E.teams;E.cs.forEach((c,i)=>Object.assign(e.cs[i],{h:c.t||'',j:c.j||0,f:c.f||'',b:c.b||[]}));try{STORE.put(e)}catch{toast('Sauvegarde impossible sur ce téléphone')}};openMap(E);
    $('share').onclick=async()=>share(e.nom,await toLink(e))},30);
}
const script=s=>new Promise((ok,ko)=>{const x=document.createElement('script');x.src=s;x.onload=ok;x.onerror=ko;document.body.append(x)});
async function cassis(){
  $('carte').hidden=false;await Promise.all([script('data.js'),script('net.js')]);
  const K={Jonction:'Collision','Séparation et jonction':'Séparation et collision'};
  let o={};try{o=JSON.parse(localStorage.getItem('plan:cassis'))||{}}catch{}
  const E={id:'cassis',teams:o.teams||4,nom:'Trail de Noël',lieu:'Cassis',date:'2026-12-19',tiles:HI,NET,INTER:INTER.map(x=>({...x,k:K[x.k]||x.k})),
    cs:COURSES.map((c,i)=>({...c,t:c.h.replace('h',':'),j:0,f:'',b:[],len:GEO.measure(c.p).len,...o.cs?.[i],lab:c.d,up:+c.dp,r:c.r,dn:GEO.measure(c.p).dn,hi:Math.max(...c.p.map(p=>p[2])),lo:Math.min(...c.p.map(p=>p[2]))}))};
  E.save=()=>{try{localStorage.setItem('plan:cassis',JSON.stringify({teams:E.teams,cs:E.cs.map(c=>({t:c.t,j:c.j,f:c.f,b:c.b}))}))}catch{}};openMap(E);
  $('share').onclick=()=>share('Trail de Noël',location.origin+location.pathname+'#cassis');
}

// --- Navigation : chaque écran a son adresse
(async()=>{
  const h=location.hash.slice(1);let skip=false;
  addEventListener('hashchange',()=>{if(!skip)location.reload()});
  if(h.startsWith('p=')){
    try{const e=await fromLink(h.slice(2));try{STORE.put(e);history.replaceState(null,'','#ev-'+e.id)}catch{}return show(e)}
    catch{home();return toast('Ce lien est incomplet ou abîmé. Demande à le recevoir à nouveau.',7000)}}
  if(h==='new')return form();
  if(h==='cassis')return cassis();
  const m=/^(ev|edit)-([a-z0-9]+)$/.exec(h),e=m&&STORE.get(m[2]);
  if(e)return m[1]==='ev'?show(e):form(e);
  home();if(m)toast('Cet événement n’est pas sur ce téléphone.');
})();
