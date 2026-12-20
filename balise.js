// Écran « Balisage » : poser, surveiller, retirer, à partir de PLAN. ctx = {high, go, at, save}
function baliser(EV,ctx){
  const box=$('plan'),body=$('p-body'),FK='fait:'+EV.id;let fait={};try{fait=JSON.parse(localStorage.getItem(FK))||{}}catch{}
  let tab='pose',P=null,edit=false;
  const C=i=>EV.cs[i],km=m=>fr((m/1000).toFixed(1)),chip=i=>`<em class="ch" style="--c:${C(i).c}">${C(i).lab}</em>`;
  const wd=d=>EV.date?dayOf(EV,d,{weekday:'short'}):'jour '+(d+1);
  const T=t=>{const d=Math.floor(Math.round(t)/1440);return(days(EV)>1||d?wd(d)+' ':'')+PLAN.hm(t)};
  const D=m=>{m=Math.max(5,Math.round(m/5)*5);return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'')};
  const calc=()=>P=PLAN.build({cs:EV.cs,NET:EV.NET,INTER:EV.INTER,teams:EV.teams||2,date:EV.date});
  const li=(k,see,a,b,r)=>`<div class="li">${k?`<button class="ck" data-k="${k}" aria-label="Fait" aria-pressed="${!!fait[k]}"><i></i></button>`:''}<button class="go2" data-see="${see}"><b>${a}</b><span class="r">${r}</span><small>${b}</small></button></div>`;
  const nm=(i,d)=>{const o=ravAt(C(i),d/1000);return o?.n?esc(o.n)+', ':''};
  const hour='<button class="lk" data-edit="1">Modifier les horaires</button>';
  // jour où commencer quand la matinée ne suffit pas
  const eve=(j,w='short')=>j.dur>540?Math.ceil(j.dur/480)+' jours avant':days(EV)>1||j.day?(EV.date?dayOf(EV,j.day-1,{weekday:w}):wd(j.day-1)):'la veille';
  const V={
    pose(){
      const n=EV.teams||2,late=P.jobs.filter(j=>j.eve),go=late.length?eve(late.reduce((a,b)=>b.day<a.day||b.day===a.day&&b.dur>a.dur?b:a),'long'):T(Math.min(...P.jobs.map(j=>j.go)));
      const part=j=>{const o=new Map();j.s.forEach(s=>{const x=o.get(s.ci);x?x[1]=s.b:o.set(s.ci,[s.a,s.b])});return[...o].map(([ci,[a,b]])=>`<span>${chip(ci)} ${km(a)} → ${km(b)}</span>`).join(' ')};
      return`<div class="hero"><b>${go[0].toUpperCase()+go.slice(1)}</b><span>${late.length?`pour commencer${P.best>n?`. À ${P.best} équipes, le matin même suffit`:P.one>n?`. À ${P.one} équipes, une journée suffit`:''}`:'départ de la première équipe, au plus tard'}</span></div>
<div class="st"><span>Équipes de 2</span><button data-t="-1" aria-label="Une équipe de moins" ${n<2?'disabled':''}>−</button><b>${n}</b><button data-t="1" aria-label="Une équipe de plus" ${n>7?'disabled':''}>+</button></div>
${P.jobs.map((j,i)=>li('p'+j.s.map(s=>s.ci+':'+Math.round(s.a/100)+'-'+Math.round(s.b/100)).join('_'),'j'+i,part(j),`${D(j.dur)} de pose${j.signs.length?`, ${j.signs.length} panneau${j.signs.length>1?'x':''} barrière`:''}`,j.eve?eve(j):T(j.go))).join('')}
<p class="nb"><b>${P.kit.day+P.kit.night}</b> balises${EV.refl?', toutes réfléchissantes':P.kit.night?`, dont <b>${P.kit.night}</b> réfléchissantes`:''}<br><b>${P.kit.sep}</b> panneaux de séparation${P.kit.gate?`<br><b>${P.kit.gate}</b> panneaux de barrière horaire`:''}</p>
<details><summary>Comment baliser</summary><ol><li>Avance dans le sens de la course : l’un pose, l’autre vérifie.</li><li>Intersection : 3 balises avant, 2 après, 1 à 50 m. Barre le mauvais chemin.</li><li>Ailleurs : toujours une balise en vue.</li><li>Barrière horaire : un panneau avec l’heure sur place, un rappel 1 km avant.</li></ol></details>${hour}`},
    poste(){
      const g=P.gates.map((x,i)=>li('',(x.end?'e':'g')+i,`Barrière ${ap(x.x)}${T(x.t)}`,`${chip(x.ci)} ${x.end?'arrivée':nm(x.ci,x.d)+'km '+km(x.d)}`,`dès ${T(x.t1)}`)).join('');
      const h=P.hold.map((h,i)=>{const t=EV.INTER[h.p[0].i].t,w=[...new Set(h.p.flatMap(p=>p.ps.map(x=>x.ci)))].sort((x,y)=>x-y);
        return li('','n'+h.p[0].n,t||'Intersection '+h.p.map(p=>p.n).join(' et '),(t?'n° '+h.p.map(p=>p.n).join(' et ')+' ':'')+w.map(chip).join(' '),h.win.map(([a,b])=>`<span class="w">${T(a)} → ${Math.floor(a/1440)===Math.floor(b/1440)?PLAN.hm(b):T(b)}</span>`).join(''))}).join('');
      return`<div class="hero"><b>${P.hold.length+P.gates.length} postes</b><span>${P.gates.length?`${P.gates.length} barrière${P.gates.length>1?'s':''} et ${P.hold.length} séparations`:'aux séparations les plus délicates'}</span></div>${g}${h}<p class="nb">Ajoute les traversées de route : elles ne sont pas dans un GPX.</p>${P.gates.length?'':'<button class="lk" data-edit="1">Ajouter les barrières horaires</button>'}`},
    retire(){
      return`<div class="hero"><b>Derrière le serre-file</b><span>sur la carte, vert : à retirer, rouge : à laisser</span></div>
${P.steps.map((s,i)=>li(`r${s.ci}:${Math.round(s.a)}-${Math.round(s.b)}`,'s'+i,`${chip(s.ci)} ${s.end?'Arrivée':nm(s.ci,s.b).slice(0,-2)||'Barrière km '+km(s.b)}`,`${km(s.len)} km à retirer${s.end?'':', barrière fermée'}`,(s.est?'≈ ':'')+T(s.t))).join('')}
${P.steps.some(s=>s.est)?'<p class="nb">≈ heure calculée, à valider par l’organisation.</p><button class="lk" data-edit="1">Voir les barrières horaires</button>':hour}`},
    heure(){return`${P.missing?'<div class="hero"><b>Horaires</b><span>donne l’heure de départ de chaque course</span></div>':'<div class="hero"><b>Horaires</b><span>le plan suit chaque changement</span></div>'}
${EV.cs.some(c=>c.h&&(!c.f||c.fe))?`<button class="lk" data-fill="1">Calculer les barrières manquantes</button><p class="sm">Au rythme de base du parcours, ou ${fr(BASE)} km/h. En pointillé : heures calculées, à valider.</p>`:''}
${EV.cs.map((c,i)=>`<div class="hc" data-i="${i}" style="--c:${c.c}"><h4>${esc(c.n)}</h4>${horaires(EV,c)}</div>`).join('')}<button class="main dark" data-edit="0">Voir le plan</button>`}
  };
  const draw=()=>{calc();if(P.missing)edit=true;$('p-tabs').hidden=edit;
    [...$('p-tabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===tab));body.innerHTML=V[edit?'heure':tab]()};
  const see=k=>{const i=+k.slice(1);box.hidden=true;
    if(k[0]==='n')return ctx.go(i);if(k[0]==='g'||k[0]==='e')return ctx.at(P.gates[i].ci,P.gates[i].d);
    if(k[0]==='j'){const j=P.jobs[i];return ctx.high([...j.s,...j.bits].map(s=>[s.ci,s.a,s.b,'#12233f']),'À baliser')}
    const s=P.steps[i];ctx.high([...s.keep.map(o=>[s.ci,o.a,o.b,'#d1002c']),...s.off.map(o=>[s.ci,o.a,o.b,'#00915a'])],'<i style="background:#00915a"></i>retirer <i style="background:#d1002c"></i>laisser')};
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset;
    if(b.id==='p-shut')return box.hidden=true;
    if(x.v){tab=x.v;draw();box.scrollTop=0}
    else if(x.edit){edit=x.edit==='1';draw();box.scrollTop=0;if(P.missing&&x.edit==='0')toast('Il manque une heure de départ')}
    else if(x.t){EV.teams=Math.max(1,Math.min(8,(EV.teams||2)+ +x.t));ctx.save();draw()}
    else if(x.k){fait[x.k]=!fait[x.k];b.setAttribute('aria-pressed',fait[x.k]);try{localStorage.setItem(FK,JSON.stringify(fait))}catch{}}
    else if(x.see)see(x.see);
    else if(x.fill){const n=fillB(EV);ctx.save();draw();toast(n?`${n} barrière${n>1?'s':''} ajoutée${n>1?'s':''}`:'Toutes les barrières sont déjà là')}
    else if(x.hx){hx(C(+b.closest('[data-i]').dataset.i),x.hx);ctx.save();draw()}};
  box.onchange=e=>{const h=e.target.dataset.h;if(h){e.target.classList.remove('ca');setH(C(+e.target.closest('[data-i]').dataset.i),h,e.target.value);ctx.save()}};
  $('plan-open').onclick=()=>{ctx.high();edit=false;draw();box.hidden=false;box.scrollTop=0};
  self.__plan=()=>P;
}
