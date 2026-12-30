(() => {
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names={ja:'Tiếng Nhật',en:'Tiếng Anh',cn:'Tiếng Trung',ko:'Tiếng Hàn',vi:'Tiếng Việt'}, locales={ja:'ja-JP',en:'en-US',cn:'zh-CN',ko:'ko-KR',vi:'vi-VN'};
const sample=new Set(['free-06','free-07','free-08','free-09','free-15']);
const member=()=>window.vocabMember, paid=()=>['standard','vip'].includes(member()?.plan)||!!member()?.admin, vip=()=>member()?.plan==='vip'||!!member()?.admin;
// Account permission is the ceiling; the selected lesson tab is an additional UI restriction.
const accountTier=()=>vip()?'vip':paid()?'standard':'free';
const paidFor=tier=>tier==='standard'&&paid()||tier==='vip'&&vip();
const vipFor=tier=>tier==='vip'&&vip();
const canView=item=>paid()||sample.has(item.id);
const countFor=tier=>paidFor(tier)?read().length:Math.min(read().length,5);
const key=()=>member()?.uid?'vocab_knowledge_v1_'+member().uid+(member().preview?':preview:'+member().preview:''):null;
function read(){try{const rows=key()?JSON.parse(localStorage.getItem(key())||'[]'):[];return Array.isArray(rows)?rows:[]}catch{return []}}
function write(rows){if(!key())throw Error('Cần đăng nhập để lưu.');localStorage.setItem(key(),JSON.stringify(rows));}
const rowKey=(item,lang,r)=>item.id+'/'+lang+'/'+r.id;
const planName={free:'Free',standard:'Standard',vip:'VIP'};
function record(item,lang,r,kind,withExplanation){
  const basic={id:r.id,term:r.term,reading:r.reading,meaning:r.meaning};
  return {...(withExplanation?r:basic),key:rowKey(item,lang,r),lang,kind,itemId:item.id,title:item.title,note:''}
}
// Preserve notes and the existing per-account storage key when enriching a saved preview.
function save(item,lang,r,kind,withExplanation,tier=accountTier()){
  const rows=read(),k=rowKey(item,lang,r),index=rows.findIndex(x=>x.key===k);
  const permitted=paidFor(tier)||withExplanation===true;
  const next=record(item,lang,r,kind,permitted);
  if(index>=0){
    if(permitted) {rows[index]={...rows[index],...next,note:rows[index].note||''};write(rows)}
    return 'Đã có trong sổ tay.'
  }
  if(!paidFor(tier)&&rows.length>=5)throw Error('Free đã lưu đủ 5 mục. Chuyển sang Standard/VIP có quyền để lưu thêm.');
  write([next,...rows]);return 'Đã lưu vào sổ tay.'
}
function saveAll(item,lang,rows,kind,tier=accountTier()){
  if(!paidFor(tier))throw Error('Lưu toàn bộ dành cho Standard/VIP.');
  const existing=read(),byKey=new Map(existing.map(r=>[r.key,r]));let added=0;
  for(const r of rows){const next=record(item,lang,r,kind,true),old=byKey.get(next.key);if(!old)added++;byKey.set(next.key,{...old,...next,note:old?.note||''})}
  write([...byKey.values()]);return added?'Đã lưu thêm '+added+' mục.':'Toàn bộ mục đã có trong sổ tay.'
}
const gate=(title,desc)=>'<section class="vsCard vsGate"><h3>'+esc(title)+'</h3><p>'+esc(desc)+'</p><button type="button" class="vsPrimary" data-go="account">Xem gói học tập</button></section>';
const cap=new Map();
function load(item){if(!cap.has(item.id)){if(!/^free-\d{2}$/.test(item.id))return Promise.reject(Error('Bài không hợp lệ'));cap.set(item.id,fetch(new URL('free-content/'+item.id.slice(-2)+'-learning.json',document.baseURI)).then(r=>{if(!r.ok)throw Error('Không tải được học liệu');return r.json()}).catch(e=>{cap.delete(item.id);throw e}));}return cap.get(item.id)}
function pronounce(text,lang){if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=locales[lang]||'vi-VN';u.rate=.9;const v=speechSynthesis.getVoices().find(v=>v.lang===u.lang)||speechSynthesis.getVoices().find(v=>v.lang.startsWith(u.lang.split('-')[0]));if(v)u.voice=v;speechSynthesis.speak(u)}
const iconPaths={
 read:'<path d="M8 5v14l11-7z"/>',
 vocab:'<path d="M3 5c3-1 6 0 9 2v14c-3-2-6-3-9-2zm18 0c-3-1-6 0-9 2v14c3-2 6-3 9-2z"/>',
 grammar:'<path d="m2 8 10-5 10 5-10 5zM6 10v6c4 3 8 3 12 0v-6M22 8v6"/>',
 quiz:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v4H9zm-1 10 2 2 5-5"/>',
 notebook:'<path d="M6 4h12v17l-6-4-6 4z"/>',
 export:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',
 ai:'<path d="M12 3c0 6-3 9-9 9 6 0 9 3 9 9 0-6 3-9 9-9-6 0-9-3-9-9zM19 3v4m-2-2h4"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>'
};
const icon=(name,cls='')=>'<svg class="vsIcon '+cls+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+iconPaths[name]+'</svg>';
function menu(host,item,tier,mode,actions){
  // A tier is a view, not a change to the account plan or an authorization grant.
  const access={free:true,standard:paid(),vip:vip()}, current=member()?.admin?'vip':member()?.plan||'free';
  const tools=tier==='free'?[['read','Song ngữ'],['vocab','Từ vựng mẫu'],['notebook','Sổ tay thử']]:
    tier==='standard'?[['vocab','Từ vựng'],['grammar','Ngữ pháp'],['quiz','Luyện tập'],['notebook','Sổ tay'],['export','Xuất file']]:[['ai','Gia sư AI']];
  host.innerHTML='<div class="vsTierTabs" role="group" aria-label="Học liệu theo gói">'+Object.keys(planName).map(p=>
    '<button type="button" data-tier="'+p+'" aria-pressed="'+(tier===p)+'" class="vsTier '+(tier===p?'vsTierOn ':'')+(!access[p]?'vsTierLocked':'')+'"><span>'+esc(planName[p])+(!access[p]?icon('lock','vsLock'):'')+'</span><small>'+(p===current?'Đang dùng':p==='free'?'Miễn phí':access[p]?'Đã bao gồm':p==='vip'?'Cần VIP':'Dùng thử')+'</small></button>').join('')+'</div>'+
    '<div class="vsToolGrid" data-tier-tools="'+tier+'" role="group" aria-label="Công cụ '+planName[tier]+'">'+tools.map(([id,label])=>
      '<button type="button" data-tool="'+id+'" aria-pressed="'+(mode===id)+'" class="vsTool '+(mode===id?'vsToolOn':'')+'">'+icon(id)+(id==='export'&&!paid()||id==='ai'&&!vip()?icon('lock','vsToolLock'):'')+'<span>'+esc(label)+'</span></button>').join('')+'</div>'+
    (tier==='vip'?'<p class="vsTierHint">Bao gồm toàn bộ quyền lợi Standard.</p>':tier==='standard'&&!paid()?'<p class="vsTierHint">Dùng thử học liệu · Mở đầy đủ khi nâng cấp Standard.</p>':'');
  host.querySelectorAll('[data-tier]').forEach(b=>b.onclick=()=>{if(b.dataset.tier!==tier)actions.onTier(b.dataset.tier)});
  host.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>actions.onMode(b.dataset.tool));
}
const canExplain=(tier,i)=>i<3||paidFor(tier);
function rowHTML(r,item,lang,kind,i,tier,savedKeys){
  const full=canExplain(tier,i),saved=savedKeys.has(rowKey(item,lang,r)),grammar=kind==='grammar';
  const btn='<button type="button" class="vsRowToggle" data-vs-toggle="'+i+'" aria-expanded="false" aria-controls="vs-row-detail-'+i+'"><span lang="'+locales[lang]+'">'+esc(r.term)+'</span>'+icon('chevron','vsChevron')+'</button>';
  const bookmark='<button type="button" class="vsBookmark '+(saved?'vsSaved':'')+'" data-vs-save="'+i+'" aria-label="'+(saved?'Đã lưu ':'Lưu ')+esc(r.term)+'" aria-pressed="'+saved+'">'+icon('notebook')+'</button>';
  const detail=full?'<div class="vsExpandedText">'+(r.explanation?'<p>'+esc(r.explanation)+'</p>':'')+
    (r.example?'<div class="vsExample"><small>Ví dụ</small><b lang="'+locales[lang]+'">'+esc(r.example)+'</b><span>'+esc(r.exampleVi||'')+'</span></div>':'')+
    (r.application?'<div class="vsExample"><small>Ứng dụng thực tế</small><b lang="'+locales[lang]+'">'+esc(r.application)+'</b><span>'+esc(r.applicationVi||'')+'</span></div>':'')+
    '<div class="vsRowActions"><button type="button" data-vs-say="'+i+'">♪ Nghe</button><button type="button" data-vs-save="'+i+'">'+icon('notebook')+'<span data-vs-save-label>'+ (saved?'Đã lưu':'Lưu cả lời giải thích') +'</span></button></div></div>':
    '<div class="vsLockedRow">'+icon('lock')+'<div><b>Giải thích & ví dụ đầy đủ</b><p>Dành cho học liệu Standard/VIP.</p><button type="button" data-go="account">Xem quyền lợi Standard</button></div></div>';
  return '<tr class="vsWordRow" data-vs-row="'+i+'"><td>'+btn+'</td>'+(grammar?'':'<td class="vsReading">'+esc(r.reading||'—')+'</td>')+
    '<td class="vsMeaningCell">'+esc(r.meaning||'')+'</td><td class="vsSaveCell">'+bookmark+'</td></tr>'+
    '<tr class="vsDetailRow" id="vs-row-detail-'+i+'" data-vs-detail="'+i+'" hidden><td colspan="'+(grammar?3:4)+'">'+detail+'</td></tr>';
}
const rowHeaders=['Từ / Cấu trúc','Phiên âm','Nghĩa','Giải thích','Ví dụ','Dịch ví dụ','Ứng dụng','Dịch ứng dụng','Ghi chú'];
const vals=r=>[r.term,r.reading,r.meaning,r.explanation,r.example,r.exampleVi,r.application,r.applicationVi,r.note].map(x=>x||'');
const blocks=rows=>rows.map(r=>({title:r.term,lines:[r.reading,r.meaning,r.explanation,r.example,r.exampleVi,r.application,r.applicationVi,r.note?'Ghi chú: '+r.note:''].filter(Boolean)}));
function quizzes(rows,limit=10){return rows.slice(0,limit).map((r,i)=>({q:r.term,a:r.meaning,options:[r,...[rows[(i+3)%rows.length],rows[(i+7)%rows.length]].filter(Boolean)].map(x=>x.meaning).filter((x,j,a)=>a.indexOf(x)===j).sort((a,b)=>a.localeCompare(b,'vi'))}))}
async function exportLesson(item,data,lang,type,button,tier=accountTier()){if(!paidFor(tier))throw Error('Xuất tài liệu dành cho Standard/VIP.');const words=data.words[lang]||[],grammar=data.grammar[lang]||[],qs=quizzes(words),saved=read().filter(r=>r.itemId===item.id&&r.lang===lang),title=item.title+' · '+names[lang],stem='VocabApp-Bai15-'+lang.toUpperCase();
button.disabled=true;try{if(type==='xlsx'){const cues=item.cues||[];const sheets=[{name:'Từ vựng',rows:[rowHeaders,...words.map(vals)]},{name:'Ngữ pháp',rows:[rowHeaders,...grammar.map(vals)]},{name:'Câu song ngữ',rows:[['Mốc giây',names[lang],'Tiếng Việt','Phiên âm'],...cues.map(c=>[c.start,c[lang],c.vi,c.reading?.[lang]||''])]},{name:'Bài tập',rows:[['Câu hỏi','Lựa chọn'],...qs.map(x=>[x.q,x.options.join(' / ')])]},{name:'Đáp án',rows:[['Câu hỏi','Đáp án'],...qs.map(x=>[x.q,x.a])]},{name:'Sổ tay',rows:[rowHeaders,...saved.map(vals)]}];window.vocabExport.download(window.vocabExport.xlsx(sheets),stem+'.xlsx')}else{const sections=[{title:'1. Từ vựng theo ngữ cảnh',blocks:blocks(words)},{title:'2. Ngữ pháp và ứng dụng',blocks:blocks(grammar)},{title:'3. Luyện tập',blocks:qs.map(x=>({title:x.q,lines:x.options}))},{title:'4. Đáp án',blocks:qs.map(x=>({title:x.q,lines:[x.a]}))}];if(saved.length)sections.push({title:'5. Sổ tay cá nhân',blocks:blocks(saved)});window.vocabExport.download(await window.vocabExport.pdf(item.title,names[lang]+' · Bài 15',sections),stem+'.pdf')}}finally{button.disabled=false}}
function renderAI(host,item,lang,words,tier='vip'){if(!vipFor(tier)){host.innerHTML=gate('Gia sư AI cá nhân · VIP','Đặt câu hỏi về từ, cấu trúc hoặc cách dùng thực tế. Không thu phí xem video.');return}host.innerHTML='<section class="vsCard"><h3>Hỏi gia sư về bài này</h3><p>Được giải thích bằng tiếng Việt và ví dụ '+esc(names[lang])+'. Dùng chung hạn mức 20 lượt AI/ngày của VIP.</p><label>Từ / cụm từ<select data-vs-ai-term>'+words.map(r=>'<option>'+esc(r.term)+'</option>').join('')+'</select></label><label>Câu hỏi<textarea data-vs-ai-q maxlength="500" rows="3" placeholder="Từ này khác từ đồng nghĩa thế nào? Cho ví dụ công việc."></textarea></label><button class="vsPrimary" data-vs-ai-send>Hỏi AI</button><p data-vs-ai-result role="status" class="vsAnswer"></p></section>';host.querySelector('[data-vs-ai-send]').onclick=async e=>{const b=e.target,out=host.querySelector('[data-vs-ai-result]'),term=host.querySelector('[data-vs-ai-term]').value,question=host.querySelector('[data-vs-ai-q]').value.trim();if(!vipFor(tier)){out.textContent='Gia sư AI chỉ dành cho tab VIP và tài khoản có quyền VIP.';return}if(member()?.preview){out.textContent='Chế độ xem trước: không gọi AI thật, không trừ hạn mức.';return}if(!question){out.textContent='Hãy nhập câu hỏi.';return}b.disabled=true;out.textContent='Đang hỏi AI…';try{const r=await member().lessonTutor({lang,term,question,context:item.title});out.textContent=r.answer||'AI chưa trả lời.'}catch(err){out.textContent=err.message||'Không gọi được AI.'}finally{b.disabled=false}}}
function renderQuiz(host,words,limit=10){
  const qs=quizzes(words,limit);if(!qs.length){host.textContent='Chưa có câu hỏi.';return}
  let index=0;const chosen=new Array(qs.length).fill(null);
  const paint=()=>{
    const x=qs[index],done=chosen[index]!==null;
    host.innerHTML='<div class="vsQuiz"><div class="vsQuizProgress"><b>Câu '+(index+1)+'/'+qs.length+'</b><span>'+chosen.filter(v=>v!==null).length+' đã trả lời</span></div><div class="vsQuizTrack"><span style="width:'+((index+1)/qs.length*100)+'%"></span></div><p class="vsMuted">Chọn nghĩa đúng</p><h3 class="vsQuizTerm">'+esc(x.q)+'</h3><div class="vsQuizOptions">'+x.options.map((o,j)=>'<button type="button" data-vs-choice="'+j+'" aria-pressed="'+(chosen[index]===j)+'" class="'+(done&&chosen[index]===j?'vsChoiceOn':'')+'"><span>'+String.fromCharCode(65+j)+'</span>'+esc(o)+'</button>').join('')+'</div><div class="vsQuizNav"><button type="button" data-vs-prev '+(index===0?'disabled':'')+'>‹ Trước</button><button type="button" class="vsPrimary" data-vs-next '+(!done?'disabled':'')+'>'+(index===qs.length-1?'Chấm điểm':'Tiếp theo ›')+'</button></div></div>';
    host.querySelectorAll('[data-vs-choice]').forEach(b=>b.onclick=()=>{chosen[index]=+b.dataset.vsChoice;paint()});
    host.querySelector('[data-vs-prev]').onclick=()=>{if(index>0){index--;paint()}};
    host.querySelector('[data-vs-next]').onclick=()=>{if(!done)return;if(index<qs.length-1){index++;paint();return}
      const score=qs.filter((q,i)=>q.options[chosen[i]]===q.a).length;
      host.innerHTML='<div class="vsQuiz"><h3>Kết quả: '+score+'/'+qs.length+' câu đúng</h3><div class="vsQuizResults">'+qs.map((q,i)=>'<div><b>'+esc(q.q)+'</b><span class="'+(q.options[chosen[i]]===q.a?'vsCorrect':'vsIncorrect')+'">'+(q.options[chosen[i]]===q.a?'✓ ':'Đáp án: ')+esc(q.a)+'</span></div>').join('')+'</div><button type="button" class="vsPrimary" data-vs-retry>Luyện lại</button></div>';
      host.querySelector('[data-vs-retry]').onclick=()=>renderQuiz(host,words,limit);
    };
  };paint();
}
function exportPanel(host,item,data,lang,msg,tier=accountTier()){
  if(!paidFor(tier)){host.innerHTML=gate('Xuất học liệu Excel & PDF · Standard','Tải từ vựng, ngữ pháp, bài tập, đáp án và sổ tay về thiết bị. Video và song ngữ vẫn miễn phí.');return}
  host.innerHTML='<div class="vsExportOptions"><button type="button" data-vs-export="xlsx">'+icon('export')+'<span><b>Excel (.xlsx)</b><small>6 trang tính · có thể chỉnh sửa</small></span>'+icon('chevron')+'</button><button type="button" data-vs-export="pdf">'+icon('export')+'<span><b>PDF (.pdf)</b><small>Học liệu trình bày sẵn để đọc hoặc in</small></span>'+icon('chevron')+'</button></div><p class="vsMuted">Xuất học liệu bài này theo '+esc(names[lang])+'.</p>';
  host.querySelectorAll('[data-vs-export]').forEach(b=>b.onclick=async()=>{msg.textContent='Đang tạo tệp…';try{await exportLesson(item,data,lang,b.dataset.vsExport,b,tier);msg.textContent='Đã tạo tệp tải xuống.'}catch(e){msg.textContent=e.message}});
}
function renderTable(body,msg,item,lang,kind,rows,tier,onNotebook){
  if(!rows.length){body.innerHTML='<p class="vsMuted">Chưa có học liệu cho ngôn ngữ này.</p>';return}
  const grammar=kind==='grammar',savedKeys=new Set(read().map(r=>r.key));
  body.innerHTML='<div class="vsFilter"><input data-vs-filter type="search" placeholder="'+(grammar?'Tìm cấu trúc hoặc nghĩa…':'Tìm từ, phiên âm hoặc nghĩa…')+'" aria-label="Tìm học liệu"></div>'+
    '<div class="vsTableWrap"><table class="vsWordTable '+(grammar?'vsGrammarTable':'')+'"><thead><tr><th scope="col">'+(grammar?'Cấu trúc':'Từ vựng')+'</th>'+(!grammar?'<th scope="col">Cách đọc</th>':'')+'<th scope="col">'+(grammar?'Cách dùng':'Nghĩa')+'</th><th scope="col"><span class="vsSrOnly">Lưu</span></th></tr></thead><tbody>'+
    rows.map((r,i)=>rowHTML(r,item,lang,kind,i,tier,savedKeys)).join('')+'</tbody></table><p class="vsEmpty" data-vs-empty hidden>Không tìm thấy mục phù hợp.</p></div>'+
    (paidFor(tier)?'<button type="button" class="vsSaveAll" data-vs-save-all>'+icon('notebook')+'Lưu toàn bộ '+(grammar?'ngữ pháp':'từ vựng')+' bài này</button>':
     '<p class="vsMuted vsLimitHint">Free: xem bảng mẫu, 3 lời giải thích đầy đủ và lưu tối đa 5 mục.'+(paid()?' Chuyển sang Standard để sử dụng đầy đủ.':'')+'</p>')+
    '<div class="vsActions"><button type="button" data-vs-open-notebook>'+icon('notebook')+' Mở sổ tay ('+countFor(tier)+')</button>'+(!paid()?'<button type="button" data-go="account">Xem quyền lợi Standard</button>':'')+'</div>';
  const list=[...body.querySelectorAll('[data-vs-row]')];
  const detailRows=[...body.querySelectorAll('[data-vs-detail]')];
  const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
  const applyFilter=()=>{
    const term=normalize(body.querySelector('[data-vs-filter]').value.trim());let visible=0;
    list.forEach((el,i)=>{const match=normalize([rows[i].term,rows[i].reading,rows[i].meaning].join(' ')).includes(term);
      el.hidden=!match;detailRows[i].hidden=!match||el.querySelector('[data-vs-toggle]').getAttribute('aria-expanded')!=='true';if(match)visible++});
    body.querySelector('[data-vs-empty]').hidden=visible>0;
  };
  body.querySelector('[data-vs-filter]').oninput=applyFilter;
  const toggle=i=>{
    const row=list[i],btn=row.querySelector('[data-vs-toggle]'),open=btn.getAttribute('aria-expanded')==='true';
    // Keep at most one expanded explanation to avoid long, repetitive cards.
    list.forEach((el,j)=>{const show=j===i&&!open;el.querySelector('[data-vs-toggle]').setAttribute('aria-expanded',String(show));el.classList.toggle('vsRowOpen',show);detailRows[j].hidden=!show||el.hidden;});
  };
  const updateSaved=()=>{
    const keys=new Set(read().map(r=>r.key));
    body.querySelectorAll('[data-vs-save]').forEach(b=>{const r=rows[+b.dataset.vsSave],saved=keys.has(rowKey(item,lang,r));b.classList.toggle('vsSaved',saved);b.setAttribute('aria-pressed',String(saved));if(b.classList.contains('vsBookmark'))b.setAttribute('aria-label',(saved?'Đã lưu ':'Lưu ')+r.term);const label=b.querySelector('[data-vs-save-label]');if(label)label.textContent=saved?'Đã lưu':'Lưu cả lời giải thích'});
    const nb=body.querySelector('[data-vs-open-notebook]');if(nb)nb.innerHTML=icon('notebook')+' Mở sổ tay ('+countFor(tier)+')';
  };
  body.onclick=e=>{
    const b=e.target.closest('button');
    if(b){
      if(b.hasAttribute('data-vs-open-notebook')){if(onNotebook)onNotebook();else notebook(body,{itemId:item.id,lang,inline:true,tier});return}
      if(b.dataset.vsToggle!==undefined){toggle(+b.dataset.vsToggle);return}
      if(b.dataset.vsSay!==undefined){pronounce(rows[+b.dataset.vsSay].term,lang);return}
      if(b.dataset.vsSave!==undefined){const i=+b.dataset.vsSave;try{msg.textContent=save(item,lang,rows[i],kind,canExplain(tier,i),tier);updateSaved()}catch(err){msg.textContent=err.message;}return}
      if(b.hasAttribute('data-vs-save-all')){try{msg.textContent=saveAll(item,lang,rows,kind,tier);updateSaved()}catch(err){msg.textContent=err.message;}return}
      return
    }
    const row=e.target.closest('[data-vs-row]');if(row)toggle(+row.dataset.vsRow);
  };
}
async function render(host,item,lang,mode,options={}){
  const serial=Symbol(),tier=options.tier||accountTier();host._vsSerial=serial;host.replaceChildren();
  if(mode==='notebook'){notebook(host,{itemId:item.id,lang,inline:true,tier});return}
  if(!canView(item)){host.innerHTML=gate('Học liệu chuyên sâu','Free có 5 bài học mẫu; mọi video và phụ đề vẫn xem miễn phí. Standard/VIP mở toàn bộ bảng từ vựng hiện có.');return}
  if(!item.lessonFile){host.innerHTML=window.learningUI.words(item.words,lang,item.vocabNote);return}
  host.textContent='Đang tải học liệu…';
  try{
    const data=await load(item);if(host._vsSerial!==serial||!host.isConnected)return;
    const words=data.words[lang]||[],grammar=data.grammar[lang]||[],kind=mode==='grammar'?'grammar':'words',rows=kind==='grammar'?grammar:words;
    const titles={vocab:'Giải thích từ vựng',grammar:'Giải thích ngữ pháp',quiz:'Luyện tập',ai:'Gia sư AI',export:'Xuất học liệu'};
    const full=paidFor(tier);
    const sub=mode==='vocab'?words.length+' từ/cụm · '+names[lang]:mode==='grammar'?grammar.length+' cấu trúc · '+names[lang]:names[lang];
    host.innerHTML='<section class="vsStudy"><div class="vsTop"><div><h3>'+esc(titles[mode]||'Học liệu')+'</h3><small>'+esc(sub)+'</small></div><span class="vsAccessLabel '+(full?'vsAccessPaid':'')+'">'+(tier==='free'?'Free · Mẫu':full?planName[tier]:planName[tier]+(mode==='ai'||mode==='export'?' · Khóa':' · Dùng thử'))+'</span></div><p class="vsStatus" data-vs-status role="status"></p><div data-vs-body></div></section>';
    const body=host.querySelector('[data-vs-body]'),msg=host.querySelector('[data-vs-status]');
    if(mode==='ai'){renderAI(body,item,lang,words,tier)}
    else if(mode==='export'){exportPanel(body,item,data,lang,msg,tier)}
    else if(mode==='quiz'){renderQuiz(body,words,full?10:3);if(!full)body.insertAdjacentHTML('beforeend','<p class="vsMuted">Free luyện thử 3 câu. Standard/VIP luyện 10 câu.</p>')}
    else renderTable(body,msg,item,lang,kind,rows,tier,options.onNotebook);
  }catch(e){if(host._vsSerial===serial)host.textContent=e.message}
}
function notebook(host,options={}){
  const {inline=false,itemId=null,lang=null,tier=accountTier(),showAll=false}=options;
  const isPaid=()=>paidFor(tier);
  // Read the same saved data, without deleting anything on a Free tab.
  const scoped=()=>{
    const all=read(),visible=inline&&!isPaid()?all.slice(0,5):all;
    return showAll?visible:visible.filter(r=>(!itemId||r.itemId===itemId)&&(!lang||r.lang===lang));
  };
  const rows=scoped();
  host.innerHTML='<section class="vsStudy vsNotebook"><div class="vsTop"><div><h3>Sổ tay kiến thức</h3><small>'+(inline&&!showAll?esc(names[lang])+' · Bài này':'Lưu trên thiết bị, theo tài khoản')+'</small></div><span class="vsAccessLabel '+(isPaid()?'vsAccessPaid':'')+'">'+(isPaid()?rows.length+' mục':'Free · '+countFor(tier)+'/5')+'</span></div>'+
    (inline?'<button type="button" data-nb-scope aria-pressed="'+showAll+'">'+(showAll?'‹ Sổ tay bài này':isPaid()?'Mở toàn bộ sổ tay':'Mở sổ tay thử')+'</button>':'<button type="button" data-go="library">‹ Kho của tôi</button>')+
    '<div class="vsActions">'+(isPaid()&&rows.length?'<button type="button" data-nb-export="xlsx">↓ Excel sổ tay</button><button type="button" data-nb-export="pdf">↓ PDF sổ tay</button>':'')+'</div>'+
    (!isPaid()?'<p class="vsMuted vsLimitHint">Free: lưu tối đa 5 mục · Không xuất Excel/PDF.'+(inline&&read().length>5?' Các mục đã lưu khác vẫn được giữ nguyên.':'')+'</p>':'')+
    (!rows.length?'<div class="vsCard"><p>Chưa lưu mục nào '+(inline&&!showAll?'trong bài và ngôn ngữ này. Mở Từ vựng hoặc Ngữ pháp để lưu.':'Hãy lưu từ hoặc cấu trúc bạn muốn nhớ.')+'</p>'+(!inline?'<button type="button" data-go="video">Mở thư viện video</button>':'')+'</div>':
      rows.map((r,i)=>'<article class="vsCard"><small>'+esc(names[r.lang])+(inline?'':' · '+esc(r.title))+'</small><h3>'+esc(r.term)+'</h3><p>'+[r.reading,r.meaning].filter(Boolean).map(esc).join(' · ')+'</p>'+
      (r.example?'<p class="vsExample">'+esc(r.example)+'<small>'+esc(r.exampleVi||'')+'</small></p>':'')+
      (r.explanation?'<details><summary>Lời giải thích đã lưu</summary><p>'+esc(r.explanation)+'</p>'+(r.application?'<p>'+esc(r.application)+'<small>'+esc(r.applicationVi||'')+'</small></p>':'')+'</details>':'')+
      '<label>Ghi chú của tôi<textarea data-nb-note="'+i+'" rows="2" maxlength="1500">'+esc(r.note)+'</textarea></label><div class="vsActions"><button type="button" data-nb-save="'+i+'">Lưu ghi chú</button><button type="button" data-nb-say="'+i+'">♪ Nghe</button><button type="button" data-nb-del="'+i+'">Xóa</button></div></article>').join(''))+
    '<p data-nb-msg role="status"></p></section>';
  const msg=host.querySelector('[data-nb-msg]'),scopeButton=host.querySelector('[data-nb-scope]');
  if(scopeButton)scopeButton.onclick=()=>notebook(host,{...options,tier,showAll:!showAll});
  host.querySelectorAll('[data-nb-save]').forEach(b=>b.onclick=()=>{try{const i=+b.dataset.nbSave,next=read(),target=next.find(r=>r.key===rows[i].key);if(!target)throw Error('Mục đã thay đổi.');target.note=host.querySelector('[data-nb-note="'+i+'"]').value;write(next);msg.textContent='Đã lưu ghi chú.'}catch(e){msg.textContent=e.message}});
  host.querySelectorAll('[data-nb-del]').forEach(b=>b.onclick=()=>{try{write(read().filter(r=>r.key!==rows[+b.dataset.nbDel].key));notebook(host,options)}catch(e){msg.textContent=e.message}});
  host.querySelectorAll('[data-nb-say]').forEach(b=>b.onclick=()=>{const r=rows[+b.dataset.nbSay];pronounce(r.term,r.lang)});
  host.querySelectorAll('[data-nb-export]').forEach(b=>b.onclick=async()=>{if(!isPaid()){msg.textContent='Xuất sổ tay chỉ dành cho Standard/VIP có quyền.';return}b.disabled=true;try{const fresh=scoped();const blob=b.dataset.nbExport==='xlsx'?window.vocabExport.xlsx([{name:'Sổ tay',rows:[['Bài','Ngôn ngữ',...rowHeaders],...fresh.map(r=>[r.title,names[r.lang],...vals(r)])]}]):await window.vocabExport.pdf('Sổ tay kiến thức','Vocab Stories',[{title:'Kiến thức đã lưu',blocks:blocks(fresh)}]);window.vocabExport.download(blob,'VocabApp-So-tay.'+b.dataset.nbExport);msg.textContent='Đã tạo tệp.'}catch(e){msg.textContent=e.message}finally{b.disabled=false}});
}
window.vocabLesson={canView,render,menu,notebook,pronounce,count:()=>read().length};
})();
