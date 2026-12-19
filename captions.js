(() => {
'use strict';
const languages=['ja','en','cn','ko','vi'];
const time=s=>{
 const parts=String(s).trim().replace(',','.').split(':');
 if(parts.length<2||parts.length>3||parts.some(x=>!/^\d+(?:\.\d+)?$/.test(x)))return NaN;
 return parts.reduce((a,b)=>a*60+Number(b),0);
};
const clean=s=>String(s??'').replace(/<[^>]*>/g,'').trim().slice(0,1800);
function normalize(rows,duration=Infinity){
 if(!Array.isArray(rows))throw Error('Tệp phụ đề không đúng định dạng.');
 const out=rows.slice(0,5000).filter(c=>c&&Number.isFinite(Number(c.start))&&Number(c.start)>=0&&Number(c.start)<duration).map(c=>{
 const row={start:Number(c.start)};
 if(c.end!=null&&Number.isFinite(Number(c.end)))row.end=Math.min(duration,Number(c.end));
 for(const l of languages){const t=clean(c[l]);if(t)row[l]=t;}
 if(c.reading&&typeof c.reading==='object')row.reading=Object.fromEntries(languages.map(l=>[l,clean(c.reading[l])]).filter(([,v])=>v));
 return row;
 }).filter(c=>languages.some(l=>c[l])).sort((a,b)=>a.start-b.start);
 for(let i=0;i<out.length;i++){const c=out[i];if(!Number.isFinite(c.end))c.end=Math.min(duration,out[i+1]?.start??c.start+8);}
 return out.filter(c=>c.end>c.start);
}
function parse(text,name,lang,duration=Infinity){
 text=String(text).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 const ext=String(name).split('.').pop().toLowerCase();
 if(!languages.includes(lang))throw Error('Hãy chọn ngôn ngữ phụ đề.');
 let rows=[];
 if(ext==='json'){
 const obj=JSON.parse(text);rows=Array.isArray(obj)?obj:obj.cues;
 }else if(ext==='lrc'){
 const offset=Number(text.match(/\[offset:([+-]?\d+)\]/i)?.[1]||0)/1000;
 for(const line of text.split('\n')){
 const stamps=[...line.matchAll(/\[(\d{1,3}:\d{2}(?:[.,]\d{1,3})?)\]/g)];
 const value=clean(line.replace(/\[[^\]]*\]/g,''));
 if(value)for(const stamp of stamps)rows.push({start:Math.max(0,time(stamp[1])+offset),[lang]:value});
 }
 }else if(ext==='srt'||ext==='vtt'){
 for(const block of text.split(/\n\s*\n/)){
 const ls=block.trim().split('\n'),i=ls.findIndex(l=>l.includes('-->'));
 if(i<0)continue;
 const m=ls[i].match(/^\s*([\d:.,]+)\s*-->\s*([\d:.,]+)/);
 if(m)rows.push({start:time(m[1]),end:time(m[2]),[lang]:clean(ls.slice(i+1).join('\n'))});
 }
 }else throw Error('Chọn tệp LRC, SRT, VTT hoặc JSON.');
 const result=normalize(rows,duration);
 if(!result.length)throw Error('Không tìm thấy mốc thời gian và nội dung hợp lệ.');
 return result;
}
function track(rows,lang){return rows.filter(c=>c[lang]);}
function at(rows,t){
 // Search backwards so overlapping cues use the latest starting cue.
 for(let i=rows.length-1;i>=0;i--){const c=rows[i];if(t>=c.start&&t<c.end)return c;}
 return null;
}
function storageKey(item){return 'vocab_captions_v18_'+(window.vocabMember?.uid||'preview')+'_'+item.id;}
function read(item){
 try{const raw=JSON.parse(localStorage.getItem(storageKey(item))||'{}');return Object.fromEntries(languages.map(l=>[l,normalize(raw[l]||[])]).filter(([,r])=>r.length));}catch{return {};}
}
function save(item,tracks){try{localStorage.setItem(storageKey(item),JSON.stringify(tracks));return true;}catch{return false;}}
function tracks(item,overrides){
 const builtin=item.cues||[];
 return Object.fromEntries(languages.map(l=>[l,overrides[l]?.length?track(overrides[l],l):track(builtin,l)]));
}
window.freeCaptions={languages,parse,normalize,track,at,tracks,read,save};
})();
