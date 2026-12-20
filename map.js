// Carte d'un événement. EV = {nom, lieu, date, cs:[parcours], NET, INTER, tiles}
// Fond de plan : IGN en France, OpenStreetMap ailleurs
const FR=[[51.1,2.4],[50.2,4.2],[49.5,6.2],[49,8.2],[47.5,7.6],[46.4,6.1],[45.9,7.1],[44.2,7.1],[43.7,7.6],[43,6.4],[42.4,3.2],[42.4,1.5],[42.9,-.6],[43.4,-1.8],[46,-1.8],[47.6,-4.8],[48.8,-4.9],[48.9,-2.2],[49.8,-2],[50.1,1.3]],DOM=[[41.3,8.4,43.1,9.7],[-21.5,55.1,-20.8,55.9],[15.8,-61.9,16.6,-60.9],[14.3,-61.3,15,-60.7],[2,-54.7,5.9,-51.5],[-13.1,44.9,-12.6,45.4]];
function inFrance({lat,lng}){
  if(DOM.some(b=>lat>b[0]&&lng>b[1]&&lat<b[2]&&lng<b[3]))return true;
  let ok=false;for(let i=0,j=FR.length-1;i<FR.length;j=i++){const[a,b]=FR[i],[c,d]=FR[j];if(a>lat!==c>lat&&lng<(d-b)*(lat-a)/(c-a)+b)ok=!ok}return ok}
function basemap(map,c){
  inFrance(c)?L.tileLayer('https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}',{maxZoom:19,className:'tl1',attribution:'Fond de carte : Plan IGN © IGN'}).addTo(map)
  :L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,className:'tl1',attribution:'© les contributeurs d’OpenStreetMap'}).addTo(map)}
function openMap(EV){
const COURSES=EV.cs,NET=EV.NET,INTER=EV.INTER,lat0=COURSES[0].p[0][0];
$('event').innerHTML=`<b>${esc(EV.nom)}</b>${EV.ro?'<i>lecture seule</i>':''}`;document.title=`${EV.nom} · TraceTeam`;
const full=L.latLngBounds(COURSES.flatMap(c=>c.p.map(p=>[p[0],p[1]])));
const map=L.map('map',{center:full.getCenter(),zoom:13,rotate:true,rotateControl:false,touchRotate:false,shiftKeyRotate:false,zoomControl:false,minZoom:EV.tiles?12.5:5,maxZoom:19,zoomSnap:0,maxBounds:EV.tiles?[[43.165,5.48],[43.275,5.612]]:full.pad(1.5),maxBoundsViscosity:.8});
L.control.zoom({position:'topright',zoomInTitle:'Zoomer',zoomOutTitle:'Dézoomer'}).addTo(map);
L.control.scale({imperial:false}).addTo(map);
map.attributionControl.setPrefix(false);
if(EV.tiles){
// Fond de plan : images 1024 px affichées en 512, nommées niveau-x-y.
// Le niveau 17 ne couvre que les abords des parcours ; le niveau 16 reste dessous.
// Les images sont rangées par paquets JSON (webp en base64), chargés à la demande.
const SHIFT={13:1,14:1,15:2,16:2,17:2},packs={};
const load=k=>packs[k]??=fetch(`t/${k}.json`).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).catch(e=>{delete packs[k];throw e});
const Tiles=L.GridLayer.extend({
  createTile(c,done){const z=this._tileZoom-1,n=`${z+1}-${c.x}-${c.y}`,img=document.createElement('img');img.alt='';
    if(!EV.tiles.has(n)){const d=document.createElement('div');setTimeout(()=>done(null,d));return d}
    const s=SHIFT[z+1];load(`${z+1}-${c.x>>s}-${c.y>>s}`).then(p=>{img.onload=()=>{URL.revokeObjectURL(img.src);done(null,img)};
      img.src=URL.createObjectURL(new Blob([Uint8Array.from(atob(p[n]),x=>x.charCodeAt(0))],{type:'image/webp'}))}).catch(e=>done(e,img));
    return img}});
const o={className:'tl2',tileSize:512,minNativeZoom:13,keepBuffer:1};
new Tiles({...o,maxZoom:19,maxNativeZoom:16,attribution:'Fond de carte : Plan IGN © IGN'}).addTo(map);
new Tiles({...o,hi:true,minZoom:16.5,maxZoom:19,minNativeZoom:17,maxNativeZoom:17}).addTo(map);
}else basemap(map,full.getCenter());
const R=COURSES.map((c,i)=>{
  const ll=c.p.map(p=>[p[0],p[1]]),dist=[0];
  for(let j=1;j<ll.length;j++)dist.push(dist[j-1]+map.distance(ll[j-1],ll[j]));
  if(c.dm)dist.splice(0,dist.length,...c.dm); // distances du GPX
  return{...c,n:esc(c.n),ll,dist,len:dist.at(-1),tot:c.len||dist.at(-1)};
});
const at=(c,d)=>{d=Math.max(0,Math.min(c.len,d));let j=c.dist.findIndex(x=>x>=d);if(j<1)j=1;
  const t=(d-c.dist[j-1])/((c.dist[j]-c.dist[j-1])||1),a=c.p[j-1],b=c.p[j],q=k=>a[k]+(b[k]-a[k])*t;
  return{ll:[q(0),q(1)],e:q(2),a,b}};
map.createPane('dots',map.getPane('rotatePane')).style.zIndex=500;
// À plusieurs parcours : un seul trait par rue, avec les couleurs des courses en alternance
const netPane=map.createPane('net',map.getPane('rotatePane'));netPane.style.zIndex=405;netPane.style.pointerEvents='none';
const netArrows=map.createPane('neta',map.getPane('norotatePane'));netArrows.style.zIndex=410;netArrows.style.pointerEvents='none';
const netR=L.svg({pane:'net',padding:1}),netL=L.layerGroup().addTo(map);
NET.forEach(e=>{e.p=e.g.map(q=>[...q,0]);e.dist=[0];for(let j=1;j<e.g.length;j++)e.dist.push(e.dist[j-1]+map.distance(e.g[j-1],e.g[j]));e.len=e.dist.at(-1);
  // portions de 250 m : seules celles à l'écran sont dessinées, et les couleurs restent à la même place quand la carte bouge
  const q=e.g.map(x=>map.project(x,0)),w=[0];for(let j=1;j<q.length;j++)w.push(w[j-1]+q[j].distanceTo(q[j-1]));
  e.cut=[];for(let j=1,a=0;j<e.g.length;j++)if(e.dist[j]-e.dist[a]>250||j===e.g.length-1){e.cut.push({g:e.g.slice(a,j+1),w:w[a]});a=j}});
const shown=e=>R.filter((c,i)=>on.has(i)&&e.c[c.d]);
// un trait n'est recalculé que si le zoom change ou s'il entre dans l'écran ou en sort
const Line=L.Polyline.extend({_project(){this._new=1;L.Polyline.prototype._project.call(this)},
  _update(){if(!this._map)return;const v=!!this._pxBounds&&this._pxBounds.intersects(this._renderer._bounds);if(!this._new&&v===this._vis)return;this._new=0;this._vis=v;L.Polyline.prototype._update.call(this)}});
let lines=[],drawnOn='';
// Une seule forme, qu'un ou plusieurs parcours soient affichés ; l'épaisseur suit le zoom sans à-coup
function drawNet(){
  const z=map.getZoom(),k=Math.max(0,Math.min(1,(z-12)/5)),w=5+4*k,s=7+9*k,px=2**z,id=[...on].sort().join();
  if(id!==drawnOn){drawnOn=id;netL.clearLayers();lines=[];
    const o={pane:'net',renderer:netR,interactive:false,smoothFactor:0,noClip:true},es=NET.map(e=>[e,shown(e)]).filter(x=>x[1].length);
    es.forEach(([e])=>e.cut.forEach(p=>lines.push({l:new Line(p.g,{...o,color:'#fff'})})));
    es.forEach(([e,v])=>v.forEach((c,i)=>e.cut.forEach(p=>lines.push({l:new Line(p.g,{...o,color:c.c,...(v.length>1?{lineCap:'butt'}:{})}),i,n:v.length,w:p.w}))));
    lines.forEach(x=>{style(x);x.l.addTo(netL)})}
  else lines.forEach(x=>{style(x);if(x.l._path)x.l._renderer._updateStyle(x.l)});
  function style(x){const o=x.l.options;if(!x.n){o.weight=w+4;return}o.weight=w;if(x.n>1){const T=s*x.n;o.dashArray=`${(s+.5).toFixed(2)} ${(T-s-.5).toFixed(2)}`;o.dashOffset=((x.w*px-x.i*s)%T).toFixed(2)}}
}
const marks=L.layerGroup().addTo(map),arrows=L.layerGroup().addTo(map);
// Départs et arrivées, regroupés quand ils sont au même endroit
const poles=[];
R.forEach(c=>[[c.ll[0],'s'],[c.ll.at(-1),'e']].forEach(([q,t])=>{let o=poles.find(o=>map.distance(o.q,q)<150);o||poles.push(o={q,s:0,e:0});o[t]=1}));
poles.forEach(o=>L.circleMarker(o.q,{radius:8,color:'#fff',weight:3,fillColor:'#12233f',fillOpacity:1,pane:'dots',renderer:L.svg({pane:'dots',padding:1})})
 .bindTooltip([o.s&&'DÉPART',o.e&&'ARRIVÉE'].filter(Boolean).join('<br>'),{permanent:true,direction:'bottom',className:'sf',offset:[0,12]}).addTo(map));
// on = parcours affichés ; sel = l'indice du parcours quand un seul est affiché, sinon -1
const on=new Set(R.map((_,i)=>i));
let sel=-1,dot=null;

const widths=()=>{drawNet();turned()};
// Les chevrons suivent la rotation de la carte
function turned(){map.getContainer().style.setProperty('--b',map.getBearing()+'deg')}
const K=Math.cos(lat0*Math.PI/180);
const splits=L.layerGroup().addTo(map);
const lab=d=>R.find(c=>c.d===d).lab,kms=a=>a.map(k=>fr(k.toFixed(1))).join(', ').replace(/, ([^ ]+)$/,' et $1'),col=d=>R.find(c=>c.d===d).c,idx=d=>R.findIndex(c=>c.d===d);
// mouvements des courses affichées ; une intersection compte si ces courses y empruntent au moins 3 branches
const moves=p=>p.m.map(m=>({...m,v:R.map(c=>c.d).filter(d=>m.c[d]&&on.has(idx(d)))})).filter(m=>m.v.length);
const active=()=>INTER.map((p,n)=>({p,n:n+1,m:moves(p)})).filter(x=>x.m.length&&(sel>=0||new Set(x.m.flatMap(m=>[m.a,m.b])).size>2));
const through=(x,d)=>x.m.flatMap(m=>m.v.includes(d)?m.c[d]:[]).sort((a,b)=>a-b);
const card=x=>`<b>${x.p.t?x.n+'. '+x.p.t:'Intersection '+x.n}</b><p class="ty">${x.p.k}</p>`+x.m.map(m=>`<div class="pr"><span>${m.s[0].toUpperCase()+m.s.slice(1)}<small>en venant ${/^[eo]/.test(m.f)?'de l’':'du '}${m.f}</small></span><span>${m.v.map(d=>`<span class="kp"><em style="--c:${col(d)}">${lab(d)}</em>km ${kms(m.c[d])}</span>`).join('')}</span></div>`).join('')+`<a class="go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${x.p.ll.join(',')}">Y aller</a>`;
// Ravitos et barrières horaires des parcours affichés
const stops=L.layerGroup().addTo(map);
function drawStops(){
  stops.clearLayers();if(map.getZoom()<(EV.tiles?13.5:12))return;const rv=[],bp=[],P=(i,k)=>at(R[i],k*1000*R[i].len/R[i].tot).ll;
  COURSES.forEach((c,i)=>{if(!on.has(i))return;
    ravs(c).forEach(({k})=>{const q=P(i,k);if(!rv.some(o=>map.distance(o,q)<150))rv.push(q)});
    if(map.getZoom()>=13||on.size===1)[...(c.b||[]),...(c.f?[[c.len/1000-.001,c.f,0,c.fe]]:[])].forEach(([k,h,,x])=>{if(!k||!h)return;const q=P(i,k);let o=bp.find(o=>map.distance(o.q,q)<250);o||bp.push(o={q,t:''});
      o.t+=`<b style="--c:${c.c}">${ap(x)}${heure(h)}${k>c.len/1000-.01?' arrivée':''}</b>`})});
  bp.forEach(o=>L.marker(o.q,{interactive:false,keyboard:false,zIndexOffset:700,icon:L.divIcon({className:'bm',iconSize:[0,0],html:`<div>${o.t}</div>`})}).addTo(stops));
  rv.forEach(q=>L.marker(q,{interactive:false,keyboard:false,zIndexOffset:650,icon:L.divIcon({className:'',iconSize:[28,28],html:'<div class="rv"><svg viewBox="0 0 24 24"><path d="M6 5h12l-1.6 15H7.6zM6.6 10.5h10.8"/></svg></div>'})}).addTo(stops));
}
function drawSplits(){
  drawStops();  splits.clearLayers();const z=map.getZoom(),sm=z<15;if(z<(EV.tiles?13.5:13))return;
  active().forEach(x=>{const tag=sel>=0&&z>=16.5?`<b class="kt" style="--c:${R[sel].c}">km ${kms(through(x,R[sel].d))}</b>`:'';
    L.marker(x.p.ll,{title:'Intersection '+x.n,alt:'Intersection '+x.n,zIndexOffset:500,icon:L.divIcon({className:'sp'+(sm?' s':''),iconSize:sm?[26,26]:[40,40],html:`<i>${sm?'':x.n}</i>${tag}`})})
     .bindPopup(card(x),{autoPanPadding:[20,20],maxHeight:300,minWidth:220}).addTo(splits)});
}
const k1=v=>fr((v/1000).toFixed(1));
// Feuille de route : un parcours à la fois, du départ à l'arrivée
let cur=0,more=false;
function list(){
  const c=R[cur],e=COURSES[cur],rows=[];
  $('who').innerHTML=R.length<2?'':R.map((c,i)=>`<button data-i="${i}" style="--c:${c.c}" aria-pressed="${i===cur}">${c.lab}</button>`).join('');
  INTER.forEach((n,i)=>n.m.forEach(m=>(m.c[c.d]||[]).forEach(k=>{
    const oth=f=>[...new Set(n.m.filter(f).flatMap(x=>Object.keys(x.c)))].filter(d=>d!==c.d&&!m.c[d]),q=l=>l.map(d=>`<em class="ch" style="--c:${col(d)}">${lab(d)}</em>`).join(' ');
    const out=oth(x=>x.a===m.a&&x.b!==m.b),inn=oth(x=>x.b===m.b&&x.a!==m.a),dir=m.s.replace('légèrement','un peu').replace(/demi-tour.*/,'demi-tour');
    if(out.length||inn.length)rows.push([k,[out.length&&`Séparation ${q(out)}`,inn.length&&`Collision ${q(inn)}`].filter(Boolean).join('<br>'),out.length?dir:'',i+1])})));
  const nb=rows.length;if(!more)rows.length=0;
  const bs=(e.b||[]).filter(b=>b[0]&&b[1]),bt=b=>`<b class="bh">Barrière ${ap(b[3])}${heure(b[1])}</b>`;
  ravs(e).forEach(o=>{const b=bs.find(b=>ravAt(e,b[0])?.k===o.k);rows.push([o.k,`<b>${esc(o.n)||'Ravito'}</b>`,b?bt(b):o.n?'ravito':'',0])});
  bs.forEach(b=>ravAt(e,b[0])||rows.push([b[0]+.0002,bt(b),days(EV)>1?dayOf(EV,b[2]??e.j??0):'',0]));
  rows.sort((a,b)=>a[0]-b[0]);
  $('rows').innerHTML=`<h2 style="color:${c.c}">${c.n}</h2><div class="big"><span><b>${k1(c.tot)}</b>km</span>${c.up==null?'':`<span><b>${c.up}</b>m D+</span><span><b>${c.dn}</b>m D−</span>`}</div>
<ul class="way" style="--c:${c.c}"><li class="e"><b>0</b><span><b>Départ${e.h?' '+heure(e.h):''}</b></span>${days(EV)>1?`<small>${dayOf(EV,e.j||0)}</small>`:''}</li>
${rows.map(([k,t,d,n])=>`<li ${n?`data-n="${n}" tabindex="0" role="button"`:''}><b>${fr(k.toFixed(1))}</b><span>${t}</span><small>${d}</small></li>`).join('')}
<li class="e"><b>${k1(c.tot)}</b><span><b>Arrivée</b>${e.f?` <b class="bh">Barrière ${ap(e.fe)}${heure(e.f)}</b>`:''}</span></li></ul>${nb?`<button id="more">${more?'Masquer':'Voir'} les ${nb} séparations et collisions</button>`:''}`;
}
$('who').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cur=+b.dataset.i;list();$('list').scrollTop=0}});
function go(n){$('list').hidden=true;if(follow){follow=false;paint()}map.setView(INTER[n-1].ll,17,{animate:false});
  splits.eachLayer(l=>l.options.title==='Intersection '+n&&l.openPopup())}
function decorate(){
  arrows.clearLayers();marks.clearLayers();
  const z=map.getZoom(),view=map.getBounds().pad(.2),mpp=40075016*K/(256*2**z),s=z<14?7:z<16?8:10;
  // Sens de course : petits chevrons blancs dans l'épaisseur du trait
    // double sens : les chevrons alternent
    NET.forEach(e=>{const v=shown(e);if(!v.length||e.len<22*mpp)return;const dir=v.reduce((a,c)=>a|e.c[c.d],0),gap=70*mpp;let n=0;
      for(let d=Math.min(gap/2,e.len/2),miss=0;d<e.len-6*mpp;d+=miss?4*mpp:gap){miss=0;
        const p=at(e,d),u=at(e,d-8*mpp).ll,q=at(e,d+8*mpp).ll,y=q[0]-u[0],x=(q[1]-u[1])*K;
        if(Math.hypot(x,y)*111195<14*mpp&&e.len>40*mpp){miss=1;continue}
        const back=dir===2||dir===3&&n%2,ang=Math.atan2(-y,x)*180/Math.PI+(back?180:0);n++;
        if(!view.contains(p.ll))continue;
        L.marker(p.ll,{pane:'neta',interactive:false,keyboard:false,zIndexOffset:9000,icon:L.divIcon({className:'ar',iconSize:[s+1,s+1],html:`<svg width="${s+1}" height="${s+1}" viewBox="0 0 10 10" style="transform:rotate(calc(${ang}deg + var(--b,0deg)))"><path d="M3.2 1.8 6.8 5 3.2 8.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`})}).addTo(arrows)}});
  if(sel<0)return;
  const c=R[sel],step=[1,2,5,10,20].find(k=>k*1000>90*mpp)||20;
  for(let k=step;k*1000<c.len;k+=step){const p=at(c,k*1000);if(!view.contains(p.ll))continue;
    // un kilomètre qui tombe sur un rond de séparation est décalé au-dessus
    const q=map.latLngToContainerPoint(p.ll),hit=INTER.some(s=>s.m.some(m=>m.c[c.d])&&map.latLngToContainerPoint(s.ll).distanceTo(q)<24);
    L.marker(p.ll,{interactive:false,keyboard:false,icon:L.divIcon({className:'',iconSize:[26,26],iconAnchor:[13,hit?37:13],html:`<div class="km" style="--c:${c.c}">${k}</div>`})}).addTo(marks)}
}
const resume=c=>`<b style="color:${c.c}">${c.n}</b><p>${[k1(c.tot)+' km',c.up!=null&&c.up+' m D+',COURSES[sel].h&&'Départ '+heure(COURSES[sel].h)].filter(Boolean).join(' · ')}</p>`;
function profile(){
  const s=$('prof');s.toggleAttribute('hidden',sel<0||R[sel].hi==null);if(sel<0||R[sel].hi==null)return;
  const c=R[sel],W=s.clientWidth,H=74,lo=c.lo>300?c.lo-(c.hi-c.lo)*.15:0,max=(c.hi-lo)*1.08||1,X=d=>d/c.len*W,Y=e=>H-16-(e-lo)/max*(H-20);
  const pts=c.p.map((p,i)=>`${X(c.dist[i]).toFixed(1)},${Y(p[2]).toFixed(1)}`).join(' ');
  const st=[1,2,5,10,20,50].find(s=>c.len/s/1000<6)||100;let t='';for(let k=st;k*1000<c.len-600;k+=st)t+=`<text x="${X(k*1000)}" y="${H-2}" font-size="13" text-anchor="middle" fill="#51607a">${k} km</text>`;
  s.setAttribute('viewBox',`0 0 ${W} ${H}`);
  s.innerHTML=`<polygon points="0,${H-16} ${pts} ${W},${H-16}" fill="${c.c}" opacity=".25"/><polyline points="${pts}" fill="none" stroke="${c.c}" stroke-width="2"/>${t}<line id="cur" y1="0" y2="${H-16}" stroke="#12233f" stroke-width="2" visibility="hidden"/>`;
}
function scrub(e){
  if(sel<0)return;const c=R[sel],b=$('prof').getBoundingClientRect(),d=Math.max(0,Math.min(1,(e.clientX-b.left)/b.width))*c.len,p=at(c,d);
  const l=$('cur'),x=d/c.len*b.width;l.setAttribute('x1',x);l.setAttribute('x2',x);l.setAttribute('visibility','visible');
  if(!dot)dot=L.circleMarker(p.ll,{radius:10,color:'#12233f',weight:4,fillColor:'#fff',fillOpacity:1,pane:'dots',interactive:false,renderer:L.svg({pane:'dots',padding:1})}).addTo(map);
  dot.setLatLng(p.ll);if(!map.getBounds().pad(-.08).contains(p.ll))map.panTo(p.ll,{animate:false});
  $('info').innerHTML=`<b style="color:${c.c}">Km ${fr((d/1000).toFixed(1))}</b><p>Altitude ${Math.round(p.e)} m</p>`;
}
$('prof').addEventListener('pointerdown',e=>{try{$('prof').setPointerCapture(e.pointerId)}catch{}scrub(e)});
$('prof').addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)scrub(e)});
function update(){
  sel=on.size===1?[...on][0]:-1;if(dot){dot.remove();dot=null}
  $('all').textContent='Tout';$('all').setAttribute('aria-pressed',on.size===R.length);
  R.forEach((c,i)=>$('p'+i).setAttribute('aria-pressed',on.has(i)));
  $('info').innerHTML=sel>=0?resume(R[sel]):!on.size?'<b>Aucun parcours affiché</b>':'';$('info').hidden=on.size>1;
  map.closePopup();profile();map.invalidateSize({animate:false,pan:false});widths();decorate();drawSplits();if(EV.tr&&$('carte').classList.contains('edit'))ed.draw();
}
$('tabs').innerHTML='<button id="all" style="--c:#12233f"></button>'+R.map((c,i)=>`<button id="p${i}" style="--c:${c.c}" aria-label="${c.n}, ${c.lab} km">${c.lab}</button>`).join('');
$('all').hidden=R.length<2;
$('tabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.id==='all'){if(on.size)on.clear();else R.forEach((_,i)=>on.add(i))}
  else{const i=+b.id.slice(1);on.has(i)?on.delete(i):on.add(i)}
  update()});
map.on('zoomend',()=>{widths();drawSplits()});map.on('moveend',decorate);
addEventListener('resize',()=>{map.invalidateSize();profile()});
map.fitBounds(full,{animate:false});
update();
map.fitBounds(full,{padding:[22,22],animate:false});
// Position en direct : reste dans le téléphone, rien n'est envoyé.
// Trois états : éteint, suivi (carte centrée), allumé sans suivi (après un déplacement de la carte à la main).
let watch=null,follow=false,me=null,halo=null,tmr=0,lock=null,last=null,out=null;
const gpsBox=L.control({position:'bottomright'});
gpsBox.onAdd=()=>{const n=L.DomUtil.create('div'),k=L.DomUtil.create('button','',n),b=L.DomUtil.create('button','',n);n.id='nav';
  k.id='cap';k.setAttribute('aria-label','Orienter la carte dans ma direction');k.setAttribute('aria-pressed','false');
  k.innerHTML='<svg viewBox="0 0 24 24"><path d="M12 2 16 12H8z" fill="#e4002b"/><path class="s" d="M12 22 8 12h8z" fill="#12233f"/></svg>';k.onclick=orient;
  b.id='gps';b.setAttribute('aria-label','Ma position');b.setAttribute('aria-pressed','false');
  b.innerHTML='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>';
  L.DomEvent.disableClickPropagation(n);b.onclick=()=>!watch?start():follow?stop():(follow=true,centre(),paint());return n};
gpsBox.addTo(map);
const say=(t,ms=6000)=>{clearTimeout(tmr);$('msg').textContent=t;$('msg').hidden=!t;if(t&&ms)tmr=setTimeout(()=>$('msg').hidden=true,ms)};
// Orientation : le sens du déplacement (GPS) quand on avance, sinon la boussole du téléphone.
let turn=false,head=null,gpsAt=0,listening=false,drawn=0,settle=0;
const gap=(a,b)=>((a-b+540)%360)-180;
function heading(h,soft){
  head=head===null?h:(head+gap(h,head)*soft+360)%360;
  const now=performance.now();if(now-drawn<80)return;drawn=now;
  map.getContainer().style.setProperty('--h',head+'deg');const c=$('cone');if(c)c.hidden=false;
  if(turn&&follow&&Math.abs(gap(-head,map.getBearing()))>2)aim(-head);
}
function aim(b){map.setBearing((b+360)%360);turned();clearTimeout(settle);settle=setTimeout(decorate,300)}
function compass(e){
  let h=Number.isFinite(e.webkitCompassHeading)?e.webkitCompassHeading:e.absolute&&e.alpha!==null?360-e.alpha:null;
  if(h===null||Date.now()-gpsAt<4000)return;
  heading((h+(screen.orientation?.angle??self.orientation??0)+360)%360,.25);
}
async function listen(){
  if(listening)return true;
  const D=self.DeviceOrientationEvent;if(!D)return false;
  if(D.requestPermission){try{if(await D.requestPermission()!=='granted')return false}catch{return false}}
  addEventListener('deviceorientationabsolute',compass);addEventListener('deviceorientation',compass);return listening=true;
}
async function orient(){
  if(turn){turn=false;aim(0);paint();return}
  turn=true;const ok=listen(); // la demande d'accès à la boussole doit partir directement du toucher
  if(!watch)start();else{follow=true;centre()}
  paint();
  if(!await ok)say('Boussole non autorisée : la carte tournera seulement quand tu avances.',7000);
  if(head!==null&&turn)aim(-head);
}
const paint=()=>{$('cap').setAttribute('aria-pressed',turn);$('gps').setAttribute('aria-pressed',follow);$('gps').classList.toggle('off',!!watch&&!follow)};
const inside=ll=>map.options.maxBounds&&L.latLngBounds(map.options.maxBounds).contains(ll);
function centre(){if(last&&inside(last))map.setView(last,Math.max(map.getZoom(),16),{animate:false})}
async function awake(){try{lock=await navigator.wakeLock?.request('screen')}catch{}}
function start(){
  if(!navigator.geolocation)return say('Ce navigateur ne donne pas la position.');
  follow=true;say('Recherche du GPS…',0);
  watch=navigator.geolocation.watchPosition(p=>{
    const first=!last;last=[p.coords.latitude,p.coords.longitude];
    if(p.coords.speed>1&&Number.isFinite(p.coords.heading)){gpsAt=Date.now();heading(p.coords.heading,.6)}const a=p.coords.accuracy;
    if(!me){me=L.marker(last,{interactive:false,keyboard:false,zIndexOffset:20000,icon:L.divIcon({className:'',iconSize:[20,20],html:'<div class="me"><div id="cone" hidden></div></div>'})}).addTo(map);
      halo=L.circle(last,{radius:a,color:'#1473e6',weight:1,fillOpacity:.12,interactive:false}).addTo(map)}
    me.setLatLng(last);halo.setLatLng(last).setRadius(a);
    const was=out;out=!inside(last);
    if(out){if(was!==true)say('Tu es en dehors de la carte : ton point apparaîtra en arrivant sur place.',9000)}
    else{if(was!==false&&follow)centre();else if(follow)map.panTo(last,{animate:false});
      if(a>50)say(`Position approximative (± ${Math.round(a)} m)`,4000);else if(first||was||/GPS|Signal/.test($('msg').textContent))say('')}
  },e=>{if(e.code===1){stop();say('Position refusée. Autorise la localisation pour ce site dans les réglages du navigateur, puis réessaie.',12000)}
    else say('Signal GPS perdu, nouvelle recherche…',0)},{enableHighAccuracy:true,maximumAge:2000,timeout:20000});
  awake();paint();
}
function stop(){navigator.geolocation.clearWatch(watch);watch=null;follow=false;last=out=head=null;if(turn){turn=false;aim(0)}me?.remove();halo?.remove();me=halo=null;lock?.release?.();lock=null;say('');paint()}
map.on('dragstart',()=>{if(follow){follow=false;paint()}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&watch)awake()});
$('open').onclick=()=>{if(sel>=0)cur=sel;list();$('list').hidden=false};$('shut').onclick=()=>$('list').hidden=true;
$('rows').addEventListener('click',e=>{if(e.target.id==='more'){more=!more;return list()}const t=e.target.closest('[data-n]');if(t)go(+t.dataset.n)});
$('rows').addEventListener('keydown',e=>{const t=e.target.closest('[data-n]');if(t&&e.key==='Enter')go(+t.dataset.n)});
// Portions du plan de balisage mises en avant sur la carte
const hlPane=map.createPane('hl',map.getPane('rotatePane'));hlPane.style.zIndex=480;hlPane.style.pointerEvents='none';
const hl=L.layerGroup().addTo(map),hr=L.svg({pane:'hl',padding:1});
function high(l,text){
  if(l)map.invalidateSize({pan:false});
  hl.clearLayers();$('hlb').hidden=!l;map.getContainer().classList.toggle('dim',!!l);if(!l)return;
  if(on.size<R.length){R.forEach((_,i)=>on.add(i));update()}
  const B=L.latLngBounds([]);
  const ls=l.map(([i,a,b,c])=>{const r=R[i],k=r.len/r.tot,x=a*k,y=b*k,g=[at(r,x).ll,...r.ll.filter((_,j)=>r.dist[j]>x&&r.dist[j]<y),at(r,y).ll];g.forEach(q=>B.extend(q));return[g,c]});
  ls.forEach(([g])=>L.polyline(g,{pane:'hl',renderer:hr,interactive:false,color:'#fff',weight:12,smoothFactor:0}).addTo(hl));
  ls.forEach(([g,c])=>L.polyline(g,{pane:'hl',renderer:hr,interactive:false,color:c,weight:7,smoothFactor:0}).addTo(hl));
  $('hlt').innerHTML=text;if(follow){follow=false;paint()}map.fitBounds(B,{padding:[30,40],animate:false});
}
let from='plan';$('hlb').onclick=()=>{high();tool(from,true)};
// Deux outils, un seul à l'écran : la carte, ou le balisage
const ctx={high,go,tool,notes:l=>drawNotes(l),at:(i,d)=>{back();map.setView(at(R[i],d*R[i].len/R[i].tot).ll,16,{animate:false})},save:()=>{EV.save();update()}};
const back=()=>{from='plan';$('hlb').lastElementChild.textContent='Retour au plan';$('hlb').hidden=false;$('hlt').textContent='Depuis le plan';map.invalidateSize({pan:false})};
function tool(t,keep){const p=t!=='map',q=t==='fix'?'fix':'plan';$('plan').hidden=t!=='plan';$('fix').hidden=t!=='fix';['map','panel'].forEach(k=>$(k).hidden=p);if(p){$('list').hidden=true;$('hlb').hidden=true;if(!keep){t==='fix'?fix.render():ctx.draw();$(q).scrollTop=0}}else map.invalidateSize({pan:false});
  [...$('tools').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t))}
$('tools').onclick=e=>{const b=e.target.closest('button');if(!b)return;high();tool(b.dataset.t)};
// Messages rattachés à un lieu : un « ! » sur la carte, le texte au toucher
const tips=L.layerGroup().addTo(map);
function drawNotes(l){tips.clearLayers();l.forEach(o=>{const seen=[];o.spots.forEach(s=>{const c=R[s.ci],q=at(c,(s.a+s.b)/2*c.len/c.tot).ll;if(seen.some(p=>map.distance(p,q)<200))return;seen.push(q);
  L.marker(q,{title:o.text,alt:'Message',zIndexOffset:800,icon:L.divIcon({className:'nt',iconSize:[40,40],html:'<i>!</i>'})}).bindPopup(`<p style="margin:0;font-size:15px">${esc(o.text)}</p>`,{autoPanPadding:[20,20]}).addTo(tips)})})}
// Traces : écarts à fusionner et GPX à jour
const fix=corriger(EV,{edit:(ll,i)=>ed.open(ll,i),ravs:i=>ravs(COURSES[i]).map(o=>({...o,q:at(R[i],o.k*1000).ll})),view:ll=>{back();from='fix';$('hlb').lastElementChild.textContent='Retour aux traces';$('hlt').textContent='';if(on.size<R.length){R.forEach((_,i)=>on.add(i));update()}tool('map');$('hlb').hidden=false;map.invalidateSize({pan:false});if(follow){follow=false;paint()}map.setView(ll,18,{animate:false})}});
$('sh-gpx').onclick=()=>{$('shb').hidden=true;fix.send()};
// Modification à la main : la carte ne montre plus que les traces à modifier
const hide=[splits,stops,marks,arrows,tips],ed=EV.tr?dessiner(EV,{map,on,update:()=>update(),enter(){high();tool('map');$('tools').hidden=true;hide.forEach(g=>g.remove());map.closePopup();if(turn){turn=false;aim(0);paint()}map.invalidateSize({pan:false})},leave(){hide.forEach(g=>g.addTo(map));$('tools').hidden=false;tool('fix')}}):null;
baliser(EV,ctx);let t0='map';try{t0=sessionStorage.getItem('tt:tool')||t0;sessionStorage.removeItem('tt:tool')}catch{}tool(t0);try{const v=JSON.parse(sessionStorage.getItem('tt:view'));sessionStorage.removeItem('tt:view');if(v){map.setView([v[0],v[1]],v[2],{animate:false});toast('Trace enregistrée',2000)}}catch{}
self.__go=go;self.__map=map;self.__ev=EV;self.__heading=h=>{drawn=0;heading(h,1)};
}
