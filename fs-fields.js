// Campos definidos por el usuario: nombre + recuadro relativo sobre la página.
import {extractText} from './text-regions.js';
import * as pdfjs from './vendor/pdf.mjs';
const $=id=>document.getElementById(id);
const assets=new URL('./vendor/',location.href).href;
const measure=document.createElement('canvas').getContext('2d');
const MAX=12;
let fields=[],files=[],active=null,nextId=1,doc=null,ref=null,start=null,token=0,disabled=false,changed=()=>{};
export const getFields=()=>fields;
export const valuesFor=src=>Object.fromEntries(fields.map(f=>[f.id,f.w&&src?extractText(src.items,src.view,f,src.styles,measure,pdfjs.Util):'']));
function add(region={x:0,y:0,w:0,h:0}){
 if(fields.length>=MAX)return;
 const f={...region,id:'f'+nextId,name:'Campo '+nextId};nextId++;fields.push(f);active=f.id;
}
function update(){render();paint();changed();}
export function importRegions(regions,onlyIfEmpty=false){
 if(!regions?.length||(onlyIfEmpty&&fields.length))return;
 fields=[];nextId=1;regions.slice(0,MAX).forEach(r=>add(r));update();
}
function render(){
 const list=$('fsfList');list.replaceChildren();
 for(const f of fields){
  const row=document.createElement('div');row.className='fsf-row'+(f.id===active?' active':'');
  const pick=document.createElement('button');pick.type='button';pick.className='secondary';pick.textContent=f.id===active?'Dibujando':'Dibujar';pick.disabled=disabled;pick.onclick=()=>{active=f.id;render();paint();};
  const name=document.createElement('input');name.value=f.name;name.disabled=disabled;name.setAttribute('aria-label','Nombre del campo');name.onchange=()=>{f.name=name.value.trim()||f.name;update();};
  const del=document.createElement('button');del.type='button';del.className='secondary';del.textContent='Quitar';del.disabled=disabled;del.onclick=()=>{fields=fields.filter(x=>x!==f);if(active===f.id)active=fields[0]?.id??null;update();};
  const out=document.createElement('output');out.textContent=!f.w?'Sin recuadro':ref?valuesFor(ref)[f.id]||'Sin texto detectado':'Carga un PDF para ver el texto';
  row.append(pick,name,del,out);list.append(row);
 }
 $('fsfAdd').disabled=disabled||fields.length>=MAX;$('fsfImport').disabled=disabled;
}
function paint(){
 const svg=$('fsfOverlay');svg.replaceChildren();
 for(const f of fields){if(!f.w)continue;const r=document.createElementNS('http://www.w3.org/2000/svg','rect');
  for(const [k,v] of Object.entries({x:f.x*1000,y:f.y*1000,width:f.w*1000,height:f.h*1000,fill:'#216ce0','fill-opacity':f.id===active?.15:.04,stroke:f.id===active?'#ed3434':'#216ce0','stroke-width':2,'vector-effect':'non-scaling-stroke'}))r.setAttribute(k,v);
  svg.append(r);}
}
async function show(){
 const t=++token;ref=null;const canvas=$('fsfCanvas'),file=files[Number($('fsfDoc').value)||0];
 $('fsfStage').hidden=!file;render();if(!file)return;
 try{
  const d=await pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/'}).promise;
  if(t!==token){await d.destroy();return;}
  if(doc)await doc.destroy();doc=d;
  const n=Math.min(d.numPages,Math.max(1,Math.trunc(Number($('fsfPage').value))||1));$('fsfPage').value=n;$('fsfPage').max=d.numPages;
  const p=await d.getPage(n),view=p.getViewport({scale:1}),v=p.getViewport({scale:Math.min(3,2000/view.width)});
  const off=document.createElement('canvas');off.width=Math.ceil(v.width);off.height=Math.ceil(v.height);
  await p.render({canvasContext:off.getContext('2d'),viewport:v}).promise;
  const text=await p.getTextContent();if(t!==token)return;
  canvas.width=off.width;canvas.height=off.height;canvas.getContext('2d').drawImage(off,0,0);
  ref={items:text.items,styles:text.styles,view};render();paint();
 }catch(e){if(t===token)$('fsfHint').textContent='No se pudo mostrar la página: '+e.message;}
}
export function setSources(list){
 files=list;const sel=$('fsfDoc');sel.replaceChildren();
 files.forEach((f,i)=>{const o=document.createElement('option');o.value=i;o.textContent=f.name;sel.append(o);});
 $('fsfPage').value=1;show();
}
export function setDisabled(v){disabled=v;render();}
export function initFields(onChange,getExtractorRegions){
 changed=onChange;
 $('fsfAdd').onclick=()=>{add();update();};
 $('fsfImport').onclick=()=>{const r=getExtractorRegions();if(r.length)importRegions(r);else $('fsfHint').textContent='El extractor no tiene regiones de texto.';};
 $('fsfDoc').onchange=()=>{$('fsfPage').value=1;show();};$('fsfPage').onchange=show;
 const svg=$('fsfOverlay');
 const point=e=>{const b=svg.getBoundingClientRect(),c=n=>Math.min(1,Math.max(0,n));return {x:c((e.clientX-b.left)/b.width),y:c((e.clientY-b.top)/b.height)};};
 const current=()=>fields.find(f=>f.id===active);
 svg.onpointerdown=e=>{if(disabled||e.button!==0)return;if(!current()){add();render();}start={p:point(e),old:{...current()}};svg.setPointerCapture(e.pointerId);};
 svg.onpointermove=e=>{const f=current();if(!start||!f)return;const q=point(e),p=start.p;Object.assign(f,{x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),w:Math.abs(p.x-q.x),h:Math.abs(p.y-q.y)});paint();};
 svg.onpointerup=svg.onpointercancel=()=>{const f=current();if(!start||!f)return;if(f.w<.002||f.h<.002)Object.assign(f,start.old);start=null;update();};
 render();
}
