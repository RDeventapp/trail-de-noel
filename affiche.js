// Panneaux A4 à poser : un par intersection et par sens d'arrivée, un par lieu de barrière horaire.
const AFFICHE=(()=>{
const norm=x=>((x+540)%360+360)%360-180,INK='#12233f';
// intervalle autorisé pour l'angle, d'après la direction vérifiée (0 = tout droit, négatif = gauche)
const lim=s=>/^demi-tour/.test(s)?[150,180]:/^tout droit/.test(s)?[-25,25]:s==='légèrement à gauche'?[-50,-25]:s==='légèrement à droite'?[25,50]:s==='à gauche'?[-135,-40]:[40,135];
function build(EV,P){
  const R=P.R,out=[];
  const head=(c,u,v)=>Math.atan2(c.x(v)-c.x(u),c.y(v)-c.y(u))*180/Math.PI;
  const turn=p=>{const c=R[p.ci],d=p.k*1000,a=Math.max(0,d-50),z=Math.min(c.len,d+50);
    let x=d-a<15||z-d<15?null:norm(head(c,Math.min(d+10,z-5),z)-head(c,a,Math.max(a+5,d-10)));
    const[l,h]=lim(p.s);if(l===150){const g=/gauche/.test(p.s)?-1:/droite/.test(p.s)?1:x===null?1:Math.sign(x)||1;return g*Math.min(180,Math.max(150,Math.abs(x??170)))}
    return Math.min(h,Math.max(l,x??(l+h)/2))};
  for(const p of P.posts){const n=EV.INTER[p.i],by={};p.ps.forEach(q=>(by[q.a]??=[]).push(q));
    for(const[a,l]of Object.entries(by)){const ex={};l.forEach(q=>(ex[q.b]??=[]).push(q));if(Object.keys(ex).length<2)continue;
      const E=Object.values(ex).map(q=>{const v=q.map(turn);return{q,x:v.reduce((s,y)=>s+y,0)/v.length}}).sort((u,v)=>u.x-v.x);
      // angles francs, lisibles de loin ; deux directions différentes ne portent jamais la même flèche
      const LV=[0,45,90,135,180],lv=x=>{const a=Math.abs(x),i=a<23?0:a<68?1:a<120?2:a<150?3:4;return x<0?-i:i};
      E.forEach(e=>{e.l=lv(e.x);e.l0=Math.sign(e.l)*LV[Math.abs(e.l)]});
      for(let t=0;t<6;t++)for(let i=1;i<E.length;i++)if(E[i].l<=E[i-1].l){const u=E[i-1],v=E[i];(v.x-v.l0>=u.l0-u.x&&v.l<4||u.l<=-4)?v.l=u.l+1:u.l=v.l-1}
      E.forEach(e=>e.x=Math.sign(e.l)*LV[Math.min(4,Math.abs(e.l))]);
      const rows=E.flatMap(e=>[...new Set(e.q.map(q=>q.ci))].map(ci=>{const ks=l.filter(q=>q.ci===ci).map(q=>q.k).sort((u,v)=>u-v),mine=e.q.filter(q=>q.ci===ci).map(q=>q.k).sort((u,v)=>u-v),many=new Set(l.filter(q=>q.ci===ci).map(q=>q.b)).size>1;
        return{ci,x:e.x,pass:many?mine.map(k=>ks.indexOf(k)+1):null}})).sort((u,v)=>u.x-v.x||R[v.ci].len-R[u.ci].len);
      const f=n.m.find(m=>String(m.a)===a)?.f;
      out.push({t:'i',n:p.n,key:p.n+'-'+a,title:n.t||'Carrefour n° '+p.n,num:'n° '+p.n,from:f?`en venant ${/^[eo]/.test(f)?'de l’':'du '}${f}`:'',rows,ll:n.ll,k:Math.min(...l.map(q=>q.k))})}}
  out.sort((a,b)=>a.n-b.n||a.k-b.k);
  // barrières : un seul panneau par lieu, pour tous les parcours qui y ont une heure limite
  const G=[];P.gates.filter(g=>!g.end||!g.x).forEach(g=>{const c=R[g.ci],x=c.x(g.d),y=c.y(g.d),o=ravAt(EV.cs[g.ci],g.d/1000),nm=g.end?'Arrivée':o?.n||'';
    let s=G.find(s=>s.end===g.end&&(nm&&s.nm===nm||Math.hypot(s.x-x,s.y-y)<300));s||G.push(s={t:'b',key:'b'+G.length,nm,end:g.end,x,y,title:nm||'km '+fr((g.d/1000).toFixed(1)),rows:[],at:[g.ci,g.d]});s.rows.push({ci:g.ci,t:g.t})});
  G.forEach(s=>s.rows.sort((a,b)=>a.t-b.t));
  return{i:out,b:G};
}
// flèche coudée, tracée dans un carré de côté s : on arrive par le bas, on repart dans la direction x (degrés)
function arrow(g,X,Y,s,x,col){
  const w=s*.17,r=Math.PI/180,a=Math.abs(x),sg=x<0?-1:1;let p,d;
  if(a>=150){const k=s*.2;p=c=>{c.moveTo(X-sg*k,Y+s*.46);c.lineTo(X-sg*k,Y-s*.08);c.arc(X,Y-s*.08,k,sg>0?Math.PI:0,sg>0?0:Math.PI,sg<0);c.lineTo(X+sg*k,Y+s*.12)};d=[X+sg*k,Y+s*.12,180]}
  else if(a>120){const cx=X-sg*s*.24,cy=Y-s*.2,ex=cx+sg*s*.42,ey=cy+s*.36;p=c=>{c.moveTo(cx,Y+s*.46);c.lineTo(cx,cy);c.lineTo(ex,ey)};d=[ex,ey,sg*131]}
  else{const cx=X-sg*Math.sin(a*r)*s*.2,cy=Y+(a<20?s*.1:s*.06+Math.max(0,-Math.cos(a*r))*-s*.14),L=s*(a<20?.32:.36),ex=cx+Math.sin(x*r)*L,ey=cy-Math.cos(x*r)*L;p=c=>{c.moveTo(cx,Y+s*.46);c.lineTo(cx,cy);c.lineTo(ex,ey)};d=[ex,ey,x]}
  g.strokeStyle=g.fillStyle=col;g.lineWidth=w;g.lineJoin='round';g.lineCap='butt';g.beginPath();p(g);g.stroke();
  g.save();g.translate(d[0],d[1]);g.rotate(d[2]*r);g.beginPath();g.moveTo(-w*1.25,w*.12);g.lineTo(0,-w*1.45);g.lineTo(w*1.25,w*.12);g.closePath();g.lineWidth=w*.2;g.stroke();g.fill();g.restore()}
const fit=(g,t,w,s,f=700)=>{do g.font=`${f} ${s}px Poppins, sans-serif`;while(g.measureText(t).width>w&&(s*=.95)>2);return s};
function pill(g,x,y,w,h,col,t){g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,h*.2);g.fill();g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';fit(g,t,w*.84,h*.72);g.fillText(t,x+w/2,y+h*.54)}
// dessine un panneau dans un canvas A4 (portrait)
function draw(cv,S,EV,W){
  const H=Math.round(W*297/210);cv.width=W;cv.height=H;const g=cv.getContext('2d'),u=W/210,m=12*u;g.fillStyle='#fff';g.fillRect(0,0,W,H);
  const bar=S.t==='b';let top=m,bot=H-15*u;
  if(bar){g.fillStyle='#b3001f';g.fillRect(0,0,W,58*u);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';fit(g,'BARRIÈRE HORAIRE',W-2*m,17*u);g.fillText('BARRIÈRE HORAIRE',W/2,19*u);const t=S.title.toUpperCase();fit(g,t,W-2*m,24*u);g.fillText(t,W/2,42*u);top=66*u}
  const n=S.rows.length,h=Math.min(86*u,(bot-top)/n),y0=top+(bot-top-h*n)/2;
  S.rows.forEach((r,i)=>{const c=EV.cs[r.ci],y=y0+i*h;if(i){g.fillStyle='#dde3ea';g.fillRect(m,y-.4*u,W-2*m,.8*u)}
    const ph=Math.min(38*u,h*.6);
    if(bar){pill(g,m,y+(h-ph)/2,66*u,ph,c.c,c.lab+' km');const t=PLAN.hm(r.t),dy=days(EV)>1;g.fillStyle=INK;g.textAlign='left';g.textBaseline='middle';fit(g,t,W-2*m-74*u,Math.min(44*u,h*.62));g.fillText(t,m+74*u,y+h*(dy?.43:.53));
      if(dy){const s=dayOf(EV,Math.floor(r.t/1440),{weekday:'long'});fit(g,s,90*u,Math.min(13*u,h*.17),500);g.fillStyle='#4d5c70';g.fillText(s,m+75*u,y+h*.8)}}
    else{const s=Math.min(h*.92,80*u);arrow(g,m+40*u,y+h/2,s,r.x,c.c);const px=m+88*u,pw=W-m-px;pill(g,px,y+(h-ph)/2-(r.pass?h*.07:0),pw,ph,c.c,c.lab+' km');
      if(r.pass){const t=r.pass.map(k=>k===1?'1er':k+'e').join(' et ')+' passage';g.fillStyle=INK;fit(g,t,pw,Math.min(11*u,h*.16),700);g.textAlign='center';g.fillText(t,px+pw/2,y+(h+ph)/2+h*.06)}}});
  g.fillStyle='#4d5c70';g.textBaseline='alphabetic';g.textAlign='left';const l=bar?EV.nom:[S.num,S.title.startsWith('Carrefour')?'':S.title,S.from].filter(Boolean).join(' · ');fit(g,l,bar?W-2*m:W*.62,4.6*u,500);g.fillText(l,m,H-7*u);if(!bar){g.textAlign='right';fit(g,EV.nom,W*.26,4.6*u,500);g.fillText(EV.nom,W-m,H-7*u)}
}
const jpg=(S,EV)=>new Promise(ok=>{const c=document.createElement('canvas');draw(c,S,EV,1240);c.toBlob(b=>{c.width=0;ok(b)},'image/jpeg',.9)});
// PDF minimal : une image A4 par page
async function pdf(L,EV){
  const enc=new TextEncoder(),out=[],off=[];let n=0;const put=x=>{const b=typeof x==='string'?enc.encode(x):x;out.push(b);n+=b.length},obj=(i,s)=>{off[i]=n;put(`${i} 0 obj\n${s}\nendobj\n`)};
  put('%PDF-1.4\n');obj(1,'<</Type/Catalog/Pages 2 0 R>>');obj(2,`<</Type/Pages/Count ${L.length}/Kids[${L.map((_,i)=>3+i*3+' 0 R').join(' ')}]>>`);
  for(let i=0;i<L.length;i++){const a=3+i*3,d=new Uint8Array(await(await jpg(L[i],EV)).arrayBuffer()),s='q 595.28 0 0 841.89 0 0 cm /I Do Q';
    obj(a,`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I ${a+1} 0 R>>>>/Contents ${a+2} 0 R>>`);
    off[a+1]=n;put(`${a+1} 0 obj\n<</Type/XObject/Subtype/Image/Width 1240/Height 1754/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${d.length}>>stream\n`);put(d);put('\nendstream\nendobj\n');
    obj(a+2,`<</Length ${s.length}>>stream\n${s}\nendstream`)}
  const x=n,k=off.length;put(`xref\n0 ${k}\n0000000000 65535 f \n`+off.slice(1).map(o=>String(o).padStart(10,'0')+' 00000 n \n').join('')+`trailer<</Size ${k}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(out,{type:'application/pdf'})}
const ready=()=>Promise.all([document.fonts.load('700 40px Poppins'),document.fonts.load('500 40px Poppins')]).catch(()=>{});
// partage iPhone ; sinon téléchargement. Si l'iPhone exige un nouveau toucher, le fichier est déjà prêt
const made=new Map();
async function send(key,name,type,make){
  let f=made.get(key);if(!f){toast('Préparation…',20000);await ready();f=new File([await make()],name,{type});made.set(key,f);$('toast').hidden=true}
  if(navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]})}catch(e){if(e.name==='NotAllowedError')toast('C’est prêt : touche encore une fois')}return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
return{build,draw,jpg,pdf,send,ready,made};
})();
