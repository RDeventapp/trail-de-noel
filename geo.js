// Lecture et analyse des GPX. Aucune donnée n'est envoyée : tout est calculé dans le navigateur.
const GEO=(()=>{
const RAD=Math.PI/180,M=111195,hyp=Math.hypot;

// --- Lecture : un parcours par <trk>, sinon par <rte>
function parse(text){
  const doc=new DOMParser().parseFromString(text,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw Error('fichier illisible');
  const all=(n,t)=>[...n.getElementsByTagNameNS('*',t)],out=[];
  const pts=a=>a.map(p=>{const e=all(p,'ele')[0],v=e?parseFloat(e.textContent):NaN;return[+p.getAttribute('lat'),+p.getAttribute('lon'),Number.isFinite(v)?v:null]})
    .filter(p=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=85&&Math.abs(p[1])<=180&&(p[0]||p[1]));
  for(const[a,b]of[['trk','trkpt'],['rte','rtept']]){
    for(const t of all(doc,a)){const p=pts(all(t,b));if(p.length>1){const n=[...t.children].find(x=>x.localName==='name');out.push({name:n?n.textContent.trim():'',p})}}
    if(out.length)break}
  if(!out.length)throw Error('aucun tracé dans ce fichier');
  // ravitos placés dans le fichier : nom et kilomètre du point le plus proche sur la trace
  const wp=all(doc,'wpt').map(w=>({n:(all(w,'name')[0]?.textContent||'').trim(),q:[+w.getAttribute('lat'),+w.getAttribute('lon')]})).filter(w=>/ravit|aid ?station/i.test(w.n)&&w.q.every(Number.isFinite));
  for(const t of out)t.w=wp.map(w=>{let d=0,b=1e9,k=0;t.p.forEach((p,i)=>{if(i)d+=step(t.p[i-1],p);const s=step(p,w.q);if(s<b-5){b=s;k=d}});
    return{k:k/1000,b,n:w.n.replace(/ravito\w*|aid ?station/ig,'').replace(/\d+/g,'').replace(/\b[A-Z]{2,4}\b/g,'').replace(/[,;:_-]+/g,' ').replace(/\s+/g,' ').trim()}}).filter(w=>w.b<300&&w.k>.1).sort((a,b)=>a.k-b.k);
  return out;
}
const step=(a,b)=>hyp((b[0]-a[0])*M,(b[1]-a[1])*M*Math.cos((a[0]+b[0])/2*RAD));
// Dénivelé : on ne compte une montée que si elle dépasse 3 m, pour ignorer le bruit du relevé
function climb(e,s=3){
  let up=0,dn=0,ref=e[0];
  for(const v of e){if(v-ref>=s){up+=v-ref;ref=v}else if(ref-v>=s){dn+=ref-v;ref=v}}
  return[up,dn];
}
function measure(p){
  let len=0;for(let i=1;i<p.length;i++)len+=step(p[i-1],p[i]);
  const e=p.map(q=>q[2]).filter(v=>v!==null),ok=e.length>p.length*.8,[up,dn]=ok?climb(e):[null,null];
  return{len:Math.round(len),up:ok?Math.round(up):null,dn:ok?Math.round(dn):null,hi:ok?Math.round(e.reduce((a,b)=>Math.max(a,b))):null,lo:ok?Math.round(e.reduce((a,b)=>Math.min(a,b))):null};
}
// Allège la trace : garde la forme à 1,5 m près et un point d'altitude au moins tous les 60 m
function light(p){
  const n=p.length,keep=new Uint8Array(n),K=Math.cos(p[0][0]*RAD),X=p.map(q=>[q[1]*M*K,q[0]*M]);keep[0]=keep[n-1]=1;
  const st=[[0,n-1]];
  while(st.length){const[a,b]=st.pop(),A=X[a],B=X[b],l=hyp(B[0]-A[0],B[1]-A[1]);let m=0,k=-1;
    for(let i=a+1;i<b;i++){const q=X[i],d=l<.5?hyp(q[0]-A[0],q[1]-A[1]):Math.abs((B[0]-A[0])*(A[1]-q[1])-(A[0]-q[0])*(B[1]-A[1]))/l;if(d>m){m=d;k=i}}
    if(m>1.5){keep[k]=1;st.push([a,k],[k,b])}}
  let d=0;for(let i=1;i<n;i++){d+=step(p[i-1],p[i]);if(keep[i])d=0;else if(d>60){keep[i]=1;d=0}}
  let e=0;return p.filter((_,i)=>keep[i]).map(q=>{e=q[2]??e;return[+q[0].toFixed(5),+q[1].toFixed(5),Math.round(e)]});
}

// --- Réseau commun : chaque parcours est recalé sur les traces déjà posées
function analyse(cs,o={}){
  const{R0=20,SG=8,OWN=1.2,TC=12}=o;
  const lat0=cs[0].p[0][0],lon0=cs[0].p[0][1],K=Math.cos(lat0*RAD);
  const xy=p=>[(p[1]-lon0)*M*K,(p[0]-lat0)*M],ll=q=>[+(lat0+q[1]/M).toFixed(5),+(lon0+q[0]/(M*K)).toFixed(5)];
  const total=cs.reduce((s,c)=>s+c.len,0),ST=Math.max(6,total/30000),RA=Math.max(R0,ST*1.6);
  const V=[],grid=new Map(),cell=RA,gk=(x,y)=>x*131071+y;       // V : points de référence {x,y,h,c,k}
  const put=(v,i)=>{const k=gk(Math.floor(v.x/cell),Math.floor(v.y/cell));let a=grid.get(k);a||grid.set(k,a=[]);a.push(i)};
  const near=(x,y)=>{const r=[],i=Math.floor(x/cell),j=Math.floor(y/cell);for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const g=grid.get(gk(i+a,j+b));if(g)for(const v of g)r.push(v)}return r};
  const S=cs.map(c=>{
    const q=c.p.map(xy),s=[],D=[];let d=0;
    for(let i=1;i<q.length;i++){const a=q[i-1],b=q[i],l=hyp(b[0]-a[0],b[1]-a[1]);if(!l)continue;const n=Math.max(1,Math.round(l/ST));
      for(let k=0;k<n;k++){s.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n]);D.push(d+l*k/n)}d+=l}
    s.push(q[q.length-1]);D.push(d);
    const H=s.map((_,i)=>{const a=s[Math.max(0,i-2)],b=s[Math.min(s.length-1,i+2)];return Math.atan2(b[1]-a[1],b[0]-a[0])});
    return{s,D,H,f:d?c.len/d:1}});
  const EM=d=>d*d/(2*SG*SG);
  // Choix, pour chaque point, entre « trace à part » et « même chemin qu'une trace existante » (programmation dynamique)
  function follow(c,cand){
    const{s,H}=S[c],n=s.length,lay=[];
    for(let i=0;i<n;i++){
      const st=[{v:-1,e:OWN}];
      const by=[];for(const v of cand(i)){const w=V[v],d=hyp(w.x-s[i][0],w.y-s[i][1]);if(d>RA||Math.abs(Math.cos(w.h-H[i]))<.68)continue;by.push([d,v])}
      by.sort((a,b)=>a[0]-b[0]);
      for(const[d,v]of by){if(st.length>5)break;const w=V[v];if(st.some(x=>x.v>=0&&V[x.v].c===w.c&&Math.abs(V[x.v].k-w.k)<9))continue;st.push({v,e:EM(d)})}
      const pr=lay[i-1];
      for(const x of st){x.t=0;x.b=-1;if(!pr)continue;x.t=1e9;
        pr.forEach((y,j)=>{let t;
          if(x.v<0)t=y.v<0?0:4;else if(y.v<0)t=4;
          else{const a=V[x.v],b=V[y.v];t=a.c===b.c&&Math.abs(a.k-b.k)<=5?0:hyp(a.x-b.x,a.y-b.y)<RA*1.5?3:30}
          if(y.t+t<x.t){x.t=y.t+t;x.b=j}});}
      for(const x of st)x.t+=x.e;
      lay.push(st)}
    const r=new Int32Array(n);let j=0;lay[n-1].forEach((x,i)=>{if(x.t<lay[n-1][j].t)j=i});
    for(let i=n-1;i>=0;i--){r[i]=lay[i][j].v;j=lay[i][j].b}
    return r;
  }
  // la trace la plus détaillée sert de référence : les autres se calent dessus
  const route=[];cs.map((c,i)=>[c.p.length/c.len,i]).sort((a,b)=>b[0]-a[0]).forEach(([,c])=>{const o=S[c];
    const first=V.length?follow(c,i=>near(...o.s[i])):new Int32Array(o.s.length).fill(-1);
    // puis le parcours par rapport à lui-même (boucles, allers-retours)
    const base=V.length,id=new Int32Array(o.s.length);
    o.s.forEach((q,i)=>{id[i]=first[i]>=0?first[i]:(V.push({x:q[0],y:q[1],h:o.H[i],c,k:i}),V.length-1)});
    const g2=new Map();for(let v=base;v<V.length;v++){const w=V[v],k=gk(Math.floor(w.x/cell),Math.floor(w.y/cell));let a=g2.get(k);a||g2.set(k,a=[]);a.push(v)}
    const mine=i=>{if(first[i]>=0)return[];const[x,y]=o.s[i],r=[],a0=Math.floor(x/cell),b0=Math.floor(y/cell);
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const v of g2.get(gk(a0+a,b0+b))||[]){const w=V[v],dk=i-w.k;if(dk>90/ST||dk>3&&Math.cos(w.h-o.H[i])<-.7&&hyp(w.x-x,w.y-y)<10)r.push(v)}return r};
    const self=follow(c,mine);
    for(let i=0;i<id.length;i++)if(first[i]<0&&self[i]>=0){let v=self[i],n=0;while(V[v].to!==undefined&&n++<9)v=V[v].to;if(v!==id[i]){V[id[i]].to=v;id[i]=v}}
    for(let v=base;v<V.length;v++)if(V[v].to===undefined)put(V[v],v);
    route[c]=id});
  // --- graphe : arêtes entre points successifs
  const E=new Map(),ek=(a,b)=>a<b?a+'_'+b:b+'_'+a,adj=new Map(),P=[];
  const link=(a,b,c)=>{const k=ek(a,b);let e=E.get(k);if(!e){E.set(k,e={a:Math.min(a,b),b:Math.max(a,b),c:{}});for(const[x,y]of[[a,b],[b,a]]){let s=adj.get(x);s||adj.set(x,s=new Set());s.add(y)}}e.c[c]=(e.c[c]||0)|(a<b?1:2)};
  // points de référence encore valides, dans l'ordre de leur trace
  const own=cs.map(()=>new Map());V.forEach((v,i)=>{if(v.to===undefined)own[v.c].set(v.k,i)});
  route.forEach((id,c)=>{
    const path=[];const add=(v,d)=>{const l=path.at(-1);if(l&&l[0]===v)return;const m=path.at(-2);
      if(m&&m[0]===v&&hyp(V[v].x-V[l[0]].x,V[v].y-V[l[0]].y)<ST*1.3&&d-m[1]<ST*2.6){path.pop();return} // hésitation d'un pas
      path.push([v,d])};
    id.forEach((v,i)=>{const d=S[c].D[i],l=path.at(-1);
      if(l){const a=V[l[0]],b=V[v];if(a.c===b.c&&Math.abs(a.k-b.k)>1&&Math.abs(a.k-b.k)<=8){const s=Math.sign(b.k-a.k),m=[];for(let k=a.k+s;k!==b.k;k+=s){const u=own[a.c].get(k);if(u===undefined){m.length=0;break}m.push(u)}m.forEach(u=>add(u,d))}}
      add(v,d)});
    P.push(path);for(let i=1;i<path.length;i++)link(path[i-1][0],path[i][0],c)});
  // --- nœuds : embranchements et croisements
  const raw=new Set();adj.forEach((s,v)=>{if(s.size>2)raw.add(v)});
  const forced=[],eg=new Map(),EC=Math.max(25,ST*2);
  for(const e of E.values()){const A=V[e.a],B=V[e.b],x0=Math.floor(Math.min(A.x,B.x)/EC),x1=Math.floor(Math.max(A.x,B.x)/EC),y0=Math.floor(Math.min(A.y,B.y)/EC),y1=Math.floor(Math.max(A.y,B.y)/EC);
    if(x1-x0>40||y1-y0>40)continue;
    const seen=new Set();
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){const k=gk(x,y);let a=eg.get(k);a||eg.set(k,a=[]);
      for(const f of a){if(seen.has(f)||f.a===e.a||f.b===e.b||f.a===e.b||f.b===e.a)continue;seen.add(f);const C=V[f.a],D=V[f.b];
        const o=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
        if(o(A,B,C)*o(A,B,D)<0&&o(C,D,A)*o(C,D,B)<0)forced.push([e.a,e.b,f.a,f.b])}
      a.push(e)}}
  // contacts : deux passages qui se touchent sans se croiser (moins de 10 m) alors qu'ils sont éloignés sur le réseau
  const vg=new Map();adj.forEach((_,v)=>{const k=gk(Math.floor(V[v].x/TC),Math.floor(V[v].y/TC));let a=vg.get(k);a||vg.set(k,a=[]);a.push(v)});
  adj.forEach((_,v)=>{const w=V[v],i=Math.floor(w.x/TC),j=Math.floor(w.y/TC),c=[];
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const u of vg.get(gk(i+a,j+b))||[])if(u>v&&hyp(V[u].x-w.x,V[u].y-w.y)<TC)c.push(u);
    if(!c.length)return;
    const vu=new Set([v]);let f=[v];for(let n=0;n<14&&f.length;n++){const g=[];for(const x of f)for(const y of adj.get(x))if(!vu.has(y)){vu.add(y);g.push(y)}f=g}
    for(const u of c)if(!vu.has(u))forced.push([v,u])});
  const par=new Map(),fd=x=>{while(par.get(x)!==x)x=par.get(x);return x},ad=x=>par.has(x)||par.set(x,x);
  raw.forEach(ad);forced.forEach(f=>{f.forEach(ad);f.forEach(x=>par.set(fd(x),fd(f[0])))});
  const L=[...par.keys()];
  // regroupe les nœuds à moins de 32 m, sans dépasser 75 m de large
  const box=new Map();L.forEach(v=>{const r=fd(v),b=box.get(r)||[1e9,1e9,-1e9,-1e9],w=V[v];box.set(r,[Math.min(b[0],w.x),Math.min(b[1],w.y),Math.max(b[2],w.x),Math.max(b[3],w.y)])});
  const pairs=[];for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const d=hyp(V[L[i]].x-V[L[j]].x,V[L[i]].y-V[L[j]].y);if(d<32)pairs.push([d,L[i],L[j]])}
  pairs.sort((a,b)=>a[0]-b[0]);
  for(const[,a,b]of pairs){const r=fd(a),s=fd(b);if(r===s)continue;const x=box.get(r),y=box.get(s),u=[Math.min(x[0],y[0]),Math.min(x[1],y[1]),Math.max(x[2],y[2]),Math.max(x[3],y[3])];
    if(hyp(u[2]-u[0],u[3]-u[1])>75)continue;par.set(r,s);box.set(s,u)}
  const G=new Map();L.forEach(v=>{const r=fd(v);G.has(r)?G.get(r).push(v):G.set(r,[v])});
  // --- mouvements à chaque intersection
  const T=x=>((x+540)%360+360)%360-180,CARD=['nord','nord-est','est','sud-est','sud','sud-ouest','ouest','nord-ouest'],I=[];
  for(const g of G.values()){
    const cx=g.reduce((s,v)=>s+V[v].x,0)/g.length,cy=g.reduce((s,v)=>s+V[v].y,0)/g.length,r=Math.max(...g.map(v=>hyp(V[v].x-cx,V[v].y-cy)))+9;
    const In=v=>hyp(V[v].x-cx,V[v].y-cy)<=r,az=(q)=>(Math.atan2(q[0]-cx,q[1]-cy)/RAD+360)%360,br=new Map(),pas=[];
    const branch=(p,i,s)=>{ // point de sortie, puis direction 35 m plus loin
      if(i<0||i>=p.length)return null;const v=p[i][0];let j=i;while(p[j+s]&&Math.abs(p[j][1]-p[i][1])<32)j+=s;
      if(!br.has(v))br.set(v,az([V[p[j][0]].x,V[p[j][0]].y]));return v};
    P.forEach((p,c)=>{let i=0;while(i<p.length){if(!In(p[i][0])){i++;continue}let j=i,k=i+1;
      while(k<p.length&&p[k][1]-p[j][1]<42){if(In(p[k][0]))j=k;k++}
      const a=branch(p,i-1,-1),b=branch(p,j+1,1);pas.push({c,d:(p[i][1]+p[j][1])/2,a,b});i=j+1}});
    // deux branches qui partent du même côté à quelques mètres l'une de l'autre n'en font qu'une
    const ids=[...br.keys()],al=new Map(ids.map(v=>[v,v]));
    ids.forEach((v,i)=>{for(let j=0;j<i;j++){const u=al.get(ids[j]);if(Math.abs(T(br.get(v)-br.get(u)))<14&&hyp(V[v].x-V[u].x,V[v].y-V[u].y)<9){al.set(v,u);break}}});
    const row=new Map();
    for(const q of pas){if(q.a===null||q.b===null)continue;const a=al.get(q.a),b=al.get(q.b),k=a+'>'+b;let w=row.get(k);w||row.set(k,w={a,b,c:{}});(w.c[q.c]??=[]).push(q.d*S[q.c].f/1000)}
    const m=[...row.values()],used=new Set(m.flatMap(w=>[w.a,w.b]));if(used.size<3)continue;
    for(const w of m){w.x=w.a===w.b?180:T(br.get(w.b)-br.get(w.a)-180);w.s=Math.abs(w.x)>155?'demi-tour':Math.abs(w.x)<=32?'tout droit':w.x<0?'à gauche':'à droite';w.f=CARD[Math.round(br.get(w.a)/45)%8]}
    const out=new Map(),inn=new Map(),push=(M,k,v)=>M.has(k)?M.get(k).push(v):M.set(k,[v]);m.forEach(w=>{push(out,w.a,w);push(inn,w.b,w)});
    for(const l of out.values()){l.sort((a,b)=>a.x-b.x);for(let i=1;i<l.length;i++){const u=l[i-1],v=l[i];if(u.s!==v.s)continue;
      if(u.s==='tout droit')Math.abs(u.x)>Math.abs(v.x)?u.s='à gauche':v.s='à droite';else if(u.s==='à gauche')v.s='légèrement à gauche';else if(u.s==='à droite')u.s='légèrement à droite'}}
    I.push({v:g,ll:ll([cx,cy]),m,out,inn});
  }
  // séparation : même arrivée, sorties différentes. collision : des flux différents se rejoignent, se croisent ou se font face
  for(const n of I){
    const sep=[...n.out.values()].some(l=>l.length>1),join=[...n.inn.values()].some(l=>l.length>1);
    const who=n.m.map(w=>Object.keys(w.c).join()),cross=n.m.length>1&&new Set(who).size>1;
    n.k=sep&&join?'Séparation et collision':sep?'Séparation':join||cross?'Collision':'Double passage';
    n.m=n.m.map(w=>({a:String(w.a),b:String(w.b),f:w.f,s:w.s,c:Object.fromEntries(Object.entries(w.c).map(([c,k])=>[c,k.sort((x,y)=>x-y).map(x=>+x.toFixed(2))]))}));
    n.m.sort((a,b)=>Math.min(...Object.values(a.c).flat())-Math.min(...Object.values(b.c).flat()));delete n.out;delete n.inn;
  }
  // numérotation dans l'ordre de la course la plus longue, puis des suivantes
  const ord=cs.map((c,i)=>i).sort((a,b)=>cs[b].len-cs[a].len),pos=(n,c)=>{const k=n.m.flatMap(w=>w.c[c]||[]);return k.length?Math.min(...k):null};
  const done=[];for(const c of ord)for(const n of I.filter(n=>!done.includes(n)&&pos(n,c)!==null).sort((a,b)=>pos(a,c)-pos(b,c))){
    let at=-1,best=-1;done.forEach((q,i)=>{const k=pos(q,c);if(k!==null&&k<=pos(n,c)&&k>best){best=k;at=i}});done.splice(at+1,0,n)}
  // --- tracé simplifié : arêtes mises bout à bout
  const key=(e,f)=>Object.entries(e.c).map(([c,d])=>c+':'+(f&&d<3?3-d:d)).sort().join(),seen=new Set(),NET=[];
  const ends=new Set();adj.forEach((s,v)=>{if(s.size!==2)ends.add(v);else{const[a,b]=[...s],e=E.get(ek(a,v)),f=E.get(ek(v,b));if(key(e,a>v)!==key(f,v>b))ends.add(v)}});
  const walk=(v,w)=>{const g=[v];const c0=E.get(ek(v,w)),flip=v>w;let a=v,b=w;
    while(true){seen.add(ek(a,b));g.push(b);if(ends.has(b)||b===v)break;const n=[...adj.get(b)].find(x=>x!==a);if(n===undefined||seen.has(ek(b,n)))break;a=b;b=n}
    NET.push({g:slim(g.map(x=>[V[x].x,V[x].y])).map(ll),c:Object.fromEntries(Object.entries(c0.c).map(([c,d])=>[c,flip&&d<3?3-d:d]))})};
  const slim=g=>{if(g.length<3)return g;const a=g[0],b=g.at(-1),l=hyp(b[0]-a[0],b[1]-a[1]);let m=0,k=0;for(let i=1;i<g.length-1;i++){const q=g[i],d=l<.5?hyp(q[0]-a[0],q[1]-a[1]):Math.abs((b[0]-a[0])*(a[1]-q[1])-(a[0]-q[0])*(b[1]-a[1]))/l;if(d>m){m=d;k=i}}return m<1.2?[a,b]:[...slim(g.slice(0,k+1)).slice(0,-1),...slim(g.slice(k))]};
  ends.forEach(v=>adj.get(v).forEach(w=>seen.has(ek(v,w))||walk(v,w)));E.forEach(e=>seen.has(ek(e.a,e.b))||walk(e.a,e.b));
  // --- part commune
  const shared=P.map((p,c)=>{let a=0,t=0;for(let i=1;i<p.length;i++){const l=p[i][1]-p[i-1][1];t+=l;if(Object.keys(E.get(ek(p[i-1][0],p[i][0])).c).length>1)a+=l}return t?a/t:0});
  // --- tracé de chaque parcours sur ce réseau : même géométrie que la carte, distances du GPX, altitudes du GPX
  const path=P.map((p,c)=>{
    const d=p.map(x=>x[1]),n=d.length,g=p.map(([v])=>[V[v].x,V[v].y]);
    for(let i=1;i<n;){if(d[i]>d[i-1]+.01){i++;continue}let j=i;while(j<n-1&&d[j]<=d[i-1]+.01)j++;const a=i-1,l=[0];for(let k=a+1;k<=j;k++)l.push(l.at(-1)+hyp(g[k][0]-g[k-1][0],g[k][1]-g[k-1][1]));
      const z=Math.max(d[j],d[a]);for(let k=a+1;k<j;k++)d[k]=d[a]+(z-d[a])*l[k-a]/(l.at(-1)||1);d[j]=z;i=j+1}
    const f=S[c].f,raw=cs[c].p,R=[0];for(let i=1;i<raw.length;i++)R.push(R[i-1]+step(raw[i-1],raw[i]));const z=R.at(-1)||1;let q=0;
    const ele=x=>{x=x*f/cs[c].len*z;while(q<R.length-2&&R[q+1]<x)q++;const t=Math.max(0,Math.min(1,(x-R[q])/((R[q+1]-R[q])||1)));return raw[q][2]+(raw[q+1][2]-raw[q][2])*t};
    const keep=new Uint8Array(n);keep[0]=keep[n-1]=1;const st=[[0,n-1]];
    while(st.length){const[a,b]=st.pop(),A=g[a],B=g[b],l=hyp(B[0]-A[0],B[1]-A[1]);let m=0,k=-1;for(let i=a+1;i<b;i++){const q=g[i],e=l<.5?hyp(q[0]-A[0],q[1]-A[1]):Math.abs((B[0]-A[0])*(A[1]-q[1])-(A[0]-q[0])*(B[1]-A[1]))/l;if(e>m){m=e;k=i}}if(m>.3){keep[k]=1;st.push([a,k],[k,b])}}
    let l=0;for(let i=1;i<n;i++)if(keep[i])l=d[i];else if(d[i]-l>50){keep[i]=1;l=d[i]}
    const o={p:[],dm:[]};for(let i=0;i<n;i++)if(keep[i]){o.p.push([...ll(g[i]),Math.round(ele(d[i])*10)/10]);o.dm.push(d[i]*f)}return o});
  return{NET,INTER:done.map(({ll,k,m})=>({ll,k,m})),shared,path,G:{P,V,S,xy,ll}};
}
return{parse,measure,light,analyse,climb,step};
})();
if(typeof module!=='undefined')module.exports=GEO;
