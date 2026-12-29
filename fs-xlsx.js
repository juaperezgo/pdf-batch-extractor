// A small OOXML writer using JSZip already bundled with the extractor.
// Text cells are inline strings, not formulas, so PDF labels cannot execute formulas.
const esc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const col=n=>{let s='';for(n++;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
function sheet(model){
 const config=Array.isArray(model)?{rows:model,headerRows:1,freezeCols:0,filter:true}:model;
 const {rows,merges=[],styles={},headerRows=1,freezeCols=0,filter=false}=config;
 const count=rows.reduce((max,row)=>Math.max(max,row.length),1);
 const pane='<pane '+(freezeCols?'xSplit="'+freezeCols+'" ':'')+'ySplit="'+headerRows+'" topLeftCell="'+col(freezeCols)+(headerRows+1)+'" activePane="'+(freezeCols?'bottomRight':'bottomLeft')+'" state="frozen"/>';
 const cells=rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{
  const ref=col(j)+(i+1),k=i+':'+j,st=styles[k]??(i<headerRows?1:typeof v==='number'?2:0),style=st?' s="'+st+'"':'';
  if(v===null||v===undefined)return st?'<c r="'+ref+'"'+style+'/>':'';
  if(typeof v==='object'&&v.formula){return '<c r="'+ref+'"'+style+(v.value===null?' t="str"':'')+'><f>'+esc(v.formula)+'</f><v>'+(v.value===null?'':v.value)+'</v></c>';}
  if(typeof v==='number'&&Number.isFinite(v))return '<c r="'+ref+'"'+style+'><v>'+v+'</v></c>';
  return '<c r="'+ref+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
 }).join('')+'</row>').join('');
 const mergeXml=merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(([r1,c1,r2,c2])=>'<mergeCell ref="'+col(c1)+(r1+1)+':'+col(c2)+(r2+1)+'"/>').join('')+'</mergeCells>':'';
 return xml+'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0">'+pane+'</sheetView></sheetViews><cols>'+Array.from({length:count},(_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(i<(freezeCols||3)?24:20)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+cells+'</sheetData>'+(filter?'<autoFilter ref="A1:'+col(count-1)+rows.length+'"/>':'')+mergeXml+'</worksheet>';
}
export async function buildXlsx(Zip,detail,pivot,type='blob'){
 const z=new Zip();
 z.file('[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>');
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
 const rels='http://schemas.openxmlformats.org/package/2006/relationships';
 z.file('_rels/.rels',xml+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'officeDocument" Target="xl/workbook.xml"/></Relationships>');
 z.file('xl/workbook.xml',xml+'<workbook xmlns="'+ns+'" xmlns:r="'+rel.slice(0,-1)+'"><sheets><sheet name="Por escenarios" sheetId="1" r:id="rId1"/><sheet name="Resultados individuales" sheetId="2" r:id="rId2"/></sheets><calcPr calcId="191029" fullCalcOnLoad="1" forceFullCalc="1"/></workbook>');
 z.file('xl/_rels/workbook.xml.rels',xml+'<Relationships xmlns="'+rels+'"><Relationship Id="rId1" Type="'+rel+'worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+rel+'worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+rel+'styles" Target="styles.xml"/></Relationships>');
 z.file('xl/styles.xml',xml+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="5"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF244563"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFE5B8"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDCE9F7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="3" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/><xf numFmtId="2" fontId="0" fillId="4" borderId="0" xfId="0" applyFill="1" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 z.file('xl/worksheets/sheet1.xml',sheet(pivot));
 z.file('xl/worksheets/sheet2.xml',sheet(detail));
 return z.generateAsync({type,compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
