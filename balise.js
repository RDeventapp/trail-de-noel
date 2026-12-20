// Plan de balisage : trois chronologies (balisage, débalisage, signaleurs), à partir de PLAN. ctx = {high, go, at, save}
function baliser(EV,ctx){
  const box=$('plan'),body=$('p-body'),FK='fait:'+EV.id;let fait={};try{fait=JSON.parse(localStorage.getItem(FK))||{}}catch{}
  let tab='pose',P=null,open=null,N=[],SG=[],sgo=null,draft='',at=-1;EV.msg??=[];
  const C=i=>EV.cs[i],km=m=>fr((m/1000).toFixed(1)),chip=i=>`<em class="ch" style="--c:${C(i).c}">${C(i).lab}</em>`;
  const wd=d=>EV.date?dayOf(EV,d,{weekday:'short'}):'jour '+(d+1);
  const T=t=>{const d=Math.floor(Math.round(t)/1440);return(days(EV)>1||d?wd(d)+' ':'')+PLAN.hm(t)};
  const D=m=>{m=Math.max(5,Math.round(m/5)*5);return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'')};
  const calc=()=>{N=EV.msg.map(m=>NOTES.read(m,EV,days(EV),EV.INTER));const rules=NOTES.rules(N);P=PLAN.build({cs:EV.cs,NET:EV.NET,INTER:EV.INTER,teams:EV.teams,date:EV.date,rules});P.rules=rules;ctx.notes(N);return P};
  // messages d'une étape : ceux sans lieu en tête, les autres sur les lignes concernées
  const wide=o=>new Set(o.spots.map(s=>s.n||s.a)).size>2;
  const head=k=>{const l=N.filter(o=>(!o.spots.length||wide(o))&&!o.lim&&o.steps.includes(k));return l.length?`<button class="ms" data-in="msg">${l.map(o=>`<span>${esc(o.text)}</span>`).join('')}</button>`:''};
  const here=(k,ps)=>N.filter(o=>o.spots.length&&!wide(o)&&o.steps.includes(k)&&P.hits(o.spots,ps)).map(o=>`<em class="mi">${esc(o.text)}</em>`).join('');
  const warn=t=>`<p class="al">${t}</p>`;
  const day=d=>EV.date?dayOf(EV,d,{weekday:'long',day:'numeric',month:'long'}):d<0?(d===-1?'La veille':-d+' jours avant'):days(EV)>1?'Jour '+(d+1):'Jour de la course';
  const dd=t=>Math.floor(Math.round(t)/1440),H=(t,ref)=>(dd(t)!==dd(ref)?wd(dd(t))+' ':'')+PLAN.hm(t);
  // un lieu plutôt qu'un kilomètre, quand il y en a un
  const at0=(i,d)=>{const c=C(i);if(d<200)return'Départ';if(d>c.len-200)return'Arrivée';const o=ravs(c).find(o=>o.n&&Math.abs(o.k*1000-d)<400);return o?esc(o.n):'km '+km(d)};
  const way=(i,a,z)=>`<span class="wy">${chip(i)} ${at0(i,a)} → ${at0(i,a).startsWith('km ')?at0(i,z).replace('km ',''):at0(i,z)}</span>`;
  // une ligne : à gauche quoi, à droite combien ou jusqu'à quand
  const ln=(a,b)=>`<span class="ln">${a}${b?`<i>${b}</i>`:''}</span>`;
  // chronologie : actions (on coche, on touche pour voir la carte) et repères, rangés par jour puis par heure
  const act=(t,title,body,see,key,o={})=>({t,o:1,h:`<li class="a${o.bad?' bad':''}"><time>${o.ap||''}${PLAN.hm(t)}</time><button class="go3" data-see="${see}">${ln(`<b>${title}</b>`,o.r)}${body}</button>${key&&!EV.ro?`<button class="ck" data-k="${key}" aria-label="Fait" aria-pressed="${!!fait[key]}"><i></i></button>`:''}</li>`});
  const rep=(t,txt,k='')=>({t,o:0,h:`<li class="m ${k}"><time>${PLAN.hm(t)}</time><span>${txt}</span></li>`});
  const line=l=>{const g=new Map();l.sort((a,b)=>a.t-b.t||a.o-b.o).forEach(x=>{const d=dd(x.t);g.has(d)?g.get(d).push(x):g.set(d,[x])});
    return[...g].map(([d,x])=>`<h3 class="dy">${day(d).replace(/^./,c=>c.toUpperCase())}</h3><ol class="tl">${x.map(x=>x.h).join('')}</ol>`).join('')};
  const starts=()=>P.R.map((c,i)=>rep(c.t0,`Départ ${chip(i)} ${esc(C(i).n)}`));
  const gates=()=>P.gates.filter(g=>!g.end||!g.x).map(g=>rep(g.t,`Barrière ${at0(g.ci,g.d)} ${chip(g.ci)}`,'r'));
  const sm=t=>`<small>${t}</small>`;
  const V={
    pose(){
      const n=P.teams;
      const sun=Math.max(480,Math.ceil((P.S?.up??480)/15)*15);
      const l=P.jobs.map((j,i)=>{
        // la veille : départ à 8 h (ou au lever du jour) ; le matin même : dernier quart d'heure possible
        const nd=j.dur>540&&!P.eveN?Math.ceil(j.dur/480):1;let st=j.eve?(j.day-nd)*1440+sun:Math.floor(j.go/15)*15;if(P.rules.pmin>st&&j.eve)st=P.rules.pmin;
        const w=[];j.s.forEach(s=>{const x=w.at(-1);if(x&&x[0]===s.ci){if(s.a-x[2]>=1500)x[3]++;x[2]=s.b}else w.push([s.ci,s.a,s.b,1])});
        return act(st,'Binôme '+j.n,w.map((x,k)=>ln(way(...x),k?'':nd>1?nd+' jours':'fin '+H(Math.ceil((st+j.dur)/15)*15,st))).join('')+(j.signs.length?sm(`${j.signs.length} panneau${j.signs.length>1?'x':''} barrière`):'')+here('pose',[...j.s,...j.bits]),'j'+i,'p'+j.s.map(s=>s.ci+':'+Math.round(s.a/100)+'-'+Math.round(s.b/100)).join('_'),{bad:!j.ok,r:km(j.len)+' km'})});
      [...new Set(P.R.map(c=>dd(c.t0)))].forEach(d=>{const f=Math.min(...P.R.filter(c=>dd(c.t0)===d).map(c=>c.t0));l.push(rep(f-PLAN.AV,'<b>Tout est en place</b>','g'))});
      return`<div class="hero"><b>${n} binôme${n>1?'s':''}</b><span>${n*2} personnes</span></div>
${P.rules.pmin!==undefined?(P.jobs.every(j=>j.ok)?'':warn(`Pose dès ${T(P.rules.pmin)} : ${P.fit?`il faut ${P.fit} binômes.`:'impossible, même à 15 binômes.'}`)):''}${head('pose')}
${line([...l,...starts()])}
<div class="em"><b>À emporter</b>${ln('Balises'+(EV.refl?' réfléchissantes':''),P.kit.day+P.kit.night)}${!EV.refl&&P.kit.night?ln('dont réfléchissantes',P.kit.night):''}${(A=>ln('Panneaux intersection',A.i.length)+(A.b.length?ln('Panneaux barrière',A.b.length):'')+(P.gates.length?ln('Rappels à 1 km',P.gates.filter(g=>!g.end||!g.x).length):''))(AFFICHE.build(EV,P))}</div>`},
    retire(){
      const l=P.steps.map((s,i)=>{const o=s.off,kp=s.keep.reduce((a,k)=>a+k.b-k.a,0),e='fin '+(s.est?'≈ ':'')+H(s.t,s.t0);
        return act(s.t0,'Binôme '+String.fromCharCode(64+s.duo),ln(way(s.ci,o[0].a,o.at(-1).b),e)+(s.who.length&&kp>=300?`<small class="kp">Laisser ${km(kp)} km : ${s.who.map(chip).join(' ')}</small>`:'')+here('retire',o.map(o=>({ci:s.ci,a:o.a,b:o.b}))),'s'+i,`r${s.ci}:${Math.round(s.a)}-${Math.round(s.b)}`,{bad:s.late,r:km(s.len)+' km'})});
      const n=P.steps.filter(s=>s.late).length;
      return`<div class="hero"><b>${P.duos} binôme${P.duos>1?'s':''}</b><span>${P.duos*2} personnes</span></div>
${P.rules.rmax!==undefined?(n?warn(`À finir pour ${T(P.rules.rmax)} : ${n} action${n>1?'s':''} en retard`):''):''}${head('retire')}
${line([...l,...starts(),...gates()])}`},
    poste(){
      // un message « à surveiller » avec un lieu devient un poste
      const ms=N.map((o,i)=>({o,i})).filter(({o})=>o.spots.length&&o.steps.length===1&&o.steps[0]==='poste'),l=[];
      ms.forEach(({o,i})=>{const w=P.when(o.spots);w.win.forEach(([a,z])=>l.push(act(a,esc(o.text),`<span class="wy">${w.who.map(chip).join(' ')}</span>`,'m'+i,`q${o.text.slice(0,30)}${dd(a)}`.replace(/["<>&]/g,''),{r:'fin '+H(z,a)})))});
      P.gates.filter(g=>!g.end||!g.x).forEach((g)=>l.push(act(g.t1,`<span class="bh">Barrière ${at0(g.ci,g.d)}</span> ${chip(g.ci)}`,'','g'+P.gates.indexOf(g),`b${g.ci}:${Math.round(g.d)}`,{r:'fin '+H(g.t,g.t1)})));
      // à chaque carrefour : qui va où, pendant ce créneau
      P.hold.forEach(h=>h.win.forEach(([a,z])=>{const ti=h.p.map(p=>'n° '+p.n).join(' et '),nm=EV.INTER[h.p[0].i].t;
        const dir=h.p.map(p=>{const m=new Map();p.ps.filter(x=>x.t1>=a&&x.tn<=z+1).sort((x,y)=>x.k-y.k).forEach(x=>{const s=x.s.replace('légèrement','un peu'),o=m.get(x.ci)||m.set(x.ci,[]).get(x.ci);o.at(-1)!==s&&o.push(s)});
          const g=new Map();m.forEach((s,ci)=>{const k=s.join(', puis ');g.has(k)?g.get(k).push(ci):g.set(k,[ci])});return`<span class="dr">${h.p.length>1?`<span>n° ${p.n}</span>`:''}${[...g].map(([k,cs])=>`<span>${cs.map(chip).join(' ')} ${k}</span>`).join('')}</span>`}).join('');
        l.push(act(a,nm?`${nm}`:'Carrefour '+ti,dir,'n'+h.p[0].n,`q${h.p[0].n}:${dd(a)}`,{r:'fin '+H(z,a)}))}));
      const ng=P.gates.filter(g=>!g.end||!g.x).length;
      return`<div class="hero"><b>${P.hold.length+ng+ms.length} postes</b><span>${P.hold.length} carrefours${ng?`, ${ng} barrière${ng>1?'s':''}`:''}${ms.length?`, ${ms.length} consigne${ms.length>1?'s':''}`:''}</span></div>${head('poste')}
${line([...l,...starts()])}${EV.ro?'':'<button class="lk" data-in="msg">+ Ajouter un poste</button>'}`},
    affiche(){
      const A=AFFICHE.build(EV,P),n=A.i.length+A.b.length;SG=[...A.b,...A.i];
      const it=s=>{const k=SG.indexOf(s);return`<button class="sg" data-sg="${k}"><canvas data-c="${k}" aria-hidden="true"></canvas><span><b>${esc(s.title)}</b>${s.t==='i'?`<small>${[s.title.startsWith('Carrefour')?'':s.num,s.from].filter(Boolean).join(' · ')}</small>`:''}<span class="cs">${s.t==='b'?s.rows.map(r=>`<span>${chip(r.ci)} ${T(r.t)}</span>`).join(''):[...new Set(s.rows.map(r=>r.ci))].map(chip).join('')}</span></span></button>`};
      return`<div class="hero"><b>${n} panneaux A4</b><button class="pdf" data-pdf="1">PDF</button></div>
${A.b.length?`<h3 class="dy">Barrières horaires</h3>${A.b.map(it).join('')}`:''}${A.i.length?`<h3 class="dy">Intersections</h3>${A.i.map(it).join('')}`:''}`},
    data(){
      const ex=['Pas de pose avant samedi 6h','Tout retirer avant dimanche 20h',`${EV.cs[0].n} km 5 : traversée de route à surveiller`];
      const tags=o=>[...(o.lim?[(o.lim.on==='pose'?'Pose ':'Retrait ')+(o.lim.max?'avant ':'dès ')+T(o.lim.t)]:o.steps.length===3?[]:o.steps.map(s=>({pose:'Balisage',poste:'Signaleurs',retire:'Débalisage'})[s])),...[...new Map(o.spots.map(s=>[s.n||s.ci+'-'+s.a,s])).values()].map(s=>s.n||`${C(s.ci).lab} · km ${km(s.a)}${s.b>s.a?' à '+km(s.b):''}`),...(o.who||[]).map(i=>C(i).n)];
      const ng=EV.cs.reduce((a,c)=>a+(c.b||[]).filter(b=>b[0]&&b[1]).length+(c.f?1:0),0);
      const sec=(k,t,v,h)=>`<section class="ds2"><button class="dh" data-in="${k}" aria-expanded="${open===k}"><b>${t}</b><span>${v}</span></button>${open===k?`<div class="db">${h()}</div>`:''}</section>`;
      return`<div class="hero"><b>Mes infos</b></div>
${sec('heure','Départs et barrières',P.missing?'<i class="q">à compléter</i>':`${ng||'aucune'} barrière${ng>1?'s':''}`,()=>`${EV.cs.some(c=>c.h&&(!c.f||c.fe))?`<button class="lk" data-fill="1">Calculer les barrières manquantes</button>${EV.cs.some(c=>c.fe||(c.b||[]).some(b=>b[3]))?'<p class="sm">En pointillé : heures calculées</p>':''}`:''}
${EV.cs.map((c,i)=>`<div class="hc" data-i="${i}" style="--c:${c.c}"><h4>${esc(c.n)}</h4>${horaires(EV,c)}</div>`).join('')}`)}
${P.missing?'':sec('crew','Effectif',P.teams*2+' personnes',crew)}
${sec('msg','Consignes',N.length||'aucune',()=>`<textarea id="n-t" rows="2" maxlength="240" aria-label="Message" placeholder="${esc(ex[0])}">${esc(draft)}</textarea><button class="main dark" data-add="1">${at>=0?'Enregistrer':'Ajouter'}</button>
${N.length?N.map((o,i)=>`<div class="li"><button class="go2" data-ed="${i}"><b class="tx">${esc(o.text)}</b><small>${o.vague?'<i class="q">Précise le parcours pour situer ce km</i>':tags(o).map(t=>`<i class="tg">${esc(t)}</i>`).join('')||'<i class="tg">Tout le plan</i>'}</small></button><button class="x" data-rm="${i}" aria-label="Supprimer ce message">✕</button></div>`).join(''):`<p class="nb">Exemples</p>${ex.map(x=>`<button class="lk exa" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}`}`)}
<button class="main dark" data-out="1">Voir le plan</button>`}
  };
  // effectif : toujours par binômes
  function crew(){
      const n=P.teams,KD={'2j':['Réduit','sur 2 jours'],'1j':[P.eveN?'1 soirée':'1 journée',days(EV)>1&&EV.date?dayOf(EV,-1,{weekday:'long'}):'la veille'],am:['Matin même','le jour J'],half:['Demi-journée','la veille']};
      return`<div class="cw" role="group" aria-label="Effectif">${P.crew.map(o=>`<button data-n="${o.n}" aria-pressed="${o.n===n}">${o.n===P.best?'<i>Conseillé</i>':''}<b>${o.n*2}</b><span>${KD[o.k][0]}</span><small>${KD[o.k][1]}<br>${D(o.dur)} chacun</small></button>`).join('')}</div>
<div class="st"><span>Binômes</span><button data-t="-1" aria-label="Un binôme de moins" ${n<2?'disabled':''}>−</button><b>${n}</b><button data-t="1" aria-label="Un binôme de plus" ${n>14?'disabled':''}>+</button></div>`;
  }
  const draw=()=>{calc();if(EV.ro)open=null;else if(P.missing)open??='heure';const d=open!==null;$('p-tabs').hidden=d;
    const ng=EV.cs.reduce((a,c)=>a+(c.b||[]).filter(b=>b[0]&&b[1]).length+(c.f?1:0),0);
    $('p-in').hidden=d||!!EV.ro;if(P.missing&&EV.ro){$('p-tabs').hidden=true;body.innerHTML='<div class="hero"><b>Plan à venir</b></div>';return}
    if(!d)$('p-in').innerHTML=`<b>Mes infos</b><span>${P.teams*2} pers. · ${ng} barrière${ng>1?'s':''} · ${N.length} consigne${N.length>1?'s':''}</span>`;
    [...$('p-tabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===tab));body.innerHTML=V[d?'data':tab]();if(!d&&tab==='affiche')thumbs()};
  // aperçus dessinés quand ils arrivent à l'écran
  const thumbs=async()=>{AFFICHE.made.clear();await AFFICHE.ready();const io=new IntersectionObserver(l=>l.forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);AFFICHE.draw(e.target,SG[+e.target.dataset.c],EV,216)}}),{rootMargin:'300px'});body.querySelectorAll('canvas[data-c]').forEach(c=>io.observe(c))};
  const slug=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/gi,'-').replace(/^-|-$/g,'');
  const sign=s=>{sgo=s;$('sign').hidden=false;AFFICHE.draw($('s-c'),s,EV,1000);$('s-c').setAttribute('aria-label',s.title)};
  $('s-x').onclick=()=>$('sign').hidden=true;
  $('s-map').onclick=()=>{$('sign').hidden=true;ctx.tool('map');if(sgo.t==='i'){ctx.at(0,0);ctx.go(sgo.n)}else ctx.at(...sgo.at)};
  $('s-jpg').onclick=()=>AFFICHE.send(sgo.key,slug((sgo.t==='b'?'Barriere ':'')+sgo.title+' '+(sgo.from||''))+'.jpg','image/jpeg',()=>AFFICHE.jpg(sgo,EV));
  const see=k=>{const i=+k.slice(1);ctx.tool('map');
    if(k[0]==='m'){const s=N[i].spots[0];return ctx.at(s.ci,(s.a+s.b)/2)}if(k[0]==='n'){ctx.at(0,0);return ctx.go(i)}if(k[0]==='g'||k[0]==='e')return ctx.at(P.gates[i].ci,P.gates[i].d);
    if(k[0]==='j'){const j=P.jobs[i];return ctx.high([...j.s,...j.bits].map(s=>[s.ci,s.a,s.b,'#12233f']),'À baliser')}
    const s=P.steps[i];ctx.high([...s.keep.map(o=>[s.ci,o.a,o.b,'#d1002c']),...s.off.map(o=>[s.ci,o.a,o.b,'#00915a'])],'<i style="background:#00915a"></i>retirer <i style="background:#d1002c"></i>laisser')};
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset;
    if(EV.ro&&!(x.v||x.see||x.sg||x.pdf))return; // lecture seule : on consulte, on ne change rien
    if(x.v){tab=x.v;draw();box.scrollTop=0}
    else if(x.in!==undefined){const y=box.scrollTop,was=open;open=open===x.in?'':x.in;draw();box.scrollTop=was===null?0:y}
    else if(x.out){if(P.missing)return toast('Il manque une heure de départ');open=null;draw();box.scrollTop=0}
    else if(x.add){const v=$('n-t').value.trim().replace(/\s+/g,' ');if(!v)return $('n-t').focus();if(at>=0)EV.msg[at]=v;else if(EV.msg.length<40)EV.msg.unshift(v);at=-1;draft='';ctx.save();draw()}
    else if(x.ed){at=+x.ed;draft=EV.msg[at];draw();$('n-t').focus()}
    else if(x.rm){EV.msg.splice(+x.rm,1);at=-1;draft='';ctx.save();draw()}
    else if(x.ex){draft=x.ex;draw();$('n-t').focus()}
    else if(x.n){EV.teams=+x.n;ctx.save();draw()}
    else if(x.t){EV.teams=Math.max(1,Math.min(15,P.teams+ +x.t));ctx.save();draw()}
    else if(x.k){fait[x.k]=!fait[x.k];b.setAttribute('aria-pressed',fait[x.k]);try{localStorage.setItem(FK,JSON.stringify(fait))}catch{}}
    else if(x.sg)sign(SG[+x.sg]);
    else if(x.pdf)AFFICHE.send('pdf','Affichage-'+slug(EV.nom)+'.pdf','application/pdf',()=>AFFICHE.pdf(SG,EV));
    else if(x.see)see(x.see);
    else if(x.fill){const n=fillB(EV);ctx.save();draw();toast(n?`${n} barrière${n>1?'s':''} ajoutée${n>1?'s':''}`:'Toutes les barrières sont déjà là')}
    else if(x.hx){hx(C(+b.closest('[data-i]').dataset.i),x.hx);ctx.save();draw()}};
  box.onchange=e=>{if(EV.ro)return;const h=e.target.dataset.h;if(h){e.target.classList.remove('ca');setH(C(+e.target.closest('[data-i]').dataset.i),h,e.target.value);ctx.save()}};
  ctx.draw=()=>{if(open==='')open=null;draw()};
  calc();self.__plan=()=>P;self.__notes=()=>N;
}
