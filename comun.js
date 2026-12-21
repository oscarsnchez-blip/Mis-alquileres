/* Gestión Alquiler Mininos - comun.js
   Funciones comunes de Inicio, Pisos, Contratos, Cobros e Hipotecas.
   Extraídas del antiguo bloque de Rentabilidad (eliminado en v266) sin cambiar su comportamiento. */
'use strict';
(() => {
  const money = n => typeof euro === 'function' ? euro(n) : new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(Number(n)||0);
  const safe = s => typeof esc === 'function' ? esc(s) : String(s ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const getProp = id => typeof prop === 'function' ? prop(id) : db.properties.find(p=>p.id===id);
  const viewer = () => typeof isViewer === 'function' && isViewer();
  /* Fiscalidad retirada: su contenido vive como gastos en Rentabilidad. */
  const baseStyle=document.createElement('style');
  baseStyle.textContent=`
    #fiscal,nav [data-tab="fiscal"]{display:none!important}
    .drag-handle{position:absolute;right:8px;top:8px;width:32px;height:32px;border-radius:10px;background:#edf3f7;color:#607789;display:grid;place-items:center;font-size:19px;font-weight:800;cursor:grab;touch-action:none;z-index:2;user-select:none}.drag-handle:active{cursor:grabbing}.reorder-card{position:relative;padding-right:48px!important}.reorder-card.dragging{opacity:.55;transform:scale(.985)}
    /* Tick de Cobros un poco más a la derecha, sin alterar la tarjeta */
    #paymentList .modern-actions{transform:translateX(14px)!important}
    /* KPI de Inicio compactos */
    #metrics{gap:7px!important}
    #metrics .card{padding:9px 10px!important;margin-bottom:0!important;border-radius:14px!important}
    #metrics .metric b{font-size:14px!important;line-height:1.15!important;margin-top:2px!important}
    #metrics .muted{font-size:10px!important;line-height:1.15!important}
  `;
  document.head.appendChild(baseStyle);
  document.querySelector('nav [data-tab="fiscal"]')?.remove();
  if(typeof TAB_ORDER!=='undefined'){const i=TAB_ORDER.indexOf('fiscal');if(i>=0)TAB_ORDER.splice(i,1)}
  if(document.querySelector('section.on')?.id==='fiscal')activateTab('home');
  /* Conserva los gastos fiscales antiguos incorporándolos una sola vez a Rentabilidad. */
  db.profitExpenses=Array.isArray(db.profitExpenses)?db.profitExpenses:[];
  db.expenses.forEach(x=>{if(!db.profitExpenses.some(p=>p.legacyFiscalId===x.id))db.profitExpenses.push({id:uid(),legacyFiscalId:x.id,propertyId:x.propertyId,category:x.category||'Otro',concept:x.description||x.category||'Gasto fiscal',amount:Number(x.amount)||0,frequency:'once',date:x.date,start:x.date,end:x.expiry||x.date,alert:false,active:true,deductible:true,notes:x.receipt||''})});
  db.profitExpenses.filter(x=>x.legacyFiscalId).forEach(x=>x.alert=false);
  /* Orden manual por arrastre de Pisos, Contratos e Hipotecas. */
  function moveRecord(kind,id,beforeId){const a=db[kind];if(!Array.isArray(a))return;const from=a.findIndex(x=>String(x.id)===String(id));if(from<0)return;const [item]=a.splice(from,1);let to=beforeId?a.findIndex(x=>String(x.id)===String(beforeId)):a.length;if(to<0)to=a.length;a.splice(to,0,item);localStorage.setItem(KEY,JSON.stringify(db));localStorage.setItem('mininos-local-updated',new Date().toISOString());scheduleAutoUpload()}
  function decorateOrder(containerId,kind,idFromCard){const box=E(containerId);if(!box)return;[...box.children].filter(c=>c.classList.contains('card')&&!c.classList.contains('empty')).forEach(card=>{const id=idFromCard(card);if(!id)return;card.dataset.orderId=id;card.dataset.orderKind=kind;card.classList.add('reorder-card');if(!card.querySelector('.drag-handle')){const h=document.createElement('span');h.className='drag-handle';h.textContent='↕';h.title='Mantén pulsado y arrastra para ordenar';h.onpointerdown=e=>startReorder(e,card,box);h.onclick=e=>{e.preventDefault();e.stopPropagation()};card.appendChild(h)}})}
  let dragState=null;
  function startReorder(e,card,box){
    if(viewer()||dragState)return;e.preventDefault();e.stopPropagation();
    const rect=card.getBoundingClientRect(),placeholder=document.createElement('div');
    placeholder.className='reorder-placeholder';placeholder.style.height=rect.height+'px';
    card.after(placeholder);
    const original={parent:box,next:placeholder,style:card.getAttribute('style')||''};
    card.classList.add('reorder-floating');
    Object.assign(card.style,{position:'fixed',zIndex:'12000',width:rect.width+'px',height:rect.height+'px',left:rect.left+'px',top:rect.top+'px',margin:'0',pointerEvents:'none'});
    document.body.appendChild(card);
    dragState={card,box,placeholder,offsetY:e.clientY-rect.top,original};
    e.currentTarget.setPointerCapture?.(e.pointerId);document.body.classList.add('reordering-cards');
    document.addEventListener('pointermove',reorderMove,{passive:false});
    document.addEventListener('pointerup',reorderEnd,{once:true});document.addEventListener('pointercancel',reorderEnd,{once:true});
  }
  function reorderMove(e){
    if(!dragState)return;e.preventDefault();
    const {card,box,placeholder,offsetY}=dragState,boxRect=box.getBoundingClientRect();
    card.style.top=Math.max(8,Math.min(innerHeight-card.offsetHeight-8,e.clientY-offsetY))+'px';card.style.left=boxRect.left+'px';
    const cards=[...box.children].filter(x=>x.classList.contains('reorder-card'));
    const target=cards.find(x=>e.clientY<x.getBoundingClientRect().top+x.getBoundingClientRect().height/2);
    target?box.insertBefore(placeholder,target):box.appendChild(placeholder);
    const edge=70;if(e.clientY<edge)scrollBy({top:-12,behavior:'auto'});else if(e.clientY>innerHeight-edge)scrollBy({top:12,behavior:'auto'});
  }
  function reorderEnd(){
    if(!dragState)return;
    const {card,box,placeholder,original}=dragState,next=placeholder.nextElementSibling?.dataset.orderId||'';
    box.insertBefore(card,placeholder);placeholder.remove();card.classList.remove('reorder-floating');
    if(original.style)card.setAttribute('style',original.style);else card.removeAttribute('style');
    document.body.classList.remove('reordering-cards');dragState=null;document.removeEventListener('pointermove',reorderMove);
    moveRecord(card.dataset.orderKind,card.dataset.orderId,next);renderAll();
  }
  const idFrom=(name,rx)=>card=>((card.getAttribute('onclick')||'').match(rx)||[])[1]||'';
  function decorateAllOrders(){
    decorateOrder('propertyList','properties',idFrom('property',/showProperty\('([^']+)'\)/));
    decorateOrder('contractList','contracts',idFrom('contract',/showContract\('([^']+)'\)/));
    decorateOrder('mortgageList','mortgages',idFrom('mortgage',/showMortgage\('([^']+)'\)/));
  }
  /* La tabla de Hipotecas pendientes de Inicio respeta el orden manual. */
  function syncMortgageBriefOrder(){
    const body=E('mortgageBrief')?.querySelector('tbody');
    if(!body)return;
    const rows=[...body.rows],total=rows.find(tr=>tr.cells[0]?.tagName==='TH');
    const dataRows=rows.filter(tr=>tr.cells.length>=2&&tr.cells[0]?.tagName==='TD');
    const used=new Set();
    db.mortgages.forEach(m=>{
      const property=String(prop(m.propertyId)?.name||'').trim(),bank=String(m.bank||'').trim();
      const tr=dataRows.find(row=>!used.has(row)&&row.cells[0]?.textContent.trim()===property&&row.cells[1]?.textContent.trim()===bank);
      if(tr){used.add(tr);body.insertBefore(tr,total||null)}
    });
    if(total)body.appendChild(total);
  }
  /* Diseño moderno de fichas y modales. */
  const modernStyle=document.createElement('style');
  modernStyle.textContent=`
    :root{--ui-line:#e2e9ee;--ui-soft:#f5f8fa;--ui-ink:#13283a;--ui-blue:#0f6f8c}
    .detail-hint{display:none!important}
    #propertyList .card,#contractList .card,#paymentList .card,#mortgageList .card{padding:10px 46px 10px 11px!important;margin-bottom:8px!important;border:1px solid var(--ui-line)!important;border-radius:15px!important;box-shadow:0 4px 14px #17324d0c!important;background:#fff!important;position:relative}
    .modern-line{display:grid;grid-template-columns:36px minmax(0,1fr) auto auto;align-items:center;gap:9px;min-height:38px}
    .modern-icon{width:36px;height:36px;border-radius:11px;display:grid;place-items:center;color:var(--ui-blue);background:linear-gradient(135deg,#e3f3f7,#edf0ff)}
    .modern-icon svg{width:19px;height:19px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
    .modern-copy{min-width:0}.modern-title{font-size:14px;font-weight:800;color:var(--ui-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.modern-meta{font-size:11px;color:var(--mut);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .modern-tags{display:flex;gap:4px;flex-wrap:wrap;margin-top:4px}.modern-tag{font-size:9px;font-weight:800;line-height:1;border-radius:99px;padding:4px 6px;background:#edf3f7;color:#466173}.modern-tag.ok{background:#e7f8ef;color:#087a49}.modern-tag.warn{background:#fff1d8;color:#9b5700}.modern-tag.bad{background:#ffebe9;color:#b42318}
    .modern-value{text-align:right;font-size:13px;font-weight:800;white-space:nowrap;color:var(--ui-ink)}.modern-value small{display:block;font-size:9px;font-weight:600;color:var(--mut);margin-top:2px}
    .modern-actions{display:flex;align-items:center;gap:3px;margin:0!important;padding:0!important;border:0!important}.modern-actions .icon-btn{width:28px!important;height:28px!important;border-radius:9px!important;margin:0!important;padding:0!important;font-size:15px!important;box-shadow:none!important}
    .modern-check{width:22px!important;height:22px!important;margin:0!important;accent-color:var(--ok)}
    .drag-handle{top:50%!important;right:8px!important;transform:translateY(-50%)!important;width:27px!important;height:30px!important;border-radius:8px!important;background:transparent!important;color:#8a9aa7!important;font-size:0!important}.drag-handle:after{content:'⠿';font-size:17px}.reorder-card{padding-right:46px!important}
    #detailModal{padding:0!important;border-radius:21px!important;overflow:hidden!important;background:#fff!important}#detailModal .detail-title{padding:14px 16px 12px;background:linear-gradient(135deg,#eff8fa,#f1f3ff);border-bottom:1px solid var(--ui-line)}#detailModal .detail-title .bubble{width:38px;height:38px;border-radius:12px;font-size:19px}#detailModal #detailTitle{font-size:17px!important}#detailModal #detailSubtitle{font-size:10px!important;margin-top:2px}#detailModal #detailBody{padding:11px 14px 3px}#detailModal .detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:7px!important;margin:0!important}#detailModal .detail-cell{padding:8px 9px!important;border-radius:10px!important;background:#f7f9fb!important;border-color:#e5ebef!important}#detailModal .detail-cell span{font-size:10px!important;margin-bottom:2px!important}#detailModal .detail-cell b{font-size:12px!important}#detailModal .detail-wide{grid-column:1/-1!important}#detailModal #detailActions{padding:10px 14px 13px;margin:0;border-top:1px solid var(--ui-line);background:#fff;position:sticky;bottom:0}#detailModal #detailActions button{padding:8px 10px;border-radius:9px}#detailModal #detailActions .icon-btn{width:34px;height:34px;padding:0}
    #alerts .alert{padding:9px 11px!important;margin-bottom:6px!important;font-size:12px!important}#alerts .alert .muted{display:none!important}
    @media(max-width:520px){.modern-line{grid-template-columns:33px minmax(0,1fr) auto auto;gap:6px}.modern-icon{width:33px;height:33px}.modern-value{font-size:11px}.modern-actions{gap:1px}.modern-actions .icon-btn{width:26px!important;height:26px!important;font-size:14px!important}#detailModal .detail-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
  `;document.head.appendChild(modernStyle);
  const modernIcons={property:'<svg viewBox="0 0 24 24"><path d="M3 11.5 12 4l9 7.5M5.5 10.5V20h13v-9.5"/></svg>',contract:'<svg viewBox="0 0 24 24"><path d="M6 3h9l3 3v18H6zM15 3v4h4M9 11h6M9 15h6"/></svg>',payment:'<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h3"/></svg>',mortgage:'<svg viewBox="0 0 24 24"><path d="M3 10 12 4l9 6M5 10v9M9 10v9M15 10v9M19 10v9M3 20h18"/></svg>',expense:'<svg viewBox="0 0 24 24"><path d="M6 3h12v18H6zM9 7h6M9 11h6M9 15h3"/></svg>',income:'<svg viewBox="0 0 24 24"><path d="M4 17 10 11l4 4 6-8M15 7h5v5"/></svg>'};
  const tag=(text,kind='')=>`<span class="modern-tag ${kind}">${safe(text)}</span>`;
  const actions=(edit,remove,extra='')=>viewer()?'':`<div class="modern-actions">${extra}${remove?ownerIcon('⌫','Eliminar',remove,'danger'):''}</div>`;
  const card=(onclick,icon,title,meta,value,sub,tags,acts)=>`<div class="card click-card" onclick="${onclick}"><div class="modern-line"><div class="modern-icon">${modernIcons[icon]}</div><div class="modern-copy"><div class="modern-title">${safe(title)}</div><div class="modern-meta">${meta}</div>${tags?`<div class="modern-tags">${tags}</div>`:''}</div><div class="modern-value">${value}<small>${safe(sub||'')}</small></div>${acts||'<div></div>'}</div></div>`;
  function modernProperties(){E('propertyList').innerHTML=db.properties.length?db.properties.map(x=>card(`showProperty('${x.id}')`,'property',x.name,safe(x.address),money(x.value),'Valor actual','',actions(`openProperty('${x.id}')`,`del('properties','${x.id}')`))).join(''):'<div class="card empty">Añade tu primer piso</div>'}
  /* v269: Contratos filtrables por vivienda y estado. Los finalizados se ocultan por defecto,
     pero se conservan y siguen contando en Rentabilidad y Cobros de su periodo. */
  function contractState(x){const t=today();return x.start&&x.start>t?'future':x.end&&x.end<t?'ended':'active'}
  function refreshContractFilters(){const sel=E('contractPropertyFilter');if(!sel)return;const old=sel.value;sel.innerHTML='<option value="all">Todas</option>'+opts(pOpts());if([...sel.options].some(o=>o.value===old))sel.value=old}
  function modernContracts(){refreshContractFilters();const p=E('contractPropertyFilter')?.value||'all',s=E('contractStatusFilter')?.value||'current',byProperty=db.contracts.filter(x=>p==='all'||x.propertyId===p),list=byProperty.filter(x=>{const st=contractState(x);return s==='all'||(s==='ended'?st==='ended':st!=='ended')}),hiddenEnded=s==='current'?byProperty.filter(x=>contractState(x)==='ended').length:0,totals=E('contractFilterTotals');if(totals)totals.innerHTML=db.contracts.length?`Mostrando <b>${list.length}</b> de ${db.contracts.length} contratos${hiddenEnded?` · ${hiddenEnded} finalizado${hiddenEnded===1?'':'s'} oculto${hiddenEnded===1?'':'s'}`:''}`:'';E('contractList').innerHTML=list.length?list.map(x=>{const st=contractState(x),state=st==='future'?tag('Próximo','warn'):st==='ended'?tag('Finalizado'):tag('Activo','ok');return card(`showContract('${x.id}')`,'contract',getProp(x.propertyId)?.name||'Contrato',`${safe(x.tenant)} · ${fmt(x.start)} a ${fmt(x.end)}`,money(x.rent)+'/mes','',state,actions(`openContract('${x.id}')`,`del('contracts','${x.id}')`))}).join(''):db.contracts.length?'<div class="card empty">No hay contratos con estos filtros</div>':'<div class="card empty">No hay contratos</div>';if(typeof applyDeviceMode==='function')applyDeviceMode()}
  function modernPayments(){refreshPaymentFilters();const p=E('paymentPropertyFilter').value,m=E('paymentMonthFilter').value,active=db.contracts.filter(c=>(p==='all'||c.propertyId===p)&&(!c.start||c.start.slice(0,7)<=m)&&(!c.end||c.end.slice(0,7)>=m)),received=active.reduce((a,c)=>a+(db.payments.find(x=>x.contractId===c.id&&x.month===m)?.amount||0),0),expected=active.reduce((a,c)=>{const x=db.payments.find(v=>v.contractId===c.id&&v.month===m);return a+(x&&x.status!=='parcial'&&x.status!=='pendiente'?(Number(x.amount)||0):(+c.rent||0))},0);E('paymentFilterTotals').innerHTML=`Cobrado: <b>${money(received)}</b> · Pendiente: <b>${money(Math.max(0,expected-received))}</b>`;E('paymentList').innerHTML=active.length?active.map(c=>{const x=db.payments.find(v=>v.contractId===c.id&&v.month===m),paid=!!x,onclick=paid?`showPayment('${x.id}')`:(viewer()?'':`openPaymentFor('${c.id}','${m}')`);return `<div class="card ${onclick?'click-card':''}" ${onclick?`onclick="${onclick}"`:''}><div class="modern-line"><div class="modern-icon">${modernIcons.payment}</div><div class="modern-copy"><div class="modern-title">${safe(getProp(c.propertyId)?.name||'')}</div><div class="modern-meta">${safe(c.tenant)}${c.rentBank?' · '+safe(c.rentBank):''}</div><div class="modern-tags">${tag(paid?'Cobrado':'Pendiente',paid?'ok':'warn')}${paid?tag(fmt(x.date)):tag('Día '+(c.dueDay||''))}</div></div><div class="modern-value">${money(paid?x.amount:c.rent)}<small>${paid?safe(x.method||'Transferencia'):'Importe esperado'}</small></div><div class="payment-actions-v169"><span class="payment-buttons-v169">${paid?`<button class="icon-btn primary payment-pdf-v169" title="Comprobante PDF" onclick="event.stopPropagation();receipt(db.payments.find(v=>v.id==='${x.id}'))">▧</button>`:''}${paid&&!viewer()?ownerIcon('⌫','Eliminar',`toggleMonthlyPayment('${c.id}','${m}')`,'danger'):''}${!paid&&!viewer()?ownerIcon('✎','Registrar importe cobrado',`openPaymentFor('${c.id}','${m}')`):''}</span><span class="payment-check-slot-v169"><input class="modern-check" type="checkbox" ${paid?'checked':''} onclick="event.stopPropagation()" onchange="toggleMonthlyPayment('${c.id}','${m}')"></span></div></div></div>`}).join(''):'<div class="card empty">No hay contratos activos con estos filtros</div>';if(typeof applyDeviceMode==='function')applyDeviceMode()}
  function modernMortgages(){E('mortgageList').innerHTML=db.mortgages.length?db.mortgages.map(x=>{const r=currentLoanRow(x),future=futureMortgagePayment(x),extra=`<button class="icon-btn primary" title="Ver amortización" onclick="event.stopPropagation();showAmort('${x.id}')">▤</button>`;return `<div class="card click-card mortgage-card-v155" onclick="showMortgage('${x.id}')"><div class="modern-line mortgage-line-v155"><div class="modern-icon">${modernIcons.mortgage}</div><div class="modern-copy"><div class="modern-title">${safe(getProp(x.propertyId)?.name||'Hipoteca')}</div><div class="modern-meta">${safe(x.bank)} · ${safe(mortgageRateLabel(x))}</div><div class="modern-tags">${tag(remainingText(x))}</div></div><div class="mortgage-numbers-v155"><strong>${money(balanceAt(x))}</strong><small><span>Actual ${money(r.payment)}</span><span>Futura ${money(future)}</span></small></div>${actions(`openMortgage('${x.id}')`,`del('mortgages','${x.id}')`,extra)}</div></div>`}).join(''):'<div class="card empty">No hay hipotecas</div>'}
  renderProperties=modernProperties;renderContracts=modernContracts;renderPayments=modernPayments;renderMortgages=modernMortgages;
  E('paymentPropertyFilter').onchange=modernPayments;E('paymentMonthFilter').onchange=modernPayments;
  /* v269: registrar un cobro pendiente indicando el importe realmente cobrado (por ejemplo, medio mes). */
  function openPaymentFor(contractId,month){if(viewer())return;const c=con(contractId);if(!c)return;openPayment('');const set=(id,v)=>{const el=E(id);if(el)el.value=v};set('fContract',contractId);set('fMonth',month);set('fAmount',Number(c.rent)||'');E('fAmount')?.focus()}
  window.openPaymentFor=openPaymentFor;
  const contractFilterChange=()=>{modernContracts();decorateAllOrders()};
  if(E('contractPropertyFilter'))E('contractPropertyFilter').onchange=contractFilterChange;if(E('contractStatusFilter'))E('contractStatusFilter').onchange=contractFilterChange;
  /* Capital propio desembolsado en Pisos (lo usa Rentabilidad). */
  const v14OpenPropertyBase=openProperty;
  openProperty=function(id=''){
    v14OpenPropertyBase(id);
    const x=prop(id)||{},purchase=E('fPurchase');
    if(purchase&&!E('fOwnCapital')){
      const label=document.createElement('label');label.textContent='Capital propio desembolsado (€)';
      const input=document.createElement('input');input.id='fOwnCapital';input.type='number';input.min='0';input.step='.01';input.value=Number(x.ownCapital)||0;
      purchase.insertAdjacentElement('afterend',input);input.insertAdjacentElement('beforebegin',label);
    }
    const form=E('form'),submitBase=form.onsubmit;
    form.onsubmit=e=>{
      const own=Number(E('fOwnCapital')?.value)||0;
      submitBase.call(form,e);
      const saved=id?prop(id):db.properties.at(-1);
      if(saved){saved.ownCapital=own;localStorage.setItem(KEY,JSON.stringify(db));localStorage.setItem('mininos-local-updated',new Date().toISOString());scheduleAutoUpload();renderAll()}
    };
  };window.openProperty=openProperty;
  const v14ShowPropertyBase=showProperty;
  showProperty=function(id){v14ShowPropertyBase(id);const x=prop(id),grid=E('detailBody')?.querySelector('.detail-grid');if(x&&grid){const cell=document.createElement('div');cell.className='detail-cell';cell.innerHTML='<span>Capital propio desembolsado</span><b>'+money(Number(x.ownCapital)||0)+'</b>';grid.appendChild(cell)}};window.showProperty=showProperty;
  /* Inicio: avisos de cobro solo para contratos vigentes. */
  function filterPaymentAlerts(){
    const box=E('alerts');if(!box)return;
    const current=monthNow();
    [...box.querySelectorAll('.alert')].forEach(card=>{
      const pm=(card.getAttribute('onclick')||'').match(/openAlert\('payment','([^']+)'/);
      if(pm){const c=con(pm[1]);if(!c||c.start&&c.start.slice(0,7)>current||c.end&&c.end.slice(0,7)<current)card.remove()}
    });
    if(!box.querySelector('.alert'))box.innerHTML='<div class="empty">Sin avisos</div>';
  }
  /* Inicio: KPI del mes calculados y abiertos en la Rentabilidad nueva. */
  function openCurrentMonthProfit(){
    const current=monthNow();
    if(typeof window.r2OpenPeriod==='function')window.r2OpenPeriod(current.slice(0,4),current.slice(5,7));
    else activateTab('profit2');
  }
  function applyHomeKpis(){
    const box=E('metrics');if(!box)return;
    const t=typeof window.r2HomeMonthValues==='function'?window.r2HomeMonthValues():null;
    let cards=[...box.querySelectorAll('.metric')];
    let net=cards.find(c=>/Flujo del mes|Beneficio del mes|Beneficio neto del mes/.test(c.querySelector('.muted')?.textContent||''));
    if(!net){net=document.createElement('div');net.className='card metric';box.appendChild(net)}
    let real=cards.find(c=>/Gastos mensuales|Gastos reales del mes/.test(c.querySelector('.muted')?.textContent||''));
    if(!real){real=document.createElement('div');real.className='card metric';box.appendChild(real)}
    const netValue=t?t.net:0,realValue=t?t.real:0;
    net.innerHTML=`<span class="muted">Beneficio neto del mes</span><b class="${netValue>=0?'positive':'negative'}">${money(netValue)}</b>`;
    real.innerHTML=`<span class="muted">Gastos reales del mes</span><b class="negative">${money(realValue)}</b>`;
    [net,real].forEach(c=>{c.style.cursor='pointer';c.onclick=openCurrentMonthProfit;c.title='Abrir Rentabilidad en el mes actual'});
  }
  const homeBase=renderHome;
  renderHome=function(){const r=homeBase.apply(this,arguments);filterPaymentAlerts();syncMortgageBriefOrder();applyHomeKpis();return r};
  window.renderHome=renderHome;
  const allBase=renderAll;
  renderAll=function(){const r=allBase.apply(this,arguments);decorateAllOrders();syncMortgageBriefOrder();setTimeout(applyDeviceMode,0);return r};
  window.renderAll=renderAll;
  renderAll();
})();
