/* VocabApp — Giai đoạn 3. 100 mẫu câu đa ngôn ngữ.
   Dữ liệu độc lập theo ID P001...; không gọi Gemini, không sửa database.
   Giai đoạn 4 sẽ xử lý quyền ngôn ngữ ở backend. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const root = $('grammarMode'), tab = $('modeGrammar');
  if (!root || !tab) return;
  const resetScroll=()=>window.vocabLayout ? window.vocabLayout.reset(root) : window.scrollTo(0,0);
  const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean = v => typeof v==='string' ? v.trim() : '';
  const norm = v => clean(v).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
  const shuffle = a => {const b=a.slice();for(let i=b.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;};
  const visible = () => !root.classList.contains('hidden');
  const uid = () => clean(window.vocabMember?.uid);
  const preview = () => !!window.vocabMember?.preview;
  const identity = () => uid()+(preview()?'|preview:'+window.vocabMember.preview:'|real');
  const key = () => 'vocab_grammar_v1_'+uid();
  const validString = s => typeof s==='string' && !!s.trim();
  const dataBase = () => new URL('grammar-data/',document.baseURI);
  let bundlePromise=null, bundle=null, state=null, activeOwner='', token=0, screen='learn', quiz=null, saveWarning=false;
  const stillOpen = t => visible()&&token===t&&activeOwner===identity();
  const info = lang => bundle.languages.find(x=>x.id===lang);
  const pattern = id => bundle.patterns.find(x=>x.id===id);
  const entry = (lang,id) => bundle.data[lang][id];
  const example = (lang,id,n=0) => entry(lang,id).examples[n];
  const current = () => bundle.patterns[state.index];
  const marked = (lang,id) => state.remembered[lang].includes(id);

  function validFile(s) {return typeof s==='string'&&/^[a-zA-Z0-9_-]+\.json$/.test(s);}
  async function getJSON(file) {
    if(!validFile(file))throw Error('Tên file dữ liệu không hợp lệ.');
    const res=await fetch(new URL(file,dataBase()),{cache:'no-cache'});
    if(!res.ok)throw Error('Không tải được '+file+' (HTTP '+res.status+').');
    return res.json();
  }
  function validateCatalog(index,catalog) {
    if(index?.version!==1||catalog?.version!==1||!Array.isArray(index.languages)||!Array.isArray(catalog.patterns)||!catalog.patterns.length)
      throw Error('Cấu trúc danh mục mẫu câu không hợp lệ.');
    const ids=new Set(),files=new Set(),pids=new Set();
    const languages=index.languages.filter(l=>l?.enabled!==false);
    if(languages.length<2)throw Error('Cần tối thiểu hai ngôn ngữ khả dụng.');
    for(const l of languages){
      if(!l||typeof l.id!=='string'||!/^[a-z][a-z0-9-]{0,15}$/.test(l.id)||ids.has(l.id)||!validFile(l.file)||files.has(l.file)||!validString(l.label)||!validString(l.locale))
        throw Error('Khai báo ngôn ngữ không hợp lệ.');
      ids.add(l.id);files.add(l.file);
    }
    for(const p of catalog.patterns){
      if(!p||!/^P\d{3,6}$/.test(p.id)||pids.has(p.id)||!validString(p.topic)||!validString(p.title))
        throw Error('ID hoặc tiêu đề mẫu câu không hợp lệ.');
      pids.add(p.id);
    }
    return {languages,patterns:catalog.patterns};
  }
  function validateLanguage(pack,lang,patterns,expectedCounts) {
    if(pack?.version!==1||pack.language!==lang.id||typeof pack.patterns!=='object'||!pack.patterns)
      throw Error('Sai định dạng dữ liệu '+lang.label+'.');
    for(const p of patterns){
      const value=pack.patterns[p.id];
      if(!value||!validString(value.structure)||!Array.isArray(value.examples)||!value.examples.length)
        throw Error('Thiếu mẫu '+p.id+' trong '+lang.label+'.');
      if(expectedCounts && value.examples.length!==expectedCounts[p.id])
        throw Error('Số ví dụ không khớp tại '+p.id+' trong '+lang.label+'.');
      for(const e of value.examples){
        if(!e||!validString(e.text)||typeof e.reading!=='string'||(lang.readingLabel&&!e.reading.trim()))
          throw Error('Thiếu câu hoặc phiên âm '+p.id+' trong '+lang.label+'.');
      }
    }
    return pack.patterns;
  }
  function loadBundle(){
    if(!bundlePromise)bundlePromise=(async()=>{
      const manifest=await getJSON('index.json');
      if(!validFile(manifest?.patterns))throw Error('Thiếu danh mục mẫu câu.');
      const cat=await getJSON(manifest.patterns);
      const {languages,patterns}=validateCatalog(manifest,cat);
      const packs=await Promise.all(languages.map(l=>getJSON(l.file)));
      const data=Object.create(null);
      data[languages[0].id]=validateLanguage(packs[0],languages[0],patterns,null);
      const counts=Object.fromEntries(patterns.map(p=>[p.id,data[languages[0].id][p.id].examples.length]));
      for(let n=1;n<languages.length;n++)data[languages[n].id]=validateLanguage(packs[n],languages[n],patterns,counts);
      return {languages,patterns,data,topics:[...new Set(patterns.map(p=>p.topic))]};
    })().catch(err=>{bundlePromise=null;throw err;});
    return bundlePromise;
  }
  function readState() {
    let stored={};
    if(uid()&&!preview())try {
      const raw=JSON.parse(localStorage.getItem(key())||'{}');if(raw&&typeof raw==='object')stored=raw;
    } catch{}
    const ids=bundle.languages.map(l=>l.id), patternIds=new Set(bundle.patterns.map(p=>p.id));
    const previous=$('langSelect')?.value;
    const a=ids.includes(stored.a)?stored.a:ids.includes(previous)?previous:ids.includes('ja')?'ja':ids[0];
    const b=ids.includes(stored.b)&&stored.b!==a?stored.b:ids.includes('vi')&&a!=='vi'?'vi':ids.find(id=>id!==a);
    const i=bundle.patterns.findIndex(p=>p.id===stored.pattern);
    const remembered=Object.create(null);
    for(const lang of ids) remembered[lang]=[...new Set((Array.isArray(stored.remembered?.[lang])?stored.remembered[lang]:[]).filter(id=>patternIds.has(id)))];
    return {a,b,index:i<0?0:i,reading:stored.reading!==false,all:stored.all===true,remembered};
  }
  function save() {
    if(!state||!uid()||preview()||activeOwner!==identity())return;
    try{
      localStorage.setItem(key(),JSON.stringify({a:state.a,b:state.b,pattern:current().id,reading:state.reading,all:state.all,remembered:state.remembered}));
      saveWarning=false;
    }catch{saveWarning=true;}
  }
  function stopSpeech(){try{window.speechSynthesis?.cancel();}catch{}}
  function speak(lang,id,n) {
    if(!bundle||!info(lang)||!pattern(id)) return;
    const text=example(lang,id,n)?.text;
    const output=root.querySelector('.gp-audio-status');
    if(output)output.textContent='';
    if(!text)return;
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){if(output)output.textContent='Thiết bị chưa hỗ trợ phát âm.';return;}
    try {
      stopSpeech();
      const locale=info(lang).locale, u=new SpeechSynthesisUtterance(text);
      u.lang=locale;u.rate=.85;
      const voices=window.speechSynthesis.getVoices();
      const voice=voices.find(v=>v.lang.toLowerCase()===locale.toLowerCase())||voices.find(v=>v.lang.toLowerCase().split('-')[0]===locale.toLowerCase().split('-')[0]);
      if(voice)u.voice=voice;
      else if(voices.length){if(output)output.textContent='Không tìm thấy giọng đọc phù hợp trên máy; hãy cài giọng '+info(lang).label+'.';return;}
      u.onerror=e=>{if(output?.isConnected&&!['interrupted','canceled'].includes(e.error))output.textContent='Không phát được âm thanh. Kiểm tra giọng đọc trên thiết bị.';};
      window.speechSynthesis.speak(u);
    }catch{if(output)output.textContent='Không thể phát âm trên thiết bị này.';}
  }
  const speechButton=(lang,id,n=0)=>`<button class="gp-audio" type="button" data-gp-speak="${esc(lang)}" data-gp-id="${esc(id)}" data-gp-example="${n}" aria-label="Nghe ${esc(info(lang).label)}" title="Nghe phát âm">🔊</button>`;
  function bindSpeech(){
    root.querySelectorAll('[data-gp-speak]').forEach(b=>b.onclick=()=>speak(b.dataset.gpSpeak,b.dataset.gpId,Number(b.dataset.gpExample)));
  }
  const languageOptions = selected => bundle.languages.map(l=>`<option value="${esc(l.id)}" ${l.id===selected?'selected':''}>${esc(l.flag||'')} ${esc(l.label)}</option>`).join('');
  function setPair(which,value) {
    if(!info(value)||!state)return;
    const other=which==='a'?'b':'a';
    if(value===state[other])state[other]=state[which];
    state[which]=value;save();renderLearn();
  }
  function exampleLine(lang,id,n,primary=false) {
    const x=example(lang,id,n), l=info(lang);
    if(!x)return '';
    return `<div class="gp-line ${primary?'gp-line-main':''}">
      <div class="gp-line-text"><div lang="${esc(l.locale)}" class="gp-sentence">${esc(x.text)}</div>
      ${state.reading&&x.reading?`<div class="gp-reading">${esc(x.reading)}</div>`:''}</div>
      ${speechButton(lang,id,n)}
    </div>`;
  }
  function learningCard(lang,id,n=0,includeSecond=false) {
    const l=info(lang), x=entry(lang,id);
    return `<section class="gp-language-card"><div class="gp-lang-label">${esc(l.flag||'')} ${esc(l.label)}</div>
      <div class="gp-structure">${esc(x.structure)}</div>
      ${exampleLine(lang,id,n,true)}
      ${includeSecond?`<div class="gp-translation"><div class="gp-lang-label">${esc(info(state.b).flag||'')} ${esc(info(state.b).label)}</div>${exampleLine(state.b,id,n)}</div>`:''}
    </section>`;
  }
  function supplement(id) {
    const count=entry(state.a,id).examples.length;
    if(count<2)return '';
    const langs=state.all?[state.a,...bundle.languages.map(l=>l.id).filter(l=>l!==state.a)]:[state.a,state.b];
    return Array.from({length:count-1},(_,j)=>`<div class="gp-example-extra">
      ${langs.map((l,i)=>`<div class="${i?'gp-extra-secondary':''}"><span class="gp-lang-label">${esc(info(l).flag||'')} ${esc(info(l).label)}</span>${exampleLine(l,id,j+1,i===0)}</div>`).join('')}
    </div>`).join('');
  }
  function renderLearn() {
    if(!visible()||!state||activeOwner!==identity())return;
    stopSpeech();screen='learn';quiz=null;
    const p=current(), total=bundle.patterns.length, count=state.remembered[state.a].length;
    const progress=Math.round(100*count/total);
    const done=marked(state.a,p.id), a=info(state.a);
    const listOptions=bundle.topics.map(t=>`<optgroup label="${esc(t)}">${bundle.patterns.filter(x=>x.topic===t).map(x=>`<option value="${esc(x.id)}" ${x.id===p.id?'selected':''}>${esc(x.id.slice(1))} · ${esc(x.title)}</option>`).join('')}</optgroup>`).join('');
    const activeLanguages=state.all?[state.a,...bundle.languages.map(l=>l.id).filter(l=>l!==state.a)]:[state.a];
    const extra=supplement(p.id);
    root.innerHTML=`<section class="gp-panel">
      <div class="gp-header"><div><h3>${total} mẫu câu thông dụng</h3><p>${bundle.languages.length} ngôn ngữ · Học và nói theo</p></div><span class="gp-free">FREE</span></div>
      <div class="gp-meta"><span>Mẫu ${String(state.index+1).padStart(3,'0')} / ${total}</span><span>${esc(p.topic)}</span></div>
      <h4 class="gp-title">${esc(p.title)}</h4>
      <label class="gp-jump"><span>Chọn mẫu câu</span><select id="gpJump">${listOptions}</select></label>
      <div class="gp-pair">
        <label><span>Ngôn ngữ học</span><select id="gpLearnLang">${languageOptions(state.a)}</select></label>
        <button id="gpSwap" class="gp-swap" type="button" aria-label="Đảo ngôn ngữ" title="Đảo ngôn ngữ">⇄</button>
        <label><span>Ngôn ngữ đối chiếu</span><select id="gpCompareLang">${languageOptions(state.b)}</select></label>
      </div>
      <div class="gp-toggles"><label><input type="checkbox" id="gpReading" ${state.reading?'checked':''}> Phiên âm</label><label><input type="checkbox" id="gpShowAll" ${state.all?'checked':''}> Hiện tất cả ${bundle.languages.length} ngôn ngữ</label></div>
      ${activeLanguages.map(l=>learningCard(l,p.id,0,!state.all)).join('')}
      ${extra?(state.all?`<details class="gp-extra-wrap"><summary>Ví dụ bổ sung</summary>${extra}</details>`:`<div class="gp-extra-wrap"><h5>Ví dụ bổ sung</h5>${extra}</div>`):''}
      <div class="gp-audio-status gp-muted" role="status"></div>
      <button class="gp-remember ${done?'gp-remembered':''}" id="gpRemember" type="button" aria-pressed="${done}">${done?'✓ Đã ghi nhớ':'☆ Đánh dấu đã ghi nhớ'}</button>
      <div class="gp-nav"><button class="gp-secondary" id="gpPrev" type="button" ${state.index===0?'disabled':''}>‹ Mẫu trước</button><button class="gp-primary" id="gpNext" type="button" ${state.index===total-1?'disabled':''}>Mẫu tiếp theo ›</button></div>
      <div class="gp-progress-info"><span>Đã ghi nhớ · ${esc(a.label)}</span><strong>${count}/${total}</strong></div>
      <div class="gp-progress" role="progressbar" aria-label="Số mẫu đã nhớ" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${count}"><span style="width:${progress}%"></span></div>
      <button class="gp-secondary gp-practice" type="button" id="gpPractice">🧠 Luyện mẫu câu</button>
      <p class="gp-muted gp-local">${preview()?'Chế độ xem trước · Không lưu vào tài khoản thật.':saveWarning?'Không lưu được tiến độ trên thiết bị.':'Tiến độ ghi nhớ lưu riêng trên thiết bị này.'}</p>
    </section>`;
    $('gpLearnLang').onchange=e=>setPair('a',e.target.value);
    $('gpCompareLang').onchange=e=>setPair('b',e.target.value);
    $('gpSwap').onclick=()=>{[state.a,state.b]=[state.b,state.a];save();renderLearn();};
    $('gpReading').onchange=e=>{state.reading=e.target.checked;save();renderLearn();};
    $('gpShowAll').onchange=e=>{state.all=e.target.checked;save();renderLearn();};
    $('gpJump').onchange=e=>{const n=bundle.patterns.findIndex(x=>x.id===e.target.value);if(n>=0)move(n);};
    $('gpPrev').onclick=()=>{if(state.index>0)move(state.index-1);};
    $('gpNext').onclick=()=>{if(state.index<total-1)move(state.index+1);};
    $('gpRemember').onclick=()=>{
      const list=state.remembered[state.a];
      state.remembered[state.a]=done?list.filter(id=>id!==p.id):[...list,p.id];
      save();renderLearn();
    };
    $('gpPractice').onclick=()=>renderQuizSetup(current().topic,3);
    bindSpeech();
  }
  function move(n) {
    state.index=n;save();renderLearn();resetScroll();
  }

  function renderQuizSetup(topic='all',count=3) {
    if(!state||!visible()||activeOwner!==identity())return;
    stopSpeech();screen='quiz-setup';quiz=null;
    const rows=bundle.patterns.filter(p=>topic==='all'||p.topic===topic);
    root.innerHTML=`<section class="gp-panel">
      <div class="gp-header"><div><h3>Luyện mẫu câu</h3><p>${esc(info(state.b).flag||'')} ${esc(info(state.b).label)} → ${esc(info(state.a).flag||'')} ${esc(info(state.a).label)}</p></div><span class="gp-free">FREE</span></div>
      <p class="gp-muted">Chọn câu có cùng ý nghĩa. Mỗi câu có 3 đáp án.</p>
      <label class="gp-field"><span>Chủ đề</span><select id="gpQuizTopic"><option value="all">Tất cả mẫu câu</option>${bundle.topics.map(t=>`<option value="${esc(t)}" ${t===topic?'selected':''}>${esc(t)}</option>`).join('')}</select></label>
      <label class="gp-field"><span>Số câu mỗi lượt</span><select id="gpQuizCount">${[3,10,20].map(n=>`<option value="${n}" ${n===count?'selected':''}>${n} câu</option>`).join('')}</select></label>
      <button class="gp-primary" id="gpStartQuiz" type="button" ${rows.length?'':'disabled'}>Bắt đầu · ${Math.min(count,rows.length)} câu →</button>
      <button class="gp-secondary" id="gpBackLearn" type="button">← Về học mẫu câu</button>
    </section>`;
    $('gpQuizTopic').onchange=e=>renderQuizSetup(e.target.value,count);
    $('gpQuizCount').onchange=e=>renderQuizSetup(topic,Number(e.target.value));
    $('gpStartQuiz').onclick=()=>startQuiz(topic,count,null);
    $('gpBackLearn').onclick=()=>{renderLearn();resetScroll();};
    resetScroll();
  }
  function makeQuestion(p,topic) {
    const a=state.a,b=state.b, text=example(a,p.id).text;
    const prompt=norm(example(b,p.id).text);
    // Never include a duplicate answer or alternate answer from the same prompt.
    const excluded=new Set(bundle.patterns.filter(x=>norm(example(b,x.id).text)===prompt).map(x=>norm(example(a,x.id).text)));
    const used=new Set([norm(text)]), options=[{id:p.id,text,correct:true}];
    const preferred=bundle.patterns.filter(x=>topic==='all'||x.topic===topic);
    for(const x of [...shuffle(preferred),...shuffle(bundle.patterns)]){
      if(options.length===3)break;
      const t=example(a,x.id).text,k=norm(t);
      if(!k||used.has(k)||excluded.has(k))continue;
      used.add(k);options.push({id:x.id,text:t,correct:false});
    }
    return options.length===3?{id:p.id,options:shuffle(options)}:null;
  }
  function startQuiz(topic,count,retryIds) {
    if(!visible()||!state||activeOwner!==identity())return;
    const pool=retryIds?retryIds.map(pattern).filter(Boolean):shuffle(bundle.patterns.filter(p=>topic==='all'||p.topic===topic));
    const seen=new Set();
    const chosen=pool.filter(p=>{const t=norm(example(state.b,p.id).text);if(seen.has(t))return false;seen.add(t);return true;});
    const questions=chosen.slice(0,retryIds?chosen.length:count).map(p=>makeQuestion(p,topic)).filter(Boolean);
    if(!questions.length){renderQuizSetup(topic,count);return;}
    quiz={topic,count,questions,index:0,answers:[],retry:!!retryIds,a:state.a,b:state.b};
    screen='quiz';renderQuiz();resetScroll();
  }
  function exitQuiz(){
    if(quiz?.answers.length&&quiz.answers.length<quiz.questions.length&&!window.confirm('Dừng lượt luyện hiện tại?'))return;
    renderLearn();resetScroll();
  }
  function renderQuiz() {
    if(!quiz||!visible()||activeOwner!==identity())return;
    stopSpeech();const q=quiz.questions[quiz.index],ans=quiz.answers[quiz.index],p=pattern(q.id);
    const correct=quiz.answers.filter(x=>x.correct).length,answered=quiz.answers.length;
    root.innerHTML=`<section class="gp-panel gp-quiz">
      <div class="gp-header"><div><h3>${quiz.retry?'Ôn câu sai':'Luyện mẫu câu'}</h3><p>${esc(info(quiz.b).label)} → ${esc(info(quiz.a).label)} · ${quiz.index+1}/${quiz.questions.length}</p></div><button id="gpExitQuiz" type="button" class="gp-quiet">Về học</button></div>
      <div class="gp-meta"><strong class="gp-good">✓ ${correct} đúng</strong><strong class="gp-bad">× ${answered-correct} sai</strong></div>
      <div class="gp-progress" role="progressbar" aria-label="Tiến độ luyện tập" aria-valuemin="0" aria-valuemax="${quiz.questions.length}" aria-valuenow="${answered}"><span style="width:${Math.round(100*answered/quiz.questions.length)}%"></span></div>
      <div class="gp-language-card"><div class="gp-lang-label">Chọn câu tương ứng · ${esc(info(quiz.b).label)}</div>${exampleLine(quiz.b,q.id,0,true)}</div>
      <div class="gp-choices">${q.options.map((o,i)=>`<button type="button" data-gp-option="${i}" class="gp-option ${ans&&o.correct?'gp-right':ans&&ans.chosen===i?'gp-wrong':''}" ${ans?'disabled':''}><span class="gp-letter">${'ABC'[i]}</span><span lang="${esc(info(quiz.a).locale)}">${esc(o.text)}</span>${ans&&o.correct?'<strong aria-label="Đáp án đúng">✓</strong>':ans&&ans.chosen===i?'<strong aria-label="Đáp án sai">×</strong>':''}</button>`).join('')}</div>
      <div class="gp-audio-status gp-muted" role="status"></div>
      ${ans?`<div class="gp-feedback ${ans.correct?'gp-feedback-good':'gp-feedback-bad'}" role="status"><strong>${ans.correct?'Chính xác!':'Chưa chính xác. Hãy ghi nhớ lại nhé!'}</strong><div>${esc(p.title)}</div><div class="gp-structure">${esc(entry(quiz.a,p.id).structure)}</div>${exampleLine(quiz.a,p.id,0,true)}</div><button id="gpQuizNext" type="button" class="gp-primary">${quiz.index===quiz.questions.length-1?'Xem kết quả':'Câu tiếp theo'} →</button>`:''}
    </section>`;
    $('gpExitQuiz').onclick=exitQuiz;
    root.querySelectorAll('[data-gp-option]').forEach(b=>b.onclick=()=>{
      if(!quiz||quiz.answers[quiz.index]||!visible()||activeOwner!==identity())return;
      const chosen=Number(b.dataset.gpOption),o=q.options[chosen];if(!o)return;
      quiz.answers.push({chosen,correct:o.correct});renderQuiz();$('gpQuizNext')?.focus({preventScroll:true});
    });
    const next=$('gpQuizNext');if(next)next.onclick=()=>{
      if(quiz.index===quiz.questions.length-1)renderQuizResult();
      else{quiz.index++;renderQuiz();resetScroll();}
    };
    bindSpeech();
  }
  function renderQuizResult(){
    if(!quiz||quiz.answers.length!==quiz.questions.length)return;
    stopSpeech();screen='quiz-result';
    const correct=quiz.answers.filter(a=>a.correct).length,total=quiz.questions.length;
    const wrong=quiz.questions.filter((q,i)=>!quiz.answers[i].correct).map(q=>q.id);
    root.innerHTML=`<section class="gp-panel gp-result">
      <div class="gp-header"><div><h3>Hoàn thành bài luyện!</h3><p>${esc(info(quiz.a).label)} · ${esc(quiz.topic==='all'?'Tất cả mẫu câu':quiz.topic)}</p></div></div>
      <div class="gp-result-score"><strong>${Math.round(100*correct/total)}%</strong><span>${correct}/${total} câu đúng</span></div>
      ${wrong.length?`<h5>Các mẫu cần ôn</h5>${wrong.map(id=>`<div class="gp-example-extra"><strong>${esc(id)} · ${esc(pattern(id).title)}</strong>${exampleLine(quiz.a,id,0,true)}${exampleLine(quiz.b,id,0)}</div>`).join('')}<button id="gpRetry" type="button" class="gp-primary">↻ Luyện lại câu sai</button>`:'<p class="gp-good">Bạn đã trả lời đúng tất cả các câu!</p>'}
      <button id="gpAgain" class="gp-secondary" type="button">Luyện một lượt mới</button>
      <button id="gpBackLearn" class="gp-quiet" type="button">← Về học mẫu câu</button>
      <div class="gp-audio-status gp-muted" role="status"></div>
    </section>`;
    if($('gpRetry'))$('gpRetry').onclick=()=>startQuiz(quiz.topic,quiz.count,wrong);
    $('gpAgain').onclick=()=>renderQuizSetup(quiz.topic,quiz.count);
    $('gpBackLearn').onclick=()=>{renderLearn();resetScroll();};
    bindSpeech();resetScroll();
  }

  function close(){
    if(!visible())return;
    stopSpeech();token++;root.classList.add('hidden');root.replaceChildren();
    tab.classList.remove('active');tab.setAttribute('aria-pressed','false');
    state=null;quiz=null;bundle=null;activeOwner='';screen='learn';saveWarning=false;
  }
  // Reuse the existing lifecycle chain: account switches, logout, approval
  // changes, commercial nav, study/practice/video close all new modules.
  const oldCloseExtra=window.closeExtraModule;
  window.closeExtraModule=function(){close();return oldCloseExtra?.apply(this,arguments);};
  const oldCloseVideo=window.closeVideoModule;
  window.closeVideoModule=function(){close();return oldCloseVideo?.apply(this,arguments);};
  async function initialize(){
    const t=++token;
    root.innerHTML='<section class="gp-panel"><p role="status">Đang tải dữ liệu mẫu câu…</p></section>';
    try {
      const loaded=await loadBundle();
      if(!stillOpen(t))return;
      bundle=loaded;state=readState();screen='learn';saveWarning=false;
      $('appTitle').textContent='🌐 '+bundle.patterns.length+' mẫu câu';
      renderLearn();
    }catch(e){
      if(!stillOpen(t))return;
      root.innerHTML=`<section class="gp-panel"><h3>Không tải được mẫu câu</h3><p class="gp-muted">${esc(e?.message||'Vui lòng kiểm tra dữ liệu.')}</p><button class="gp-primary" id="gpRetryLoad" type="button">Thử tải lại</button><button class="gp-secondary" id="gpReturnStudy" type="button">← Về học từ vựng</button></section>`;
      $('gpRetryLoad').onclick=initialize;
      $('gpReturnStudy').onclick=()=>$('modeStudy')?.click();
    }
  }
  function open(){
    if(!uid()||document.querySelector('.app')?.hidden)return;
    if(visible()&&activeOwner===identity())return;
    window.closeExtraModule?.();
    if(typeof stopAutoListen==='function')stopAutoListen();
    if(typeof hideListenChoices==='function')hideListenChoices();
    document.querySelectorAll('#studyMode,#listenMode,#storyMode,#videoMode,#ideasMode,#practiceMode').forEach(el=>el.classList.add('hidden'));
    $('commercialPage').hidden=true;document.querySelector('.filters').classList.add('hidden');
    document.querySelector('.modeSwitch').hidden=false;
    document.querySelector('.modeSwitch').querySelectorAll('button').forEach(b=>b.classList.remove('active'));
    $('appTitle').textContent='🌐 100 mẫu câu';tab.classList.add('active');tab.setAttribute('aria-pressed','true');
    activeOwner=identity();root.classList.remove('hidden');initialize();resetScroll();
  }
  tab.setAttribute('aria-pressed','false');tab.addEventListener('click',open);
})();
