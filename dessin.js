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
  const alt=(G,a,b)=>{const g=[a,...G,b??G.at(-1)],d=[0];for(let i=1;i<g.length;i++)d.push(d[i-1]+GEO.step(g[i-1],g[i]));const n=d.at(-1)||1,e=b?b[2]:a[2];return G.map((q,i)=>({q:[q[0],q[1],a[2]+(e-a[2])*d[i+1]/n],k:-1}))};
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
  // portions d'un parcours couvertes par les traits de surligneur ; l = [{g:[[lat,lng]…],r:rayon en mètres}]
  function under(w,l){
    const{x,d}=geo(w),n=d.at(-1),out=[];
    for(const{g,r}of l){const S=g.map(X);if(S.length<2)continue;
      let x0=1e12,y0=1e12,x1=-1e12,y1=-1e12;for(const[a,b]of S){x0=Math.min(x0,a-r);x1=Math.max(x1,a+r);y0=Math.min(y0,b-r);y1=Math.max(y1,b+r)}
      const hit=q=>{if(q[0]<x0||q[0]>x1||q[1]<y0||q[1]>y1)return false;let m=1e9,e=false;for(let i=1;i<S.length;i++){const[s,t]=seg(q,S[i-1],S[i]);if(s<m){m=s;e=i===1&&t===0||i===S.length-1&&t===1}}return m<(e?r*.3:r)};
      let a=-1,b=-1;const end=()=>{if(a>=0&&b-a>r*2.5)out.push([a,b]);a=-1};
      for(let i=1;i<x.length;i++){const A=x[i-1],B=x[i];if(Math.max(A[0],B[0])<x0||Math.min(A[0],B[0])>x1||Math.max(A[1],B[1])<y0||Math.min(A[1],B[1])>y1)continue;
        const L=d[i]-d[i-1],k=Math.max(1,Math.ceil(L/(r*.2)));for(let j=0;j<=k;j++){const t=j/k;if(!hit([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]))continue;const D=d[i-1]+L*t;if(a>=0&&D-b>r*2)end();if(a<0)a=D;b=D}}
      end()}
    // portions voisines réunies ; un bout de parcours est pris en entier
    const N=[];out.sort((p,q)=>p[0]-q[0]).forEach(([a,b])=>{const z=N.at(-1),r=l[0].r;z&&a<=z[1]+r?z[1]=Math.max(z[1],b):N.push([a,b])});
    N.forEach(z=>{if(z[0]<l[0].r)z[0]=0;if(z[1]>n-l[0].r)z[1]=n});return N}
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

// --- L'éditeur à l'écran. m = {map,on,groups,enter,leave}
function dessiner(EV,m){
  const map=m.map,mo=DESSIN.model(EV.cs),st=[];let W=mo.W0,mode='draw',a=null,pts=[],ink=[],pen=null,live=false;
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
  const found=()=>ink.length?[...m.on].map(j=>[j,mo.under(W[j],ink)]).filter(x=>x[1].length):[];
  function glow(){found().forEach(([j,l])=>l.forEach(([p,q])=>L.polyline(LL(mo.cut(W[j],p,q)),o({color:'#ff2bd6',weight:16,opacity:.75})).addTo(tmp)))}
  const fingers=new Set(),where=e=>{const q=map.containerPointToLatLng(map.mouseEventToContainerPoint(e));return[q.lat,q.lng]};
  function down(e){if(mode!=='cut'||e.button>0||e.target.closest('.leaflet-control'))return;fingers.add(e.pointerId);
    if(fingers.size>1){if(pen){ink.pop();pen=null;draw()}return}
    pen={g:[where(e)],r:20*mpp()};ink.push(pen)}
  function slide(e){if(!pen||fingers.size>1||!fingers.has(e.pointerId))return;const q=where(e);if(GEO.step(pen.g.at(-1),q)<3*mpp())return;pen.g.push(q);if(!pen.f)pen.f=requestAnimationFrame(()=>{if(pen){pen.f=0;sketch()}})}
  function up(e){fingers.delete(e.pointerId);if(!pen)return;const n=found().length;if(pen.g.length<2||!n||!mo||![...m.on].some(j=>mo.under(W[j],[pen]).length))ink.pop();pen=null;draw()}
  const wipe=()=>{const N=[...W];let k=0;found().forEach(([j,l])=>{const v=mo.drop(W[j],l);if(v){N[j]=v;k=1}});if(!k)return toast('Impossible de supprimer tout le parcours',2500);put(N)};
  const atEnd=()=>a&&a.some(c=>c.end);
  function sketch(){tmp.clearLayers();if(mode==='cut')return glow();if(!a)return;if(pts.length)L.polyline(LL([a[0].q,...pts]),o({color:'#fff',weight:8})).addTo(tmp),L.polyline(LL([a[0].q,...pts]),o({color:INK,weight:4,dashArray:'8 7'})).addTo(tmp);pts.forEach(q=>dotAt(q,INK));dotAt(a[0].q)}
  function bar(){
    document.querySelectorAll('#ed [data-m]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
    $('e-un').disabled=!st.length&&!a&&!ink.length;mode==='cut'?map.dragging.disable():map.dragging.enable();$('e-ok').disabled=W===mo.W0;
    const t=mode==='move'?(map.getZoom()<15?'Zoome':''):mode==='cut'?'Surligne':!a?'Début':'Points';$('e-st').textContent=t;$('e-st').hidden=!t;
    const go=mode==='draw'&&pts.length||mode==='cut'&&ink.length;$('e-ok').hidden=!!go;$('e-end').hidden=!go;$('e-end').textContent=mode==='cut'?'Supprimer':'Terminer'}
  const put=N=>{a=null;pts=[];ink=[];if(N){st.push(W);W=N}draw()};
  // passages sous le doigt, parmi les parcours affichés
  const touch=(ll,px)=>[...m.on].flatMap(j=>mo.near(W[j],[ll.lat,ll.lng],px*mpp()).map(c=>({...c,j,q:mo.at(W[j],c.d)}))).sort((x,y)=>x.s-y.s).map(c=>{const n=mo.len(W[c.j]),t=Math.max(12*mpp(),3);return{...c,end:c.d<t?W[c.j][0].q:c.d>n-t?W[c.j].at(-1).q:null}});
  function tap(e){
    if(!live||mode!=='draw')return;
    if(!m.on.size)return;
    if(!a){const l=touch(e.latlng,28);if(!l.length)return toast('Aucune trace ici',1500);a=l;return draw()}
    pts=[...pts,[e.latlng.lat,e.latlng.lng]];draw()}
  // relie le début au point d'arrivée choisi sur la trace, par le plus court
  function join(l,G){let b=null;for(const x of a)for(const y of l)if(x.j===y.j){const d=Math.abs(x.d-y.d);if(d>2&&(!b||d+x.s+y.s<b.v))b={v:d+x.s+y.s,j:x.j,x:x.d,y:y.d}}
      if(!b)return false;const N=mo.swap(W,[...m.on],b.j,b.x,b.y,G);if(!N)toast('Modification impossible ici',1500);put(N);return true}
  // le dernier point posé rejoint la trace ; au bout d'un parcours, il devient le nouveau départ ou la nouvelle arrivée
  function finish(){const z=pts.at(-1),l=touch({lat:z[0],lng:z[1]},28);if(l.length&&join(l,pts.slice(0,-1)))return;
    if(atEnd())return put(mo.tip(W,[...m.on],a.find(c=>c.end).end,pts,0));
    toast('Le dernier point doit toucher la trace',2500)}
  // poignées de la portion visible, plus ou moins serrées selon le zoom
  function handles(){
    pins.clearLayers();if(!live||mode!=='move'||map.getZoom()<15)return;
    const z=mpp(),v=map.getBounds(),seen=[];
    for(const j of m.on){const w=W[j],{x,d}=mo.geo(w),keep=new Uint8Array(w.length),s=[[0,w.length-1]];keep[0]=keep[w.length-1]=1;
      while(s.length){const[p,q]=s.pop();let f=0,k=-1;for(let i=p+1;i<q;i++){const A=x[p],B=x[q],l=hypot(B[0]-A[0],B[1]-A[1]),e=l<.5?hypot(x[i][0]-A[0],x[i][1]-A[1]):Math.abs((B[0]-A[0])*(A[1]-x[i][1])-(A[0]-x[i][0])*(B[1]-A[1]))/l;if(e>f){f=e;k=i}}if(f>4*z){keep[k]=1;s.push([p,k],[k,q])}}
      const h=[];for(let i=0;i<w.length;i++)if(keep[i]){const g=h.length?d[i]-h.at(-1):0;if(h.length&&g<26*z&&i<w.length-1)continue;for(let n=Math.ceil(g/(110*z)),t=1;t<n;t++)h.push(d[i]-g*(1-t/n));h.push(d[i])}
      h.forEach((D,i)=>{const q=mo.at(w,D);if(!v.contains([q[0],q[1]]))return;const c=map.latLngToContainerPoint([q[0],q[1]]);if(seen.some(s=>s.distanceTo(c)<24))return;seen.push(c);
        const p=h[i-1]??null,n=h[i+1]??null,k=L.marker([q[0],q[1]],{draggable:true,autoPan:false,keyboard:false,zIndexOffset:9500,icon:L.divIcon({className:'hd',iconSize:[40,40],html:'<i></i>'})}).addTo(pins);
        const g=()=>{const t=k.getLatLng();return[t.lat,t.lng]};
        k.on('drag',()=>{tmp.clearLayers();const l=[p===null?null:mo.at(w,p),g(),n===null?null:mo.at(w,n)].filter(Boolean);L.polyline(LL(l),o({color:'#fff',weight:8})).addTo(tmp);L.polyline(LL(l),o({color:INK,weight:4})).addTo(tmp)});
        k.on('dragend',()=>put(p===null||n===null?mo.tip(W,[...m.on],q,[g()],Math.abs((p??n)-D)):mo.swap(W,[...m.on],j,p,n,[g()])))})}}
  const hypot=Math.hypot;
  function open(ll,only){
    live=true;W=mo.W0;st.length=0;a=null;pts=[];ink=[];pen=null;fingers.clear();mode='draw';m.enter();$('carte').classList.add('edit');$('ed').hidden=$('e-st').hidden=false;
    [base,tmp,pins].forEach(g=>g.addTo(map));map.doubleClickZoom.disable();map.on('click',tap);const C=map.getContainer();C.addEventListener('pointerdown',down);C.addEventListener('pointermove',slide);['pointerup','pointercancel'].forEach(k=>addEventListener(k,up));map.on('moveend zoomend',view);
    if(only!=null){m.on.clear();m.on.add(only)}else EV.cs.forEach((_,i)=>m.on.add(i));m.update();
    ll?map.setView(ll,18,{animate:false}):map.fitBounds(L.latLngBounds(LL(W[only??0].map(x=>x.q))),{padding:[24,24],animate:false});draw()}
  function view(){handles();bar()}
  function shut(){live=false;map.off('click',tap);const C=map.getContainer();C.removeEventListener('pointerdown',down);C.removeEventListener('pointermove',slide);['pointerup','pointercancel'].forEach(k=>removeEventListener(k,up));map.dragging.enable();map.off('moveend zoomend',view);map.doubleClickZoom.enable();[base,tmp,pins].forEach(g=>{g.clearLayers();g.remove()});$('carte').classList.remove('edit');$('ed').hidden=$('e-st').hidden=true;m.leave()}
  $('ed').onclick=e=>{const b=e.target.closest('button');if(!b)return;
    if(b.dataset.m){mode=b.dataset.m;a=null;pts=[];ink=[];return draw()}
    if(b.id==='e-un'){if(ink.length)ink.pop();else if(pts.length)pts=pts.slice(0,-1);else if(a)a=null;else if(st.length)W=st.pop();return draw()}
    if(b.id==='e-end')return mode==='cut'?wipe():finish();
    if(b.id==='e-x'){if(W!==mo.W0&&!confirm('Abandonner les modifications ?'))return;return shut()}
    if(b.id==='e-ok'){const N={};W.forEach((w,i)=>{if(w===mo.W0[i])return;const c=EV.cs[i];N[i]={p:DESSIN.rebuild(w,c,EV.tr.cs[i].p),len:Math.round(c.len+mo.len(w)-mo.len(mo.W0[i]))}});const c=map.getCenter();EV.tr.put(N,[c.lat,c.lng,map.getZoom()])}};
  return{open,draw,get live(){return live}}}
