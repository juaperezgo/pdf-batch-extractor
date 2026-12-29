// Field layout and pivot calculation. No UI or external dependencies.
export const FIELD_LABELS={};
export function setFields(fields){
 for(const k of Object.keys(FIELD_LABELS))delete FIELD_LABELS[k];
 for(const f of fields)FIELD_LABELS[f.id]=f.name;
 FIELD_LABELS.file='PDF';FIELD_LABELS.page='Página';
}
export function defaultLayout(){
 const ids=Object.keys(FIELD_LABELS).filter(k=>k!=='file'&&k!=='page');
 if(!ids.length)return {rows:['file','page'],columns:[],unused:[]};
 return {rows:ids.length>1?ids.slice(0,-1):ids,columns:ids.length>1?ids.slice(-1):[],unused:['file','page']};
}
// Conserva la disposición del usuario al añadir o quitar campos.
export function syncLayout(layout){
 const next=Object.fromEntries(['rows','columns','unused'].map(z=>[z,layout[z].filter(k=>k in FIELD_LABELS)]));
 const used=new Set(Object.values(next).flat());
 for(const k in FIELD_LABELS)if(!used.has(k))next[k==='file'||k==='page'?'unused':'rows'].push(k);
 return next;
}
export function moveField(layout,field,target,before=null){
 if(!(field in FIELD_LABELS)||!['rows','columns','unused'].includes(target))return layout;
 if(before===field)return layout;
 const next=Object.fromEntries(['rows','columns','unused'].map(k=>[k,layout[k].filter(v=>v!==field)]));
 const i=before===null?-1:next[target].indexOf(before);
 next[target].splice(i<0?next[target].length:i,0,field);
 return next;
}
const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
const normalize=s=>String(s??'').trim();
export const displayValue=v=>v===''?'Sin identificar':v;
function order(a,b){
 if(a===''||b==='')return a===''?(b===''?0:1):-1;
 const canon=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const known=[['diseno','operacion','cierre','abandono'],['normal','extremo','pseudoestatico']];
 for(const list of known){const i=list.indexOf(canon(a)),j=list.indexOf(canon(b));if(i>=0&&j>=0)return i-j;}
 return collator.compare(a,b);
}
function paths(records,fields){
 if(!fields.length)return [{parts:[],key:'[]'}];
 const unique=new Map();
 for(const r of records){
  const parts=fields.map(f=>normalize(r[f])),key=JSON.stringify(parts);
  if(!unique.has(key))unique.set(key,{parts,key});
 }
 return [...unique.values()].sort((a,b)=>{
  for(let i=0;i<fields.length;i++){const d=order(a.parts[i],b.parts[i]);if(d)return d;}
  return 0;
 });
}
function samePrefix(a,b,n){for(let i=0;i<n;i++)if(a.parts[i]!==b.parts[i])return false;return true;}
function headerBands(columnPaths,fields){
 if(!fields.length)return [[{label:'FS mínimo',start:0,span:1}]];
 return fields.map((_,level)=>{
  const band=[];let i=0;
  while(i<columnPaths.length){
   let j=i+1;while(j<columnPaths.length&&samePrefix(columnPaths[i],columnPaths[j],level+1))j++;
   band.push({label:displayValue(columnPaths[i].parts[level]),start:i,span:j-i});i=j;
  }
  return band;
 });
}
function rowBands(rowPaths,fields){
 return rowPaths.map((p,i)=>fields.map((_,level)=>{
  if(i&&samePrefix(p,rowPaths[i-1],level+1))return null;
  let j=i+1;while(j<rowPaths.length&&samePrefix(p,rowPaths[j],level+1))j++;
  return {label:displayValue(p.parts[level]),span:j-i};
 }));
}
export const hasValue=r=>typeof r.value==='number'&&Number.isFinite(r.value)&&r.value>=0;
export function buildPivot(records,layout){
 const rowFields=[...layout.rows],columnFields=[...layout.columns];
 if(!records.length)return {rowFields,columnFields,rowPaths:[],columnPaths:[],headerBands:[],rowBands:[],cells:[],stats:{aggregated:0,missing:0}};
 const rowPaths=paths(records,rowFields),columnPaths=paths(records,columnFields),buckets=new Map();
 const groupKey=(r,keys)=>JSON.stringify(keys.map(f=>normalize(r[f])));
 records.forEach((r,index)=>{
  const rk=groupKey(r,rowFields),ck=groupKey(r,columnFields);
  const key=JSON.stringify([rk,ck]);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push({r,index});
 });
 let aggregated=0,missing=0;
 const cells=rowPaths.map(rp=>columnPaths.map(cp=>{
  const entries=buckets.get(JSON.stringify([rp.key,cp.key]))||[];
  if(!entries.length)return {count:0,found:0,missing:0,value:null,sourceIndices:[]};
  const ok=entries.filter(a=>hasValue(a.r));const miss=entries.length-ok.length;
  if(entries.length>1)aggregated++;if(miss)missing++;
  return {count:entries.length,found:ok.length,missing:miss,value:ok.length?ok.reduce((m,a)=>Math.min(m,a.r.value),Infinity):null,sourceIndices:entries.map(a=>a.index)};
 }));
 return {rowFields,columnFields,rowPaths,columnPaths,headerBands:headerBands(columnPaths,columnFields),rowBands:rowBands(rowPaths,rowFields),cells,stats:{aggregated,missing}};
}
// Workbook layout mirrors the displayed nested hierarchy. Empty result cells retain formulas
// so corrections of individual FS in Excel update their original group automatically.
export function pivotWorkbook(model){
 const {rowFields,rowPaths,columnPaths,columnFields,headerBands,rowBands,cells}=model;
 const col=String.fromCharCode(67+Object.keys(FIELD_LABELS).length-2);
 const left=rowFields.length||1,depth=headerBands.length||1,rows=[],merges=[],styles={};
 const rowLabel=rowFields.length?rowFields.map(f=>FIELD_LABELS[f]):['Total'];
 const style=(r,c,s)=>{styles[r+':'+c]=s;};
 for(let h=0;h<depth;h++){
  const r=Array(left+columnPaths.length).fill(null);
  if(h===0)rowLabel.forEach((s,c)=>{r[c]=s;if(depth>1)merges.push([0,c,depth-1,c]);});
  for(let c=0;c<r.length;c++)style(h,c,1);
  for(const band of headerBands[h]||[]){r[left+band.start]=band.label;if(band.span>1)merges.push([h,left+band.start,h,left+band.start+band.span-1]);}
  rows.push(r);
 }
 rowPaths.forEach((rp,i)=>{
  const r=Array(left+columnPaths.length).fill(null),ri=depth+i;
  if(!rowFields.length)r[0]='Total general';
  else rowBands[i].forEach((band,c)=>{if(band){r[c]=band.label;if(band.span>1)merges.push([ri,c,ri+band.span-1,c]);}});
  cells[i].forEach((cell,j)=>{
   const cj=left+j;
   if(!cell.count)return;
   const refs=cell.sourceIndices.map(n=>n+2);
   // Compact consecutive source rows into ranges; use groups of up to 200 arguments.
   const ranges=[];let a=refs[0],b=a;
   const emit=()=>ranges.push("'Resultados individuales'!"+col+a+(a===b?'':':'+col+b));
   for(let k=1;k<refs.length;k++){if(refs[k]===b+1)b=refs[k];else{emit();a=b=refs[k];}}emit();
   const chunks=[];for(let k=0;k<ranges.length;k+=200)chunks.push(ranges.slice(k,k+200).join(','));
   const counts=chunks.map(c=>'COUNT('+c+')'),mins=chunks.map(c=>'IF(COUNT('+c+')=0,1E+99,MIN('+c+'))');
   const formula='IF('+counts.join('+')+'=0,"",MIN('+mins.join(',')+'))';
   // Excel has a formula size limit. For exceptional large selections use the cached value.
   r[cj]=formula.length<8000?{formula,value:cell.value}:cell.value;
   style(ri,cj,cell.missing?3:cell.count>1?4:2);
  });
  rows.push(r);
 });
 return {rows,merges,styles,headerRows:depth,freezeCols:left,filter:false};
}
