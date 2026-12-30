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
        let category='review',state={query:'',page:0},active=null,lang='ja',mode='read',tier='free',display='both',size=19,showRead=false,player=null,overrides={},tracks={},offset=0,loop=null,frame=0,lastMarkup='';
        panel.innerHTML=`<div data-library-head><h3>🎬 Âm nhạc & video</h3><div class="storyRow" data-categories><button data-kind="music">♫ Âm nhạc</button><button data-kind="review" class="selected">▶ Video kể chuyện</button></div></div><div data-list></div><div data-personal hidden><button class="libraryBack" data-personal-back>‹ Về thư viện</button><div data-personal-host></div></div><div data-detail hidden><div data-detail-head><button class="libraryBack" data-back>‹ <span>Thư viện</span></button><div class="vsLessonTitle"><h2 class="storyTitle" data-title></h2><p class="storyHint" data-meta></p></div></div><div data-player></div><p class="freePlayerStatus" data-status role="status" hidden></p><div class="storyRow freePlayback" data-controls><button data-seek="-10">↶ 10 giây</button><button data-seek="10">10 giây ↷</button><button data-loop disabled>Lặp câu</button><select data-rate aria-label="Tốc độ phát"><option value=".75">0.75×</option><option value="1" selected>1×</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option></select></div><div class="storyRow learningLang"></div><div class="storyRow" data-modes><button data-mode="read" class="selected">Nội dung song ngữ</button><button data-mode="vocab">Từ vựng</button></div><div data-caption><div class="freeCaptionNow"><div data-info></div><div class="freeCaptionProgress" aria-hidden="true"><span data-progress></span></div></div><div class="vsCaptionTools"><p class="freeCaptionClock" data-clock></p><button data-cue-speech hidden>♪ Nghe câu</button><button data-reading aria-pressed="false">Phiên âm</button><span data-video-links></span></div><details class="freeCaptionOptions"><summary>Hiển thị & đồng bộ phụ đề</summary><div class="storyRow" data-display><button data-view="both" class="selected">Song ngữ</button><button data-view="original">Chỉ ngoại ngữ</button><button data-view="vi">Chỉ tiếng Việt</button><button data-size="-2">A−</button><button data-size="2">A+</button></div><p class="storyHint" data-note></p><button data-review>Đề xuất sửa phụ đề</button><div data-review-form></div><div class="storyRow"><button data-offset="-0.5">−0,5 giây</button><span data-offset-label>0 giây</span><button data-offset="0.5">+0,5 giây</button><button data-reset-offset>Đặt lại</button></div><label>Ngôn ngữ của tệp phụ đề</label><select data-import-lang aria-label="Ngôn ngữ phụ đề"><option value="ja">Tiếng Nhật</option><option value="en">Tiếng Anh</option><option value="cn">Tiếng Trung</option><option value="ko">Tiếng Hàn</option><option value="vi">Tiếng Việt</option></select><input data-caption-file type="file" accept=".lrc,.srt,.vtt,.json" aria-label="Nhập tệp phụ đề"><p class="storyHint">Nhập tệp lời gốc và tệp dịch tiếng Việt có mốc thời gian, hoặc một tệp JSON song ngữ. Phụ đề nhập được lưu riêng trên thiết bị.</p><button data-clear-caption>Xóa phụ đề đã nhập</button><p data-caption-status role="status"></p></details></div><div data-study-menu hidden></div><div data-words hidden></div></div>`;
        const q=s=>panel.querySelector(s),detail=q('[data-detail]'),list=q('[data-list]');
        function unlock(){loop=null;const b=q('[data-loop]');b.textContent='Lặp câu';b.classList.remove('selected');}
        function stopMedia(){
          cancelAnimationFrame(frame);unlock();root.closest('.app')?.classList.remove('vsVideoFocus');
          if(player){player.pause();if(player.youtube)player.dispose();else{player.removeAttribute('src');player.load();}player=null;}
          q('[data-player]').replaceChildren();
          window.speechSynthesis?.cancel();
        }
        root._freeLibraryDispose=stopMedia;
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
            const reading=showRead&&display!=='vi'&&foreign?`<p class="learningPronunciation">${ui.escape(window.learningPronunciation.get(foreign,lang)||(lang==='en'?'IPA có trong bảng từ vựng; dùng nút nghe câu để luyện phát âm.':'Chưa có phiên âm'))}</p>`:'';
            const second=display!=='original'&&(lang!=='vi'||display==='vi')?(vi?ui.escape(vi.vi):(hasVi?'':'Chưa có phụ đề tiếng Việt')):'';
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
        function refresh(renderStudy=true){
          if(!active)return;
          const rich=!!active.lessonFile;
          q('.learningLang').innerHTML=rich?Object.entries({vi:'Việt',ja:'Nhật',en:'Anh',cn:'Trung',ko:'Hàn'}).map(([l,label])=>'<button type="button" data-lang="'+l+'" class="'+(lang===l?'selected':'')+'" aria-pressed="'+(lang===l)+'">'+label+'</button>').join(''):ui.languageButtons(lang);
          q('.learningLang').querySelectorAll('button').forEach(b=>b.onclick=()=>{lang=b.dataset.lang;q('[data-import-lang]').value=lang;unlock();refresh()});
          q('[data-words]').hidden=mode==='read';
          if(mode==='read'){q('[data-words]')._vsSerial=null;q('[data-words]').replaceChildren();}
          else if(renderStudy)window.vocabLesson.render(q('[data-words]'),active,lang,mode,{tier,onNotebook(){mode='notebook';refresh();q('[data-study-menu]').scrollIntoView({block:'start',behavior:'smooth'});}});
          q('[data-cue-speech]').hidden=!rich;
          q('[data-caption]').hidden=!rich&&mode!=='read';
          q('[data-modes]').hidden=rich;
          q('[data-study-menu]').hidden=!rich;
          if(rich&&renderStudy)window.vocabLesson.menu(q('[data-study-menu]'),active,tier,mode,{
            onTier(next){tier=next;mode='read';refresh();},
            onMode(next){mode=next;if(mode!=='read'){player?.pause();window.speechSynthesis?.cancel();}refresh();
              if(mode==='read')q('[data-detail-head]').scrollIntoView({block:'start',behavior:'smooth'});
              else q('[data-study-menu]').scrollIntoView({block:'start',behavior:'smooth'});
            }
          });
          q('[data-modes]').querySelectorAll('button').forEach(b=>b.classList.toggle('selected',b.dataset.mode===mode));
          q('[data-display]').querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('selected',b.dataset.view===display));
          const readButton=q('[data-reading]');readButton.classList.toggle('selected',showRead);readButton.setAttribute('aria-pressed',String(showRead));readButton.disabled=display==='vi'||lang==='vi';
          paintInfo();
        }
        function showList(){
          if(!panel.isConnected)return;
          personal.hide?.();stopMedia();active=null;
          q('[data-library-head]').hidden=false;q('[data-personal]').hidden=true;detail.hidden=true;list.hidden=false;
          ui.list(list,videos.filter(x=>x.kind===category).sort((a,b)=>(b.id==='free-15')-(a.id==='free-15')),choose,{...state,onState:v=>state=v});
        }
        function choose(item){
          stopMedia();q('[data-library-head]').hidden=true;list.hidden=true;
          if(item.own){detail.hidden=true;q('[data-personal]').hidden=false;personal.open?.(item,q('[data-personal-host]'));return;}
          q('[data-review-form]').replaceChildren();active=item;lang=item.lessonFile?'ja':ui.langs[item.language]?item.language:'ja';mode='read';tier='free';display='both';size=item.lessonFile?17:19;showRead=false;offset=0;overrides=cap.read(item);updateTracks();detail.hidden=false;q('[data-import-lang]').value=lang;q('[data-caption-status]').textContent='';q('[data-caption-file]').value='';q('.freeCaptionOptions').open=false;
          detail.classList.toggle('vsLessonDetail',!!item.lessonFile);root.closest('.app')?.classList.toggle('vsVideoFocus',!!item.lessonFile);
          q('[data-title]').textContent=item.title;
          q('[data-meta]').textContent=[item.artist,item.category,item.duration,'Video miễn phí'].filter(Boolean).join(' · ');
          q('[data-note]').textContent=item.note||'';
          q('[data-cue-speech]').onclick=()=>{const c=currentCue();if(c&&player){player.pause();window.vocabLesson.pronounce(c[lang]||c.vi,lang)}};
          q('[data-controls]').hidden=item.mediaType==='youtube';
          const host=q('[data-player]');
          if(item.mediaType==='youtube'){player=window.vocabYouTube.create(host,item,status);const original=host.querySelector('.ytOriginalLink');if(item.lessonFile&&original){original.textContent='YouTube ↗';original.setAttribute('aria-label','Mở video gốc trên YouTube');q('[data-video-links]').append(original);}}else{player=document.createElement(item.mediaType==='audio'?'audio':'video');
          player.controls=true;player.preload='metadata';player.setAttribute('playsinline','');player.setAttribute('aria-label',item.title);
          if(item.mediaType==='audio'){
            const wrap=document.createElement('div');wrap.className='freeAudio';wrap.innerHTML=ui.coverHTML(item)+`<b>${ui.escape(item.title)}</b><small>${ui.escape(item.artist||item.category)}</small>`;wrap.append(player);host.append(wrap);
          }else{player.className='adaptiveVideo';host.append(player);}}
          const mountedPlayer=player;player.addEventListener('error',()=>{if(player===mountedPlayer&&!player.youtube)status('Không phát được nội dung. Kiểm tra kết nối hoặc thử trình duyệt khác.')});
          const update=()=>{if(player===mountedPlayer)paintInfo()};
          for(const event of ['timeupdate','seeked','loadedmetadata','durationchange','pause','ended'])player.addEventListener(event,update);
          player.addEventListener('playing',()=>{if(player===mountedPlayer){cancelAnimationFrame(frame);tick();}});
          player.addEventListener('seeking',()=>{if(player===mountedPlayer&&loop&&(player.currentTime<loop.start+offset-.1||player.currentTime>loop.end+offset+.1))unlock();});
          if(!player.youtube){player.src=item.media;status('');}q('[data-rate]').value='1';
          refresh();q('[data-detail-head]').scrollIntoView({block:'start',behavior:'smooth'});
        }
        q('[data-review]').onclick=()=>{if(!active||!player)return;player.pause();const t=player.currentTime-offset;const idx=(active.cues||[]).findIndex(c=>c.start<=t&&t<c.end);const host=q('[data-review-form]');host.replaceChildren();if(idx<0){host.textContent='Chưa có đoạn phụ đề gốc tại thời điểm này.';return;}const item=active,c=item.cues[idx];const select=document.createElement('select');for(const l of ['vi','ja','en','cn','ko'])select.add(new Option(l,l));select.value=lang;const old=document.createElement('p'),input=document.createElement('textarea'),send=document.createElement('button'),msg=document.createElement('p');const change=()=>{old.textContent='Gốc: '+(c[select.value]||'');input.value=c[select.value]||'';};select.onchange=change;change();send.textContent='Gửi đề xuất';send.onclick=async()=>{send.disabled=true;try{if(window.vocabMember.preview)throw Error('Không gửi trong chế độ xem trước');await window.vocabMember.reviewApi('/review/submit',{item:item.id,idx,lang:select.value,old:c[select.value]||'',proposed:input.value,start:c.start,end:c.end});msg.textContent='Đã gửi chờ duyệt';}catch(e){msg.textContent=e.message;}finally{send.disabled=false;}};host.append(select,old,input,send,msg);};
        q('[data-back]').onclick=showList;q('[data-personal-back]').onclick=showList;personal.refresh=showList;
        q('[data-categories]').querySelectorAll('button').forEach(b=>b.onclick=()=>{category=b.dataset.kind;state={query:'',page:0};q('[data-categories]').querySelectorAll('button').forEach(x=>x.classList.toggle('selected',x===b));showList()});
        q('[data-modes]').querySelectorAll('button').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;if(mode!=='read')player?.pause();window.speechSynthesis?.cancel();refresh()});
        q('[data-reading]').onclick=()=>{showRead=!showRead;refresh(false)};
        q('[data-display]').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(b.dataset.view)display=b.dataset.view;else size=Math.max(14,Math.min(34,size+Number(b.dataset.size)));refresh(false)});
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
