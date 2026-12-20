// Corrections de traces : repère les endroits où les GPX se séparent de quelques mètres sur un même chemin, et les fusionne.
const TRACES=(()=>{
const hyp=Math.hypot,LIM=35;
const seg=(q,a,b)=>{const x=b[0]-a[0],y=b[1]-a[1],l=x*x+y*y,t=l?Math.max(0,Math.min(1,((q[0]-a[0])*x+(q[1]-a[1])*y)/l)):0;return hyp(q[0]-a[0]-x*t,q[1]-a[1]-y*t)};
const far=(A,B)=>{let m=0;for(const q of A){let d=1e9;for(let i=1;i<B.length&&d>m;i++)d=Math.min(d,seg(q,B[i-1],B[i]));if(d>m)m=d;if(m>LIM)break}return m};
// Un relevé {ci,a,b} est une portion de parcours, en mètres depuis le départ
function find(cs,r){
  const{P,V,S,ll}=r.G,out=[],pairs=[],xyP=(c,i,j)=>{const s=i<j?1:-1,g=[];for(let k=i;k!==j+s;k+=s)g.push([V[P[c][k][0]].x,V[P[c][k][0]].y]);return g};
  const pos=P.map(p=>{const m=new Map();p.forEach(([v],i)=>{const a=m.get(v);a?a.push(i):m.set(v,[i])});return m});
  const sc=(c,i)=>P[c][i][1]*S[c].f;
  P.forEach((A,a)=>P.forEach((B,b)=>{
    let last=-1;A.forEach(([v],i)=>{const h=(pos[b].get(v)||[]).filter(j=>a!==b||Math.abs(j-i)>3);if(!h.length)return;
      if(last>=0&&i-last>1){const L=A[i][1]-A[last][1];
        if(L<4000){let best=null;for(const x of pos[b].get(A[last][0]))for(const y of h){if(x===y||a===b&&(Math.min(x,y)<i&&Math.max(x,y)>last))continue;const M=Math.abs(B[x][1]-B[y][1]);if(M>L*2.5+40||L>M*2.5+40)continue;
            const g=xyP(a,last,i),k=xyP(b,x,y),f=Math.max(far(g,k),far(k,g));if(f<=LIM&&(!best||f<best.f))best={f,x,y,g,k,L}}
          if(best&&best.f>=3)pairs.push({f:best.f,L:best.L,s:[{ci:a,a:sc(a,last),b:sc(a,i),g:best.g},{ci:b,a:sc(b,best.x),b:sc(b,best.y),g:best.k}]})}}
      last=i})}));
  // même endroit = même ligne de la liste
  const mid=g=>g[g.length>>1],cl=[];
  for(const p of pairs.sort((x,y)=>y.L-x.L)){const m=p.s.map(s=>mid(s.g));let c=cl.find(c=>c.p.some(q=>q.s.some(s=>m.some(n=>{let d=1e9;for(let i=1;i<s.g.length;i++)d=Math.min(d,seg(n,s.g[i-1],s.g[i]));return d<12}))));c||cl.push(c={p:[]});c.p.push(p)}
  for(const c of cl){
    const pas=[];c.p.forEach(p=>p.s=p.s.map(s=>{const a=Math.min(s.a,s.b),b=Math.max(s.a,s.b);let o=pas.find(o=>o.ci===s.ci&&o.a<b&&a<o.b);if(o){if(b-a>o.b-o.a)Object.assign(o,{a,b,g:s.g})}else pas.push(o={ci:s.ci,a,b,g:s.g});return{...s,o}}));
    // une option par tracé différent
    const opt=[];for(const o of pas.sort((x,y)=>cs[y.ci].p.length/cs[y.ci].len-cs[x.ci].p.length/cs[x.ci].len)){const e=opt.find(e=>!c.p.some(p=>p.s.some(s=>s.o===o)&&p.s.some(s=>e.o.includes(s.o)))&&far(o.g.length<e.o[0].g.length?o.g:e.o[0].g,o.g.length<e.o[0].g.length?e.o[0].g:o.g)<3);e?e.o.push(o):opt.push({o:[o]})}
    if(opt.length<2)continue;if(c.p.every(p=>p.f<6&&p.L<20))continue;const f=Math.max(...c.p.map(p=>p.f)),L=Math.max(...c.p.map(p=>p.L));
    const O=opt.map(e=>({o:e.o.map(({ci,a,b})=>({ci,a,b})),
      ops:c.p.flatMap(p=>{const i=p.s.findIndex(s=>e.o.includes(s.o));if(i<0||e.o.includes(p.s[1-i].o))return[];const R=p.s[i],X=p.s[1-i];return[{ci:X.ci,a:Math.min(X.a,X.b),b:Math.max(X.a,X.b),from:{ci:R.ci,a:X.a<X.b?R.a:R.b,b:X.a<X.b?R.b:R.a}}]})}));
    // sur un lacet, un parcours apparaît deux fois à quelques mètres : un seul choix par parcours
    const N=[],by=(m,q)=>m.o.some(r=>r.ci===q.ci&&Math.abs(r.a-q.a)<300);for(const o of O){const m=N.find(m=>o.o.every(q=>by(m,q)));
      if(!m){o.o=o.o.filter(q=>!N.some(m=>by(m,q)));if(o.o.length)N.push(o);continue}m.ops.push(...o.ops.filter(p=>!m.o.some(r=>r.ci===p.ci&&Math.abs(r.a-p.a)<300)))}
    if(N.length<2)continue;out.push({t:'ecart',f,L,ll:ll(mid(pas[0].g)),opt:N})}
  // petits allers-retours : la trace revient au même point après quelques mètres
  S.forEach((s,ci)=>{const n=s.s.length;for(let i=0;i<n;i++){let z=-1;for(let j=i+2;j<n&&s.D[j]-s.D[i]<90;j++)if(s.D[j]-s.D[i]>18&&hyp(s.s[j][0]-s.s[i][0],s.s[j][1]-s.s[i][1])<2.5)z=j;
    if(z<0)continue;const a=s.D[i]*s.f,b=s.D[z]*s.f;out.push({t:'pointe',f:Math.max(...s.s.slice(i,z).map(q=>hyp(q[0]-s.s[i][0],q[1]-s.s[i][1]))),L:b-a,ll:ll(s.s[i]),opt:[{o:[{ci,a,b}],ops:[{ci,a,b,cut:1}]}]});i=z}});
  // départs et arrivées placés à quelques mètres les uns des autres
  const G=[];cs.forEach((c,ci)=>[[0,c.p[0]],[1,c.p.at(-1)]].forEach(([e,q])=>{let o=G.find(o=>GEO.step(o.l[0].q,q)<150);o||G.push(o={l:[]});o.l.push({ci,e,q})}));
  G.forEach(o=>{const u=[];o.l.forEach(x=>{const v=u.find(v=>GEO.step(v.q,x.q)<3);v?v.l.push(x):u.push({q:x.q,l:[x]})});if(u.length<2)return;
    const f=Math.max(...u.flatMap(x=>u.map(y=>GEO.step(x.q,y.q)))),e=new Set(o.l.map(x=>x.e));
    out.unshift({t:'pole',n:e.size>1?'Départ et arrivée':e.has(0)?'Départ':'Arrivée',f,L:0,ll:u[0].q.slice(0,2),opt:u.map(v=>({o:[...new Set(v.l.map(x=>x.ci))].map(ci=>({ci,a:0,b:0})),ops:o.l.filter(x=>!v.l.includes(x)).map(x=>({ci:x.ci,end:x.e,to:v.q}))}))})});
  out.sort((x,y)=>(x.t==='pole')-(y.t==='pole')||y.f-x.f);
  out.forEach(x=>{x.k=x.t[0]+x.ll.map(v=>v.toFixed(4)).join()});return out}
const cum=p=>{const d=[0];for(let i=1;i<p.length;i++)d.push(d[i-1]+GEO.step(p[i-1],p[i]));return d};
const at=(p,D,d)=>{let j=1;while(j<p.length-1&&D[j]<d)j++;const t=Math.max(0,Math.min(1,(d-D[j-1])/((D[j]-D[j-1])||1)));return p[j].map((v,k)=>p[j-1][k]+(v-p[j-1][k])*t)};
const cut=(p,D,a,b)=>{const r=a>b;if(r)[a,b]=[b,a];const g=[at(p,D,a),...p.filter((_,i)=>D[i]>a+.5&&D[i]<b-.5),at(p,D,b)];return r?g.reverse():g};
// Applique les corrections choisies sur les traces d'origine ; renvoie les nouveaux points de chaque parcours
function apply(cs,ops){
  const D=cs.map(c=>cum(c.p)),k=cs.map((c,i)=>D[i].at(-1)/c.len);
  return cs.map((c,ci)=>{const d=D[ci],m=[];
    ops.filter(o=>o.ci===ci&&o.a!==undefined).sort((x,y)=>(y.b-y.a)-(x.b-x.a)).forEach(o=>m.some(q=>o.a<q.b&&q.a<o.b)||m.push(o));
    let p=[],u=-1;for(const o of m.sort((x,y)=>x.a-y.a)){const a=o.a*k[ci],b=o.b*k[ci];c.p.forEach((q,i)=>d[i]>u&&d[i]<a-.5&&p.push(q));u=b+.5;
      p.push(...(o.cut?[at(c.p,d,a)]:cut(cs[o.from.ci].p,D[o.from.ci],o.from.a*k[o.from.ci],o.from.b*k[o.from.ci])))}
    c.p.forEach((q,i)=>d[i]>u&&p.push(q));
    for(const o of ops.filter(o=>o.ci===ci&&o.to)){const q=o.end?[...p].reverse():[...p];let l=0,b=0,m=1e9;for(let i=0;i<q.length-1&&l<60;i++){if(i)l+=GEO.step(q[i-1],q[i]);const s=GEO.step(q[i],o.to);if(s<m){m=s;b=i}}
      const n=[[...o.to],...q.slice(b)];p=o.end?n.reverse():n}
    return p.filter((q,i)=>!i||q[0]!==p[i-1][0]||q[1]!==p[i-1][1]).map(q=>[+q[0].toFixed(5),+q[1].toFixed(5),Math.round(q[2])])})}
const xml=s=>String(s).replace(/[<>&"']/g,c=>`&#${c.charCodeAt(0)};`);
// GPX du parcours tel qu'affiché, avec ses ravitos
function gpx(nom,c,w){return`<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="TraceTeam" xmlns="http://www.topografix.com/GPX/1/1">
<metadata><name>${xml(nom)}</name></metadata>
${w.map(o=>`<wpt lat="${o.q[0].toFixed(5)}" lon="${o.q[1].toFixed(5)}"><name>${xml('Ravito '+(o.n||'km '+o.k)).trim()}</name></wpt>\n`).join('')}<trk><name>${xml(c.n)}</name><trkseg>
${c.p.map(p=>`<trkpt lat="${p[0].toFixed(5)}" lon="${p[1].toFixed(5)}">${c.up==null?'':`<ele>${p[2]}</ele>`}</trkpt>`).join('\n')}
</trkseg></trk>
</gpx>`}
return{find,apply,gpx,cut,cum};
})();
if(typeof module!=='undefined')module.exports=TRACES;
