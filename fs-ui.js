import {getFsSession} from './app.js?v=0.8.0';
import {findGreenFS} from './fs-core.js';
import {initFields,getFields,valuesFor,importRegions,setSources,setDisabled} from './fs-fields.js?v=0.8.1';
import {FIELD_LABELS,setFields,syncLayout,defaultLayout,moveField,buildPivot,pivotWorkbook,hasValue} from './fs-pivot.js?v=0.8.1';
import {buildXlsx} from './fs-xlsx.js';
import * as pdfjs from './vendor/pdf.mjs';
const $=id=>document.getElementById(id);
const assets=new URL('./vendor/',location.href).href;
pdfjs.GlobalWorkerOptions.workerSrc=assets+'pdf.worker.mjs';
let files=[],rows=[],layout={rows:[],columns:[],unused:[]},touched=false,crop=null,running=false,stop=false,selected=null,opened=false,evidenceToken=0,model;
const txt=(tag,s)=>{const el=document.createElement(tag);el.textContent=s;return el};
const msg=s=>$('fsStatus').textContent=s;
const valid=hasValue;
const urlList=new Set();
function revokeAll(){for(const u of urlList)URL.revokeObjectURL(u);urlList.clear();}
function setFiles(f,c=null){if(running)return;files=[...f];crop=c;setSources(files);$('fsUseCrop').disabled=!crop;$('fsUseCrop').checked=false;$('fsFileInfo').textContent=files.length?files.length+' PDF seleccionados: '+files.map(x=>x.name).join(', '):'Sin documentos seleccionados.';$('fsRun').disabled=!files.length;msg(rows.length?'Documentos seleccionados. Al iniciar una nueva corrida se reemplazará la tabla.':'Preparado.');}
function reuse(){const s=getFsSession();if(s.busy){msg('Espera a que finalice el trabajo del extractor.');return}if(!s.files.length){msg('No hay PDF cargados en el extractor. Selecciónalos aquí.');return}setFiles(s.files,s.crop);importRegions(s.texts,true);$('fsFiles').value='';}
document.addEventListener('fs:open',()=>{if(!opened||(!files.length&&!rows.length)){opened=true;const s=getFsSession();if(!s.busy&&s.files.length)reuse();}});
$('fsReuse').onclick=reuse;
$('fsFiles').onchange=()=>setFiles($('fsFiles').files);
function lock(v){
 running=v;$('fsView').dataset.running=String(v);
 for(const id of ['fsRun','fsReuse','fsFiles','backExtractor'])$(id).disabled=v;
 $('fsUseCrop').disabled=v||!crop;$('fsCancel').disabled=!v;
 if(!v)$('fsRun').disabled=!files.length;
 $('fsExport').disabled=v||!rows.length;
 setDisabled(v);
}
function makeImage(canvas,rect=null,maxWidth=1200,maxHeight=1000){
 const x=rect?Math.max(0,Math.floor(rect.x)):0,y=rect?Math.max(0,Math.floor(rect.y)):0,w=rect?Math.min(canvas.width-x,Math.ceil(rect.w)):canvas.width,h=rect?Math.min(canvas.height-y,Math.ceil(rect.h)):canvas.height;
 if(w<=0||h<=0)return null;
 const scale=Math.min(1,maxWidth/w,maxHeight/h),out=document.createElement('canvas');out.width=Math.max(1,Math.round(w*scale));out.height=Math.max(1,Math.round(h*scale));const ctx=out.getContext('2d');ctx.drawImage(canvas,x,y,w,h,0,0,out.width,out.height);
 return {canvas:out,ctx,scale};
}
async function urlOf(canvas){const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)return null;const url=URL.createObjectURL(blob);urlList.add(url);return url;}
async function evidence(canvas,hit){
 const full=makeImage(canvas,null,hit?1600:2800,hit?1150:2800);
 if(hit){const s=full.scale;full.ctx.strokeStyle='#00def0';full.ctx.lineWidth=2.5;full.ctx.strokeRect((hit.x-6)*s,(hit.y-6)*s,(hit.w+12)*s,(hit.h+12)*s);}
 const figure=await urlOf(full.canvas);
 const zoom=hit?makeImage(canvas,{x:hit.x-25,y:hit.y-25,w:hit.w+50,h:hit.h+50},500,300):null;
 return {figure,zoom:zoom?await urlOf(zoom.canvas):null};
}
async function showEvidence(r){
 selected=r;const token=++evidenceToken;revokeAll();
 for(const tr of $('fsRows').children)tr.classList.toggle('fs-selected',tr.dataset.id===String(r.id));
 $('fsSelected').textContent=r.file+' · página '+(r.page??'—');
 for(const id of ['fsFigure','fsZoom','fsOpenFigure']){$(id).hidden=true;$(id).removeAttribute(id==='fsOpenFigure'?'href':'src');}
 $('fsCandidateInfo').textContent=r.error||'Cargando figura…';
 if(!r.page||!r.fileRef)return;
 let doc,p,canvas;
 try{
  doc=await pdfjs.getDocument({data:new Uint8Array(await r.fileRef.arrayBuffer()),isEvalSupported:false,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/'}).promise;
  if(token!==evidenceToken)return;
  p=await doc.getPage(r.page);const base=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(3,2800/Math.max(base.width,base.height))});
  canvas=document.createElement('canvas');canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);
  await p.render({canvasContext:canvas.getContext('2d'),viewport:v}).promise;
  if(token!==evidenceToken)return;
  const ev=await evidence(canvas,r.candidates[0]);
  if(token!==evidenceToken){for(const u of [ev.figure,ev.zoom])if(u){URL.revokeObjectURL(u);urlList.delete(u);}return;}
  for(const [id,url] of [['fsFigure',ev.figure],['fsZoom',ev.zoom]]){const im=$(id);im.hidden=!url;if(url)im.src=url;}
  $('fsOpenFigure').hidden=!ev.figure;if(ev.figure)$('fsOpenFigure').href=ev.figure;
  $('fsCandidateInfo').textContent=r.error||(!r.candidates.length?'No se detectó un número verde en recuadro. Puedes introducir el FS manualmente.':r.candidates.length>1?'Candidatos verdes: '+r.candidates.map(c=>c.text).join(', ')+'. Se tomó el menor.':'FS detectado: '+r.candidates[0].text);
 }catch(e){if(token===evidenceToken)$('fsCandidateInfo').textContent='No se pudo abrir la figura: '+e.message;}
 finally{if(p)p.cleanup();if(canvas){canvas.width=0;canvas.height=0;}if(doc)try{await doc.destroy()}catch{}}
}
function statusFor(r){return r.error&&!r.manual?'Error de lectura':r.manual?(valid(r)?'Editado':'Sin FS'):valid(r)?(r.candidates.length>1?'Varios verdes · mínimo':'Detectado'):'Sin detección';}
function refreshCount(){
 const found=rows.filter(valid).length;
 $('fsCounts').textContent=rows.length+' registros · '+found+' con FS · '+(rows.length-found)+' sin FS';
 $('fsEmpty').hidden=rows.length>0;
 $('fsExport').disabled=running||!rows.length;
}
function addRow(r){
 const tr=document.createElement('tr');tr.dataset.id=r.id;
 const source=document.createElement('td'),b=txt('button',r.file+' · pág. '+(r.page??'—'));b.className='fs-source';b.type='button';b.disabled=!r.page;b.onclick=()=>showEvidence(r);source.append(b);tr.append(source);
 const info=txt('span',statusFor(r));info.className=valid(r)?'fs-status-ok':'fs-status-alert';
 const update=()=>{info.textContent=statusFor(r);info.className=valid(r)?'fs-status-ok':'fs-status-alert';refresh();};
 for(const {id:key,name:label} of getFields()){const td=document.createElement('td'),i=document.createElement('input');i.value=r[key]||'';i.dataset.key=key;i.setAttribute('aria-label',label+' página '+r.page);i.onchange=()=>{r[key]=i.value.trim();r.edited[key]=true;update();};td.append(i);tr.append(td);}
 const valueTd=document.createElement('td'),v=document.createElement('input');v.type='text';v.inputMode='decimal';v.className='fs-value';v.value=valid(r)?String(r.value):'';v.placeholder='—';v.setAttribute('aria-label','FS página '+r.page);
 v.onchange=()=>{const s=v.value.trim();const n=/^\d+(?:[.,]\d{1,4})?$/.test(s)?Number(s.replace(',','.')):NaN;r.value=Number.isFinite(n)&&n>=0?n:null;r.manual=true;v.setAttribute('aria-invalid',String(s!==''&&r.value===null));update();};
 valueTd.append(v);tr.append(valueTd);const td=document.createElement('td');td.append(info);tr.append(td);$('fsRows').append(tr);
}
const zoneIds={rows:'fsFieldsRows',columns:'fsFieldsColumns',unused:'fsFieldsUnused'};
const zoneNames={rows:'Filas',columns:'Columnas',unused:'Sin agrupar'};
let dragging=null;
function transfer(field,zone,before=null){touched=true;layout=moveField(layout,field,zone,before);renderFields();refresh();}
function renderFields(){
 for(const [zone,id] of Object.entries(zoneIds)){
  const list=$(id);list.replaceChildren();
  if(!layout[zone].length){const p=txt('p','Arrastra un campo aquí');p.className='fs-drop-placeholder';list.append(p);}
  layout[zone].forEach((field,index)=>{
   const block=txt('div','');block.className='fs-field-block';block.draggable=true;block.dataset.field=field;
   const grip=txt('span','⠿');grip.className='fs-grip';grip.setAttribute('aria-hidden','true');block.append(grip);
   const label=txt('span',FIELD_LABELS[field]);label.className='fs-field-label';block.append(label);
   const tools=txt('div','');tools.className='fs-field-tools';
   for(const [dir,arrow] of [[-1,'↑'],[1,'↓']]){
    const b=txt('button',arrow);b.type='button';b.className='secondary';b.disabled=index+dir<0||index+dir>=layout[zone].length;b.title=dir<0?'Subir prioridad':'Bajar prioridad';b.setAttribute('aria-label',b.title+': '+FIELD_LABELS[field]);b.draggable=false;
    b.onclick=()=>{const before=dir<0?layout[zone][index-1]:layout[zone][index+2]??null;transfer(field,zone,before);};tools.append(b);
   }
   const menu=document.createElement('select');menu.title='Mover a otra zona';menu.setAttribute('aria-label','Mover '+FIELD_LABELS[field]+' a otra zona');const initial=txt('option','Mover');initial.value='';menu.append(initial);
   for(const [z,name] of Object.entries(zoneNames))if(z!==zone){const opt=txt('option',name);opt.value=z;menu.append(opt);}
   menu.onchange=()=>{if(menu.value)transfer(field,menu.value);};tools.append(menu);block.append(tools);
   block.ondragstart=e=>{if(e.target!==block){e.preventDefault();return;}dragging=field;e.dataTransfer.setData('text/plain',field);e.dataTransfer.effectAllowed='move';block.classList.add('fs-dragging');};
   block.ondragend=()=>{dragging=null;clearDrag();block.classList.remove('fs-dragging');};list.append(block);
  });
 }
}
function clearDrag(){document.querySelectorAll('.fs-drag-target,.fs-before,.fs-after').forEach(el=>el.classList.remove('fs-drag-target','fs-before','fs-after'));}
function targetBefore(zone,e){
 const list=$(zoneIds[zone]);for(const el of list.querySelectorAll('[data-field]')){if(el.dataset.field===dragging)continue;const r=el.getBoundingClientRect();if(e.clientY<r.top+r.height/2)return el.dataset.field;}
 return null;
}
for(const zoneEl of document.querySelectorAll('.fs-field-zone')){
 const zone=zoneEl.dataset.zone;
 zoneEl.ondragover=e=>{if(!dragging)return;e.preventDefault();e.dataTransfer.dropEffect='move';clearDrag();zoneEl.classList.add('fs-drag-target');const before=targetBefore(zone,e);const blocks=[...$(zoneIds[zone]).querySelectorAll('[data-field]')].filter(x=>x.dataset.field!==dragging);if(before)blocks.find(x=>x.dataset.field===before)?.classList.add('fs-before');else blocks.at(-1)?.classList.add('fs-after');};
 zoneEl.ondragleave=e=>{if(!e.relatedTarget||!(e.relatedTarget instanceof Node)||!zoneEl.contains(e.relatedTarget))clearDrag();};
 zoneEl.ondrop=e=>{e.preventDefault();if(!dragging)return;const field=dragging,before=targetBefore(zone,e);dragging=null;clearDrag();transfer(field,zone,before);};
}
$('fsResetLayout').onclick=()=>{touched=false;layout=defaultLayout();renderFields();refresh();};
function rebuildDetails(){
 const head=document.querySelector('#fsDetails thead tr');head.replaceChildren(...['Fuente',...getFields().map(f=>f.name),'FS mínimo','Estado'].map(s=>txt('th',s)));
 $('fsRows').replaceChildren();rows.forEach(addRow);
}
// Al cambiar los campos se vuelve a leer el texto ya guardado, sin repetir la detección.
function fieldsChanged(){
 setFields(getFields());layout=touched?syncLayout(layout):defaultLayout();
 for(const r of rows){const vals=valuesFor(r.src);for(const k in vals)if(!r.edited[k])r[k]=vals[k];}
 rebuildDetails();renderFields();refresh();
}
function refresh(){
 refreshCount();model=buildPivot(rows,layout);const tbl=$('fsPivot');tbl.replaceChildren();$('fsPivotEmpty').hidden=rows.length>0;
 $('fsPivotStats').textContent=rows.length?model.rowPaths.length+' filas · '+model.columnPaths.length+' columnas de FS · '+model.stats.aggregated+' celdas agrupadas · '+model.stats.missing+' con datos sin detectar':'Sin resultados.';
 if(!rows.length)return;
 const depth=model.headerBands.length,head=txt('thead','');
 for(const [level,bands] of model.headerBands.entries()){
  const tr=txt('tr','');
  if(level===0){for(const key of model.rowFields.length?model.rowFields:['']){const th=txt('th',key?FIELD_LABELS[key]:'Total');th.rowSpan=depth;th.scope='col';th.className='fs-row-heading';tr.append(th);}}
  for(const band of bands){const th=txt('th',band.label);th.colSpan=band.span;th.scope=band.span>1?'colgroup':'col';tr.append(th);}head.append(tr);
 }
 tbl.append(head);const body=txt('tbody','');
 model.rowPaths.forEach((rp,i)=>{
  const tr=txt('tr','');
  if(!model.rowFields.length){const th=txt('td','Total general');th.className='fs-row-label';tr.append(th);}
  else model.rowBands[i].forEach(b=>{if(b){const td=txt('td',b.label);td.className='fs-row-label';td.rowSpan=b.span;tr.append(td);}});
  model.cells[i].forEach(c=>{
   const td=txt('td',c.value===null?(c.count?'Sin FS':'—'):c.value.toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:4}));
   td.className=c.missing?'fs-missing':c.count>1?'fs-aggregate':c.count?'fs-number':'fs-no-scenario';
   if(c.count>1||c.missing){const cap=txt('span',(c.count>1?c.count+' análisis':'')+(c.missing?(c.count>1?' · ':'')+c.missing+' sin FS':''));cap.className='fs-cell-count';td.append(cap);}
   if(c.count)td.title=c.count+' análisis · '+c.found+' con FS · '+c.missing+' sin FS';
   tr.append(td);
  });body.append(tr);
 });tbl.append(body);
}
$('fsCancel').onclick=()=>{stop=true;msg('Cancelando después de la página actual…');};
$('fsRun').onclick=async()=>{
 if(running||!files.length)return;
 if(rows.length&&!confirm('¿Iniciar una nueva corrida y reemplazar la tabla actual?'))return;
 evidenceToken++;revokeAll();rows=[];selected=null;rebuildDetails();$('fsFigure').hidden=true;$('fsZoom').hidden=true;$('fsOpenFigure').hidden=true;$('fsSelected').textContent='Selecciona una fila para revisar la figura.';$('fsCandidateInfo').textContent='';lock(true);refresh();stop=false;
 const region=$('fsUseCrop').checked&&crop?crop:{x:0,y:0,w:1,h:1};
 let done=0,total=0,errors=0;const queue=[];
 const prevent=e=>{e.preventDefault();e.returnValue='';};
 window.addEventListener('beforeunload',prevent);
 try{
  msg('Abriendo documentos…');
  for(const f of files){if(stop)break;try{const doc=await pdfjs.getDocument({data:new Uint8Array(await f.arrayBuffer()),isEvalSupported:false,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/'}).promise;queue.push({f,doc});total+=doc.numPages;}catch(e){errors++;const r={id:rows.length,file:f.name,fileRef:f,page:null,edited:{},src:null,value:null,candidates:[],manual:false,error:'No se pudo abrir: '+e.message};rows.push(r);addRow(r);msg('No se pudo abrir '+f.name+': '+e.message);}}
  $('fsProgress').max=Math.max(1,total);$('fsProgress').value=0;
  outer:for(const {f,doc} of queue){
   for(let n=1;n<=doc.numPages;n++){
    if(stop)break outer;
    const r={id:rows.length,file:f.name,fileRef:f,page:n,edited:{},src:null,value:null,candidates:[],manual:false};
    let p,canvas;
    try{
     p=await doc.getPage(n);const base=p.getViewport({scale:1}),scale=Math.min(3,2800/Math.max(base.width,base.height)),v=p.getViewport({scale});canvas=document.createElement('canvas');canvas.width=Math.ceil(v.width);canvas.height=Math.ceil(v.height);const ctx=canvas.getContext('2d',{willReadFrequently:true});await p.render({canvasContext:ctx,viewport:v}).promise;
     const text=await p.getTextContent();r.src={items:text.items,styles:text.styles,view:base};Object.assign(r,valuesFor(r.src));r.candidates=findGreenFS(text.items,v,ctx.getImageData(0,0,canvas.width,canvas.height),pdfjs.Util,region);r.value=r.candidates[0]?.value??null;
    }catch(e){errors++;r.error='Error de lectura: '+e.message;r.value=null;}
    finally{if(p)p.cleanup();if(canvas){canvas.width=0;canvas.height=0;}}
    rows.push(r);addRow(r);done++;$('fsProgress').value=done;msg(done+'/'+total+' páginas · '+rows.filter(r=>r.candidates.length).length+' detectadas · '+errors+' errores');refreshCount();await new Promise(resolve=>setTimeout(resolve,0));
   }
  }
 }catch(e){errors++;msg('Error: '+e.message);}
 finally{for(const {doc} of queue)try{await doc.destroy()}catch{}window.removeEventListener('beforeunload',prevent);lock(false);refresh();msg((stop?'Corrida cancelada':'Corrida terminada')+': '+done+'/'+total+' páginas; '+errors+' errores. Tabla generada automáticamente.');}
};
$('fsExport').onclick=async()=>{
 if(running||!rows.length)return;
 $('fsExport').disabled=true;
 try{
  const detail=[['PDF','Página',...getFields().map(f=>f.name),'FS mínimo','Estado'],...rows.map(r=>[r.file,String(r.page??''),...getFields().map(f=>r[f.id]||''),valid(r)?r.value:null,statusFor(r)+(r.error?' · '+r.error:'')])];
  const blob=await buildXlsx(window.JSZip,detail,pivotWorkbook(buildPivot(rows,layout)));const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='Compilado_FS.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);msg('Excel exportado con '+rows.length+' registros.');
 }catch(e){msg('No se pudo exportar el Excel: '+e.message);}finally{$('fsExport').disabled=!rows.length;}
};
initFields(fieldsChanged,()=>getFsSession().texts);fieldsChanged();
