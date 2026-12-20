// Écran « Balisage » : poser, surveiller, retirer, à partir de PLAN. ctx = {high, go, at, save}
function baliser(EV,ctx){
  const box=$('plan'),body=$('p-body'),FK='fait:'+EV.id;let fait={};try{fait=JSON.parse(localStorage.getItem(FK))||{}}catch{}
  let tab='pose',P=null,edit=false,N=[],draft='',at=-1;EV.msg??=[];
  const C=i=>EV.cs[i],km=m=>fr((m/1000).toFixed(1)),chip=i=>`<em class="ch" style="--c:${C(i).c}">${C(i).lab}</em>`;
  const wd=d=>EV.date?dayOf(EV,d,{weekday:'short'}):'jour '+(d+1);
  const T=t=>{const d=Math.floor(Math.round(t)/1440);return(days(EV)>1||d?wd(d)+' ':'')+PLAN.hm(t)};
  const D=m=>{m=Math.max(5,Math.round(m/5)*5);return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'')};
  const calc=()=>{N=EV.msg.map(m=>NOTES.read(m,EV,days(EV),EV.INTER));const rules=NOTES.rules(N);P=PLAN.build({cs:EV.cs,NET:EV.NET,INTER:EV.INTER,teams:EV.teams,date:EV.date,rules});P.rules=rules;ctx.notes(N);return P};
  // messages d'une étape : ceux sans lieu en tête, les autres sur les lignes concernées
  const head=k=>{const l=N.filter(o=>!o.spots.length&&!o.lim&&o.steps.includes(k));return l.length?`<button class="ms" data-v="infos">${l.map(o=>`<span>${esc(o.text)}</span>`).join('')}</button>`:''};
  const here=(k,ps)=>N.filter(o=>o.spots.length&&o.steps.includes(k)&&P.hits(o.spots,ps)).map(o=>`<em class="mi">${esc(o.text)}</em>`).join('');
  const warn=t=>`<p class="al">${t}</p>`;
  const li=(k,see,a,b,r,bad)=>`<div class="li${bad?' bad':''}">${k?`<button class="ck" data-k="${k}" aria-label="Fait" aria-pressed="${!!fait[k]}"><i></i></button>`:''}<button class="go2" data-see="${see}"><b>${a}</b><span class="r">${r}</span><small>${b}</small></button></div>`;
  const nm=(i,d)=>{const o=ravAt(C(i),d/1000);return o?.n?esc(o.n)+', ':''};
  const hour='<button class="lk" data-edit="1">Modifier les horaires</button>';
  // jour où commencer quand la matinée ne suffit pas
  const eve=(j,w='short')=>j.dur>540?Math.ceil(j.dur/480)+' jours avant':days(EV)>1||j.day?(EV.date?dayOf(EV,j.day-1,{weekday:w}):wd(j.day-1)):'la veille';
  const V={
    pose(){
      const n=P.teams,late=P.jobs.filter(j=>j.eve),mx=Math.max(...P.jobs.map(j=>j.dur)),go=late.length?eve(late.reduce((a,b)=>b.day<a.day||b.day===a.day&&b.dur>a.dur?b:a),'long'):'départ '+T(Math.min(...P.jobs.map(j=>j.go)))+' au plus tard';
      const KD={'2j':['Réduit','sur 2 jours'],'1j':['1 journée',days(EV)>1&&EV.date?dayOf(EV,-1,{weekday:'long'}):'la veille'],am:['Matin même','le jour J'],half:['Demi-journée','la veille']};
      const crew=`<div class="cw" role="group" aria-label="Effectif">${P.crew.map(o=>`<button data-n="${o.n}" aria-pressed="${o.n===n}">${o.n===P.best?'<i>Conseillé</i>':''}<b>${o.n*2}</b><span>${KD[o.k][0]}</span><small>${KD[o.k][1]}<br>${D(o.dur)} chacun</small></button>`).join('')}</div>`;
      const part=j=>{const o=new Map();j.s.forEach(s=>{const x=o.get(s.ci);x?x[1]=s.b:o.set(s.ci,[s.a,s.b])});return[...o].map(([ci,[a,b]])=>`<span>${chip(ci)} ${km(a)} → ${km(b)}</span>`).join(' ')};
      return`<div class="hero"><b>${n*2} personnes</b><span>${n} équipe${n>1?'s':''} de 2, ${go}</span></div>
${crew}${P.rules.pmin!==undefined?(P.jobs.every(j=>j.ok)?`<p class="ok">Pose autorisée dès ${T(P.rules.pmin)} : ça passe.</p>`:warn(`Pose autorisée dès ${T(P.rules.pmin)} : ${P.fit?`il faut ${P.fit*2} personnes.`:'impossible, même à 30 personnes.'}`)):''}${P.rules.pmax!==undefined?`<p class="ok">Pose terminée pour ${T(P.rules.pmax)} : pris en compte.</p>`:''}${head('pose')}
<div class="st"><span>Ajuster</span><button data-t="-1" aria-label="Une équipe de moins" ${n<2?'disabled':''}>−</button><b>${n*2}</b><button data-t="1" aria-label="Une équipe de plus" ${n>14?'disabled':''}>+</button></div>
${P.jobs.map((j,i)=>li('p'+j.s.map(s=>s.ci+':'+Math.round(s.a/100)+'-'+Math.round(s.b/100)).join('_'),'j'+i,part(j),`${D(j.dur)} de pose${j.signs.length?`, ${j.signs.length} panneau${j.signs.length>1?'x':''} barrière`:''}${here('pose',[...j.s,...j.bits])}`,j.eve?eve(j):T(j.go),!j.ok)).join('')}
<p class="nb"><b>${P.kit.day+P.kit.night}</b> balises${EV.refl?', toutes réfléchissantes':P.kit.night?`, dont <b>${P.kit.night}</b> réfléchissantes`:''}<br><b>${P.kit.sep}</b> panneaux de séparation${P.kit.gate?`<br><b>${P.kit.gate}</b> panneaux de barrière horaire`:''}</p>
<details><summary>Comment baliser</summary><ol><li>Avance dans le sens de la course : l’un pose, l’autre vérifie.</li><li>Intersection : 3 balises avant, 2 après, 1 à 50 m. Barre le mauvais chemin.</li><li>Ailleurs : toujours une balise en vue.</li><li>Barrière horaire : un panneau avec l’heure sur place, un rappel 1 km avant.</li></ol></details>${hour}`},
    poste(){
      // un message « à surveiller » avec un lieu devient un poste
      const ms=N.map((o,i)=>({o,i})).filter(({o})=>o.spots.length&&o.steps.length===1&&o.steps[0]==='poste');
      const m=ms.map(({o,i})=>{const w=P.when(o.spots);return li('','m'+i,esc(o.text),w.who.map(chip).join(' '),w.win.map(([a,b])=>`<span class="w">${T(a)} → ${Math.floor(a/1440)===Math.floor(b/1440)?PLAN.hm(b):T(b)}</span>`).join(''))}).join('');
      const g=P.gates.map((x,i)=>li('',(x.end?'e':'g')+i,`Barrière ${ap(x.x)}${T(x.t)}`,`${chip(x.ci)} ${x.end?'arrivée':nm(x.ci,x.d)+'km '+km(x.d)}`,`dès ${T(x.t1)}`)).join('');
      const h=P.hold.map((h,i)=>{const t=EV.INTER[h.p[0].i].t,w=[...new Set(h.p.flatMap(p=>p.ps.map(x=>x.ci)))].sort((x,y)=>x-y);
        return li('','n'+h.p[0].n,t||'Intersection '+h.p.map(p=>p.n).join(' et '),(t?'n° '+h.p.map(p=>p.n).join(' et ')+' ':'')+w.map(chip).join(' '),h.win.map(([a,b])=>`<span class="w">${T(a)} → ${Math.floor(a/1440)===Math.floor(b/1440)?PLAN.hm(b):T(b)}</span>`).join(''))}).join('');
      return`<div class="hero"><b>${P.hold.length+P.gates.length+ms.length} postes</b><span>${P.gates.length?`${ms.length?ms.length+' de tes infos, ':''}${P.gates.length} barrière${P.gates.length>1?'s':''} et ${P.hold.length} séparations`:'aux séparations les plus délicates'}</span></div>${head('poste')}${m}${g}${h}<p class="nb">Les traversées de route ne sont pas dans un GPX. <button class="lk" data-v="infos">Ajoute-les dans Infos</button></p>${P.gates.length?'':'<button class="lk" data-edit="1">Ajouter les barrières horaires</button>'}`},
    retire(){
      return`<div class="hero"><b>${P.duos*2} personnes</b><span>${P.duos} binôme${P.duos>1?'s':''} en relais, toujours derrière le serre-file</span></div>
${P.rules.rmax!==undefined?(P.steps.some(s=>s.late)?warn(`À finir pour ${T(P.rules.rmax)} : ${P.steps.filter(s=>s.late).length} étape${P.steps.filter(s=>s.late).length>1?'s':''} en retard, à renforcer.`):`<p class="ok">Tout est retiré avant ${T(P.rules.rmax)}.</p>`):''}${P.rules.rmin!==undefined?`<p class="ok">Rien n’est retiré avant ${T(P.rules.rmin)}.</p>`:''}${head('retire')}
${P.steps.map((s,i)=>li(`r${s.ci}:${Math.round(s.a)}-${Math.round(s.b)}`,'s'+i,`${chip(s.ci)} ${s.end?'Arrivée':nm(s.ci,s.b).slice(0,-2)||'Barrière km '+km(s.b)}`,`Binôme ${s.duo} · ${km(s.len)} km${here('retire',s.off.map(o=>({ci:s.ci,a:o.a,b:o.b})))}`,(s.est?'≈ ':'')+T(s.t),s.late)).join('')}
${P.steps.some(s=>s.est)?'<p class="nb">≈ heure calculée, à valider par l’organisation.</p><button class="lk" data-edit="1">Voir les barrières horaires</button>':hour}`},
    infos(){
      const ex=['Pas de pose avant samedi 6h','Tout retirer avant dimanche 20h',`${EV.cs[0].n} km 5 : traversée de route à surveiller`];
      const tags=o=>[...(o.lim?[(o.lim.on==='pose'?'Pose ':'Retrait ')+(o.lim.max?'avant ':'dès ')+T(o.lim.t)]:o.steps.length===3?[]:o.steps.map(s=>({pose:'Poser',poste:'Surveiller',retire:'Retirer'})[s])),...[...new Map(o.spots.map(s=>[s.n||s.ci+'-'+s.a,s])).values()].map(s=>s.n||`${C(s.ci).lab} · km ${km(s.a)}${s.b>s.a?' à '+km(s.b):''}`),...(o.who||[]).map(i=>C(i).n)];
      return`<div class="hero"><b>Infos</b><span>écris une consigne par message, le plan s’adapte</span></div>
<textarea id="n-t" rows="2" maxlength="240" aria-label="Message" placeholder="${esc(ex[0])}">${esc(draft)}</textarea><button class="main dark" data-add="1">${at>=0?'Enregistrer':'Ajouter'}</button>
${N.length?N.map((o,i)=>`<div class="li"><button class="go2" data-ed="${i}"><b class="tx">${esc(o.text)}</b><small>${o.vague?'<i class="q">Précise le parcours pour situer ce km</i>':tags(o).map(t=>`<i class="tg">${esc(t)}</i>`).join('')||'<i class="tg">Tout le plan</i>'}</small></button><button class="x" data-rm="${i}" aria-label="Supprimer ce message">✕</button></div>`).join(''):`<p class="nb">Exemples</p>${ex.map(x=>`<button class="lk exa" data-ex="${esc(x)}">${esc(x)}</button>`).join('')}`}`},
    heure(){return`${P.missing?'<div class="hero"><b>Horaires</b><span>donne l’heure de départ de chaque course</span></div>':'<div class="hero"><b>Horaires</b><span>le plan suit chaque changement</span></div>'}
${EV.cs.some(c=>c.h&&(!c.f||c.fe))?`<button class="lk" data-fill="1">Calculer les barrières manquantes</button><p class="sm">Au rythme de base du parcours, ou ${fr(BASE)} km/h. En pointillé : heures calculées, à valider.</p>`:''}
${EV.cs.map((c,i)=>`<div class="hc" data-i="${i}" style="--c:${c.c}"><h4>${esc(c.n)}</h4>${horaires(EV,c)}</div>`).join('')}<button class="main dark" data-edit="0">Voir le plan</button>`}
  };
  const draw=()=>{calc();if(P.missing)edit=true;$('p-tabs').hidden=edit;
    [...$('p-tabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===tab));body.innerHTML=V[edit?'heure':tab]()};
  const see=k=>{const i=+k.slice(1);box.hidden=true;
    if(k[0]==='m'){const s=N[i].spots[0];return ctx.at(s.ci,(s.a+s.b)/2)}if(k[0]==='n')return ctx.go(i);if(k[0]==='g'||k[0]==='e')return ctx.at(P.gates[i].ci,P.gates[i].d);
    if(k[0]==='j'){const j=P.jobs[i];return ctx.high([...j.s,...j.bits].map(s=>[s.ci,s.a,s.b,'#12233f']),'À baliser')}
    const s=P.steps[i];ctx.high([...s.keep.map(o=>[s.ci,o.a,o.b,'#d1002c']),...s.off.map(o=>[s.ci,o.a,o.b,'#00915a'])],'<i style="background:#00915a"></i>retirer <i style="background:#d1002c"></i>laisser')};
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset;
    if(b.id==='p-shut')return box.hidden=true;
    if(x.v){tab=x.v;draw();box.scrollTop=0}
    else if(x.add){const v=$('n-t').value.trim().replace(/\s+/g,' ');if(!v)return $('n-t').focus();if(at>=0)EV.msg[at]=v;else if(EV.msg.length<40)EV.msg.unshift(v);at=-1;draft='';ctx.save();draw()}
    else if(x.ed){at=+x.ed;draft=EV.msg[at];draw();box.scrollTop=0;$('n-t').focus()}
    else if(x.rm){EV.msg.splice(+x.rm,1);at=-1;draft='';ctx.save();draw()}
    else if(x.ex){draft=x.ex;draw();$('n-t').focus()}
    else if(x.edit){edit=x.edit==='1';draw();box.scrollTop=0;if(P.missing&&x.edit==='0')toast('Il manque une heure de départ')}
    else if(x.n){EV.teams=+x.n;ctx.save();draw()}
    else if(x.t){EV.teams=Math.max(1,Math.min(15,P.teams+ +x.t));ctx.save();draw()}
    else if(x.k){fait[x.k]=!fait[x.k];b.setAttribute('aria-pressed',fait[x.k]);try{localStorage.setItem(FK,JSON.stringify(fait))}catch{}}
    else if(x.see)see(x.see);
    else if(x.fill){const n=fillB(EV);ctx.save();draw();toast(n?`${n} barrière${n>1?'s':''} ajoutée${n>1?'s':''}`:'Toutes les barrières sont déjà là')}
    else if(x.hx){hx(C(+b.closest('[data-i]').dataset.i),x.hx);ctx.save();draw()}};
  box.onchange=e=>{const h=e.target.dataset.h;if(h){e.target.classList.remove('ca');setH(C(+e.target.closest('[data-i]').dataset.i),h,e.target.value);ctx.save()}};
  $('plan-open').onclick=()=>{ctx.high();edit=false;draw();box.hidden=false;box.scrollTop=0};
  calc();self.__plan=()=>P;self.__notes=()=>N;
}
