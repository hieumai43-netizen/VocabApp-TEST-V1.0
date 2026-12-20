(() => {
  'use strict';
  const base = new URL('free-content/',document.baseURI);
  const allowed = /^(?:catalog|\d{2})\.json$/;
  let pending;
  async function get(name){
    if(!allowed.test(name))throw Error('Nội dung không hợp lệ');
    const res=await fetch(new URL(name,base),{cache:'no-cache'});
    if(!res.ok)throw Error('Không tải được thư viện');
    return res.json();
  }
  const library = {
    load(){
      return pending||(pending=get('catalog.json').then(async c=>{
        if(c.schemaVersion!==2)throw Error('Danh mục không được hỗ trợ');
        const [stories,videos]=await Promise.all([Promise.all(c.stories.map(get)),Promise.all(c.videos.map(get))]);
        return {stories,videos};
      }).catch(e=>{pending=null;throw e}));
    },
    async mount(root,personal={}){
      const ui=window.learningUI,cap=window.freeCaptions,panel=document.createElement('section');
      panel.className='storyPanel';root.prepend(panel);
      panel.textContent='Đang tải thư viện…';
      try{
        const {videos}=await library.load();
        if(!panel.isConnected)return;
        let category='music',state={query:'',page:0},active=null,lang='ja',mode='read',display='both',size=19,showRead=false,player=null,overrides={},tracks={},offset=0,loop=null,frame=0,lastMarkup='';
        panel.innerHTML=`<div data-library-head><h3>🎬 Âm nhạc & video</h3><div class="storyRow" data-categories><button data-kind="music" class="selected">♫ Âm nhạc</button><button data-kind="review">▶ Video kể chuyện</button></div></div><div data-list></div><div data-personal hidden><button class="libraryBack" data-personal-back>‹ Về thư viện</button><div data-personal-host></div></div><div data-detail hidden><button class="libraryBack" data-back>‹ Về thư viện</button><h2 class="storyTitle" data-title></h2><p class="storyHint" data-meta></p><div data-player></div><p class="freePlayerStatus" data-status role="status" hidden></p><div class="storyRow freePlayback" data-controls><button data-seek="-10">↶ 10 giây</button><button data-seek="10">10 giây ↷</button><button data-loop disabled>Lặp câu</button><select data-rate aria-label="Tốc độ phát"><option value=".75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></div><div class="storyRow learningLang"></div><div class="storyRow" data-modes><button data-mode="read" class="selected">Nội dung song ngữ</button><button data-mode="vocab">Giải thích từ vựng</button></div><div data-caption><div class="storyRow" data-display><button data-view="both" class="selected">Song ngữ</button><button data-view="original">Chỉ ngoại ngữ</button><button data-view="vi">Chỉ tiếng Việt</button><button data-reading aria-pressed="false">Phiên âm</button><button data-size="-2">A−</button><button data-size="2">A+</button></div><div class="freeCaptionNow"><div data-info></div><div class="freeCaptionProgress" aria-hidden="true"><span data-progress></span></div></div><p class="freeCaptionClock" data-clock></p><p class="storyHint" data-note></p><button data-review>Đề xuất sửa phụ đề</button><div data-review-form></div><details class="freeCaptionOptions"><summary>Phụ đề & đồng bộ</summary><div class="storyRow"><button data-offset="-0.5">−0,5 giây</button><span data-offset-label>0 giây</span><button data-offset="0.5">+0,5 giây</button><button data-reset-offset>Đặt lại</button></div><label>Ngôn ngữ của tệp phụ đề</label><select data-import-lang aria-label="Ngôn ngữ phụ đề"><option value="ja">Tiếng Nhật</option><option value="en">Tiếng Anh</option><option value="cn">Tiếng Trung</option><option value="ko">Tiếng Hàn</option><option value="vi">Tiếng Việt</option></select><input data-caption-file type="file" accept=".lrc,.srt,.vtt,.json" aria-label="Nhập tệp phụ đề"><p class="storyHint">Nhập tệp lời gốc và tệp dịch tiếng Việt có mốc thời gian, hoặc một tệp JSON song ngữ. Phụ đề nhập được lưu riêng trên thiết bị.</p><button data-clear-caption>Xóa phụ đề đã nhập</button><p data-caption-status role="status"></p></details></div><div data-words hidden></div></div>`;
        const q=s=>panel.querySelector(s),detail=q('[data-detail]'),list=q('[data-list]');
        function unlock(){loop=null;const b=q('[data-loop]');b.textContent='Lặp câu';b.classList.remove('selected');}
        function stopMedia(){
          cancelAnimationFrame(frame);unlock();
          if(player){player.pause();player.removeAttribute('src');player.load();player=null;}
          q('[data-player]').replaceChildren();
          window.speechSynthesis?.cancel();
        }
        function status(message){q('[data-status]').textContent=message;q('[data-status]').hidden=!message}
        function updateTracks(){tracks=cap.tracks(active,overrides);lastMarkup='';unlock();}
        function currentCue(){const t=(player?.currentTime||0)-offset;return cap.at(tracks[lang]||[],t)||cap.at(tracks.vi||[],t);}
        const clock=t=>{t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0');};
        function paintInfo(){
          if(!active||!player)return;
          const t=player.currentTime-offset,foreign=cap.at(tracks[lang]||[],t),vi=cap.at(tracks.vi||[],t),cue=currentCue();
          const hasForeign=!!tracks[lang]?.length,hasVi=!!tracks.vi?.length;
          let html='';
          if(!hasForeign&&!hasVi){
            html='<p class="storyHint">Chưa có phụ đề đồng bộ cho nội dung này.</p><button data-open-caption>Thêm phụ đề</button>';
          }else{
            const first=display!=='vi'?(foreign?ui.escape(foreign[lang]):(hasForeign?'':'Chưa có phụ đề ngoại ngữ')):'';
            const reading=showRead&&display!=='vi'&&foreign?`<p class="learningPronunciation">${ui.escape(window.learningPronunciation.get(foreign,lang)||'Chưa có phiên âm')}</p>`:'';
            const second=display!=='original'?(vi?ui.escape(vi.vi):(hasVi?'':'Chưa có phụ đề tiếng Việt')):'';
            html=`<div class="freeInfoRow">${first?`<p data-foreign style="font-size:${size}px">${first}</p>`:''}${reading}${second?`<p class="translation">${second}</p>`:''}${!first&&!second?'<p class="storyHint">♪</p>':''}</div>`;
          }
          if(lastMarkup!==html){q('[data-info]').innerHTML=html;lastMarkup=html;const b=q('[data-open-caption]');if(b)b.onclick=()=>{const details=q('.freeCaptionOptions');details.open=true;details.scrollIntoView({block:'nearest',behavior:'smooth'});};}
          q('[data-progress]').style.width=cue?Math.max(0,Math.min(100,100*(t-cue.start)/(cue.end-cue.start)))+'%':'0%';
          q('[data-clock]').textContent=clock(player.currentTime)+(Number.isFinite(player.duration)?' / '+clock(player.duration):'');
          q('[data-loop]').disabled=!cue&&!loop;
          q('[data-offset-label]').textContent=(offset>0?'+':'')+offset.toLocaleString('vi-VN')+' giây';
        }
        function tick(){
          if(!player||!panel.isConnected||player.paused)return;
          if(loop&&player.currentTime>=loop.end+offset)player.currentTime=Math.max(0,loop.start+offset);
          paintInfo();frame=requestAnimationFrame(tick);
        }
        function refresh(){
          if(!active)return;
          q('.learningLang').innerHTML=ui.languageButtons(lang);
          q('.learningLang').querySelectorAll('button').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;q('[data-import-lang]').value=lang;unlock();refresh()});
          q('[data-words]').innerHTML=ui.words(active.words,lang,active.vocabNote);
          q('[data-words]').hidden=mode!=='vocab';
          q('[data-caption]').hidden=mode!=='read';
          q('[data-modes]').querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.dataset.mode===mode));
          q('[data-display]').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===display));
          const readButton=q('[data-reading]');readButton.classList.toggle('selected',showRead);readButton.setAttribute('aria-pressed',String(showRead));readButton.disabled=display==='vi';
          paintInfo();
        }
        function showList(){
          if(!panel.isConnected)return;
          personal.hide?.();stopMedia();active=null;
          q('[data-library-head]').hidden=false;q('[data-personal]').hidden=true;detail.hidden=true;list.hidden=false;
          ui.list(list,videos.filter(x=>x.kind===category),choose,{...state,onState:v=>state=v});
        }
        function choose(item){
          stopMedia();q('[data-library-head]').hidden=true;list.hidden=true;
          if(item.own){detail.hidden=true;q('[data-personal]').hidden=false;personal.open?.(item,q('[data-personal-host]'));return;}
          q('[data-review-form]').replaceChildren();active=item;lang=ui.langs[item.language]?item.language:'ja';mode='read';display='both';size=19;offset=0;overrides=cap.read(item);updateTracks();detail.hidden=false;q('[data-import-lang]').value=lang;q('[data-caption-status]').textContent='';q('[data-caption-file]').value='';q('.freeCaptionOptions').open=false;
          q('[data-title]').textContent=item.title;
          q('[data-meta]').textContent=[item.artist,item.category,item.duration,'Free'].filter(Boolean).join(' · ');
          q('[data-note]').textContent=item.note||'';
          const host=q('[data-player]');
          player=document.createElement(item.mediaType==='audio'?'audio':'video');
          player.controls=true;player.preload='metadata';player.setAttribute('playsinline','');player.setAttribute('aria-label',item.title);
          if(item.mediaType==='audio'){
            const wrap=document.createElement('div');wrap.className='freeAudio';wrap.innerHTML=ui.coverHTML(item)+`<b>${ui.escape(item.title)}</b><small>${ui.escape(item.artist||item.category)}</small>`;wrap.append(player);host.append(wrap);
          }else{player.className='adaptiveVideo';host.append(player);}
          const mountedPlayer=player;player.addEventListener('error',()=>{if(player===mountedPlayer)status('Không phát được nội dung. Kiểm tra kết nối hoặc thử trình duyệt khác.')});
          const update=()=>{if(player===mountedPlayer)paintInfo()};
          for(const event of ['timeupdate','seeked','loadedmetadata','durationchange','pause','ended'])player.addEventListener(event,update);
          player.addEventListener('playing',()=>{if(player===mountedPlayer){cancelAnimationFrame(frame);tick();}});
          player.addEventListener('seeking',()=>{if(player===mountedPlayer&&loop&&(player.currentTime<loop.start+offset-.1||player.currentTime>loop.end+offset+.1))unlock();});
          player.src=item.media;status('');q('[data-rate]').value='1';
          refresh();q('[data-title]').scrollIntoView({block:'start',behavior:'smooth'});
        }
        q('[data-review]').onclick=()=>{if(!active||!player)return;player.pause();const t=player.currentTime-offset;const idx=(active.cues||[]).findIndex(c=>c.start<=t&&t<c.end);const host=q('[data-review-form]');host.replaceChildren();if(idx<0){host.textContent='Chưa có đoạn phụ đề gốc tại thời điểm này.';return;}const item=active,c=item.cues[idx];const select=document.createElement('select');for(const l of ['vi','ja','en','cn','ko'])select.add(new Option(l,l));select.value=lang;const old=document.createElement('p'),input=document.createElement('textarea'),send=document.createElement('button'),msg=document.createElement('p');const change=()=>{old.textContent='Gốc: '+(c[select.value]||'');input.value=c[select.value]||'';};select.onchange=change;change();send.textContent='Gửi đề xuất';send.onclick=async()=>{send.disabled=true;try{if(window.vocabMember.preview)throw Error('Không gửi trong chế độ xem trước');await window.vocabMember.reviewApi('/review/submit',{item:item.id,idx,lang:select.value,old:c[select.value]||'',proposed:input.value,start:c.start,end:c.end});msg.textContent='Đã gửi chờ duyệt';}catch(e){msg.textContent=e.message;}finally{send.disabled=false;}};host.append(select,old,input,send,msg);};
        q('[data-back]').onclick=showList;q('[data-personal-back]').onclick=showList;personal.refresh=showList;
        q('[data-categories]').querySelectorAll('button').forEach(b=>b.onclick=()=>{category=b.dataset.kind;state={query:'',page:0};q('[data-categories]').querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b));showList()});
        q('[data-modes]').querySelectorAll('button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;if(mode==='vocab')player?.pause();window.speechSynthesis?.cancel();refresh()});
        q('[data-display]').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.hasAttribute('data-reading'))showRead=!showRead;else if(b.dataset.view)display=b.dataset.view;else size=Math.max(14,Math.min(34,size+Number(b.dataset.size)));refresh()});
        q('[data-controls]').querySelectorAll('[data-seek]').forEach(b=>b.onclick=()=>{if(player&&Number.isFinite(player.duration)){unlock();player.currentTime=Math.max(0,Math.min(player.duration,player.currentTime+Number(b.dataset.seek)))}});
        q('[data-rate]').onchange=e=>{if(player)player.playbackRate=Number(e.target.value)};
        q('[data-loop]').onclick=()=>{if(loop){unlock();return;}const cue=currentCue();if(!cue||!player)return;loop=cue;q('[data-loop]').textContent='Dừng lặp';q('[data-loop]').classList.add('selected');player.currentTime=Math.max(0,cue.start+offset);player.play().catch(()=>{});};
        q('.freeCaptionOptions').querySelectorAll('[data-offset]').forEach(b=>b.onclick=()=>{offset=Math.max(-30,Math.min(30,offset+Number(b.dataset.offset)));unlock();paintInfo();});
        q('[data-reset-offset]').onclick=()=>{offset=0;unlock();paintInfo();};
        q('[data-caption-file]').onchange=async e=>{
          const file=e.target.files?.[0],item=active,selected=q('[data-import-lang]').value;if(!file||!item)return;
          const msg=q('[data-caption-status]');
          try{
            if(file.size>2*1024*1024)throw Error('Tệp phụ đề quá lớn (tối đa 2 MB).');
            const duration=Number.isFinite(player?.duration)?player.duration:Infinity;
            const rows=cap.parse(await file.text(),file.name,selected,duration);
            if(active!==item)return;
            for(const l of cap.languages){const tr=cap.track(rows,l);if(tr.length)overrides[l]=tr;}
            const saved=cap.save(item,overrides);updateTracks();refresh();
            msg.textContent='Đã nhập '+rows.length+' mốc phụ đề.'+(saved?'':' Chỉ lưu trong phiên hiện tại; thiết bị không đủ bộ nhớ.');
          }catch(err){if(active===item)msg.textContent=err.message||'Không đọc được phụ đề.';}
          finally{if(active===item)e.target.value='';}
        };
        q('[data-clear-caption]').onclick=()=>{if(!active)return;overrides={};const saved=cap.save(active,overrides);updateTracks();refresh();q('[data-caption-status]').textContent=saved?'Đã xóa phụ đề nhập.':'Đã xóa trong phiên hiện tại.';};
        showList();
      }catch(e){
        if(panel.isConnected){panel.textContent='Không tải được thư viện. ';const retry=document.createElement('button');retry.textContent='Tải lại';retry.onclick=()=>{panel.remove();library.mount(root,personal)};panel.append(retry);}
      }
    }
  };
  window.freeLibrary=library;
})();
