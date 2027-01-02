/* VocabApp — Module luyện tập từ vựng, giai đoạn 2.
 * Dùng dữ liệu data.js, không ghi đè tiến độ học cũ hoặc gọi API AI.
 */
(() => {
  'use strict';
  const root = document.getElementById('practiceMode');
  const tab = document.getElementById('modePractice');
  if (!root || !tab) return;
  const resetScroll=()=>window.vocabLayout ? window.vocabLayout.reset(root) : window.scrollTo(0,0);

  const LANGS = {
    ja: {name:'Tiếng Nhật', flag:'🇯🇵', word:'jp', reading:'kana', level:'JP_ID', locale:'ja-JP', levels:[['5','N5'],['4','N4'],['3','N3'],['2','N2'],['1','N1']], input:'Nhập tiếng Nhật (Kanji hoặc Kana)'},
    en: {name:'Tiếng Anh', flag:'🇬🇧', word:'en', reading:'ipa', level:'EN_ID', locale:'en-US', levels:[['1','A1'],['2','A2'],['3','B1'],['4','B2'],['5','C1'],['6','C2']], input:'Nhập từ tiếng Anh'},
    cn: {name:'Tiếng Trung', flag:'🇨🇳', word:'cn', reading:'pinyin', level:'CN_ID', locale:'zh-CN', levels:[['1','HSK1'],['2','HSK2'],['3','HSK3'],['4','HSK4'],['5','HSK5'],['6','HSK6']], input:'Nhập chữ Hán hoặc Pinyin có dấu'},
    ko: {name:'Tiếng Hàn', flag:'🇰🇷', word:'ko', reading:'koread', level:'KO_ID', locale:'ko-KR', levels:[['1','TOPIK1'],['2','TOPIK2'],['3','TOPIK3'],['4','TOPIK4'],['5','TOPIK5'],['6','TOPIK6']], input:'Nhập Hangul hoặc phiên âm'}
  };
  const CHOICE_COUNT = 3; // Một đáp án đúng + hai đáp án nhiễu.
  const MODES = {
    quiz: {name:'Trắc nghiệm', detail:'Ngoại ngữ → Việt', icon:'☷'},
    flash: {name:'Flashcard', detail:'Lật thẻ ghi nhớ', icon:'▣'},
    reverse: {name:'Việt → Ngoại ngữ', detail:'Chọn đáp án', icon:'⇄'},
    write: {name:'Điền từ', detail:'Tự nhập đáp án', icon:'✎'}
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean = s => String(s ?? '').trim();
  const norm = s => clean(s).normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
  const idOf = (w,i) => String(w.id ?? ('row-'+i));
  const shuffle = input => {
    const a = input.slice();
    for (let i=a.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  };
  // The old study and listening modules continue to own their own state.
  const source = () => typeof vocabularyData !== 'undefined' && Array.isArray(vocabularyData) ? vocabularyData : [];
  const rowsFor = lang => {
    const cfg=LANGS[lang];
    return source().map((w,i)=>({
      id:idOf(w,i), foreign:clean(w[cfg.word]), vi:clean(w.vn), reading:clean(w[cfg.reading]),
      category:clean(w.category), level:cfg.levels.some(([id])=>Number(id)===Number(w[cfg.level]))?String(Number(w[cfg.level])):"100"
    })).filter(w=>w.foreign && w.vi);
  };
  const visible = () => !root.classList.contains('hidden');
  const currentUid = () => clean(window.vocabMember?.uid);
  const preview = () => !!window.vocabMember?.preview;
  const owner = () => currentUid() + (preview() ? '|preview:'+window.vocabMember.preview : '|real');
  const storageKey = () => 'vocab_practice_v1_'+currentUid();
  let settings, session=null, phase='setup', activeOwner='', lastResult=null, saveWarning=false;

  function defaults() {
    if(typeof getVocabularySelection==='function'){
      const shared=getVocabularySelection();
      return {lang:LANGS[shared.lang]?shared.lang:'ja',category:shared.type==='topic'?shared.value:'all',level:shared.type==='level'?shared.value:'all',mode:'quiz',count:10,reading:true};
    }
    const oldLang=document.getElementById('langSelect')?.value;
    const oldCategory=document.getElementById('categorySelect')?.value || 'all';
    const lang=LANGS[oldLang]?oldLang:'ja';
    const oldLevel=LANGS[lang].levels.some(([id])=>id===oldCategory)||oldCategory==='100';
    const cat=rowsFor(lang).some(w=>w.category===oldCategory)?oldCategory:'all';
    return {lang,category:cat,level:oldLevel?oldCategory:'all',mode:'quiz',count:10,reading:true};
  }
  function loadLast() {
    if (!currentUid() || preview()) return null;
    try {
      const val=JSON.parse(localStorage.getItem(storageKey())||'null');
      return val && typeof val==='object' && Number.isInteger(val.total) && val.total>0 &&
        Number.isInteger(val.correct) && val.correct>=0 && val.correct<=val.total && LANGS[val.lang] ? val : null;
    } catch {return null;}
  }
  function saveLast() {
    if (preview() || !currentUid() || owner()!==activeOwner) return;
    try {localStorage.setItem(storageKey(),JSON.stringify(lastResult));}
    catch {saveWarning=true;}
  }
  function stopSpeech() {
    try {window.speechSynthesis?.cancel();} catch {}
  }
  function speak(text,lang) {
    if (!text) return;
    const error=root.querySelector('.vp-audio-status');
    if (error) error.textContent='';
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      if(error) error.textContent='Thiết bị chưa hỗ trợ phát âm.';
      return;
    }
    try {
      stopSpeech();
      const code=lang==='vi'?'vi-VN':LANGS[lang].locale;
      const u=new SpeechSynthesisUtterance(text);
      u.lang=code; u.rate=.85;
      const voices=window.speechSynthesis.getVoices();
      const voice=voices.find(v=>v.lang.toLowerCase()===code.toLowerCase()) ||
        voices.find(v=>v.lang.toLowerCase().split('-')[0]===code.toLowerCase().split('-')[0]);
      if (voice) u.voice=voice;
      else if (voices.length && error) error.textContent='Chưa tìm thấy giọng phát âm phù hợp trên thiết bị.';
      u.onerror=e=>{
        if (error?.isConnected && !['interrupted','canceled'].includes(e.error)) error.textContent='Không phát được âm thanh. Kiểm tra giọng đọc trên thiết bị.';
      };
      window.speechSynthesis.speak(u);
    } catch {if(error) error.textContent='Không thể phát âm trên thiết bị này.';}
  }

  function filtered(all=rowsFor(settings.lang)) {
    return all.filter(w=>(settings.category==='all'||w.category===settings.category) &&
      (settings.level==='all'||w.level===settings.level));
  }
  const promptKey = (w,mode) => norm(mode==='reverse'||mode==='write'?w.vi:w.foreign);
  const answerOf = (w,mode) => mode==='reverse'||mode==='write'?w.foreign:w.vi;
  const uniquePrompts = (items,mode) => {
    const seen=new Set();
    return items.filter(w=>{
      const key=promptKey(w,mode);
      if(!key || seen.has(key))return false;
      seen.add(key);return true;
    });
  };
  const samePromptRows = (word,mode,all) => all.filter(w=>promptKey(w,mode)===promptKey(word,mode));
  function acceptedAnswers(word,mode,all,lang) {
    const values=[];
    // Same displayed prompt may have several translations in the current data.
    for (const w of samePromptRows(word,mode,all)) {
      values.push(answerOf(w,mode));
      if(mode==='write' && lang!=='en' && w.reading) values.push(w.reading);
    }
    return new Set(values.map(norm).filter(Boolean));
  }
  function optionsFor(word,mode,all,preferred) {
    const correct=answerOf(word,mode);
    const notAllowed=new Set(samePromptRows(word,mode,all).map(w=>norm(answerOf(w,mode))));
    const used=new Set([norm(correct)]);
    const opts=[{text:correct,correct:true}];
    // Prefer distractors from the current category/level, then the wider dataset.
    for (const candidate of [...shuffle(preferred),...shuffle(all)]) {
      if(opts.length===CHOICE_COUNT) break;
      const text=answerOf(candidate,mode), key=norm(text);
      if(!key||notAllowed.has(key)||used.has(key)) continue;
      used.add(key);
      opts.push({text,correct:false});
    }
    return shuffle(opts);
  }
  function createQuestions(pool,all,mode,preferred,lang) {
    return pool.map(word=>{
      const q={word,accepted:acceptedAnswers(word,mode,all,lang)};
      if(mode==='quiz'||mode==='reverse') q.options=optionsFor(word,mode,all,preferred);
      return q;
    }).filter(q=>!q.options||q.options.length===CHOICE_COUNT);
  }

  function setupUI() {
    const returning=phase!=='setup';
    phase='setup'; session=null; stopSpeech();
    const all=rowsFor(settings.lang);
    const cfg=LANGS[settings.lang];
    const cats=[...new Set(all.map(w=>w.category).filter(Boolean))];
    if(!cats.includes(settings.category))settings.category='all';
    const inCategory=all.filter(w=>settings.category==='all'||w.category===settings.category);
    const available=uniquePrompts(filtered(all),settings.mode).length;
    const isChoice=['quiz','reverse'].includes(settings.mode);
    const usable=isChoice ? new Set(all.map(w=>norm(answerOf(w,settings.mode)))).size>=CHOICE_COUNT : true;
    const count=Math.min(settings.count,available);
    const last=lastResult;
    root.innerHTML=`
      <section class="vp-panel vp-setup">
        <div class="vp-heading"><div><h3>Luyện tập từ vựng</h3><p>Chọn cách học phù hợp với bạn.</p></div><span class="vp-free">FREE</span></div>
        <div class="vp-field vp-nav-legacy"><label for="vpLang">Ngôn ngữ học</label><select id="vpLang">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" ${k===settings.lang?'selected':''}>${v.flag} ${v.name} – Tiếng Việt</option>`).join('')}</select></div>
        <div class="vp-fields vp-nav-legacy">
          <div class="vp-field"><label for="vpCategory">Chủ đề</label><select id="vpCategory"><option value="all">Tất cả chủ đề</option>${cats.map(c=>`<option value="${esc(c)}" ${settings.category===c?'selected':''}>${esc(c)}</option>`).join('')}</select></div>
          <div class="vp-field"><label for="vpLevel">Cấp độ</label><select id="vpLevel"><option value="all">Tất cả cấp độ</option>${[...cfg.levels,['100','Chưa phân cấp']].map(([k,v])=>`<option value="${k}" ${settings.level===k?'selected':''}>${v} (${inCategory.filter(w=>w.level===k).length})</option>`).join('')}</select></div>
        </div>
        <p class="vp-muted vp-available">${filtered(all).length} từ phù hợp · ${available} câu hỏi khác nhau</p>
        <div class="vp-label">Hình thức luyện tập</div>
        <div class="vp-modes">${Object.entries(MODES).map(([key,m])=>`<button type="button" class="vp-mode ${key===settings.mode?'vp-selected':''}" data-vp-mode="${key}" aria-pressed="${key===settings.mode}"><span class="vp-mode-icon" aria-hidden="true">${m.icon}</span><span><strong>${m.name}</strong><small>${m.detail}</small></span></button>`).join('')}</div>
        <div class="vp-fields vp-pref">
          <div class="vp-field"><label for="vpCount">Số câu mỗi lượt</label><select id="vpCount">${[3,10,20,30,50].map(n=>`<option value="${n}" ${n===settings.count?'selected':''}>${n} câu</option>`).join('')}</select></div>
          <label class="vp-check"><input id="vpReading" type="checkbox" ${settings.reading?'checked':''}> Hiện phiên âm</label>
        </div>
        <button type="button" class="vp-primary" id="vpStart" ${count&&usable?'':'disabled'}>Bắt đầu luyện tập${count&&usable?' · '+count+' câu':''} →</button>
        ${!count?'<p class="vp-note" role="status">Chưa có từ phù hợp. Hãy đổi chủ đề hoặc cấp độ.</p>':''}
        ${!usable?'<p class="vp-note" role="status">Không đủ 3 đáp án khác nhau. Hãy chọn Flashcard hoặc Điền từ.</p>':''}
        ${last?`<div class="vp-last"><span>Lượt luyện gần nhất · ${esc(LANGS[last.lang].name)}</span><strong>${last.correct}/${last.total} đúng</strong></div>`:''}
        <p class="vp-muted vp-local">${preview()?'Đang xem trước · Không lưu kết quả vào tài khoản thật.':'Kết quả gần nhất được lưu riêng trên thiết bị này.'}</p>
      </section>`;
    root.querySelector('#vpLang').onchange=e=>{settings.lang=e.target.value;settings.level='all';setupUI();};
    root.querySelector('#vpCategory').onchange=e=>{settings.category=e.target.value;setupUI();};
    root.querySelector('#vpLevel').onchange=e=>{settings.level=e.target.value;setupUI();};
    root.querySelector('#vpCount').onchange=e=>{settings.count=Number(e.target.value);setupUI();};
    root.querySelector('#vpReading').onchange=e=>{settings.reading=e.target.checked;};
    root.querySelectorAll('[data-vp-mode]').forEach(b=>b.onclick=()=>{settings.mode=b.dataset.vpMode;setupUI();});
    root.querySelector('#vpStart').onclick=()=>startRound();
    if(returning)resetScroll();
  }

  function startRound(retryWords=null) {
    if(!visible()||owner()!==activeOwner) return;
    const all=rowsFor(settings.lang);
    const preferred=filtered(all);
    const pool=retryWords ? retryWords.slice() : uniquePrompts(shuffle(preferred),settings.mode).slice(0,settings.count);
    const questions=createQuestions(pool,all,settings.mode,preferred,settings.lang);
    if(!questions.length){setupUI();return;}
    session={questions,index:0,answers:[],flip:false,review:!!retryWords,mode:settings.mode,lang:settings.lang,
      reading:settings.reading,finished:false};
    phase='question'; renderQuestion(true);
  }
  function leaveToSetup() {
    if (session?.answers.length && !session.finished &&
      !window.confirm('Dừng lượt hiện tại và chọn bài mới? Kết quả lượt chưa hoàn thành sẽ không được lưu.')) return;
    setupUI();
  }
  function audioButton(lang,extra='') {
    return `<button type="button" class="vp-audio" data-vp-speak="${lang}" ${extra} aria-label="Nghe phát âm" title="Nghe phát âm">🔊</button>`;
  }
  function renderQuestion(focus=false) {
    const s=session;
    if(!s||s.finished||!visible()||owner()!==activeOwner)return;
    stopSpeech();
    const q=s.questions[s.index], w=q.word, mode=s.mode, cfg=LANGS[s.lang];
    const a=s.answers[s.index];
    const wrong=s.answers.filter(x=>!x.correct).length, correct=s.answers.length-wrong;
    const reverse=mode==='reverse'||mode==='write', prompt=reverse?w.vi:w.foreign;
    const title=mode==='flash'?'Bạn có nhớ nghĩa của từ này?':mode==='write'?'Nhập từ tương ứng':reverse?'Chọn từ tương ứng':'Từ này có nghĩa là gì?';
    const readVisible=!reverse&&s.reading&&w.reading;
    const progress=Math.round(s.answers.length/s.questions.length*100);
    const questionLang=reverse?'vi':s.lang;
    root.innerHTML=`
      <section class="vp-panel vp-round">
        <div class="vp-round-top"><div><small>${cfg.flag} ${cfg.name} · ${MODES[mode].name}</small><strong>${s.review?'Ôn từ sai':'Câu hỏi'} ${s.index+1}/${s.questions.length}</strong></div><button type="button" class="vp-quiet" id="vpChange">Đổi bài</button></div>
        <div class="vp-score"><span class="vp-correct">✓ ${correct} đúng</span><span class="vp-wrong">× ${wrong} sai</span></div>
        <div class="vp-progress" role="progressbar" aria-label="Tiến độ luyện tập" aria-valuemin="0" aria-valuemax="${s.questions.length}" aria-valuenow="${s.answers.length}"><span style="width:${progress}%"></span></div>
        <div class="vp-prompt" id="vpPrompt" tabindex="-1">
          <small>${title}</small>
          <div class="vp-wordline"><div class="vp-word" lang="${reverse?'vi':cfg.locale}">${esc(prompt)}</div>${audioButton(questionLang)}</div>
          ${readVisible?`<div class="vp-reading">${esc(w.reading)}</div>`:''}
          ${mode==='flash'?(s.flip?`<div class="vp-flipped" lang="vi">${esc(w.vi)}</div>`:'<button class="vp-secondary" id="vpFlip" type="button">↻ Lật thẻ xem nghĩa</button>'):''}
        </div>
        <div class="vp-audio-status vp-muted" role="status"></div>
        ${q.options?`<div class="vp-options">${q.options.map((o,i)=>`<button type="button" data-vp-option="${i}" class="vp-option ${a&&o.correct?'vp-option-right':a&&a.option===i?'vp-option-fail':''}" ${a?'disabled':''}><span class="vp-letter">${'ABC'[i]}</span><span lang="${reverse?cfg.locale:'vi'}">${esc(o.text)}</span>${a&&o.correct?'<span class="vp-mark" aria-label="Đáp án đúng">✓</span>':a&&a.option===i?'<span class="vp-mark" aria-label="Đáp án sai">×</span>':''}</button>`).join('')}</div>`:''}
        ${mode==='flash'?`<div class="vp-fields"><button id="vpForgot" class="vp-secondary" type="button" ${!s.flip||a?'disabled':''}>Chưa nhớ</button><button id="vpKnown" class="vp-primary" type="button" ${!s.flip||a?'disabled':''}>Đã nhớ ✓</button></div>`:''}
        ${mode==='write'?`<form id="vpWriteForm" class="vp-write"><label for="vpInput">${esc(cfg.input)}</label><input id="vpInput" name="answer" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Nhập từ vựng…" maxlength="200" value="${esc(a?.typed||'')}" ${a?'disabled':''} required>${!a?'<button class="vp-primary" id="vpCheck" type="submit">Kiểm tra đáp án</button>':''}</form>`:''}
        ${a?`<div class="vp-feedback ${a.correct?'vp-feedback-right':'vp-feedback-fail'}" role="status"><strong>${mode==='flash'?(a.correct?'Đã ghi nhớ':'Hãy ôn lại từ này'):(a.correct?'Chính xác!':'Chưa chính xác. Ghi nhớ lại nhé!')}</strong><div class="vp-feedback-word"><span lang="${cfg.locale}">${esc(w.foreign)}</span> ${audioButton(s.lang,'data-vp-answer="1"')}</div>${s.reading&&w.reading?`<small>${esc(w.reading)}</small>`:''}<div>${esc(w.vi)}</div></div><button type="button" id="vpNext" class="vp-primary">${s.index===s.questions.length-1?'Xem kết quả':'Câu tiếp theo'} →</button>`:''}
      </section>`;
    root.querySelector('#vpChange').onclick=leaveToSetup;
    root.querySelectorAll('[data-vp-speak]').forEach(b=>b.onclick=()=>speak(b.dataset.vpAnswer?w.foreign:prompt,b.dataset.vpSpeak));
    root.querySelectorAll('[data-vp-option]').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.vpOption);
      answer({correct:q.options[i].correct,option:i});
    });
    const flip=root.querySelector('#vpFlip');
    if(flip)flip.onclick=()=>{s.flip=true;renderQuestion();root.querySelector('#vpForgot')?.focus({preventScroll:true});};
    const forgot=root.querySelector('#vpForgot'), known=root.querySelector('#vpKnown');
    if(forgot)forgot.onclick=()=>answer({correct:false});
    if(known)known.onclick=()=>answer({correct:true});
    const form=root.querySelector('#vpWriteForm');
    if(form&&!a)form.onsubmit=e=>{
      e.preventDefault();const typed=clean(root.querySelector('#vpInput').value);
      if(typed)answer({correct:q.accepted.has(norm(typed)),typed});
    };
    const next=root.querySelector('#vpNext');
    if(next)next.onclick=()=>{
      if(s.index===s.questions.length-1)finish();
      else{s.index++;s.flip=false;renderQuestion(true);}
    };
    if(focus){root.querySelector('#vpPrompt')?.focus({preventScroll:true});resetScroll();}
  }
  function answer(value) {
    if(!session||session.finished||session.answers[session.index]||owner()!==activeOwner||!visible())return;
    session.answers.push(value);
    renderQuestion();
    root.querySelector('#vpNext')?.focus({preventScroll:true});
  }
  function finish() {
    const s=session;
    if(!s||s.finished||s.answers.length!==s.questions.length||owner()!==activeOwner)return;
    s.finished=true; phase='result';stopSpeech();
    const correct=s.answers.filter(a=>a.correct).length;
    lastResult={lang:s.lang,mode:s.mode,total:s.questions.length,correct,date:Date.now()};
    saveWarning=false;saveLast();renderResult();
  }
  function renderResult() {
    const s=session;
    const correct=s.answers.filter(x=>x.correct).length, total=s.questions.length;
    const wrong=s.questions.filter((_,i)=>!s.answers[i].correct);
    const percent=Math.round(correct/total*100);
    const cfg=LANGS[s.lang];
    root.innerHTML=`
      <section class="vp-panel vp-result">
        <div class="vp-result-title"><small>${cfg.flag} ${cfg.name} · ${MODES[s.mode].name}</small><h3>Hoàn thành bài luyện tập!</h3></div>
        <div class="vp-ring" style="--vp-percent:${percent}%"><div><strong>${percent}%</strong><small>Chính xác</small></div></div>
        <div class="vp-fields vp-result-stats"><div><strong class="vp-correct">${correct}</strong><span>${s.mode==='flash'?'Đã nhớ':'Trả lời đúng'}</span></div><div><strong class="vp-wrong">${wrong.length}</strong><span>Cần ôn lại</span></div></div>
        ${wrong.length?`<div class="vp-review"><h4>Những từ cần ôn lại</h4>${wrong.map((q,i)=>`<div class="vp-review-row"><div><strong lang="${cfg.locale}">${esc(q.word.foreign)}</strong>${s.reading&&q.word.reading?`<small>${esc(q.word.reading)}</small>`:''}<span>${esc(q.word.vi)}</span></div><button type="button" class="vp-audio" data-vp-review="${i}" aria-label="Nghe ${esc(q.word.foreign)}">🔊</button></div>`).join('')}</div>`: '<p class="vp-perfect">Bạn đã hoàn thành đúng tất cả các câu.</p>'}
        <div class="vp-audio-status vp-muted" role="status"></div>
        ${wrong.length?'<button type="button" id="vpRetry" class="vp-primary">↻ Luyện lại những từ sai</button>':''}
        <button type="button" id="vpAgain" class="vp-secondary">Luyện một lượt mới</button>
        <button type="button" id="vpSetup" class="vp-quiet vp-full">← Chọn bài luyện tập khác</button>
        <p class="vp-muted vp-local" role="status">${preview()?'Chế độ xem trước: không lưu vào tài khoản thật.':saveWarning?'Không thể lưu kết quả trên thiết bị.':'Đã lưu kết quả gần nhất trên thiết bị.'}</p>
      </section>`;
    root.querySelectorAll('[data-vp-review]').forEach(b=>b.onclick=()=>speak(wrong[Number(b.dataset.vpReview)].word.foreign,s.lang));
    const retry=root.querySelector('#vpRetry');
    if(retry)retry.onclick=()=>startRound(wrong.map(q=>q.word));
    root.querySelector('#vpAgain').onclick=()=>startRound();
    root.querySelector('#vpSetup').onclick=setupUI;
    resetScroll();
  }

  // Called before changing the common language/filter; do not lose an unfinished round silently.
  window.vocabPracticeNavigation={
    apply(next){
      if(!visible()||owner()!==activeOwner||!settings)return true;
      if(!LANGS[next.lang])return false;
      if(phase==='question'&&session?.answers.length&&!session.finished&&
        !window.confirm('Đổi ngôn ngữ hoặc bộ lọc sẽ dừng lượt luyện hiện tại. Tiếp tục?'))return false;
      settings.lang=next.lang;
      settings.category=next.type==='topic'?next.value:'all';
      settings.level=next.type==='level'?next.value:'all';
      setupUI();
      return true;
    }
  };
  function close() {
    if (!visible()) return;
    stopSpeech(); root.classList.add('hidden'); root.replaceChildren();
    tab.classList.remove('active'); tab.setAttribute('aria-pressed','false');
    session=null; phase='setup';activeOwner='';settings=null;lastResult=null;saveWarning=false;
  }
  // Existing lifecycle hooks close the practice page on navigation, logout,
  // account/plan changes and admin preview. Story calls closeVideoModule directly.
  const closeExtra=window.closeExtraModule;
  window.closeExtraModule=function(){close();return closeExtra?.apply(this,arguments);};
  const closeVideo=window.closeVideoModule;
  window.closeVideoModule=function(){close();return closeVideo?.apply(this,arguments);};

  function open() {
    if(!currentUid()||document.querySelector('.app')?.hidden) return;
    if(visible()&&owner()===activeOwner)return;
    window.closeExtraModule?.();
    if(typeof stopAutoListen==='function')stopAutoListen();
    if(typeof hideListenChoices==='function')hideListenChoices();
    document.querySelectorAll('#studyMode,#listenMode,#storyMode,#videoMode,#ideasMode').forEach(el=>el.classList.add('hidden'));
    document.getElementById('commercialPage').hidden=true;
    document.querySelector('.filters').classList.add('hidden');
    document.querySelector('.modeSwitch').hidden=false;
    document.querySelector('.modeSwitch').querySelectorAll('button').forEach(b=>b.classList.remove('active'));
    document.getElementById('appTitle').textContent='🧠 Luyện tập từ vựng';
    tab.classList.add('active');tab.setAttribute('aria-pressed','true');
    activeOwner=owner();settings=defaults();lastResult=loadLast();
    root.classList.remove('hidden');setupUI();resetScroll();
  }
  tab.setAttribute('aria-pressed','false');
  tab.addEventListener('click',open);
})();
