// Plan de balisage : déduit des tracés, des départs et des barrières horaires. Tout est calculé dans le navigateur.
// Repères de calcul, en km-effort (1 km-effort = 1 km à plat ou 100 m de montée)
const PLAN=(()=>{
const V1=18,VN=6,VB=3.5;       // km-effort par heure : tête de course, dernier coureur sans barrière, équipe qui balise
const AV=60,VER=15;            // minutes : balisage terminé avant le premier coureur, postes en place avant le premier coureur
const M=111195,RAD=Math.PI/180;
const min=h=>{const m=/^(\d\d)[:h](\d\d)$/.exec(h||'');return m?+m[1]*60+ +m[2]:null};
const hm=t=>{t=Math.round(t);const d=((t%1440)+1440)%1440;return Math.floor(d/60)+'h'+String(d%60).padStart(2,'0')};
// Lever et coucher du soleil (minutes, heure légale du lieu de consultation), formule NOAA simplifiée
function sun(date,lat,lon){
  if(!/^\d{4}-\d\d-\d\d$/.test(date||''))return null;
  const d=new Date(date+'T12:00'),n=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(d.getFullYear(),0,0))/864e5),g=2*Math.PI/365*(n-1);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const de=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const c=Math.cos(90.833*RAD)/(Math.cos(lat*RAD)*Math.cos(de))-Math.tan(lat*RAD)*Math.tan(de);if(Math.abs(c)>1)return null;
  const h=Math.acos(c)/RAD,noon=720-4*lon-eq-d.getTimezoneOffset();
  return{up:noon-4*h,dn:noon+4*h};
}
// cs : [{d,p,len,h,j,f,fj,b}] d = clé, len en m, h = départ, j = jour (0 = premier), f et fj = barrière à l'arrivée et son jour, b = [[km,heure,jour]], v = allure de base des barrières en km/h
// rules : limites données par l'organisation, en minutes {pmin,pmax : pose ; rmin,rmax : retrait}
function build({cs,NET,INTER,teams,date,rules={}}){
  const lat0=cs[0].p[0][0],lon0=cs[0].p[0][1],KX=M*Math.cos(lat0*RAD),xy=q=>[(q[1]-lon0)*KX,(q[0]-lat0)*M];
  const R=cs.map(c=>{
    const q=c.p.map(xy),raw=[0];for(let i=1;i<q.length;i++)raw.push(raw[i-1]+Math.hypot(q[i][0]-q[i-1][0],q[i][1]-q[i-1][1]));
    if(c.dm)raw.splice(0,raw.length,...c.dm);const k=c.len/(raw.at(-1)||1),D=raw.map(x=>x*k),has=c.p.some(p=>p[2]);
    // effort cumulé, avec le même seuil de 3 m que le dénivelé affiché
    const E=[0];let ref=c.p[0][2]||0,up=0;c.p.forEach((p,i)=>{const e=p[2]||0;if(has){if(e-ref>=3){up+=e-ref;ref=e}else if(ref-e>=3)ref=e}E[i]=D[i]/1000+up/100});
    const at=(A,d)=>{let a=0,b=D.length-1;while(b-a>1){const m=a+b>>1;D[m]<=d?a=m:b=m}const t=(d-D[a])/((D[b]-D[a])||1);return A[a]+(A[b]-A[a])*Math.max(0,Math.min(1,t))};
    const QX=q.map(v=>v[0]),QY=q.map(v=>v[1]),s=min(c.h),t0=s===null?null:s+1440*(c.j||0);
    let T1=null,TN=null,est=true;const stops=[];
    if(t0!==null){
      // dernier coureur : ligne droite (en effort) d'une barrière à la suivante, puis allure prudente après la dernière
      const bs=[...(c.b||[]).filter(x=>x[0]>0&&x[0]*1000<c.len&&min(x[1])!==null),...(min(c.f)!==null?[[c.len/1000,c.f,c.fj,c.fe]]:[])].sort((a,b)=>a[0]-b[0]);
      const P=[[0,t0+5]];for(const[km,h,j,x]of bs){let t=min(h)+1440*(j??c.j??0);while(t<=P.at(-1)[1])t+=1440;P.push([at(E,km*1000),t]);stops.push({d:km*1000,t,x:!!x})}
      est=min(c.f)===null||!!c.fe;
      const last=P.at(-1),end=E.at(-1);if(last[0]<end-.01){const d=stops.at(-1)?.d||0;P.push([end,last[1]+(c.v?(c.len-d)/1000/c.v*60:(end-last[0])/VN*60)])}
      T1=d=>t0+at(E,d)/V1*60;
      TN=d=>{const e=at(E,d);let i=1;while(i<P.length-1&&P[i][0]<e)i++;const a=P[i-1],b=P[i];return a[1]+(b[1]-a[1])*Math.min(1,(e-a[0])/((b[0]-a[0])||1))};
    }
    return{...c,D,E,at,t0,T1,TN,est,stops,eff:(a,b)=>at(E,b)-at(E,a),x:d=>at(QX,d),y:d=>at(QY,d)}});
  const missing=R.filter(c=>c.t0===null).map(c=>c.d);if(missing.length)return{missing};
  // --- chaque parcours devient une suite de passages sur les tronçons du réseau
  const CELL=60,grid=new Map(),key=(x,y)=>x*131071+y;
  const N=NET.map((e,i)=>{const g=e.g.map(xy);let l=0;
    for(let j=1;j<g.length;j++){const a=g[j-1],b=g[j],s=Math.hypot(b[0]-a[0],b[1]-a[1]);l+=s;const n=Math.ceil(s/CELL)||1,seen=new Set();
      for(let k=0;k<=n;k++){const K=key(Math.floor((a[0]+(b[0]-a[0])*k/n)/CELL),Math.floor((a[1]+(b[1]-a[1])*k/n)/CELL));if(seen.has(K))continue;seen.add(K);let c=grid.get(K);c||grid.set(K,c=[]);c.push([i,a,b])}}
    return{l,c:e.c,v:[]}});
  const seg=(p,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/l)):0;return Math.hypot(p[0]-a[0]-x*t,p[1]-a[1]-y*t)};
  R.forEach((c,ci)=>{
    const qx=c.p.map(xy),Z=Math.max(2,Math.round(c.len/10)),n=Math.max(2,Math.round(c.len/10)),ids=[];let j=0;
    for(let i=0;i<=n;i++){const d=c.len*i/n;while(j<c.D.length-2&&c.D[j+1]<d)j++;const t=(d-c.D[j])/((c.D[j+1]-c.D[j])||1),p=[qx[j][0]+(qx[j+1][0]-qx[j][0])*t,qx[j][1]+(qx[j+1][1]-qx[j][1])*t];
      const X=Math.floor(p[0]/CELL),Y=Math.floor(p[1]/CELL),best=new Map();
      for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const[e,u,v]of grid.get(key(X+a,Y+b))||[]){if(!N[e].c[c.d])continue;const s=seg(p,u,v);if(s<(best.get(e)??1e9))best.set(e,s)}
      ids.push(best)}
    // suite la plus cohérente : proche du tracé, sans changer de tronçon pour rien
    let cur=new Map([[-1,{t:0,b:null}]]);const back=[];
    ids.forEach(b=>{const nx=new Map();if(!b.size)b=new Map([...cur.keys()].map(k=>[k,40]));let mk=null,mt=1e9;cur.forEach((s,k)=>{if(s.t<mt){mt=s.t;mk=k}});
      b.forEach((s,e)=>{const same=cur.get(e),a=same?same.t:1e9,w=mt+2;nx.set(e,a<=w?{t:a+(s/12)**2,b:e}:{t:w+(s/12)**2,b:mk})});back.push(nx);cur=nx});
    let e=null,m=1e9;cur.forEach((s,k)=>{if(s.t<m){m=s.t;e=k}});const path=[];for(let i=back.length-1;i>=0;i--){path[i]=e;e=back[i].get(e).b}
    let runs=[];path.forEach((e,i)=>{const r=runs.at(-1);r&&r.e===e?r.b=i:runs.push({e,a:i,b:i})});
    c.v=runs.filter(r=>r.e>=0).map(r=>({ci,e:r.e,a:c.len*Math.max(0,r.a-.5)/n,b:c.len*Math.min(n,r.b+.5)/n}));
    // un tronçon court raté au recalage est rattaché au point le plus proche du parcours, pour ne jamais être oublié
    N.forEach((n,e)=>{if(!n.c[c.d]||c.v.some(v=>v.e===e))return;const g=NET[e].g.map(xy),m=g.length>2?g[g.length>>1]:[(g[0][0]+g.at(-1)[0])/2,(g[0][1]+g.at(-1)[1])/2];
      let k=0,s=1e9;for(let i=0;i<=Z;i++){const d=c.len*i/Z,t=Math.hypot(c.x(d)-m[0],c.y(d)-m[1]);if(t<s){s=t;k=d}}
      c.v.push({ci,e,a:Math.max(0,k-n.l/2),b:Math.min(c.len,k+n.l/2)})});
    c.v.sort((a,b)=>a.a-b.a);
    c.v.forEach((v,i)=>{v.i=i;v.t1=c.T1(v.a);v.tn=c.TN(v.b);N[v.e].v.push(v)})});
  const order=R.map((_,i)=>i).sort((a,b)=>(R[a].j||0)-(R[b].j||0)||R[b].len-R[a].len);
  const stretch=(c,vs)=>{const o=[];for(const v of vs){const l=o.at(-1);if(l&&l.i===v.i-1){l.b=Math.max(l.b,v.b);l.i=v.i;l.v.push(v)}else o.push({a:v.a,b:v.b,i:v.i,v:[v]})}return o};
  // --- Baliser : la plus longue d'abord, puis uniquement ce qui n'est pas encore posé
  const done=new Set(),todo=[];
  for(const ci of order){const c=R[ci],vs=c.v.filter(v=>!done.has(v.e)&&done.add(v.e));
    const raw=stretch(c,vs),m=[];for(const s of raw){const l=m.at(-1);l&&s.a-l.b<150?(l.b=s.b,l.v.push(...s.v)):m.push({...s})}
    m.forEach(s=>todo.push({ci,a:s.a,b:s.b,v:s.v}))}
  // les petits bouts (moins de 400 m) sont posés au passage par l'équipe la plus proche
  const big=todo.filter(s=>s.b-s.a>=400),small=todo.filter(s=>s.b-s.a<400);if(!big.length)big.push(...small.splice(0));
  const cost=s=>R[s.ci].eff(s.a,s.b)/VB*60;
  big.forEach((s,i)=>{const l=big[i-1];s.g=!l?0:l.ci===s.ci?Math.min(20,R[s.ci].eff(l.b,s.a)/5*60):20});
  const cuts=R.map(c=>INTER.flatMap(n=>n.m.flatMap(m=>(m.c[c.d]||[]).map(k=>k*1000))).sort((a,b)=>a-b));
  const S=sun(date,lat0,lon0),day0=S?S.up:480;
  // tout ce qui sert un jour donné est en place une heure avant le premier départ de ce jour
  const fst={};R.forEach(c=>{const d=Math.floor(c.t0/1440);fst[d]=Math.min(fst[d]??1e9,c.t0)});
  const due=e=>Math.min(...N[e].v.map(v=>fst[Math.floor(R[v.ci].t0/1440)]-AV),rules.pmax??1e9);
  const pts=big.flatMap(s=>s.v.map(v=>{const c=R[s.ci],m=Math.max(s.a,Math.min(s.b,(v.a+v.b)/2));return{s,m,x:c.x(m),y:c.y(m)}}));big.forEach(s=>s.bits=[]);
  for(const s of small){const c=R[s.ci],x=c.x((s.a+s.b)/2),y=c.y((s.a+s.b)/2);let q=pts[0],d=1e9;for(const p of pts){const e=Math.hypot(p.x-x,p.y-y);if(e<d){d=e;q=p}}q.s.bits.push({...s,m:q.m})}
  // temps de pose d'un morceau, petits bouts compris (aller et retour)
  const work=(s,a,b,last)=>R[s.ci].eff(a,b)/VB*60+s.bits.reduce((t,o)=>t+(o.m>=a&&(o.m<b||last)?2*cost(o):0),0);
  const full=s=>work(s,s.a,s.b,true);
  function split(teams){
    const share=big.reduce((t,s)=>t+full(s)+s.g,0)/teams,groups=[[]];let left=share;
    const part=(s,a,b,g)=>({ci:s.ci,a,b,g,v:s.v.filter(v=>v.a<b-1&&v.b>a+1),bits:s.bits.filter(o=>o.m>=a&&(o.m<b||b===s.b))});
    const next=()=>{groups.push([]);left=share};
    for(let s of big){for(;;){const t=full(s)+s.g;
      if(groups.length>=teams||t<=left+share*.08){groups.at(-1).push(s);left-=t;break}
      let a=s.a,b=s.b;for(let i=0;i<30;i++){const m=(a+b)/2;work(s,s.a,m)+s.g<left?a=m:b=m}
      // coupe de préférence à une intersection
      const x=cuts[s.ci].filter(k=>k>s.a+300&&k<s.b-300&&Math.abs(k-a)<800).sort((p,q)=>Math.abs(p-a)-Math.abs(q-a))[0]??a;
      if(x-s.a<300){next();s=part(s,s.a,s.b,0);continue}
      if(s.b-x<300){groups.at(-1).push(s);next();break}
      groups.at(-1).push(part(s,s.a,x,s.g));s=part(s,x,s.b,0);next()}}
    return groups.filter(g=>g.length).map((g,i)=>{let acc=0,go=1e9;const day=Math.floor(Math.min(...[...g,...g.flatMap(s=>s.bits)].flatMap(s=>s.v.map(v=>due(v.e))))/1440);
      g.forEach((s,k)=>{if(k)acc+=s.g;for(const v of s.v)go=Math.min(go,due(v.e)-acc-work(s,s.a,Math.min(s.b,v.b)));
        for(const o of s.bits)for(const v of o.v)go=Math.min(go,due(v.e)-acc-work(s,s.a,o.m)-2*cost(o));acc+=full(s)});
      const bits=g.flatMap(s=>s.bits);return{n:i+1,s:g,bits,dur:acc,go,end:go+acc,day,eve:go<day*1440+day0+15,len:[...g,...bits].reduce((a,s)=>a+s.b-s.a,0)}})}
  // une équipe tient-elle dans le créneau autorisé ? (de jour, quand elle commence avant le jour de course)
  const fits=j=>{if(rules.pmin===undefined)return true;if(j.go<rules.pmin)return false;if(!j.eve)return true;const d=(j.day-1)*1440;if(rules.pmin>=d+960)return true;const a=Math.max(d+day0,rules.pmin),b=d+(S?S.dn:1140);return b-a>=j.dur||rules.pmin<=d-1440&&j.dur<=1080};
  // --- Effectif : le plus petit nombre d'équipes pour chaque façon de faire
  const NT=15,all_=Array.from({length:NT},(_,i)=>{const J=split(i+1);return{n:i+1,max:Math.max(...J.map(j=>j.dur)),am:!J.some(j=>j.eve),ok:J.every(fits)}}),can=all_.some(o=>o.ok),pick=f=>all_.find(o=>(o.ok||!can)&&f(o));
  const fit=can?pick(()=>true).n:0,crew=[];
  // pose qui commence le soir : finir avant minuit
  const eveN=rules.pmin<0&&((rules.pmin%1440)+1440)%1440>=960,cap=eveN?Math.max(180,1440-((rules.pmin%1440)+1440)%1440):480;
  const add=(k,o)=>{if(o&&!crew.some(c=>c.n===o.n))crew.push({k:o.am?'am':k,n:o.n,dur:o.max})};
  const A=pick(o=>o.am),B=pick(o=>o.max<=cap),H=pick(o=>o.max<=270);
  if(!eveN)add('2j',pick(o=>o.max<=960&&o.max>480));add('1j',B);add(A?'am':'half',A||H);
  // baliser tard limite les arrachages : le matin même si 4 équipes suffisent, sinon une seule journée la veille
  const best=(A&&A.n<=4?A:B||A||H||all_.find(o=>o.max<=cap)||all_[NT-1]).n;teams=teams||best;
  const jobs=split(teams),all=jobs.reduce((a,j)=>a+j.dur,0);
  jobs.forEach(j=>j.ok=fits(j));
  const t0=Math.min(...R.map(c=>c.t0));
  // --- Débaliser : chaque tronçon part avec le dernier serre-file qui y passe
  N.forEach(n=>{if(n.v.length)n.last=n.v.reduce((a,b)=>b.tn>a.tn?b:a)});
  // double contrôle sur le terrain : si une course repasse à moins de 15 m plus tard, on laisse en place
  const ST=20,G2=new Map(),cl=(x,y)=>key(Math.floor(x/15),Math.floor(y/15));
  const sm=R.map((c,ci)=>{const n=Math.ceil(c.len/ST),o=[];for(let i=0;i<=n;i++){const d=c.len*i/n,s={ci,d,x:c.x(d),y:c.y(d),t:c.TN(d)};o.push(s);const k=cl(s.x,s.y);let a=G2.get(k);a||G2.set(k,a=[]);a.push(s)}return o});
  const sweep=R.map((c,ci)=>{const S1=sm[ci];
    S1.forEach(s=>{s.k=null;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(const o of G2.get(cl(s.x+a*15,s.y+b*15))||[])if(o.t>s.t+1&&(o.ci!==ci||o.d-s.d>150)&&Math.hypot(o.x-s.x,o.y-s.y)<15&&(!s.k||o.t>s.k.t))s.k={ci:o.ci,t:o.t}});
    // un simple croisement ne compte pas : il faut au moins 60 m en commun
    for(let i=0;i<S1.length;){let j=i;while(j<S1.length&&!!S1[j].k===!!S1[i].k)j++;if(S1[i].k&&(j-i)*ST<60)for(let k=i;k<j;k++)S1[k].k=null;i=j}
    for(const v of c.v){const l=N[v.e].last;if(l===v||l.tn<=v.tn)continue;for(const s of S1)if(s.d>=v.a&&s.d<=v.b&&(!s.k||l.tn>s.k.t))s.k={ci:l.ci,t:l.tn}}
    const off=[],keep=[];
    for(let i=0;i<S1.length;){let j=i;while(j<S1.length&&!!S1[j].k===!!S1[i].k)j++;const a=S1[i].d,b=S1[Math.min(j,S1.length-1)].d,v=S1.slice(i,j);
      if(S1[i].k)keep.push({a,b,who:[...new Set(v.map(s=>s.k.ci))],until:Math.max(...v.map(s=>s.k.t))});else if(b-a>=30)off.push({a,b,t0:c.TN(a),t1:c.TN(b)});i=j}
    return{ci,off,keep}});
  // --- Étapes du retrait : une barrière fermée libère la portion qui la précède
  const steps=sweep.flatMap(({ci,off,keep})=>{const c=R[ci],st=c.stops.filter(s=>s.d<c.len-1),cut=[0,...st.map(s=>s.d),c.len];
    const clip=(l,a,b)=>l.filter(o=>o.b>a&&o.a<b).map(o=>({...o,a:Math.max(a,o.a),b:Math.min(b,o.b)}));
    return cut.slice(1).map((b,i)=>{const a=cut[i],o=clip(off,a,b),k=clip(keep,a,b);
      return{ci,a,b,end:b===c.len,est:b===c.len?c.est:st[i].x,t:c.TN(b),off:o,keep:k,len:o.reduce((s,x)=>s+x.b-x.a,0),who:[...new Set(k.flatMap(x=>x.who))].filter(x=>x!==ci)}})}).filter(s=>s.len>=30).map(s=>({...s,late:rules.rmax!==undefined&&s.t>rules.rmax,t:Math.max(s.t,rules.rmin??-1e9)})).sort((a,b)=>a.t-b.t);
  // binômes de retrait : chacun enchaîne tant qu'il est libre et ne dépasse pas 9 h de travail par jour, avec 10 h de repos la nuit
  const duo=[];[...steps].map(s=>{s.t0=R[s.ci].TN(s.off[0].a);return s}).sort((a,b)=>a.t0-b.t0).forEach(s=>{const w=s.t-s.t0;
    const b=duo.filter(d=>d.ci===s.ci?d.end<=s.t0+1:d.end+30<=s.t0).filter(d=>Math.floor((d.end-240)/1440)===Math.floor((s.t0-240)/1440)||s.t0-d.end>=600).filter(d=>d.log.reduce((x,[e,m])=>x+(e>s.t-960?m:0),0)+w<=540).sort((x,y)=>(y.ci===s.ci)-(x.ci===s.ci)||y.end-x.end)[0]||(duo.push({n:duo.length+1,log:[]}),duo.at(-1));
    b.end=s.t;b.ci=s.ci;b.log.push([s.t,w]);s.duo=b.n});
  // --- Barrières : un panneau sur place, un rappel 1 km avant, et quelqu'un pour arrêter les coureurs
  const gates=R.flatMap((c,ci)=>c.stops.map(s=>({ci,d:s.d,t:s.t,x:s.x,end:s.d>c.len-1,t1:c.T1(s.d)-VER}))).sort((a,b)=>a.t-b.t);
  jobs.forEach(j=>{j.signs=[]});
  gates.forEach(g=>{const c=R[g.ci];for(const d of g.end?[g.d-1000]:[g.d-1000,g.d]){if(d<=0)continue;const v=c.v.reduce((a,v)=>Math.abs((v.a+v.b)/2-d)-(v.b-v.a)/2<Math.abs((a.a+a.b)/2-d)-(a.b-a.a)/2?v:a);
    const l=jobs.filter(j=>[...j.s,...j.bits].some(s=>s.v.some(w=>w.e===v.e)));const j=l.find(j=>j.s.some(s=>s.ci===g.ci&&d>=s.a&&d<=s.b))||l[0]||jobs[0];j.signs.push({ci:g.ci,d,x:c.x(d),y:c.y(d),t:g.t})}});
  // --- Postes : où un coureur peut se tromper, et pendant combien de temps
  const posts=INTER.map((n,i)=>{
    const ps=n.m.flatMap(m=>Object.entries(m.c).flatMap(([d,ks])=>{const ci=R.findIndex(c=>c.d===d);return ci<0?[]:ks.map(k=>({ci,a:m.a,b:m.b,s:m.s,k,t1:R[ci].T1(k*1000),tn:R[ci].TN(k*1000)}))}));
    const by={};ps.forEach(p=>(by[p.a]??=[]).push(p));
    let mix=0,twice=0,cross=0;const over=(p,q)=>p.t1<q.tn&&q.t1<p.tn;
    for(const l of Object.values(by))for(let x=0;x<l.length;x++)for(let y=0;y<x;y++)if(l[x].b!==l[y].b&&over(l[x],l[y]))l[x].ci===l[y].ci?twice++:mix++;
    for(let x=0;x<ps.length;x++)for(let y=0;y<x;y++)if(ps[x].a===ps[y].b&&over(ps[x],ps[y]))cross++;
    return{n:i+1,i,ps,mix,twice,cross,sep:Object.values(by).some(l=>new Set(l.map(p=>p.b)).size>1),score:twice*4+mix*3+cross,t1:Math.min(...ps.map(p=>p.t1))-VER,tn:Math.max(...ps.map(p=>p.tn))}}).filter(p=>p.ps.length);
  const man=posts.filter(p=>p.twice||p.mix),seps=posts.filter(p=>p.sep);
  // des points voisins (moins de 80 m) sont tenus par la même personne
  const dist=(a,b)=>{const p=xy(INTER[a.i].ll),q=xy(INTER[b.i].ll);return Math.hypot(p[0]-q[0],p[1]-q[1])};
  const hold=[];for(const p of [...man].sort((a,b)=>b.score-a.score)){const h=hold.find(h=>dist(h.p[0],p)<80);h?h.p.push(p):hold.push({p:[p]})}
  hold.forEach(h=>{h.score=Math.max(...h.p.map(p=>p.score));h.t1=Math.min(...h.p.map(p=>p.t1));h.tn=Math.max(...h.p.map(p=>p.tn));h.p.sort((a,b)=>a.n-b.n);
    // créneaux : on ne garde pas un poste ouvert entre deux vagues séparées de plus de 3 h
    h.win=[];h.p.flatMap(p=>p.ps.map(x=>[x.t1-VER,x.tn])).sort((a,b)=>a[0]-b[0]).forEach(([a,b])=>{const l=h.win.at(-1);l&&a-l[1]<180?l[1]=Math.max(l[1],b):h.win.push([a,b])})});
  const net=N.reduce((a,n)=>a+(n.v.length?n.l:0),0);
  // nuit : tronçons où quelqu'un passe avant le lever ou après le coucher du soleil
  const dark=t=>{if(!S)return false;const x=((t%1440)+1440)%1440;return x<S.up||x>S.dn},span=(a,b)=>{if(b-a>=1440)return true;for(let t=a;t<b;t+=20)if(dark(t))return true;return dark(b)};
  const night=R.map((c,ci)=>{if(dark(c.t0))return{ci,k:0};for(let k=0;k<=c.len;k+=100)if(dark(c.TN(k)))return{ci,k};return null}).filter(Boolean);
  const nl=N.reduce((a,n)=>a+(n.v.some(v=>span(v.t1,v.tn))?n.l:0),0),ni=posts.filter(p=>p.ps.some(q=>span(q.t1,q.tn))).length,ten=x=>Math.ceil(x/10)*10;
  // points d'un message : à moins de 60 m d'une portion, et heures de passage des courses à cet endroit
  const spot=s=>{const c=R[s.ci],o=[];for(let d=s.a;;d+=100){d=Math.min(d,s.b);o.push([c.x(d),c.y(d)]);if(d>=s.b)break}return o};
  const hits=(sp,ps)=>{const q=sp.flatMap(spot);return ps.some(({ci,a,b})=>{const c=R[ci];for(let d=a;;d+=40){d=Math.min(d,b);const x=c.x(d),y=c.y(d);if(q.some(p=>Math.hypot(p[0]-x,p[1]-y)<60))return true;if(d>=b)return false}})};
  const when=sp=>{const q=sp.flatMap(spot),w=[];R.forEach((c,ci)=>{let r=null;for(let d=0;d<=c.len;d+=40){const x=c.x(d),y=c.y(d);if(q.some(p=>Math.hypot(p[0]-x,p[1]-y)<60)){r??=[c.T1(d)-VER,0,ci];r[1]=c.TN(d)}else if(r){w.push(r);r=null}}if(r)w.push(r)});
    const win=[];w.sort((a,b)=>a[0]-b[0]).forEach(([a,b])=>{const l=win.at(-1);l&&a-l[1]<180?l[1]=Math.max(l[1],b):win.push([a,b])});return{win,who:[...new Set(w.map(x=>x[2]))].sort()}};
  return{hits,when,R,N,jobs,teams,best,crew,eveN,fit,sweep,steps,duos:duo.length,gates,posts,hold,seps,net,sum:R.reduce((a,c)=>a+c.len,0),night,S,t0,all,
    kit:{day:ten((net-nl)/100+(INTER.length-ni)*6),night:nl?ten(nl/50+ni*6):0,sep:seps.length,gate:gates.length*2-gates.filter(g=>g.end).length}};
}
return{build,hm,min,sun,AV,VER,V1,VN,VB};
})();
if(typeof module!=='undefined')module.exports=PLAN;
