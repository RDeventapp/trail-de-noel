// Écran « Balisage » : conseils, équipes, postes et retrait, à partir de PLAN. ctx = {high, go, save}
function baliser(EV,ctx){
  const box=$('plan'),body=$('p-body'),DAY=['dim.','lun.','mar.','mer.','jeu.','ven.','sam.'];
  const FK='fait:'+(EV.id||'cassis');let fait={};try{fait=JSON.parse(localStorage.getItem(FK))||{}}catch{}
  let tab='pose',P=null;
  const C=i=>EV.cs[i],km=m=>fr((m/1000).toFixed(1)),chip=i=>`<em class="ch" style="--c:${C(i).c}">${C(i).lab}</em>`;
  const multi=()=>EV.cs.some(c=>c.j);
  const T=t=>{const d=Math.floor(Math.round(t)/1440);if(!d&&!multi())return PLAN.hm(t);
    const w=EV.date?DAY[new Date(new Date(EV.date+'T12:00').getTime()+d*864e5).getDay()]:d<0?'veille':'jour '+(d+1);return w+' '+PLAN.hm(t)};
  const D=m=>{m=Math.max(5,Math.round(m/5)*5);return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'')};
  const calc=()=>P=PLAN.build({cs:EV.cs.map(c=>({d:c.d,p:c.p,len:c.len,h:c.t,j:c.j,f:c.f,b:c.b})),NET:EV.NET,INTER:EV.INTER,teams:EV.teams||2,date:EV.date});
  const tick=(k,t)=>`<button class="tc" data-k="${k}" aria-pressed="${!!fait[k]}"><i></i>${t}</button>`;
  const see=k=>`<button class="lk" data-see="${k}">Voir sur la carte</button>`;
  const count=ks=>{const n=ks.filter(k=>fait[k]).length;return n?`<p class="pg">${n} sur ${ks.length}</p>`:''};
  const kp=j=>'p'+j.s.map(s=>C(s.ci).d+Math.round(s.a/100)+'-'+Math.round(s.b/100)).join('_'),ks=s=>'r'+C(s.ci).d;
  const V={
    pose(){
      const av=m=>m>540?Math.ceil(m/480)+' jours avant':'la veille',eve=P.jobs.filter(j=>j.eve),n=EV.teams||2,go=Math.min(...P.jobs.filter(j=>!j.eve).map(j=>j.go));
      const tip=!eve.length?`Tout peut être posé le matin même. Première équipe en route à <b>${T(go)}</b> au plus tard.`
        :`À ${n} équipe${n>1?'s':''}, commence <b>${av(Math.max(...eve.map(j=>j.dur)))}</b>.${P.best>n?` À ${P.best} équipes, tout tient le matin même.`:''}`;
      const nt=P.night.map(x=>x.k?`${chip(x.ci)} après le km ${km(x.k)}`:chip(x.ci)).join(', ');
      return`<p class="tip">${tip}</p>
<div class="st"><span>Équipes de 2</span><button data-t="-1" aria-label="Une équipe de moins" ${n<2?'disabled':''}>−</button><b>${n}</b><button data-t="1" aria-label="Une équipe de plus" ${n>7?'disabled':''}>+</button></div>
${P.jobs.map((j,i)=>`<section class="jb"><h4>Équipe ${j.n}<span>${j.eve?av(j.dur):'départ '+T(j.go)+' max'}</span></h4>
${j.s.map(s=>`<p class="rw">${chip(s.ci)} km ${km(s.a)} → ${km(s.b)}</p>`).join('')}
<p class="sb">${km(j.len)} km, environ ${D(j.dur)}${j.bits.length?`, dont ${j.bits.length} petit${j.bits.length>1?'s bouts':' bout'} d’autres parcours à faire au passage`:''}</p>
<div class="ac">${see('j'+i)}${tick(kp(j),'Posé')}</div></section>`).join('')}
<h4>La méthode</h4><ol><li>Avance dans le sens de la course : l’un pose, l’autre vérifie sur la carte.</li><li>À chaque intersection : 3 balises avant, 2 juste après, 1 de confirmation à 50 m.</li><li>Barre le mauvais chemin.</li><li>Entre deux intersections, garde toujours une balise en vue.</li>${eve.length?'<li>Le matin, refais un tour des points tenus par un bénévole : c’est là qu’une balise arrachée coûte le plus.</li>':''}</ol>
<h4>À prévoir</h4><dl><div><dt>Balises</dt><dd>${P.kit.day+P.kit.night}</dd></div>${P.kit.night?`<div><dt>dont réfléchissantes</dt><dd>${P.kit.night}</dd></div>`:''}<div><dt>Panneaux séparation</dt><dd>${P.kit.sep}</dd></div></dl>
${nt?`<p class="sb">Passages de nuit : ${nt}. Coucher du soleil à ${PLAN.hm(P.S.dn)}.</p>`:''}`},
    poste(){
      if(!P.hold.length)return'<p class="tip">Aucun point où deux courses se séparent en même temps. Le fléchage suffit.</p>';
      return`<p class="tip"><b>${P.hold.length} postes</b> où des courses se séparent en même temps, du plus au moins délicat. Ailleurs, le fléchage suffit.</p>
${P.hold.map(h=>{const a=h.p[0],tw=h.p.some(p=>p.twice),who=[...new Set(h.p.flatMap(p=>p.ps.map(x=>x.ci)))].sort((x,y)=>x-y),t=EV.INTER[a.i].t;
        return`<section class="jb"><h4>${h.p.length>1?'N° '+h.p.map(p=>p.n).join(' et '):'N° '+a.n}<span>${T(h.t1)} → ${T(h.tn)}</span></h4>${t?`<p class="rw">${t}</p>`:''}
<p class="sb">${who.map(chip).join(' ')} ${tw?'Une course y repasse dans une autre direction.':''}</p><div class="ac">${h.p.map(p=>`<button class="lk" data-go="${p.n}">${h.p.length>1?'Voir le '+p.n:'Voir sur la carte'}</button>`).join('')}</div></section>`}).join('')}
<p class="sb">Les traversées de route ne sont pas dans un GPX : ajoute-les à cette liste.</p>`},
    retire(){
      const est=P.sweep.some(s=>s.est);
      return`<p class="tip">On retire <b>derrière le serre-file</b>, jamais à l’heure seule. Chaque portion part avec la dernière course qui y passe.</p>
${P.sweep.map((s,i)=>{const L=s.off.filter(o=>o.b-o.a>=400),B=s.off.filter(o=>o.b-o.a<400),row=o=>`<p class="rw">km ${km(o.a)} → ${km(o.b)}<span>${T(o.t0)} → ${T(o.t1)}</span></p>`;
        const kl=s.keep.filter(k=>k.who.some(w=>w!==s.ci)),w=[...new Set(kl.flatMap(k=>k.who))].filter(x=>x!==s.ci),un=kl.length?Math.max(...kl.map(k=>k.until)):0,own=s.keep.some(k=>k.who.includes(s.ci));
        return`<section class="jb"><h4><span class="nm">${chip(s.ci)} ${esc(C(s.ci).n)}</span><span>fini ${s.est?'vers ':''}${T(s.end)}</span></h4>
${L.map(row).join('')}${B.length?`<details><summary>${L.length?'+ ':''}${B.length} petit${B.length>1?'s bouts':' bout'} (${km(B.reduce((a,o)=>a+o.b-o.a,0))} km)</summary>${B.map(row).join('')}</details>`:''}${s.off.length?'':'<p class="rw">Rien à retirer</p>'}
${w.length?`<p class="sb kp">Laisse le reste : ${w.map(chip).join(' ')} y passe${w.length>1?'nt':''} encore, jusqu’à ${T(un)}.</p>`:own?'<p class="sb">Aux endroits où la course passe deux fois, retire au second passage.</p>':''}
<div class="ac">${see('s'+i)}${s.off.length?tick(ks(s),'Retiré'):''}</div></section>`}).join('')}
${est?'<p class="sb">Heures estimées quand il n’y a pas de barrière à l’arrivée. <button class="lk" data-v="heure">Ajouter les barrières</button></p>':''}`},
    heure(miss){
      return`${miss?'<p class="tip">Donne l’heure de <b>départ</b> de chaque course pour créer le plan.</p>':'<p class="tip">Le plan se recalcule à chaque changement.</p>'}
${EV.cs.map((c,i)=>`<section class="jb" data-i="${i}"><h4><span class="nm">${chip(i)} ${esc(c.n)}</span></h4><div class="two"><label>Départ<input type="time" data-f="t" value="${c.t||''}"></label><label>Barrière arrivée<input type="time" data-f="f" value="${c.f||''}"></label></div>
${(c.b||[]).map((b,k)=>`<div class="br"><label>Barrière au km<input inputmode="decimal" data-b="${k}" data-x="0" value="${b[0]?fr(b[0]):''}"></label><label>Heure<input type="time" data-b="${k}" data-x="1" value="${b[1]||''}"></label><button class="ib" data-del="${k}" aria-label="Retirer cette barrière">✕</button></div>`).join('')}
<div class="ac"><button class="lk" data-add="1">+ Barrière sur le parcours</button><label class="dj">Jour<select data-f="j">${[0,1,2].map(j=>`<option value="${j}" ${j===(c.j||0)?'selected':''}>${EV.date?new Date(new Date(EV.date+'T12:00').getTime()+j*864e5).toLocaleDateString('fr-FR',{weekday:'short',day:'numeric'}):j+1}</option>`).join('')}</select></label></div></section>`).join('')}`}
  };
  const draw=()=>{calc();const miss=!!P.missing;if(miss)tab='heure';
    [...$('p-tabs').children].forEach(b=>{b.setAttribute('aria-pressed',b.dataset.v===tab);b.disabled=miss&&b.dataset.v!=='heure'});
    body.innerHTML=V[tab](miss)};
  const sets=k=>{const i=+k.slice(1);
    if(k[0]==='j'){const j=P.jobs[i];return[[...j.s,...j.bits].map(s=>[s.ci,s.a,s.b,'#12233f']),`Équipe ${j.n} : à baliser`]}
    const s=P.sweep[i];return[[...s.keep.map(o=>[s.ci,o.a,o.b,'#d1002c']),...s.off.map(o=>[s.ci,o.a,o.b,'#00915a'])],`<i style="background:#00915a"></i>à retirer <i style="background:#d1002c"></i>à laisser`]};
  box.onclick=e=>{const b=e.target.closest('button');if(!b)return;const x=b.dataset;
    if(b.id==='p-shut')return box.hidden=true;
    if(x.v){tab=x.v;draw();box.scrollTop=0}
    else if(x.t){EV.teams=Math.max(1,Math.min(8,(EV.teams||2)+ +x.t));ctx.save();draw()}
    else if(x.k){fait[x.k]=!fait[x.k];b.setAttribute('aria-pressed',fait[x.k]);try{localStorage.setItem(FK,JSON.stringify(fait))}catch{}}
    else if(x.see){box.hidden=true;ctx.high(...sets(x.see))}
    else if(x.go){box.hidden=true;ctx.go(+x.go)}
    else if(x.add||x.del){const c=EV.cs[b.closest('[data-i]').dataset.i];c.b??=[];x.add?c.b.push([null,'']):c.b.splice(+x.del,1);ctx.save();draw()}};
  box.onchange=e=>{const x=e.target.dataset,s=e.target.closest('[data-i]');if(!s)return;const c=EV.cs[s.dataset.i],v=e.target.value;
    if(x.f)c[x.f]=x.f==='j'?+v:v;
    else if(x.b)c.b[+x.b][+x.x]=+x.x?v:(n=>n>0&&n*1000<c.len?n:null)(parseFloat(v.replace(',','.')));
    ctx.save();calc();[...$('p-tabs').children].forEach(b=>b.disabled=!!P.missing&&b.dataset.v!=='heure')};
  $('plan-open').onclick=()=>{ctx.high();if(tab==='heure')tab='pose';draw();box.hidden=false;box.scrollTop=0};
  self.__plan=()=>P;
}
