// Modifier une trace à la main, sur la carte : redessiner une portion, surligner pour supprimer, déplacer un point.
// Une modification s'applique à tous les parcours affichés qui passent à cet endroit.
const DESSIN=(()=>{
const M=111195,hyp=Math.hypot;
const seg=(q,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*x+(q[1]-a[1])*y)/l)):0;return[hyp(q[0]-a[0]-x*t,q[1]-a[1]-y*t),t]};
const far=(A,B,m)=>{for(const q of A){let d=1e9;for(let i=1;i<B.length&&d>m;i++)d=Math.min(d,seg(q,B[i-1],B[i])[0]);if(d>m)return false}return true};
// cs = parcours affichés {p,dm,len}. Chaque point garde son rang d'origine (k), ou -1 s'il est nouveau.
function model(cs){
  const K=Math.cos(cs[0].p[0][0]*Math.PI/180),X=q=>[q[1]*M*K,q[0]*M],mem=new WeakMap();
  const geo=w=>{let g=mem.get(w);if(!g){const x=w.map(o=>X(o.q)),d=[0];for(let i=1;i<x.length;i++)d.push(d[i-1]+hyp(x[i][0]-x[i-1][0],x[i][1]-x[i-1][1]));mem.set(w,g={x,d})}return g};
  const len=w=>geo(w).d.at(-1);
  const at=(w,d)=>{const D=geo(w).d;let j=1;while(j<w.length-1&&D[j]<d)j++;const t=Math.max(0,Math.min(1,(d-D[j-1])/((D[j]-D[j-1])||1))),a=w[j-1].q,b=w[j].q;return a.map((v,i)=>v+(b[i]-v)*t)};
  const cut=(w,a,b)=>{const D=geo(w).d,r=a>b;if(r)[a,b]=[b,a];const g=[at(w,a),...w.filter((_,i)=>D[i]>a+.3&&D[i]<b-.3).map(o=>o.q),at(w,b)];return r?g.reverse():g};
  // passages d'un parcours près d'un point
  const near=(w,q,tol)=>{const{x,d}=geo(w),z=X(q),out=[];let run=null;for(let i=1;i<x.length;i++){const[s,t]=seg(z,x[i-1],x[i]);if(s<=tol){const c={s,d:d[i-1]+(d[i]-d[i-1])*t};if(!run||s<run.s)run=c}else if(run){out.push(run);run=null}}if(run)out.push(run);return out};
  const W0=cs.map(c=>c.p.map((q,k)=>({q,k})));
  const alt=(G,a,b)=>{const g=[a,...G,b??G.at(-1)],d=[0];for(let i=1;i<g.length;i++)d.push(d[i-1]+GEO.step(g[i-1],g[i]));const n=d.at(-1)||1,e=b?b[2]:a[2];return G.map((q,i)=>({q:[q[0],q[1],Number.isFinite(q[2])?q[2]:a[2]+(e-a[2])*d[i+1]/n],k:-1}))};
  // remplace la portion x→y du parcours j par les points G ; sans point, la portion est coupée
  function swap(W,on,j,x,y,G){
    const S=cut(W[j],x,y).map(X),A=at(W[j],x),B=at(W[j],y),N=[...W];let hit=0;
    for(const t of on){const w=W[t],n=len(w),l=t===j?[{a:x,b:y,f:0}]:[];
      for(const a of near(w,A,4))for(const b of near(w,B,4)){if(Math.abs(a.d-b.d)<.5)continue;const g=cut(w,a.d,b.d).map(X);if(far(g,S,4)&&far(S,g,4))l.push({a:a.d,b:b.d,f:a.s+b.s})}
      const use=[];l.sort((p,q)=>p.f-q.f).forEach(o=>{const a=Math.min(o.a,o.b),b=Math.max(o.a,o.b);use.some(u=>a<u.b-.5&&u.a<b-.5)||use.push({a,b,r:o.a>o.b})});
      let v=w;for(const u of use.sort((p,q)=>q.a-p.a)){const D=geo(w).d,s=!G.length&&u.a<10,e=!G.length&&u.b>n-10;if(s&&e)continue;
        const a=at(w,u.a),b=at(w,u.b),i=w.findIndex((_,i)=>D[i]>=u.a-.3),z=w.findIndex((_,i)=>D[i]>u.b+.3);
        const tail=z<0?[]:v.slice(v.length-(w.length-z));v=[...(s?[]:[...w.slice(0,i),{q:a,k:-1}]),...alt(u.r?[...G].reverse():G,a,b),...(e?[]:[{q:b,k:-1},...tail])];hit++}
      if(v!==w&&v.length>1)N[t]=v}
    return hit?N:null}
  // départ ou arrivée : repart de r mètres avant le bout, puis suit les points G
  function tip(W,on,q,G,r){
    const N=[...W];let hit=0;for(const t of on)for(const end of[0,1]){let w=N[t];if(end)w=[...w].reverse();if(GEO.step(w[0].q,q)>4)continue;
      const n=len(w);if(r>=n)continue;const D=geo(w).d,a=at(w,r),v=[...alt(G,a,null).reverse(),{q:a,k:-1},...w.filter((_,i)=>D[i]>r+.3)];N[t]=end?v.reverse():v;hit++}
    return hit?N:null}
  // portions d'un parcours couvertes par un trait de surligneur {g:[[lat,lng]…],r:rayon en mètres}
  function cover(w,{g,r}){
    const{x,d}=geo(w),S=g.map(X),out=[];let x0=1e12,y0=1e12,x1=-1e12,y1=-1e12;for(const[a,b]of S){x0=Math.min(x0,a-r);x1=Math.max(x1,a+r);y0=Math.min(y0,b-r);y1=Math.max(y1,b+r)}
    const hit=q=>{if(q[0]<x0||q[0]>x1||q[1]<y0||q[1]>y1)return false;let m=1e9,e=false;for(let i=1;i<S.length;i++){const[s,t]=seg(q,S[i-1],S[i]);if(s<m){m=s;const z=S[t<.5?i-1:i];e=(i===1&&t===0||i===S.length-1&&t===1)&&hyp(q[0]-z[0],q[1]-z[1])}}return m<r&&(e===false||!beyond(q))};
    // au-delà des bouts du trait, rien n'est pris
    const A=S[0],B=S.at(-1),a2=S[Math.min(3,S.length-1)],b2=S[Math.max(0,S.length-4)],past=(q,p,o)=>(q[0]-p[0])*(p[0]-o[0])+(q[1]-p[1])*(p[1]-o[1])>r*.25*hyp(p[0]-o[0],p[1]-o[1]),beyond=q=>past(q,A,a2)||past(q,B,b2);
    let a=-1,b=-1;const end=()=>{if(a>=0&&b>a)out.push([a,b]);a=-1};
    for(let i=1;i<x.length;i++){const P=x[i-1],Q=x[i];if(Math.max(P[0],Q[0])<x0||Math.min(P[0],Q[0])>x1||Math.max(P[1],Q[1])<y0||Math.min(P[1],Q[1])>y1)continue;
      const L=d[i]-d[i-1],k=Math.max(1,Math.ceil(L/(r*.15)));for(let j=0;j<=k;j++){const t=j/k;if(!hit([P[0]+(Q[0]-P[0])*t,P[1]+(Q[1]-P[1])*t]))continue;const D=d[i-1]+L*t;if(a>=0&&D-b>r*2)end();if(a<0)a=D;b=D}}
    end();return out}
  // un trait prend les portions qu'il suit ; une trace seulement croisée est laissée
  function under(W,on,ink){
    const M=new Map(on.map(j=>[j,[]]));
    for(const s of ink){const l=on.map(j=>[j,cover(W[j],s)]),best=Math.max(0,...l.flatMap(([,v])=>v.map(([a,b])=>b-a))),min=Math.min(s.r*2.6,best*.6);l.forEach(([j,v])=>M.get(j).push(...v.filter(([a,b])=>b-a>=min).map(v=>[...v,s.r])))}
    return[...M].map(([j,v])=>{const n=len(W[j]),N=[];v.sort((p,q)=>p[0]-q[0]).forEach(([a,b,r])=>{const z=N.at(-1);z&&a<=z[1]+r*.5?z[1]=Math.max(z[1],b):N.push([a,b])});
      N.forEach(z=>{if(z[0]<8)z[0]=0;if(z[1]>n-8)z[1]=n});return[j,N]}).filter(x=>x[1].length)}
  // supprime ces portions : les deux côtés se rejoignent en ligne droite
  function drop(w,l){
    const{d}=geo(w),n=d.at(-1),v=[];let u=-1;
    for(const[a,b]of l){w.forEach((o,i)=>d[i]>u&&d[i]<a-.3&&v.push(o));if(a>0)v.push({q:at(w,a),k:-1});if(b<n)v.push({q:at(w,b),k:-1});u=b+.3}
    w.forEach((o,i)=>d[i]>u&&v.push(o));return v.length>1&&len(v)>20?v:null}
  return{W0,geo,len,at,cut,near,swap,tip,under,drop,X}}
// Reporte le dessin sur la trace complète : les portions non touchées gardent leurs points d'origine
function rebuild(w,c,raw){
  const D=TRACES.cum(raw),f=D.at(-1)/c.len,out=[];
  for(let i=0;i<w.length;){if(w[i].k<0){out.push(w[i++].q);continue}let j=i;while(j+1<w.length&&w[j+1].k===w[j].k+1)j++;
    if(j>i)out.push(...TRACES.cut(raw,D,c.dm[w[i].k]*f,c.dm[w[j].k]*f));else out.push(w[i].q);i=j+1}
  return out.map(q=>[+q[0].toFixed(5),+q[1].toFixed(5),Math.round(q[2])]).filter((q,i,a)=>!i||q[0]!==a[i-1][0]||q[1]!==a[i-1][1])}
// Un ravito ou une barrière reste au même endroit : seul son kilomètre change
function follow(p0,n0,p1,n1){
  const A=model([{p:p0}]),a=A.W0[0],B=model([{p:p1}]),b=B.W0[0],la=A.len(a),lb=B.len(b);
  return k=>{const d=k*1000;if(d>=n0-10)return Math.floor(n1/100)/10;const l=B.near(b,A.at(a,d/n0*la),80);if(!l.length)return Math.min(k,Math.floor(n1/100)/10);
    const v=l.map(o=>o.d/lb*n1).sort((x,y)=>Math.abs(x-d)-Math.abs(y-d))[0]/1000;return Math.abs(v-k)<.06?k:Math.round(v*10)/10}}
return{model,rebuild,follow};
})();
if(typeof module!=='undefined')module.exports=DESSIN;

// Chemin à pied entre deux points, d'après les routes et sentiers de la carte IGN ; null s'il n'y en a pas de raisonnable
const IGN='https://data.geopf.fr/',ask=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);try{const r=await fetch(IGN+u,{signal:c.signal});if(!r.ok){if(r.status<500)return null;throw Error(r.status)}return await r.json()}finally{clearTimeout(t)}};
async function chemin(a,b,tol){
  const f=q=>q[1].toFixed(6)+','+q[0].toFixed(6),r=await ask(`navigation/itineraire?resource=bdtopo-osrm&start=${f(a)}&end=${f(b)}&profile=pedestrian&optimization=shortest&geometryFormat=geojson&getSteps=false&getBbox=false&distanceUnit=meter`);
  const g=r?.geometry?.coordinates?.map(([x,y])=>[y,x]);if(!g||g.length<2)return null;
  let l=0;for(let i=1;i<g.length;i++)l+=GEO.step(g[i-1],g[i]);
  return GEO.step(g[0],a)>tol||GEO.step(g.at(-1),b)>tol||l>GEO.step(a,b)*4+150?null:g}
// altitudes IGN, recalées sur celles du GPX aux deux bouts
async function altitudes(G,a,b){
  const L=[a,...G,b],z=[];for(let i=0;i<L.length;i+=100){const l=L.slice(i,i+100);const r=await ask(`altimetrie/1.0/calcul/alti/rest/elevation.json?lon=${l.map(q=>q[1].toFixed(6)).join('|')}&lat=${l.map(q=>q[0].toFixed(6)).join('|')}&resource=ign_rge_alti_wld&delimiter=|&zonly=true`);z.push(...(r?.elevations||[]))}
  if(z.length!==L.length||z.some(v=>!(v>-100)))return G;
  const d=[0];for(let i=1;i<L.length;i++)d.push(d[i-1]+GEO.step(L[i-1],L[i]));const n=d.at(-1)||1,u=a[2]-z[0],v=Number.isFinite(b[2])?b[2]-z.at(-1):u;
  return G.map((q,i)=>[q[0],q[1],z[i+1]+u+(v-u)*d[i+1]/n])}

// --- L'éditeur à l'écran. m = {map,on,groups,enter,leave}
function dessiner(EV,m){
  const map=m.map,mo=DESSIN.model(EV.cs),st=[];let W=mo.W0,mode='draw',a=null,pts=[],ink=[],pen=null,live=false,busy=false,way=inFrance(map.getCenter());
  // pts = points posés {q, t:endroit touché, g:chemin depuis le point précédent, w:recherche en cours}
  const flat=l=>l.flatMap(p=>[...(p.g||[]),p.q]);
  const pane=map.createPane('ed',map.getPane('rotatePane'));pane.style.zIndex=485;pane.style.pointerEvents='none';
  const R=L.svg({pane:'ed',padding:.6}),base=L.layerGroup(),tmp=L.layerGroup(),pins=L.layerGroup(),INK='#12233f';
  const o=x=>({pane:'ed',renderer:R,interactive:false,smoothFactor:0,...x}),mpp=()=>40075016*Math.cos(map.getCenter().lat*Math.PI/180)/(256*2**map.getZoom());
  const dotAt=(q,c='#fff')=>L.circleMarker([q[0],q[1]],o({radius:7,color:c==='#fff'?INK:'#fff',weight:3,fillColor:c,fillOpacity:1})).addTo(tmp);
  const LL=g=>g.map(q=>[q[0],q[1]]);
  function draw(){
    if(!live)return;base.clearLayers();const on=[...m.on].sort((x,y)=>x-y);
    on.forEach(i=>L.polyline(LL(W[i].map(x=>x.q)),o({color:'#fff',weight:on.length*4+8})).addTo(base));
    // plusieurs parcours sur le même chemin : traits emboîtés
    on.forEach((i,n)=>L.polyline(LL(W[i].map(x=>x.q)),o({color:EV.cs[i].c,weight:(on.length-n)*4+1})).addTo(base));
    on.forEach(i=>[W[i][0],W[i].at(-1)].forEach(x=>L.circleMarker([x.q[0],x.q[1]],o({radius:6,color:'#fff',weight:2,fillColor:INK,fillOpacity:1})).addTo(base)));
    sketch();handles();bar()}
  // surligneur : un doigt surligne, deux doigts déplacent et zooment la carte
  const found=l=>(l||ink).length?mo.under(W,[...m.on],l||ink):[];
  function glow(){
    ink.forEach(s=>L.polyline(LL(s.g),o({color:'#ff2bd6',weight:26,opacity:.28})).addTo(tmp));
    found().forEach(([j,l])=>l.forEach(([p,q])=>L.polyline(LL(mo.cut(W[j],p,q)),o({color:'#ff2bd6',weight:14,opacity:.85})).addTo(tmp)))}
  // événements tactiles directs : sur iPhone, ils ne sont pas interrompus par le défilement de Safari
  const where=e=>{const q=map.containerPointToLatLng(map.mouseEventToContainerPoint(e));return[q.lat,q.lng]};
  const ctl=e=>e.target.closest?.('.leaflet-control');
  const begin=p=>{pen={g:[where(p)],r:22*mpp()};ink.push(pen)};
  const trail=p=>{const q=where(p);if(GEO.step(pen.g.at(-1),q)<2*mpp())return;pen.g.push(q);if(!pen.f)pen.f=requestAnimationFrame(()=>{if(pen){pen.f=0;sketch()}})};
  const lift=()=>{if(!pen)return;const p=pen;pen=null;if(p.g.length<2||!found([p]).length){ink=ink.filter(x=>x!==p);toast('Aucune trace surlignée',1500)}draw()};
  const drop=()=>{if(pen){ink=ink.filter(x=>x!==pen);pen=null;draw()}};
  const pad={
    touchstart(e){if(mode!=='cut'||ctl(e))return;if(e.touches.length>1)return drop();e.preventDefault();begin(e.touches[0])},
    touchmove(e){if(mode!=='cut'||!pen)return;if(e.touches.length>1)return drop();e.preventDefault();trail(e.touches[0])},
    touchend(){if(mode==='cut')lift()},touchcancel(){if(mode==='cut')lift()},
    mousedown(e){if(mode!=='cut'||e.button||ctl(e))return;e.preventDefault();begin(e)},mousemove(e){if(pen)trail(e)},mouseup(){lift()},mouseleave(){lift()}};
  const wipe=()=>{const N=[...W];let k=0;found().forEach(([j,l])=>{const v=mo.drop(W[j],l);if(v){N[j]=v;k=1}});if(!k)return toast('Impossible de supprimer tout le parcours',2500);put(N)};
  const atEnd=()=>a&&a.some(c=>c.end);
  function sketch(){tmp.clearLayers();if(mode==='cut')return glow();if(!a)return;if(pts.length){const g=LL([a[0].q,...flat(pts)]);L.polyline(g,o({color:'#fff',weight:8})).addTo(tmp);L.polyline(g,o({color:INK,weight:4,dashArray:'8 7'})).addTo(tmp)}pts.forEach(p=>dotAt(p.q,INK));dotAt(a[0].q)}
  function bar(){
    document.querySelectorAll('#ed [data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
    $('ed').inert=busy;$('e-way').hidden=mode!=='draw'||!inFrance(map.getCenter());$('e-way').setAttribute('aria-pressed',way);$('e-un').disabled=!st.length&&!a&&!ink.length;mode==='cut'?map.dragging.disable():map.dragging.enable();$('e-ok').disabled=W===mo.W0;
    const t=mode==='move'?(map.getZoom()<15?'Zoome':'+ Touche la trace'):mode==='cut'?'Surligne':!a?'Début':'Points';$('e-st').textContent=t;$('e-st').hidden=!t;
    const go=mode==='draw'&&pts.length||mode==='cut'&&ink.length;$('e-ok').hidden=!!go;$('e-end').hidden=!go;$('e-end').textContent=mode==='cut'?'Supprimer':busy?'…':'Terminer'}
  const put=N=>{a=null;pts=[];ink=[];if(N){keep();W=N;H=null}draw()};
  // passages sous le doigt, parmi les parcours affichés
  const touch=(ll,px)=>[...m.on].flatMap(j=>mo.near(W[j],[ll.lat,ll.lng],px*mpp()).map(c=>({...c,j,q:mo.at(W[j],c.d)}))).sort((x,y)=>x.s-y.s).map(c=>{const n=mo.len(W[c.j]),t=Math.max(12*mpp(),3);return{...c,end:c.d<t?W[c.j][0].q:c.d>n-t?W[c.j].at(-1).q:null}});
  function tap(e){
    if(live&&mode==='move')return add(e);
    if(!live||mode!=='draw'||busy)return;
    if(!m.on.size)return;
    if(!a){const l=touch(e.latlng,28);if(!l.length)return toast('Aucune trace ici',1500);a=l;return draw()}
    const q=[e.latlng.lat,e.latlng.lng],p={q,t:q},last=pts.at(-1),from=a[0].q;pts=[...pts,p];
    if(way)p.w=(async()=>{await last?.w;const s=last?last.q:from;try{const tol=Math.max(20,28*mpp()),g=await chemin(s,q,tol);if(g){p.q=g.at(-1);p.g=g.slice(0,-1)}else if(pts.includes(p))toast('Pas de chemin ici : ligne droite',2000)}catch{if(pts.includes(p))toast('Chemin indisponible : ligne droite',2500)}
      p.w=null;if(live&&pts.includes(p)){sketch();bar()}})();
    draw()}
  // relie le début au point d'arrivée choisi sur la trace, par le plus court
  function join(l,G){let b=null;for(const x of a)for(const y of l)if(x.j===y.j){const d=Math.abs(x.d-y.d);if(d>2&&(!b||d+x.s+y.s<b.v))b={v:d+x.s+y.s,j:x.j,x:x.d,y:y.d}}
      if(!b)return false;const N=mo.swap(W,[...m.on],b.j,b.x,b.y,G);if(!N)toast('Modification impossible ici',1500);put(N);return true}
  // le dernier point posé rejoint la trace ; au bout d'un parcours, il devient le nouveau départ ou la nouvelle arrivée
  async function finish(){
    busy=true;bar();try{while(pts.some(p=>p.w))await Promise.all(pts.map(p=>p.w));await 0;const z=pts.at(-1),l=touch({lat:z.t[0],lng:z.t[1]},28),end=a.find(c=>c.end)?.end,same=l.some(y=>a.some(x=>x.j===y.j&&Math.abs(x.d-y.d)>2));
      let G=flat(pts);if(same)G=G.slice(0,-1);else if(!end)return toast('Le dernier point doit toucher la trace',2500);
      if(G.length&&inFrance(map.getCenter()))try{G=await altitudes(G,a[0].q,same?l[0].q:[...G.at(-1).slice(0,2),NaN])}catch{}
      if(same)join(l,G);else put(mo.tip(W,[...m.on],end,G,0))}
    finally{busy=false;if(live)bar()}}
  // Points à déplacer : H[j] = points du parcours j, dans l'ordre {d,q}. Ils ne changent que si on en ajoute un ou si on zoome.
  // own = points ajoutés ou déplacés, toujours gardés
  let H=null,hz=0,own=[];
  const byD=(p,q)=>p.d-q.d;
  function spots(j){
    const z=mpp(),w=W[j],{x,d}=mo.geo(w),keep=new Uint8Array(w.length),s=[[0,w.length-1]];keep[0]=keep[w.length-1]=1;
    while(s.length){const[p,q]=s.pop();let f=0,k=-1;for(let i=p+1;i<q;i++){const A=x[p],B=x[q],l=hypot(B[0]-A[0],B[1]-A[1]),e=l<.5?hypot(x[i][0]-A[0],x[i][1]-A[1]):Math.abs((B[0]-A[0])*(A[1]-x[i][1])-(A[0]-x[i][0])*(B[1]-A[1]))/l;if(e>f){f=e;k=i}}if(f>4*z){keep[k]=1;s.push([p,k],[k,q])}}
    const n=d.at(-1),// sur un chemin partagé, les parcours ont les mêmes points
      me=[...new Set([...own,...Object.values(H).flatMap(h=>h.map(c=>c.q))])].flatMap(q=>mo.near(w,q,1.5).map(c=>({d:c.d,q}))),h=[{d:0,q:w[0].q},...me.filter(c=>c.d>1&&c.d<n-1),{d:n,q:w.at(-1).q}].sort(byD);let last=0;
    for(let i=1;i<w.length-1;i++)if(keep[i]&&d[i]-last>=26*z&&n-d[i]>26*z&&!me.some(c=>Math.abs(c.d-d[i])<26*z)){h.push({d:d[i],q:w[i].q});last=d[i]}
    return h.sort(byD)}
  // après un déplacement : les autres points restent où ils sont
  function follow2(V,at,q){
    for(const j of m.on){const h=H[j];if(!h||V[j]===W[j])continue;const D=mo.len(W[j])-mo.len(V[j]),n=mo.len(W[j]);
      const l=h.flatMap(c=>{const g=c.d>at?c.d+D:c.d,k=mo.near(W[j],c.q,1.5).sort((x,y)=>Math.abs(x.d-g)-Math.abs(y.d-g))[0];return k?[{d:k.d,q:c.q}]:[]});
      mo.near(W[j],q,1.5).forEach(k=>l.some(c=>Math.abs(c.d-k.d)<1)||l.push({d:k.d,q}));
      if(!l.some(c=>c.d<1))l.push({d:0,q:W[j][0].q});if(!l.some(c=>c.d>n-1))l.push({d:n,q:W[j].at(-1).q});H[j]=l.sort(byD)}}
  function handles(){
    pins.clearLayers();if(!live||mode!=='move'||map.getZoom()<15)return;
    if(!H||Math.abs(hz-map.getZoom())>.3){H={};hz=map.getZoom()}
    const v=map.getBounds(),seen=[];
    for(const j of m.on){const w=W[j],h=H[j]??=spots(j);
      h.forEach(({d:D,q},i)=>{if(!v.contains([q[0],q[1]]))return;const c=map.latLngToContainerPoint([q[0],q[1]]),mine=own.includes(q);if(seen.some(s=>s.distanceTo(c)<3))return;seen.push(c);
        const p=h[i-1]?.d??null,n=h[i+1]?.d??null,k=L.marker([q[0],q[1]],{draggable:true,autoPan:false,keyboard:false,zIndexOffset:9500+(mine?500:0),icon:L.divIcon({className:'hd',iconSize:[40,40],html:'<i></i>'})}).addTo(pins);
        const g=()=>{const t=k.getLatLng();return[t.lat,t.lng]};
        k.on('drag',()=>{tmp.clearLayers();const l=[p===null?null:mo.at(w,p),g(),n===null?null:mo.at(w,n)].filter(Boolean);L.polyline(LL(l),o({color:'#fff',weight:8})).addTo(tmp);L.polyline(LL(l),o({color:INK,weight:4})).addTo(tmp)});
        k.on('dragend',()=>{const u=g(),V=W,N=p===null||n===null?mo.tip(W,[...m.on],q,[u],Math.abs((p??n)-D)):mo.swap(W,[...m.on],j,p,n,[u]);if(!N)return draw();
          keep();W=N;own=[...own.filter(x=>x!==q),u];follow2(V,D,u);draw()})})}}
  // toucher la trace ajoute un point à cet endroit
  function add(e){
    if(map.getZoom()<15)return;const l=touch(e.latlng,24);if(!l.length)return;const q=l[0].q.slice(0,2);
    keep();own=[...own,q];for(const j of m.on){const h=H[j]??=spots(j);mo.near(W[j],q,1.5).forEach(c=>h.some(x=>Math.abs(x.d-c.d)<.5)||h.push({d:c.d,q}));h.sort(byD)}draw()}
  const keep=()=>st.push({W,own,H:H&&Object.fromEntries(Object.entries(H).map(([j,h])=>[j,[...h]]))});
  const hypot=Math.hypot;
  function open(ll,only){
    live=true;H=null;own=[];W=mo.W0;st.length=0;a=null;pts=[];ink=[];pen=null;mode='draw';m.enter();$('carte').classList.add('edit');$('ed').hidden=$('e-st').hidden=false;
    [base,tmp,pins].forEach(g=>g.addTo(map));map.doubleClickZoom.disable();map.on('click',tap);const C=map.getContainer();Object.entries(pad).forEach(([k,f])=>C.addEventListener(k,f,{passive:false}));map.on('moveend zoomend',view);
    if(only!=null){m.on.clear();m.on.add(only)}else EV.cs.forEach((_,i)=>m.on.add(i));m.update();
    ll?map.setView(ll,18,{animate:false}):map.fitBounds(L.latLngBounds(LL(W[only??0].map(x=>x.q))),{padding:[24,24],animate:false});draw()}
  function view(){handles();bar()}
  function shut(){live=false;map.off('click',tap);const C=map.getContainer();Object.entries(pad).forEach(([k,f])=>C.removeEventListener(k,f));map.dragging.enable();map.off('moveend zoomend',view);map.doubleClickZoom.enable();[base,tmp,pins].forEach(g=>{g.clearLayers();g.remove()});$('carte').classList.remove('edit');$('ed').hidden=$('e-st').hidden=true;m.leave()}
  $('ed').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.id==='e-way'){way=!way;return bar()}
    if(b.dataset.m){mode=b.dataset.m;H=null;a=null;pts=[];ink=[];return draw()}
    if(b.id==='e-un'){if(ink.length)ink.pop();else if(pts.length)pts=pts.slice(0,-1);else if(a)a=null;else if(st.length)({W,own,H}=st.pop());return draw()}
    if(b.id==='e-end')return mode==='cut'?wipe():finish();
    if(b.id==='e-x'){if(W!==mo.W0&&!confirm('Abandonner les modifications ?'))return;return shut()}
    if(b.id==='e-ok'){const N={};W.forEach((w,i)=>{if(w===mo.W0[i])return;const c=EV.cs[i];N[i]={p:DESSIN.rebuild(w,c,EV.tr.cs[i].p),len:Math.round(c.len+mo.len(w)-mo.len(mo.W0[i]))}});const c=map.getCenter();EV.tr.put(N,[c.lat,c.lng,map.getZoom()])}};
  return{open,draw,get live(){return live}}}
