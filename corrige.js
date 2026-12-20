// Onglet Traces : écarts à fusionner, puis GPX à jour
function corriger(EV,ctx){
  const box=$('fix'),T=EV.tr,L=T?T.list:[],pick=new Map(),C=i=>EV.cs[i],chip=i=>`<em class="ch" style="--c:${C(i).c}">${C(i).lab}</em>`;
  const name=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'');
  const m=v=>fr(v<10?(+v).toFixed(1):Math.round(v));
  const title=x=>x.t==='pole'?[x.n,m(x.f)+' m']:x.t==='pointe'?['Aller-retour',m(x.L)+' m']:[`Écart de ${m(x.f)} m`,`sur ${Math.round(x.L)} m`];
  const opts=x=>x.t==='pointe'?[`${chip(x.opt[0].o[0].ci)} Supprimer`]:x.opt.map(o=>o.o.map(q=>`<span>${chip(q.ci)}${x.t==='pole'?'':' km '+fr((q.a/1000).toFixed(1))}</span>`).join(''));
  // aperçu : traces reçues, ou résultat de la correction choisie
  function draw(cv,x){
    const W=cv.width=220,g=cv.getContext('2d'),c=x.ll,R=Math.max(35,x.L*.75,x.f*1.4),K=Math.cos(c[0]*Math.PI/180)*111195,f=p=>[W/2+(p[1]-c[1])*K/R*W/2,W/2-(p[0]-c[0])*111195/R*W/2];
    const n=pick.get(x.k),P=n>=0?TRACES.apply(T.cs,x.opt[n].ops):T.cs.map(c=>c.p);
    g.fillStyle='#f0eee6';g.fillRect(0,0,W,W);g.lineJoin=g.lineCap='round';
    [['#fff',15],['',8]].forEach(([col,w])=>P.forEach((p,i)=>{g.strokeStyle=col||C(i).c;g.lineWidth=w;g.beginPath();let on=0;p.forEach((q,j)=>{const a=f(q),b=p[j+1]&&f(p[j+1]),pr=j&&f(p[j-1]),near=u=>u&&u[0]>-W&&u[0]<2*W&&u[1]>-W&&u[1]<2*W;if(near(a)||near(b)||near(pr)){on?g.lineTo(...a):g.moveTo(...a);on=1}else on=0});g.stroke()}))}
  const files=()=>EV.cs.map((c,i)=>new File([TRACES.gpx(EV.nom+' · '+c.n,c,ctx.ravs(i))],name(`${EV.nom} ${c.lab} km`)+'.gpx',{type:'application/gpx+xml'}));
  async function send(F){
    if(navigator.canShare?.({files:F})){try{await navigator.share({files:F});return}catch(e){if(e.name==='AbortError')return}}
    F.forEach((f,i)=>setTimeout(()=>{const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)},i*400))}
  function render(){
    const n=[...pick.values()].filter(v=>v!==undefined).length,all=L.filter(x=>x.t!=='pole');
    box.innerHTML=`${L.length?`<div class="hero"><b>${L.length} ${L.length>1?'écarts':'écart'}</b>${all.length?`<button class="pdf" data-all="1">Tout choisir</button>`:''}</div>${L.map((x,i)=>{const[a,b]=title(x),v=pick.get(x.k);return`<div class="fx"><button data-see="${i}" aria-label="Voir sur la carte"><canvas data-c="${i}" height="220"></canvas></button><div><p class="ln2"><b>${a}</b><i>${b}</i></p><div class="op">${opts(x).map((o,j)=>`<button data-x="${i}" data-o="${j}" aria-pressed="${v===j}">${o}</button>`).join('')}<button data-x="${i}" data-o="-1" aria-pressed="${v===-1}">${x.t==='pointe'?'Garder':'Ne pas fusionner'}</button><button data-ed="${i}">Dessiner</button></div></div></div>`}).join('')}`:T?'<div class="hero"><b>Aucun écart</b></div>':''}
<h3 class="dy">GPX à jour</h3>
${EV.cs.map((c,i)=>`<div class="gx ln2"><span>${chip(i)} ${esc(c.n)}</span><span>${T?`<button data-e="${i}" aria-label="Modifier ${esc(c.n)}">Modifier</button>`:''}<button data-g="${i}" aria-label="GPX ${esc(c.n)}">GPX</button></span></div>`).join('')}
${EV.cs.length>1?'<button class="main gr" data-g="all">Partager tous les GPX</button>':''}
${T&&T.done?'<button class="lk" data-undo="1">Revenir aux traces d’origine</button>':''}
${n?`<div class="bar"><button class="main dark" data-ok="1">Enregistrer ${n} ${n>1?'corrections':'correction'}</button></div>`:''}`;
    box.querySelectorAll('canvas').forEach(c=>draw(c,L[+c.dataset.c]))}
  // des fusions choisies mais pas enregistrées seraient perdues
  const lost=()=>!pick.size||confirm('Continuer sans enregistrer les fusions choisies ?');
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset,y=box.scrollTop;
    if(d.g)return send(d.g==='all'?files():[files()[+d.g]]);
    if(d.e)return lost()&&ctx.edit(null,+d.e);
    if(d.ed)return lost()&&ctx.edit(L[+d.ed].ll);
    if(d.see)return ctx.view(L[+d.see].ll);
    if(d.undo)return confirm('Revenir aux traces d’origine ?')&&T.undo();
    if(d.ok){const ops=[],keep=[],near=[];L.forEach(x=>{const v=pick.get(x.k);if(v>=0){ops.push(...x.opt[v].ops);if(x.t==='ecart')near.push(x.ll)}else if(v===-1)keep.push(x.k)});return T.save(ops,keep,near)}
    if(d.all)L.forEach(x=>x.t!=='pole'&&!pick.has(x.k)&&pick.set(x.k,0));
    if(d.x){const k=L[+d.x].k,v=+d.o;pick.get(k)===v?pick.delete(k):pick.set(k,v)}
    render();box.scrollTop=y};
  return{render,send:()=>send(files())}}
