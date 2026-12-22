import * as pdfjs from "./vendor/pdf.mjs";
import {extractText} from "./text-regions.js";
const safe=s=>String(s).replace(/[\\/:*?"<>|\x00-\x1f]/g,'-').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').replace(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)/i,'_$&')||'Sin nombre';
const stem=s=>s.replace(/\.pdf$/i,'');
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0).toString(36).padStart(7,'0')}
function shorten(s,max){if(s.length<=max)return s;let tag='~'+hash(s),rest=max-tag.length;let a=Math.ceil(rest*.6),b=rest-a;return s.slice(0,a).replace(/[\uD800-\uDBFF]$/,'')+tag+(b?s.slice(-b).replace(/^[\uDC00-\uDFFF]/,''):'')}
let cancelled=false;
class CanvasFactory {
 create(w,h){const canvas=new OffscreenCanvas(w,h);return {canvas,context:canvas.getContext('2d',{willReadFrequently:true})}}
 reset(c,w,h){c.canvas.width=w;c.canvas.height=h}
 destroy(c){c.canvas.width=0;c.canvas.height=0;c.canvas=null;c.context=null}
}
// Unsupported SVG transfer filters must fail visibly, rather than silently altering figures.
class FilterFactory {
 addFilter(maps){if(!maps)return 'none';throw Error('Filtro PDF no compatible con Worker; usa modo compatible')}
 addAlphaFilter(){throw Error('Filtro alfa PDF no compatible con Worker; usa modo compatible')}
 addLuminosityFilter(){throw Error('Filtro de luminancia PDF no compatible con Worker; usa modo compatible')}
 destroy(){}
}
async function run(cfg){
 const {files,regions,pattern,format,dpi,limit,flat,reference}=cfg, overrides=new Map(cfg.overrides), usedGlobal=new Set(), errors=[],warnings=[];let done=0,count=0;
 // JSZip UMD exposes itself on self when imported in a worker.
 await import('./jszip.min.js');const zip=new self.JSZip();
 const measure=new OffscreenCanvas(1,1).getContext('2d');const assets=new URL('./vendor/',import.meta.url).href;
 function fit(s,suffix=''){return shorten(safe(s),limit-suffix.length)+suffix}
 function unique(base,used){let name=fit(base),k=2;while(used.has(name.toLowerCase()))name=fit(base,' - '+k++);used.add(name.toLowerCase());return name}
 for(let i=0;i<files.length&&!cancelled;i++){
 const d=files[i],used=flat?usedGlobal:new Set();let pdf,inner,worker;
 try{
 inner=new Worker(new URL('./vendor/pdf.worker.mjs',import.meta.url),{type:'module'});worker=new pdfjs.PDFWorker({port:inner});
 pdf=await pdfjs.getDocument({data:new Uint8Array(await d.file.arrayBuffer()),worker,ownerDocument:{fonts:self.fonts},CanvasFactory,FilterFactory,useWorkerFetch:true,cMapUrl:assets+'cmaps/',cMapPacked:true,standardFontDataUrl:assets+'standard_fonts/',isEvalSupported:false,stopAtErrors:true}).promise;
 for(let n=1;n<=pdf.numPages&&!cancelled;n++){
 let p,c;try{p=await pdf.getPage(n);const v=p.getViewport({scale:1}),t=await p.getTextContent();const vals=regions.slice(1).map(r=>extractText(t.items,v,r,t.styles,measure,pdfjs.Util));let missing=false;let raw=pattern.replace(/\{(pdf|pagina|texto\d+)\}/g,(_,k)=>{if(k==='pdf')return stem(d.file.name);if(k==='pagina')return String(n).padStart(2,'0');const val=vals[Number(k.slice(5))-1];if(!val)missing=true;return val||''});if(missing)raw+=' - página '+n;const base=overrides.get(i+':'+n)||fit(raw),name=unique(base,used);if(missing||safe(raw).length>limit||Math.abs(v.width-reference.width)>2||Math.abs(v.height-reference.height)>2)warnings.push(d.folder+' / '+n);
 const r=regions[0],vp=p.getViewport({scale:dpi/72}),w=Math.max(1,Math.ceil(vp.width*r.w)),h=Math.max(1,Math.ceil(vp.height*r.h));if(w*h>40000000||Math.max(w,h)>16000)throw Error('Recorte demasiado grande; reduce los DPI.');c=new OffscreenCanvas(w,h);await p.render({canvasContext:c.getContext('2d'),viewport:vp,transform:[1,0,0,1,-vp.width*r.x,-vp.height*r.y],background:'white'}).promise;const blob=await c.convertToBlob({type:format==='jpg'?'image/jpeg':'image/png',quality:.95});zip.file((flat?'':d.folder+'/')+name+'.'+format,blob);count++;
 }catch(e){errors.push(d.folder+' / '+n+': '+e.message)}finally{if(c){c.width=0;c.height=0}p?.cleanup();done++;self.postMessage({type:'progress',done,errors:errors.length,folder:d.folder});await new Promise(r=>setTimeout(r,0))}
 }
 }catch(e){errors.push(d.folder+': '+e.message);done+=d.pages;self.postMessage({type:'progress',done,errors:errors.length,folder:d.folder})}finally{try{await pdf?.destroy()}finally{worker?.destroy();inner?.terminate()}}
 }
 self.postMessage({type:'packing'});const blob=count?await zip.generateAsync({type:'blob',compression:'STORE'}):null;self.postMessage({type:'done',blob,count,errors,warnings,cancelled});
}
self.onmessage=e=>{if(e.data.type==='cancel')cancelled=true;else if(e.data.type==='start')run(e.data).catch(e=>self.postMessage({type:'fatal',message:e.message}));};
