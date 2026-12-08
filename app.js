(() => {
  'use strict';
  const STORE_KEY = 'egw_consultoria_pwa_v1';
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const todayISO = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  };
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `egw-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const defaultData = () => ({ clients: [], appointments: [], jobs: [], updatedAt: new Date().toISOString() });
  let data = loadData();
  let notified = new Set();

  function loadData() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultData();
      const parsed = JSON.parse(raw);
      return { clients: Array.isArray(parsed.clients) ? parsed.clients : [], appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [], jobs: Array.isArray(parsed.jobs) ? parsed.jobs : [], updatedAt: parsed.updatedAt || new Date().toISOString() };
    } catch (e) { return defaultData(); }
  }
  function persist() {
    data.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); renderAll(); return true; }
    catch (e) { toast('No se pudieron guardar los datos. Exportá una copia y liberá espacio.', true); return false; }
  }
  function fmtDate(iso, options = {day:'2-digit',month:'short',year:'numeric'}) {
    if (!iso) return '—';
    const d = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(d.getTime())) return iso;
    return new Intl.DateTimeFormat('es-PY', options).format(d);
  }
  function fmtLongDate(iso) { return fmtDate(iso, {weekday:'long',day:'numeric',month:'long'}); }
  function clientName(id) { return data.clients.find(x => x.id === id)?.name || 'Cliente eliminado'; }
  function statusLabel(value) { return ({pending:'Pendiente',completed:'Realizada',cancelled:'Cancelada','in-progress':'En curso'})[value] || value || 'Pendiente'; }
  function initials(name='') { return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase() || 'CL'; }
  function toast(message, error = false) {
    const region = $('#toast-region'); const item = document.createElement('div');
    item.className = `toast${error ? ' error' : ''}`; item.textContent = message; region.append(item);
    setTimeout(() => item.remove(), 3200);
  }
  function showView(view) {
    $$('.view').forEach(el => el.classList.toggle('active', el.id === `view-${view}`));
    $$('.nav-link[data-view]').forEach(el => el.classList.toggle('active', el.dataset.view === view));
    const titles = {dashboard:'Inicio',appointments:'Citas',clients:'Clientes',jobs:'Trabajos',settings:'Datos y respaldo'};
    $('#page-title').textContent = titles[view] || 'Inicio';
    $('#sidebar').classList.remove('open'); $('#mobile-overlay').classList.remove('show');
    renderAll(); window.scrollTo({top:0,behavior:'smooth'});
  }
  function empty(title, detail) { return `<div class="empty-state"><strong>${esc(title)}</strong>${esc(detail)}</div>`; }
  function dateTime(appointment) { return new Date(`${appointment.date}T${appointment.time || '00:00'}:00`); }
  function appointmentOrder(a,b) { return dateTime(a)-dateTime(b); }

  function renderDashboard() {
    const today = todayISO();
    const activeAppointments = data.appointments.filter(a => a.status !== 'cancelled');
    const todays = activeAppointments.filter(a => a.date === today).sort(appointmentOrder);
    const upcoming = activeAppointments.filter(a => a.status === 'pending' && dateTime(a) >= new Date()).sort(appointmentOrder);
    $('#stat-today').textContent = todays.length;
    $('#stat-today-note').textContent = todays.length ? `${todays.length} cita${todays.length===1?'':'s'} agendada${todays.length===1?'':'s'}` : 'Sin citas para hoy';
    $('#stat-upcoming').textContent = upcoming.length;
    $('#stat-clients').textContent = data.clients.length;
    $('#stat-jobs').textContent = data.jobs.filter(j=>j.status==='in-progress').length;
    $('#nav-appointments').textContent = activeAppointments.length;
    $('#today-label').textContent = fmtDate(today,{day:'numeric',month:'long',year:'numeric'});
    $('#hero-date').textContent = fmtDate(today,{day:'numeric',month:'short'});
    const list = [...activeAppointments].sort(appointmentOrder).filter(a=>dateTime(a) >= new Date(new Date().setHours(0,0,0,0))).slice(0,5);
    $('#dashboard-appointments').innerHTML = list.length ? list.map(a => `<div class="appointment-row"><div class="time-box">${esc(a.time || '—')}</div><div class="row-main"><strong>${esc(a.title)}</strong><small>${esc(clientName(a.clientId))}${a.location ? ` · ${esc(a.location)}` : ''}</small></div><div class="row-date">${a.date===today?'Hoy':esc(fmtDate(a.date,{day:'2-digit',month:'short'}))}</div></div>`).join('') : empty('Todavía no hay citas','Agendá la primera visita para organizar tu semana.');
    const recent = [...data.jobs].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).slice(0,4);
    $('#dashboard-jobs').innerHTML = recent.length ? recent.map(j=>`<div class="job-row"><div class="quick-icon ${j.status==='completed'?'green':'amber'}">▤</div><div class="row-main"><strong>${esc(j.title)}</strong><small>${esc(clientName(j.clientId))} · ${esc(fmtDate(j.date,{day:'2-digit',month:'short',year:'numeric'}))}</small></div><span class="badge ${esc(j.status)}">${esc(statusLabel(j.status))}</span></div>`).join('') : empty('Aún no hay trabajos registrados','Los trabajos aparecerán aquí cuando los agregues.');
  }
  function renderAppointments() {
    const q = $('#appointment-search').value.trim().toLowerCase();
    const filter = $('#appointment-filter').value;
    let rows = [...data.appointments].sort(appointmentOrder).filter(a=>{
      const match = `${a.title} ${clientName(a.clientId)} ${a.location||''}`.toLowerCase().includes(q);
      const state = filter==='all' || (filter==='upcoming'&&a.status==='pending') || a.status===filter;
      return match&&state;
    });
    const host = $('#appointments-list');
    if (!rows.length) { host.innerHTML = empty('No hay citas para mostrar', q ? 'Probá con otro término de búsqueda.' : 'Usá “Agendar cita” para agregar una.'); return; }
    host.innerHTML = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Fecha y hora</th><th>Cliente</th><th>Motivo / servicio</th><th>Ubicación</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>${rows.map(a=>`<tr><td class="primary-cell">${esc(fmtDate(a.date,{day:'2-digit',month:'short',year:'numeric'}))}<br><span class="secondary-cell">${esc(a.time||'')} · ${esc(a.duration||60)} min</span></td><td>${esc(clientName(a.clientId))}</td><td class="primary-cell">${esc(a.title)}</td><td class="secondary-cell">${esc(a.location||'—')}</td><td><span class="badge ${esc(a.status||'pending')}">${esc(statusLabel(a.status))}</span></td><td><div class="actions-cell"><button class="mini-button" data-edit-appointment="${esc(a.id)}">Editar</button><button class="mini-button danger" data-delete-appointment="${esc(a.id)}">Eliminar</button></div></td></tr>`).join('')}</tbody></table></div>`;
  }
  function renderClients() {
    const q = $('#client-search').value.trim().toLowerCase();
    const rows = [...data.clients].sort((a,b)=>a.name.localeCompare(b.name,'es')).filter(c=>`${c.name} ${c.phone||''} ${c.location||''}`.toLowerCase().includes(q));
    $('#client-count').textContent = `${rows.length} cliente${rows.length===1?'':'s'}`;
    $('#clients-list').innerHTML = rows.length ? rows.map(c=>{
      const appts=data.appointments.filter(a=>a.clientId===c.id).length, jobs=data.jobs.filter(j=>j.clientId===c.id).length;
      return `<article class="client-card"><div class="client-card-top"><div class="client-avatar">${esc(initials(c.name))}</div><div><h3>${esc(c.name)}</h3><small>${esc(c.phone||'Sin teléfono')}</small></div></div>${c.location?`<p class="client-detail">⌖ ${esc(c.location)}</p>`:''}${c.notes?`<p class="client-detail">${esc(c.notes)}</p>`:''}<div class="client-card-footer"><small>${appts} cita${appts===1?'':'s'} · ${jobs} trabajo${jobs===1?'':'s'}</small><div class="actions-cell"><button class="mini-button" data-edit-client="${esc(c.id)}">Editar</button><button class="mini-button danger" data-delete-client="${esc(c.id)}">Eliminar</button></div></div></article>`;
    }).join('') : empty(q?'Sin coincidencias':'Todavía no hay clientes',q?'Probá con otro nombre o teléfono.':'Agregá un cliente para asociarlo a citas y trabajos.');
    fillClientSelects();
  }
  function renderJobs() {
    const q=$('#job-search').value.trim().toLowerCase(), filter=$('#job-filter').value;
    const rows=[...data.jobs].sort((a,b)=>(b.date||'').localeCompare(a.date||'')).filter(j=>`${j.title} ${clientName(j.clientId)} ${j.supplies||''}`.toLowerCase().includes(q)&&(filter==='all'||j.status===filter));
    $('#jobs-list').innerHTML=rows.length?rows.map(j=>`<article class="job-card"><div class="job-card-top"><div class="quick-icon ${j.status==='completed'?'green':'amber'}">▤</div><div class="row-main"><h3>${esc(j.title)}</h3><small>${esc(clientName(j.clientId))}</small></div></div><p>${esc(j.notes||'Sin observaciones registradas.')}</p>${j.supplies?`<div class="job-supplies"><strong>Insumos:</strong> ${esc(j.supplies)}</div>`:''}<div class="job-meta"><span>${esc(fmtDate(j.date,{day:'2-digit',month:'short',year:'numeric'}))}</span><span class="badge ${esc(j.status)}">${esc(statusLabel(j.status))}</span></div><div class="client-card-footer"><span></span><div class="actions-cell"><button class="mini-button" data-edit-job="${esc(j.id)}">Editar</button><button class="mini-button danger" data-delete-job="${esc(j.id)}">Eliminar</button></div></div></article>`).join(''):empty('No hay trabajos para mostrar',q?'Probá con otro término de búsqueda.':'Registrá el primer trabajo para crear el historial.');
    fillClientSelects();
  }
  function fillClientSelects() {
    const opts = `<option value="">Seleccioná un cliente</option>${[...data.clients].sort((a,b)=>a.name.localeCompare(b.name,'es')).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}`;
    ['#appointment-client','#job-client'].forEach(sel=>{const el=$(sel);const val=el.value;el.innerHTML=opts;if(data.clients.some(c=>c.id===val))el.value=val;});
  }
  function renderAll(){ renderDashboard(); renderAppointments(); renderClients(); renderJobs(); updateConnection(); }
  function updateConnection(){ $('#connection-label').textContent = navigator.onLine ? 'Guardado en este dispositivo' : 'Sin conexión · cambios guardados'; }

  function openDialog(id, form, title, record=null) {
    const dialog=$(id), f=$(form); f.reset(); f.elements.id.value=record?.id||'';
    if (record) for (const [k,v] of Object.entries(record)) if(f.elements[k]) f.elements[k].value = v ?? '';
    if (id==='#appointment-dialog') {
      $('#appointment-modal-title').textContent=record?'Editar cita':'Nueva cita';
      $('#appointment-error').textContent='';
      if(!record){ f.elements.date.value=todayISO();f.elements.time.value='09:00';f.elements.duration.value='60';f.elements.status.value='pending'; }
      fillClientSelects();
      if (!data.clients.length) { toast('Primero registrá un cliente para poder agendar una cita.',true); showView('clients'); return; }
    } else if (id==='#client-dialog') { $('#client-modal-title').textContent=record?'Editar cliente':'Nuevo cliente'; }
    else { $('#job-modal-title').textContent=record?'Editar trabajo':'Registrar trabajo'; if(!record){f.elements.date.value=todayISO();f.elements.status.value='in-progress';} fillClientSelects(); if(!data.clients.length){toast('Primero registrá un cliente para asociar el trabajo.',true);showView('clients');return;} }
    dialog.showModal();
  }
  function closeDialogFrom(target) { const dialog=target.closest('dialog'); if(dialog)dialog.close(); }
  function overlaps(candidate, ignoreId='') {
    const start=new Date(`${candidate.date}T${candidate.time}:00`).getTime();
    const end=start+Number(candidate.duration||60)*60000;
    return data.appointments.find(a=>a.id!==ignoreId && a.date===candidate.date && a.status!=='cancelled' && (()=>{const s=dateTime(a).getTime(),e=s+Number(a.duration||60)*60000;return start<e&&s<end;})());
  }
  function handleAppointmentSubmit(e) {
    e.preventDefault(); const f=e.currentTarget, fd=new FormData(f); const id=fd.get('id')||uid();
    const record={id,clientId:fd.get('clientId'),title:fd.get('title').trim(),location:fd.get('location').trim(),date:fd.get('date'),time:fd.get('time'),duration:Number(fd.get('duration')||60),status:fd.get('status')||'pending',notes:fd.get('notes').trim(),updatedAt:new Date().toISOString()};
    const collision=overlaps(record,fd.get('id'));
    if(collision){$('#appointment-error').textContent=`Ese horario se cruza con “${collision.title}” (${collision.time}). Elegí otro horario.`;return;}
    const idx=data.appointments.findIndex(x=>x.id===id); if(idx>=0)data.appointments[idx]=record;else data.appointments.push(record);
    if(persist()){ $('#appointment-dialog').close();toast(idx>=0?'Cita actualizada.':'Cita guardada.'); }
  }
  function handleClientSubmit(e) {
    e.preventDefault();const f=e.currentTarget,fd=new FormData(f),id=fd.get('id')||uid();
    const record={id,name:fd.get('name').trim(),phone:fd.get('phone').trim(),location:fd.get('location').trim(),notes:fd.get('notes').trim(),updatedAt:new Date().toISOString()};
    const idx=data.clients.findIndex(x=>x.id===id);if(idx>=0)data.clients[idx]=record;else data.clients.push(record);
    if(persist()){ $('#client-dialog').close();toast(idx>=0?'Cliente actualizado.':'Cliente guardado.'); }
  }
  function handleJobSubmit(e) {
    e.preventDefault();const f=e.currentTarget,fd=new FormData(f),id=fd.get('id')||uid();
    const record={id,clientId:fd.get('clientId'),title:fd.get('title').trim(),date:fd.get('date'),status:fd.get('status')||'in-progress',supplies:fd.get('supplies').trim(),notes:fd.get('notes').trim(),updatedAt:new Date().toISOString()};
    const idx=data.jobs.findIndex(x=>x.id===id);if(idx>=0)data.jobs[idx]=record;else data.jobs.push(record);
    if(persist()){ $('#job-dialog').close();toast(idx>=0?'Trabajo actualizado.':'Trabajo guardado.'); }
  }
  function exportData(){
    const blob=new Blob([JSON.stringify({...data,exportedAt:new Date().toISOString(),app:'EGW Consultoría PWA'},null,2)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`egw-respaldo-${todayISO()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Respaldo descargado.');
  }
  async function importData(file){
    if(!file)return;
    try{const parsed=JSON.parse(await file.text());if(!Array.isArray(parsed.clients)||!Array.isArray(parsed.appointments)||!Array.isArray(parsed.jobs))throw new Error('Formato no reconocido');
      if(!confirm('Esto reemplazará los datos actuales de este dispositivo. ¿Querés continuar?'))return;
      data={clients:parsed.clients,appointments:parsed.appointments,jobs:parsed.jobs,updatedAt:new Date().toISOString()};if(persist())toast('Respaldo restaurado.');
    }catch(e){toast('No se pudo leer el archivo. Elegí un respaldo JSON de esta aplicación.',true);}finally{$('#import-file').value='';}
  }
  async function requestNotifications(){
    if(!('Notification' in window)){toast('Este navegador no permite notificaciones.',true);return;}
    const permission=await Notification.requestPermission();
    $('#notification-state').textContent=permission==='granted'?'Avisos activados mientras la aplicación esté abierta.':permission==='denied'?'Permiso denegado. Podés cambiarlo desde el navegador.':'Permiso pendiente.';
    if(permission==='granted')toast('Avisos habilitados mientras la aplicación esté abierta.');
  }
  function checkReminders(){
    if(!('Notification' in window)||Notification.permission!=='granted')return;
    const now=Date.now();
    data.appointments.filter(a=>a.status==='pending').forEach(a=>{
      const due=dateTime(a).getTime()-15*60000;
      if(due<=now&&due>now-60000&&!notified.has(a.id)){
        notified.add(a.id);new Notification('Cita en 15 minutos',{body:`${a.title} · ${clientName(a.clientId)}`,icon:'icon.svg'});
      }
    });
  }
  function bindEvents(){
    $$('.nav-link[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
    $$('[data-go]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.go)));
    $('#menu-toggle').addEventListener('click',()=>{$('#sidebar').classList.toggle('open');$('#mobile-overlay').classList.toggle('show');});
    $('#mobile-overlay').addEventListener('click',()=>{$('#sidebar').classList.remove('open');$('#mobile-overlay').classList.remove('show');});
    $('#top-new-appointment').addEventListener('click',()=>openDialog('#appointment-dialog','#appointment-form'));
    $('#new-appointment').addEventListener('click',()=>openDialog('#appointment-dialog','#appointment-form'));
    $('#quick-appointment').addEventListener('click',()=>openDialog('#appointment-dialog','#appointment-form'));
    $('#new-client').addEventListener('click',()=>openDialog('#client-dialog','#client-form'));
    $('#quick-client').addEventListener('click',()=>openDialog('#client-dialog','#client-form'));
    $('#new-job').addEventListener('click',()=>openDialog('#job-dialog','#job-form'));
    $('#quick-job').addEventListener('click',()=>openDialog('#job-dialog','#job-form'));
    $$('.close-modal').forEach(b=>b.addEventListener('click',()=>closeDialogFrom(b)));
    ['#appointment-form','#client-form','#job-form'].forEach(sel=>$(sel).addEventListener('submit',sel==='#appointment-form'?handleAppointmentSubmit:sel==='#client-form'?handleClientSubmit:handleJobSubmit));
    $('#appointment-search').addEventListener('input',renderAppointments);$('#appointment-filter').addEventListener('change',renderAppointments);
    $('#client-search').addEventListener('input',renderClients);$('#job-search').addEventListener('input',renderJobs);$('#job-filter').addEventListener('change',renderJobs);
    $('#appointments-list').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-appointment]');const del=e.target.closest('[data-delete-appointment]');if(edit){const a=data.appointments.find(x=>x.id===edit.dataset.editAppointment);if(a)openDialog('#appointment-dialog','#appointment-form',null,a);}if(del&&confirm('¿Eliminar esta cita?')){data.appointments=data.appointments.filter(x=>x.id!==del.dataset.deleteAppointment);persist();toast('Cita eliminada.');}});
    $('#clients-list').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-client]');const del=e.target.closest('[data-delete-client]');if(edit){const c=data.clients.find(x=>x.id===edit.dataset.editClient);if(c)openDialog('#client-dialog','#client-form',null,c);}if(del){const id=del.dataset.deleteClient;const linked=data.appointments.some(a=>a.clientId===id)||data.jobs.some(j=>j.clientId===id);if(linked){toast('No se puede eliminar: el cliente tiene citas o trabajos asociados.',true);return;}if(confirm('¿Eliminar este cliente?')){data.clients=data.clients.filter(x=>x.id!==id);persist();toast('Cliente eliminado.');}}});
    $('#jobs-list').addEventListener('click',e=>{const edit=e.target.closest('[data-edit-job]');const del=e.target.closest('[data-delete-job]');if(edit){const j=data.jobs.find(x=>x.id===edit.dataset.editJob);if(j)openDialog('#job-dialog','#job-form',null,j);}if(del&&confirm('¿Eliminar este registro de trabajo?')){data.jobs=data.jobs.filter(x=>x.id!==del.dataset.deleteJob);persist();toast('Trabajo eliminado.');}});
    $('#export-data').addEventListener('click',exportData);$('#import-file').addEventListener('change',e=>importData(e.target.files[0]));$('#enable-notifications').addEventListener('click',requestNotifications);
    window.addEventListener('online',updateConnection);window.addEventListener('offline',updateConnection);
  }
  $('#today-label').textContent=fmtDate(todayISO(),{day:'numeric',month:'long',year:'numeric'});
  $('#hero-date').textContent=fmtDate(todayISO(),{day:'numeric',month:'short'});
  bindEvents();renderAll();setInterval(checkReminders,30000);
  if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')) navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
