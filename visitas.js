/* Gestión Alquiler Mininos - visitas.js
   v270: cuadrante de visitas (v271: fichas compactas y confirmación propia al eliminar) de candidatos para alquilar un piso.
   Datos en db.visits: {id, propertyId, date, time, name, phone, people, salaries, moveIn, notes, attended}. */
'use strict';
(() => {
  const STEP_MIN=30, DEFAULT_TIME='18:00';
  const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const viewer=()=>typeof isViewer==='function'&&isViewer();
  const privacy=()=>localStorage.getItem('mininos-privacy-mode')==='1';
  const list=()=>{db.visits=Array.isArray(db.visits)?db.visits:[];return db.visits};
  const pad=n=>String(n).padStart(2,'0');
  const nowTime=()=>{const d=new Date();return pad(d.getHours())+':'+pad(d.getMinutes())};
  const addMinutes=(t,m)=>{const [h,mi]=String(t||DEFAULT_TIME).split(':').map(Number),x=Math.min(23*60+59,(h||0)*60+(mi||0)+m);return pad(Math.floor(x/60))+':'+pad(x%60)};
  const sortKey=v=>`${v.date||''} ${v.time||''}`;
  const PALETTE=[['#e3f1fb','#0f5f8c'],['#efe7fb','#5b34a3'],['#e5f6ec','#16774a'],['#fff0dd','#9a5a00']];
  const propColor=id=>{const i=Math.max(0,(db.properties||[]).findIndex(p=>p.id===id));return PALETTE[i%PALETTE.length]};
  const propName=id=>(db.properties||[]).find(p=>p.id===id)?.name||'Piso';
  let lastUsed={propertyId:'',date:''};

  const style=document.createElement('style');
  style.textContent=`
    #visits .visit-filters{padding:8px 9px!important;margin-bottom:8px!important}
    #visits .visit-filters .grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important}
    #visits .visit-filters label{margin:0 0 3px!important;font-size:10px!important;font-weight:800!important}
    #visits .visit-filters .r2-copy-select-button.app-select{height:32px!important;min-height:32px!important;padding:5px 22px 5px 8px!important;font-size:11px!important;border-radius:8px!important}
    #visits .visit-filters .r2-copy-select-button.app-select:after{right:7px}
    #visitSummary{display:flex;flex-wrap:wrap;gap:4px;margin-top:7px}#visitSummary:empty{display:none}
    .visit-day{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:12px 2px 6px;font-size:13px;font-weight:850;color:var(--ui-ink,#13283a);text-transform:capitalize}
    .visit-day small{font-size:10px;font-weight:700;color:var(--mut);text-transform:none}
    .visit-day.today{color:#0f6f8c}
    #visitList .visit-card{display:grid;grid-template-columns:46px minmax(0,1fr) auto;gap:7px;align-items:center;padding:5px 7px 5px 6px!important;margin-bottom:5px!important;border:1px solid var(--ui-line,#e2e9ee)!important;border-left:4px solid var(--visit-ink)!important;border-radius:12px!important;box-shadow:0 3px 10px #17324d0a!important;background:#fff!important;min-height:0!important}
    #visitList .visit-card.done{background:#f7fcf9!important}
    #visitList .visit-card.missed{opacity:.7}
    .visit-time{min-width:0;text-align:center;font-size:13px;font-weight:850;color:var(--visit-ink);line-height:1.05}
    .visit-time small{display:block;margin-top:2px;font-size:7.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .visit-main{min-width:0}
    .visit-name{font-size:12px;font-weight:800;line-height:1.2;color:var(--ui-ink,#13283a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .visit-facts{margin-top:1px;font-size:9.5px;font-weight:650;line-height:1.25;color:#3d5668;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .visit-notes{margin-top:1px;font-size:9px;line-height:1.25;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .visit-tags{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px}.visit-tags .modern-tag{font-size:8px;padding:2px 5px}
    .visit-side{display:grid;grid-template-columns:24px 24px;gap:3px;align-items:center;justify-items:center}
    .visit-check{grid-column:1/-1;display:flex;align-items:center;gap:4px;margin:0!important;font-size:8.5px;font-weight:800;color:var(--mut);cursor:pointer}
    .visit-check input{width:20px!important;height:20px!important;margin:0!important;accent-color:#16774a}
    .visit-side .icon-btn{width:24px!important;height:22px!important;min-width:24px!important;min-height:22px!important;border-radius:7px!important;padding:0!important;margin:0!important;font-size:11px!important;box-shadow:none!important}
    .visit-side>a.icon-btn{grid-column:1;grid-row:2}.visit-side>.icon-btn.danger{grid-column:2;grid-row:2}
    .visit-side a.icon-btn{display:grid;place-items:center;text-decoration:none;background:#e9f5f8;color:#0f6f8c}
    .visit-day{margin:10px 2px 5px!important;font-size:12px!important}
    #visitDeleteConfirm{border:0!important;border-radius:16px!important;padding:0!important;box-shadow:0 24px 70px #102a4355!important}
    #visitDeleteConfirm::backdrop{background:#102a4388!important}
    #visits .visit-empty{text-align:center}
    dialog#modal.visit-form .actions{flex-wrap:wrap}
    dialog#modal.visit-form #visitSaveNext{order:-1;margin-right:auto}
    dialog#modal.visit-form #fields textarea{height:58px!important;min-height:58px!important;resize:vertical}
  `;
  document.head.appendChild(style);

  /* ---------- Formulario rápido ---------- */
  function suggestTime(date,propertyId,exceptId){
    const same=list().filter(v=>v.date===date&&v.id!==exceptId&&(!propertyId||v.propertyId===propertyId)).map(v=>v.time).filter(Boolean).sort();
    return same.length?addMinutes(same.at(-1),STEP_MIN):DEFAULT_TIME;
  }
  function field(label,id,type,val,extra=''){return `<label for="${id}">${label}</label><input id="${id}" type="${type}" value="${safe(val)}" ${extra}>`}
  function openVisit(id='',preset={}){
    if(viewer())return;
    if(!(db.properties||[]).length)return alert('Primero añade un piso.');
    const x=list().find(v=>v.id===id)||{},filterProp=E('visitPropertyFilter')?.value;
    const propertyId=x.propertyId||preset.propertyId||(filterProp&&filterProp!=='all'?filterProp:'')||lastUsed.propertyId||db.properties[0].id;
    const date=x.date||preset.date||lastUsed.date||today();
    const time=x.time||preset.time||suggestTime(date,propertyId);
    const html=`<label for="vProperty">Piso</label><select id="vProperty">${db.properties.map(p=>`<option value="${safe(p.id)}" ${p.id===propertyId?'selected':''}>${safe(p.name)}</option>`).join('')}</select>`
      +field('Día','vDate','date',date,'required')
      +field('Hora','vTime','time',time,'required step="300"')
      +field('Nombre','vName','text',x.name||'','required autocomplete="off" placeholder="Nombre y apellidos"')
      +field('Teléfono','vPhone','tel',x.phone||'','inputmode="tel" autocomplete="off"')
      +field('Personas','vPeople','number',x.people||'','min="1" max="20" inputmode="numeric" placeholder="Nº"')
      +field('Sueldos (€/mes)','vSalaries','text',x.salaries||'','autocomplete="off" placeholder="1500 + 1200"')
      +field('Entrada posible','vMoveIn','text',x.moveIn||'','autocomplete="off" placeholder="1 de enero, inmediata…"')
      +`<label for="vNotes">Observaciones</label><textarea id="vNotes" placeholder="Trabajo, mascotas, avalista…">${safe(x.notes||'')}</textarea>`
      +`<label for="vAttended">Ha venido</label><input id="vAttended" type="checkbox" class="modern-check" ${x.attended?'checked':''}>`;
    const collect=()=>({id:x.id||uid(),propertyId:E('vProperty').value,date:E('vDate').value,time:E('vTime').value,name:E('vName').value.trim(),phone:E('vPhone').value.trim(),people:E('vPeople').value?Number(E('vPeople').value):'',salaries:E('vSalaries').value.trim(),moveIn:E('vMoveIn').value.trim(),notes:E('vNotes').value.trim(),attended:E('vAttended').checked,created:x.created||new Date().toISOString()});
    const store=v=>{lastUsed={propertyId:v.propertyId,date:v.date};list();upsert('visits',v)};
    modal(id?'Editar visita':'Nueva visita',html,()=>store(collect()));
    const dlg=E('modal');dlg.classList.add('entity-modern-form','visit-form');
    let timeTouched=!!id;
    E('vTime').addEventListener('input',()=>timeTouched=true);
    const resuggest=()=>{if(!timeTouched)E('vTime').value=suggestTime(E('vDate').value,E('vProperty').value)};
    E('vDate').addEventListener('change',resuggest);E('vProperty').addEventListener('change',resuggest);
    if(!id){
      const next=document.createElement('button');next.type='button';next.id='visitSaveNext';next.className='secondary';next.textContent='Guardar y otra';
      next.addEventListener('click',()=>{const f=E('form');if(!f.reportValidity())return;const v=collect();store(v);dlg.close();setTimeout(()=>openVisit('',{propertyId:v.propertyId,date:v.date,time:addMinutes(v.time,STEP_MIN)}),30)});
      dlg.querySelector('.actions')?.prepend(next);
    }
    dlg.addEventListener('close',()=>{E('visitSaveNext')?.remove();dlg.classList.remove('visit-form')},{once:true});
    setTimeout(()=>{if(!id)E('vName')?.focus()},80);
  }
  window.openVisit=openVisit;
  window.toggleVisit=id=>{if(viewer())return;const v=list().find(x=>x.id===id);if(!v)return;v.attended=!v.attended;persist()};
  /* Confirmación propia de la aplicación (mismo diseño que al eliminar un justificante), sin el aviso del navegador. */
  function askDelete(text){
    return new Promise(resolve=>{
      let d=E('visitDeleteConfirm');
      if(!d){d=document.createElement('dialog');d.id='visitDeleteConfirm';d.innerHTML='<div class="receipt-confirm-box"><b>Eliminar visita</b><p></p><div><button type="button" class="secondary receipt-confirm-cancel">Cancelar</button><button type="button" class="danger receipt-confirm-accept">Eliminar</button></div></div>';document.body.appendChild(d)}
      d.querySelector('p').textContent=text;
      const finish=v=>{d.close();resolve(v)};
      d.querySelector('.receipt-confirm-cancel').onclick=()=>finish(false);
      d.querySelector('.receipt-confirm-accept').onclick=()=>finish(true);
      d.oncancel=e=>{e.preventDefault();finish(false)};
      d.showModal();
    });
  }
  window.deleteVisit=async id=>{
    if(viewer())return;const v=list().find(x=>x.id===id);if(!v)return;
    const when=[v.date?new Date(v.date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'short'}):'',v.time].filter(Boolean).join(' a las ');
    if(!await askDelete(`¿Quieres eliminar la visita de ${v.name||'este candidato'}${when?' ('+when+')':''}?`))return;
    db.visits=list().filter(x=>x.id!==id);persist();
  };

  /* ---------- Cuadrante ---------- */
  function refreshFilter(){
    const sel=E('visitPropertyFilter');if(!sel)return;const old=sel.value||'all';
    sel.innerHTML='<option value="all">Todas</option>'+(db.properties||[]).map(p=>`<option value="${safe(p.id)}">${safe(p.name)}</option>`).join('');
    sel.value=[...sel.options].some(o=>o.value===old)?old:'all';
  }
  function dayLabel(d){
    const t=today(),tomorrow=new Date(t+'T12:00:00');tomorrow.setDate(tomorrow.getDate()+1);
    const nice=new Date(d+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'short'});
    return d===t?'Hoy · '+nice:d===tomorrow.toISOString().slice(0,10)?'Mañana · '+nice:nice;
  }
  function renderVisits(){
    const box=E('visitList');if(!box)return;
    refreshFilter();
    const pf=E('visitPropertyFilter')?.value||'all',when=E('visitWhenFilter')?.value||'next',t=today(),nt=nowTime();
    const all=list().slice().sort((a,b)=>sortKey(a).localeCompare(sortKey(b)));
    const byProp=all.filter(v=>pf==='all'||v.propertyId===pf);
    const shown=byProp.filter(v=>when==='all'||(when==='next'?(v.date||'')>=t:(v.date||'')<t));
    if(when==='past')shown.reverse();
    const isPast=v=>(v.date||'')<t||(v.date===t&&(v.time||'')<nt);
    const manyProps=new Set(shown.map(v=>v.propertyId)).size>1||pf==='all'&&(db.properties||[]).length>1&&new Set(all.map(v=>v.propertyId)).size>1;
    const done=shown.filter(v=>v.attended).length,missed=shown.filter(v=>!v.attended&&isPast(v)).length,pending=shown.length-done-missed;
    E('visitSummary').innerHTML=shown.length?`<span class="modern-tag">${shown.length} ${shown.length===1?'visita':'visitas'}</span>${done?`<span class="modern-tag ok">${done} ${done===1?'ha venido':'han venido'}</span>`:''}${missed?`<span class="modern-tag bad">${missed} no ${missed===1?'vino':'vinieron'}</span>`:''}${pending?`<span class="modern-tag warn">${pending} pendiente${pending===1?'':'s'}</span>`:''}`:'';
    if(!shown.length){
      const hint=when==='next'&&byProp.length?' Cambia «Mostrar» a «Todas» para ver las anteriores.':'';
      box.innerHTML=`<div class="card empty visit-empty">${byProp.length?'No hay visitas próximas.'+hint:'Aún no hay visitas. Pulsa «+ Visita» para añadir la primera.'}</div>`;
      if(typeof applyDeviceMode==='function')applyDeviceMode();return;
    }
    const days=[...new Set(shown.map(v=>v.date))];
    box.innerHTML=days.map(d=>{
      const items=shown.filter(v=>v.date===d);
      return `<div class="visit-day ${d===t?'today':''}"><span>${safe(dayLabel(d))}</span><small>${items.length} ${items.length===1?'visita':'visitas'}</small></div>`+items.map(v=>{
        const [bg,ink]=propColor(v.propertyId),past=isPast(v);
        const clash=all.filter(o=>o.id!==v.id&&o.date===v.date&&o.time===v.time&&o.propertyId!==v.propertyId);
        const state=!v.attended&&past?'<span class="modern-tag bad">No vino</span>':'';
        const facts=[v.people?`👥 ${safe(v.people)}`:'',v.salaries?`💶 ${privacy()?'•••':safe(v.salaries)}`:'',v.moveIn?`📅 ${safe(v.moveIn)}`:''].filter(Boolean);
        const tags=[state,clash.length?`<span class="modern-tag warn">⚠ A la vez que ${safe(clash.map(o=>propName(o.propertyId)).join(', '))}</span>`:''].filter(Boolean).join('');
        const owner=!viewer();
        return `<div class="card visit-card ${owner?'click-card':''} ${v.attended?'done':past?'missed':''}" style="--visit-bg:${bg};--visit-ink:${ink}" ${owner?`onclick="openVisit('${v.id}')"`:''}>
          <div class="visit-time">${safe(v.time||'--:--')}${manyProps?`<small>${safe(propName(v.propertyId))}</small>`:''}</div>
          <div class="visit-main"><div class="visit-name">${safe(v.name||'Sin nombre')}</div>${facts.length?`<div class="visit-facts">${facts.join(' · ')}</div>`:''}${v.notes?`<div class="visit-notes">${safe(v.notes)}</div>`:''}${tags?`<div class="visit-tags">${tags}</div>`:''}</div>
          <div class="visit-side"><label class="visit-check" onclick="event.stopPropagation()">Vino<input type="checkbox" ${v.attended?'checked':''} ${owner?'':'disabled'} onchange="toggleVisit('${v.id}')" aria-label="Ha venido"></label>${v.phone?`<a class="icon-btn" href="tel:${safe(v.phone.replace(/[^\d+]/g,''))}" title="Llamar" aria-label="Llamar" onclick="event.stopPropagation()">📞</a>`:''}${owner?ownerIcon('⌫','Eliminar',`deleteVisit('${v.id}')`,'danger'):''}</div>
        </div>`}).join('');
    }).join('');
    if(typeof applyDeviceMode==='function')applyDeviceMode();
  }
  window.renderVisits=renderVisits;

  E('visitAdd')?.addEventListener('click',()=>openVisit());
  E('visitPropertyFilter')?.addEventListener('change',renderVisits);
  E('visitWhenFilter')?.addEventListener('change',renderVisits);
  const base=renderAll;
  renderAll=function(){const r=base.apply(this,arguments);renderVisits();return r};
  window.renderAll=renderAll;
  renderVisits();
})();
