// Pure recognition functions shared by browser and tests.
// Pixel validation is intentionally conservative: unrecognised values are blank.
const decimal=/^\s*(\d{1,3}[.,]\d{1,4})\s*$/u;
export function fsNumber(s){const m=String(s??'').match(decimal);if(!m)return null;const n=Number(m[1].replace(',','.'));return Number.isFinite(n)&&n>=0?n:null;}
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const isGreen=(r,g,b)=>g>=65 && g-r>=32 && g-b>=28 && r<190 && b<190;
const isWhite=(r,g,b)=>Math.min(r,g,b)>=225 && Math.max(r,g,b)-Math.min(r,g,b)<=24;
const isDark=(r,g,b)=>Math.max(r,g,b)<175 && Math.max(r,g,b)-Math.min(r,g,b)<35;
function pixelStats(image,rect){
 const {width,height,data}=image;let green=0,white=0,dark=0,n=0;const cols=new Set();
 const [x0,y0,x1,y1]=rect.map(Math.round);
 for(let y=clamp(y0,0,height);y<clamp(y1,0,height);y++)for(let x=clamp(x0,0,width);x<clamp(x1,0,width);x++){
  const i=(y*width+x)*4,r=data[i],g=data[i+1],b=data[i+2];n++;
  if(isGreen(r,g,b)){green++;cols.add(x)}else if(isWhite(r,g,b))white++;else if(isDark(r,g,b))dark++;
 }
 return {green,white,dark,n,coverage:cols.size/Math.max(1,x1-x0)};
}
function boxEvidence(image,x0,y0,x1,y1,h){
 // Search a limited band around the text for thin, nearly continuous dark lines.
 const {width,height,data}=image;
 const darkFraction=(x,y,dx,dy,len)=>{let hit=0,n=0;for(let k=0;k<len;k++){
  const xx=Math.round(x+k*dx),yy=Math.round(y+k*dy);
  if(xx<0||xx>=width||yy<0||yy>=height)continue;
  const i=(yy*width+xx)*4;n++;if(isDark(data[i],data[i+1],data[i+2]))hit++;
 }return n?hit/n:0;};
 const hline=(a,b)=>{let best=0;for(let y=Math.round(a);y<=Math.round(b);y++)best=Math.max(best,darkFraction(x0,y,1,0,Math.max(1,Math.round(x1-x0))));return best>=.66;};
 const vline=(a,b)=>{let best=0;for(let x=Math.round(a);x<=Math.round(b);x++)best=Math.max(best,darkFraction(x,y0,0,1,Math.max(1,Math.round(y1-y0))));return best>=.62;};
 return Number(hline(y0-h*.65,y0+h*.15))+Number(hline(y1-h*.05,y1+h*.7))+Number(vline(x0-h*.65,x0+1))+Number(vline(x1-1,x1+h*.65));
}
export function findGreenFS(items,viewport,image,util,region={x:0,y:0,w:1,h:1}){
 const found=[],seen=new Set();
 for(const it of items){
  const value=fsNumber(it.str);if(value===null||!it.transform)continue;
  const m=util.transform(viewport.transform,it.transform),h=Math.hypot(m[2],m[3]),w=Math.abs(it.width||0)*Math.hypot(viewport.transform[0],viewport.transform[1]);
  if(h<5||w<5||Math.abs(m[1])>h*.12||Math.abs(m[2])>h*.12||m[0]<0)continue;
  const x0=m[4],x1=x0+w,y0=m[5]-h,y1=m[5]+h*.13;
  const cx=(x0+x1)/2/image.width,cy=(y0+y1)/2/image.height;
  if(cx<region.x||cx>region.x+region.w||cy<region.y||cy>region.y+region.h)continue;
  const key=[value,Math.round(x0/3),Math.round(y0/3)].join(':');if(seen.has(key))continue;seen.add(key);
  const s=pixelStats(image,[x0,y0,x1,y1]);
  if(!s.n||s.green<8||s.green/s.n<.025||s.green/s.n>.55||s.white/s.n<.36||s.green/(s.green+s.dark+1)<.65||s.coverage<.35)continue;
  const sides=boxEvidence(image,x0,y0,x1,y1,h);
  if(sides<2)continue;
  found.push({value,text:it.str.trim(),x:x0,y:y0,w,h:y1-y0,sides,greenFraction:s.green/s.n});
 }
 return found.sort((a,b)=>a.value-b.value||b.sides-a.sides);
}
export function identifyScenario(items,filename=''){
 const lines=items.map(x=>x.str??'').join('\n');
 const profileLine=lines.split('\n').find(s=>/\bperfil\b.+\bzona\s*:/i.test(s))||'';
 const m=profileLine.match(/perfil\s+(.+?)\s*[-–]\s*zona\s*:\s*(.+)/i);
 const conditionLine=lines.split('\n').find(s=>/condici[oó]n\s+de\s+/i.test(s))||'';
 const c=conditionLine.match(/condici[oó]n\s+de\s+([^()\n]+?)(?:\s*\(([^)]+)\))?(?:\s*[-–]\s*|$)/i);
 const yr=conditionLine.match(/a[ñn]o\s+(\d+)/i);
 const full=lines.replace(/\s+/g,' ');
 const m2=!m?full.match(/perfil\s+(.+?)\s*[-–]\s*zona\s*:\s*(.+?)(?=proyecto|condici[oó]n|$)/i):null;
 return {profile:m?.[1]?.trim()||m2?.[1]?.trim()||filename.replace(/\.pdf$/i,''),zone:m?.[2]?.trim()||m2?.[2]?.trim()||'',condition:c?.[1]?.trim()||'',scenario:c?.[2]?.trim()||'',year:yr?.[1]||''};
}
export const scenarioKey=r=>JSON.stringify([r.condition||'Sin condición',r.scenario||'Sin escenario']);
export function defaultColumns(rows,group='condition'){
 const collator=new Intl.Collator('es',{numeric:true,sensitivity:'base'});
 const rank=s=>({diseño:0,'operación':1,cierre:2,abandono:3}[s.toLowerCase()]??4);
 const scenarioRank=s=>/normal/i.test(s)?0:/extremo/i.test(s)?1:/seudo|pseudo/i.test(s)?2:3;
 const compare=(a,b)=>rank(a[0])-rank(b[0])||collator.compare(a[0],b[0]);
 const compareS=(a,b)=>scenarioRank(a[1])-scenarioRank(b[1])||collator.compare(a[1],b[1]);
 return [...new Set(rows.map(scenarioKey))].sort((x,y)=>{const a=JSON.parse(x),b=JSON.parse(y);return group==='scenario'?compareS(a,b)||compare(a,b):compare(a,b)||compareS(a,b);});
}
export function pivotRows(rows,columns){
 const groups=new Map();
 for(const r of rows){
  const id=JSON.stringify([r.profile,r.zone,r.year]);
  if(!groups.has(id))groups.set(id,{profile:r.profile,zone:r.zone,year:r.year,cells:new Map()});
  const g=groups.get(id),key=scenarioKey(r);if(!g.cells.has(key))g.cells.set(key,[]);g.cells.get(key).push(r.value);
 }
 return [...groups.values()].map(g=>[g.profile,g.zone,g.year,...columns.map(k=>{const vals=g.cells.get(k)||[];return vals.length>1?'Revisar: '+vals.map(x=>x.toFixed(2)).join(' / '):vals.length?vals[0]:null})]);
}
