'use strict';
const $ = id => document.getElementById(id);
const config = window.PORTAL_CONFIG || {};
const apiBase = (config.supabaseUrl || '').replace(/\/$/, '');
const demoMode = !apiBase;
let report = null, selected = 'all', timer, requestId = 0;
const demo = { control:'DEMO20260001', name:'ESTUDIANTE DE EJEMPLO', career:'Bachillerato tecnológico · Datos ficticios', group:'3A', shift:'vespertino', cycle:'EJEMPLO · 2026', subjects:[
{name:'Pensamiento Matemático III',grades:['8','9',null],attendance:['28','19',null]},
{name:'Conciencia Histórica I',grades:['9','10',null],attendance:['21','15',null]},
{name:'Inglés III',grades:['7','8',null],attendance:['20','16',null]},
{name:'Formación Socioemocional',grades:['AC','AC',null],attendance:['7','5',null]},
{name:'Asignatura de ejemplo',grades:['5',null,null],attendance:['0',null,null]}]};
document.querySelectorAll('[data-school]').forEach(el=>el.textContent=config.school||'CBTis 64');
$('demo-note').hidden=!demoMode;
function element(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function render(){
  if(!report)return;
  const periods=selected==='all'?[0,1,2]:[Number(selected)];
  document.querySelectorAll('[data-period]').forEach(b=>{const active=b.dataset.period===selected;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
  const table=$('grades-table');table.replaceChildren();
  const caption=element('caption','Resultados por asignatura. Asistencias en cantidades registradas.');caption.hidden=true;table.append(caption);
  const head=element('thead'),r1=element('tr'),r2=element('tr'),subject=element('th','Asignatura');subject.rowSpan=2;subject.scope='col';r1.append(subject);
  periods.forEach(p=>{const th=element('th',`Periodo ${p+1}`);th.colSpan=2;th.scope='colgroup';r1.append(th);['Calificación','Asistencias'].forEach(t=>{const h=element('th',t);h.scope='col';r2.append(h);});});head.append(r1,r2);table.append(head);
  const body=element('tbody');const numbers=[];
  report.subjects.forEach(s=>{const row=element('tr');const name=element('th',s.name);name.scope='row';row.append(name);periods.forEach(p=>{const raw=s.grades[p],g=element('td'),grade=element('span',raw??'—','grade');if(raw===null||raw==='')grade.classList.add('missing');else if(raw==='NAC'||(Number.isFinite(Number(raw))&&Number(raw)<6))grade.classList.add('fail');if(raw!==null&&raw!==''&&Number.isFinite(Number(raw)))numbers.push(Number(raw));g.append(grade);row.append(g,element('td',s.attendance[p]??'—',s.attendance[p]===null?'missing':''));});body.append(row);});table.append(body);
  $('subject-count').textContent=report.subjects.length;
  $('average').textContent=numbers.length?(numbers.reduce((a,b)=>a+b,0)/numbers.length).toFixed(1):'Sin registro';
  $('average-label').textContent=selected==='all'?'Promedio numérico de periodos capturados':`Promedio numérico del periodo ${Number(selected)+1}`;
  $('report-status-note').textContent='Calificaciones y asistencias por periodo.';
  $('table-caption').textContent=periods.every(p=>report.subjects.every(s=>s.grades[p]===null&&s.attendance[p]===null))?'Este periodo todavía no tiene registros.':'Los valores vacíos aparecen con un guion.';
}
function showReport(data,isDemo=false){
  report=data;selected='all';$('student-name').textContent=data.name;$('student-career').textContent=data.career;$('student-control').textContent=data.control;$('student-group').textContent=`${data.group} · ${data.shift}`;$('student-cycle').textContent=data.cycle;
  $('demo-banner').hidden=!isDemo;$('login-view').hidden=true;$('report-view').hidden=false;$('password').value='';$('control').value='';$('printed-at').textContent='Consulta realizada: '+new Date().toLocaleString('es-MX',{timeZone:'America/Hermosillo'});render();window.scrollTo(0,0);
  clearTimeout(timer);timer=setTimeout(()=>logout('La consulta se cerró después de 10 minutos. Ingresa nuevamente.'),600000);$('student-name').tabIndex=-1;$('student-name').focus();
}
function logout(message=''){
  ++requestId;clearTimeout(timer);report=null;$('grades-table').replaceChildren();['student-name','student-career','student-control','student-group','student-cycle','printed-at','subject-count','average','report-status-note'].forEach(id=>$(id).textContent='');$('report-view').hidden=true;$('login-view').hidden=false;$('login-form').reset();$('password').type='password';$('show-password').textContent='Mostrar';$('show-password').setAttribute('aria-pressed','false');$('error').textContent=message;$('error').hidden=!message;$('control').focus();
}
$('show-password').onclick=()=>{const visible=$('password').type==='password';$('password').type=visible?'text':'password';$('show-password').textContent=visible?'Ocultar':'Mostrar';$('show-password').setAttribute('aria-pressed',String(visible));};
$('demo-button').onclick=()=>showReport(structuredClone(demo),true);
$('logout').onclick=()=>logout();$('print').onclick=()=>window.print();
document.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{selected=b.dataset.period;render();});
$('login-form').onsubmit=async event=>{
  event.preventDefault();$('error').hidden=true;
  if(demoMode){$('error').textContent='Esta versión aún no está conectada a la base del plantel. Usa “Explorar un ejemplo”.';$('error').hidden=false;return;}
  const id=++requestId;const button=$('submit');button.disabled=true;button.textContent='Consultando…';
  try{
    const url=new URL(apiBase);if(url.protocol!=='https:'&&url.hostname!=='localhost')throw new Error('El servicio debe usar HTTPS.');
    const response=await fetch(apiBase+'/functions/v1/consulta-calificaciones',{method:'POST',headers:{'Content-Type':'application/json','apikey':config.supabaseAnonKey,'Authorization':'Bearer '+config.supabaseAnonKey},body:JSON.stringify({control:$('control').value.trim(),password:$('password').value.trim().toUpperCase()}),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(20000)});
    const data=await response.json();if(id!==requestId)return;if(!response.ok)throw new Error(data.error||'No fue posible consultar.');
    if(!data.name||!Array.isArray(data.subjects))throw new Error('El servicio devolvió un reporte inválido.');showReport(data);
  }catch(error){if(id!==requestId)return;$('error').textContent=error.name==='TypeError'||error.name==='TimeoutError'?'No fue posible conectar con el servicio. Intenta más tarde.':error.message;$('error').hidden=false;}
  finally{button.disabled=false;button.textContent='Consultar calificaciones';}
};
window.addEventListener('pagehide',()=>{if(report)logout();});
