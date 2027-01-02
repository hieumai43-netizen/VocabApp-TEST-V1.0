/* Dependency-free XLSX and downloadable PDF (image pages, supports device CJK fonts). */
(() => {
'use strict';
const encoder=new TextEncoder(), bytes=s=>typeof s==='string'?encoder.encode(s):s;
const escapeXML=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function concat(chunks){const out=new Uint8Array(chunks.reduce((n,x)=>n+x.length,0));let p=0;for(const c of chunks){out.set(c,p);p+=c.length}return out}
function le(n,len){const a=new Uint8Array(len),v=new DataView(a.buffer);if(len===2)v.setUint16(0,n,true);else v.setUint32(0,n>>>0,true);return a}
const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc(b){let c=0xffffffff;for(const v of b)c=crcTable[(c^v)&255]^(c>>>8);return(c^0xffffffff)>>>0}
function zip(files){let pos=0,local=[],central=[];for(const [name,value] of Object.entries(files)){const n=bytes(name),b=bytes(value),c=crc(b),z=le(0,2),size=le(b.length,4);
 const head=concat([le(0x04034b50,4),le(20,2),le(0x800,2),z,z,z,le(c,4),size,size,le(n.length,2),z,n]);local.push(head,b);
 central.push(concat([le(0x02014b50,4),le(20,2),le(20,2),le(0x800,2),z,z,z,le(c,4),size,size,le(n.length,2),z,z,z,z,le(0,4),le(pos,4),n]));pos+=head.length+b.length;
 }const cd=concat(central), count=Object.keys(files).length;
 return concat([...local,cd,le(0x06054b50,4),le(0,2),le(0,2),le(count,2),le(count,2),le(cd.length,4),le(pos,4),le(0,2)])}
const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const S='http://schemas.openxmlformats.org/spreadsheetml/2006/main', R='http://schemas.openxmlformats.org/officeDocument/2006/relationships', P='http://schemas.openxmlformats.org/package/2006/relationships';
function xlsx(sheets){
 const files={};
 files['[Content_Types].xml']=X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']=X+'<Relationships xmlns="'+P+'"><Relationship Id="rId1" Type="'+R+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']=X+'<workbook xmlns="'+S+'" xmlns:r="'+R+'"><sheets>'+sheets.map((s,i)=>'<sheet name="'+escapeXML(s.name.slice(0,31))+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']=X+'<Relationships xmlns="'+P+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+R+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(sheets.length+1)+'" Type="'+R+'/styles" Target="styles.xml"/></Relationships>';
 files['xl/styles.xml']=X+'<styleSheet xmlns="'+S+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF173B59"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 sheets.forEach((s,i)=>{
  const rows=s.rows.length?s.rows:[['Không có dữ liệu']];
  const col=Array.from({length:Math.max(...rows.map(r=>r.length))},(_,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+(j===0?28:j===1?24:46)+'" customWidth="1"/>').join('');
  files['xl/worksheets/sheet'+(i+1)+'.xml']=X+'<worksheet xmlns="'+S+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+col+'</cols><sheetData>'+rows.map((r,k)=>'<row r="'+(k+1)+'" ht="'+(k===0?32:Math.min(100,Math.max(25,Math.ceil(Math.max(...r.map(x=>String(x??'').length))/52)*17+8)))+'" customHeight="1">'+r.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(k+1)+'" t="inlineStr" s="'+(k===0?1:0)+'"><is><t xml:space="preserve">'+escapeXML(v)+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
 });
 return new Blob([zip(files)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
function wrap(ctx,text,max){
 const lines=[];for(const para of String(text??'').split('\n')){let current='';const segments=para.match(/[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+|\s+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/gu)||[''];for(const w of segments){
 if(ctx.measureText(current+w).width>max&&current.trim()){lines.push(current.trim());current=''}
 if(ctx.measureText(w).width>max){for(const ch of w){if(ctx.measureText(current+ch).width>max&&current){lines.push(current);current=''}current+=ch}}
 else current+=w;
 }lines.push(current.trim())}return lines;
}
async function pdf(title,subtitle,sections){
 if(document.fonts?.ready)await document.fonts.ready;
 const W=1240,H=1754,M=86,img=[],font='Arial, "Noto Sans CJK JP", "Noto Sans CJK SC", "Noto Sans CJK KR", "Microsoft YaHei", "Malgun Gothic", "Yu Gothic", sans-serif';
 let canvas,ctx,y,pn=0;
 const pages=[];
 function page(){canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.fillStyle='#173b59';ctx.fillRect(0,0,W,116);ctx.font='bold 35px '+font;ctx.fillStyle='#fff';ctx.fillText('VOCABAPP  ·  VOCAB STORIES',M,74);ctx.fillStyle='#173b59';ctx.font='bold 31px '+font;let yy=166;for(const l of wrap(ctx,title,W-2*M)){ctx.fillText(l,M,yy);yy+=43}ctx.font='25px '+font;ctx.fillStyle='#526477';for(const l of wrap(ctx,subtitle,W-2*M)){ctx.fillText(l,M,yy);yy+=35}ctx.fillStyle='#d5a65b';ctx.fillRect(M,yy+8,W-2*M,4);y=yy+53;pn++;ctx.fillStyle='#64748b';ctx.font='23px '+font;ctx.fillText('Giáo trình cá nhân  •  Trang '+pn,M,H-54);}
 function finish(){pages.push(canvas)}
 function lines(text,size,color,bold=false,indent=0){ctx.font=(bold?'bold ':'')+size+'px '+font;let ls=wrap(ctx,text,W-2*M-indent);for(const line of ls){if(y>H-126){finish();page();ctx.font=(bold?'bold ':'')+size+'px '+font}ctx.fillStyle=color;ctx.fillText(line,M+indent,y);y+=Math.ceil(size*1.38)}}
 page();
 for(const sec of sections){if(y>H-260){finish();page()}y+=14;lines(sec.title,34,'#173b59',true);ctx.fillStyle='#e0e7ef';ctx.fillRect(M,y-7,W-2*M,2);y+=25;for(const b of sec.blocks){
  if(y>H-320){finish();page()}
  lines(b.title,30,'#123b59',true);
  for(const t of b.lines)if(t)lines(t,25,'#243447',false,14);
  y+=22;
 }}
 finish();
 for(const p of pages){const blob=await new Promise(resolve=>p.toBlob(resolve,'image/jpeg',.88));if(!blob)throw Error('Không tạo được trang PDF');img.push(new Uint8Array(await blob.arrayBuffer()))}
 // PDF 1.4: JPEG images on A4 pages.
 const chunks=[bytes('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n')],off=[0];let pos=chunks[0].length;
 const add=(id,parts)=>{off[id]=pos;const b=concat([bytes(id+' 0 obj\n'),...parts.map(bytes),bytes('\nendobj\n')]);chunks.push(b);pos+=b.length};
 add(1,['<< /Type /Catalog /Pages 2 0 R >>']);
 add(2,['<< /Type /Pages /Count '+img.length+' /Kids ['+img.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>']);
 img.forEach((b,i)=>{const p=3+i*3,im=p+1,co=p+2;add(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I '+im+' 0 R >> >> /Contents '+co+' 0 R >>']);add(im,['<< /Type /XObject /Subtype /Image /Width '+W+' /Height '+H+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+b.length+' >>\nstream\n',b,'\nendstream']);const s='q 595.28 0 0 841.89 0 0 cm /I Do Q\n';add(co,['<< /Length '+bytes(s).length+' >>\nstream\n'+s+'endstream'])});
 const at=pos;chunks.push(bytes('xref\n0 '+off.length+'\n0000000000 65535 f \n'+off.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+off.length+' /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF\n'));
 return new Blob(chunks,{type:'application/pdf'});
}
window.vocabExport={xlsx,pdf,download};
})();
