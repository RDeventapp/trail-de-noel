// Messages de l'organisation, écrits en français courant. On en tire : où (parcours, km, ravito, intersection), quelle étape, quelle limite d'heure.
const NOTES=(()=>{
const nz=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’']/g,' ');
const JR=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const word=(t,w)=>new RegExp('(^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z0-9])').test(t);
// ev : événement (cs avec n, lab, len, r), n : nombre de jours, inter : intersections {ll,m}
function read(text,ev,n,inter){
  let t=' '+nz(text)+' ';const o={text,steps:[],spots:[],lim:null,vague:false};
  // étape concernée
  const ret=/debalis|retir|enlev|ramass|recuper/.test(t),pos=/(^|[^e])balis(er|ez|age|ons)|\bmettre\b|installer|\bpos(e|er|ez|es)\b|flech|panneau|marque|marquage|peinture|jalon/.test(t.replace(/debalis\w*/g,'')),sur=/benevol|\bpostes?\b|signaleur|travers|surveill|secours|\bgarder\b/.test(t);
  if(pos)o.steps.push('pose');if(sur)o.steps.push('poste');if(ret)o.steps.push('retire');if(!o.steps.length)o.steps=['pose','poste','retire'];
  // limite d'heure
  const pm={matin:8,midi:12,'apres midi':14,soir:18,nuit:21},w0=t.replace(/apres[\s-]midi/g,'apresmidi'),pd=/\b(matin|midi|apresmidi|soir|nuit)\b/.exec(w0);
  const h=/(\d{1,2})(?:\s*h\s*(\d\d)?|:(?=\d\d)(\d\d))(?![a-z0-9])/.exec(t),w=JR.findIndex(j=>t.includes(j));
  const beg=/\b(commenc|debut|demarr)/.test(t),fin=/\b(fini|termin|acheve)/.test(t);
  // une heure, un moment de la journée, ou juste un jour quand on parle de commencer ou de finir
  const tm=h&&+h[1]<25?+h[1]*60+ +(h[2]||h[3]||0):pd?pm[pd[1].replace('apresmidi','apres midi')]*60:(beg||fin)&&(w>=0||t.includes('veille'))?(beg?0:1439):null;
  if(tm!==null&&(pos||ret)&&!(pos&&ret)){
    let neg=/\b(pas|rien|jamais|aucune?)\b|interdi/.test(t),be=/\bavant\b|jusqu|\bpour\b|au plus tard/.test(t),af=/a partir|\bdes\b|\bapres\b/.test(w0);
    if(!be&&!af){be=fin&&!beg;af=beg}
    const tz=h||!pd||be===neg?tm:{matin:12,midi:12,apresmidi:18,soir:22,nuit:24}[pd[1]]*60; // « fini vendredi soir » : fin du moment, pas son début
    if(be!==af){const d0=ev.date?new Date(ev.date+'T12:00').getDay():-1;let j=ret?n-1:0;
      if(t.includes('veille'))j=-1;else if(/lendemain/.test(t))j=n;
      else if(w>=0&&d0>=0){const k=(w-d0+7)%7;j=k<n?k:ret?k:k-7} // hors des jours de course : avant pour la pose, après pour le retrait
      o.lim={on:ret?'retire':'pose',max:be!==neg,t:j*1440+tz}}
    if(h)t=t.replace(h[0],' ')}
  // lieu
  const cs=ev.cs.map((c,i)=>({i,c,w:nz(c.n).trim(),l:nz(c.lab)})),who=new Set();
  cs.forEach(x=>{if(x.w.length>2&&word(t,x.w)||new RegExp('(?:^|[^0-9,.])(?<!km )'+x.l.replace('.','\\.')+'\\s?km(?![a-z0-9])').test(t)||new RegExp('\\b(?:du|le|sur le)\\s'+x.l+'(?![0-9,.h])').test(t))who.add(x.i)});
  const k=/\bkm\s*(\d+(?:[.,]\d+)?)(?:\s*(?:a|au|-|et|→)\s*(?:km\s*)?(\d+(?:[.,]\d+)?))?/.exec(t);
  if(k){const a=parseFloat(k[1].replace(',','.')),b=k[2]?parseFloat(k[2].replace(',','.')):a,l=who.size?[...who]:ev.cs.length===1?[0]:[];
    l.forEach(i=>{if(a*1000<=ev.cs[i].len)o.spots.push({ci:i,a:Math.min(a,b)*1000,b:Math.min(ev.cs[i].len,Math.max(a,b)*1000)})});if(!o.spots.length)o.vague=true}
  else{
    ev.cs.forEach((c,i)=>{if(who.size&&!who.has(i))return;ravs(c).forEach(r=>{const w=nz(r.n).trim();if(w.length>3&&word(t,w))o.spots.push({ci:i,a:r.k*1000,b:r.k*1000,n:r.n})})});
    const x=/(?:intersection|carrefour|\bn°)\s*(?:n°\s*)?(\d+)/.exec(t);if(x&&inter[x[1]-1]){const m=inter[x[1]-1].m.flatMap(m=>Object.entries(m.c));const[d,ks]=m[0];o.spots.push({ci:ev.cs.findIndex(c=>c.d===d),a:ks[0]*1000,b:ks[0]*1000,n:'n° '+x[1]})}
    if(!o.spots.length&&who.size)o.who=[...who]}
  return o;
}
// limites à transmettre au calcul : la plus stricte l'emporte
function rules(l){const r={};l.forEach(({lim})=>{if(!lim)return;const k=(lim.on==='pose'?'p':'r')+(lim.max?'max':'min');r[k]=k in r?(lim.max?Math.min:Math.max)(r[k],lim.t):lim.t});return r}
return{read,rules};
})();
if(typeof module!=='undefined')module.exports=NOTES;
