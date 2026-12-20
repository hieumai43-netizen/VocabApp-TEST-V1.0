(() => {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const langs = {ja:'Nhật–Việt',en:'Anh–Việt',cn:'Trung–Việt',ko:'Hàn–Việt'};
  const locales = {ja:'ja-JP',en:'en-US',cn:'zh-CN',ko:'ko-KR'};
  const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
  function coverStyle(n) {
    n = Number(n);
    return Number.isInteger(n) && n >= 1 && n <= 12 ? `--cover-x:${(n-1)%4};--cover-y:${Math.floor((n-1)/4)}` : '';
  }
  function coverHTML(item, cls='freeDetailCover') {
    if(item?.coverImage) return `<img class="storyCover ${esc(cls)}" src="${esc(item.coverImage)}" alt="Ảnh minh họa ${esc(item.title)}" data-independent-cover style="object-fit:cover">`;
    if(coverStyle(item?.cover)) return `<div class="freeCover ${cls}" style="${coverStyle(item.cover)}" role="img" aria-label="Ảnh minh họa ${esc(item.title)}"></div>`;
    return item?.image ? `<img class="storyCover" src="${esc(item.image)}" alt="Ảnh minh họa">` : '';
  }
  document.addEventListener('error', e => {
    const img=e.target;
    if(!img?.matches?.('img[data-independent-cover]'))return;
    const fallback=document.createElement('span');fallback.className='freeFallbackIcon';fallback.textContent='♫';fallback.setAttribute('role','img');fallback.setAttribute('aria-label','Ảnh bìa không khả dụng');img.replaceWith(fallback);
  }, true);
  function words(data,lang,note) {
    const rows = data?.[lang];
    if(!Array.isArray(rows)||!rows.length) return '<p class="storyHint">Chưa có từ vựng cho nội dung này.</p>';
    return `<div class="freeVocabHead"><strong>${rows.length} từ & cụm từ</strong><span>${esc(langs[lang]||'')}</span></div>${note?`<p class="storyHint">${esc(note)}</p>`:''}<table class="storyVocabTable freeVocabTable"><thead><tr><th scope="col">Từ vựng</th><th scope="col">Cách đọc</th><th scope="col">Nghĩa</th></tr></thead><tbody>${rows.map(w=>`<tr><td><span lang="${locales[lang]}">${esc(w[0])}</span> <button class="freeSpeak" data-free-speech="${esc(w[0])}" data-free-lang="${esc(lang)}" aria-label="Nghe cách phát âm" title="Nghe cách phát âm">🔊</button></td><td>${esc(w[1])}</td><td><span>${esc(w[2])}</span>${w[3]?`<details class="freeWordExplain"><summary>Giải thích</summary><p>${esc(w[3])}</p></details>`:''}</td></tr>`).join('')}</tbody></table>`;
  }
  document.addEventListener('click', e => {
    const button=e.target.closest('[data-free-speech]');
    if(!button)return;
    if(!window.speechSynthesis){alert('Trình duyệt chưa hỗ trợ phát âm.');return;}
    const u=new SpeechSynthesisUtterance(button.dataset.freeSpeech);
    u.lang=locales[button.dataset.freeLang]||'vi-VN'; u.rate=.88;
    const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase()===u.lang.toLowerCase());
    if(voice)u.voice=voice;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
  window.learningUI = {
    escape:esc, langs, coverHTML, words,
    sourceButtons(value){return [['all','Tất cả'],['shared','Có sẵn · Free'],['own','Của tôi · '+({vip:'VIP',standard:'Standard',free:'🔒'}[window.vocabMember?.plan]||'Free')]].map(([k,v])=>`<button data-source="${k}" class="${value===k?'selected':''}" aria-pressed="${value===k}">${v}</button>`).join('')},
    sourceMatch(item,value){return value==='all'||(value==='own'?item.own:!item.own)},
    languageButtons(lang){return Object.entries(langs).map(([k,v])=>`<button data-lang="${k}" class="${lang===k?'selected':''}" aria-pressed="${lang===k}">${v}</button>`).join('')},
    list(root,items,onChoose,{selected=-1,query='',page=0,onState=()=>{}}={}){
      root.replaceChildren();
      const input=document.createElement('input');input.type='search';input.placeholder='Tìm nội dung…';input.value=query;input.setAttribute('aria-label','Tìm nội dung');root.append(input);
      const results=document.createElement('div');results.className='freeLibraryGrid';root.append(results);
      const nav=document.createElement('div');nav.className='freeListFooter';root.append(nav);
      const draw=()=>{
        results.replaceChildren();nav.replaceChildren();
        const filtered=items.filter(x=>norm([x.title,x.category,x.artist,...Object.values(x.titles||{}),x.number?String(x.number).padStart(2,'0'):''].join(' ')).includes(norm(query)));
        const pages=Math.max(1,Math.ceil(filtered.length/10));page=Math.max(0,Math.min(page,pages-1));onState({query,page});
        for(const item of filtered.slice(page*10,page*10+10)){
          const b=document.createElement('button');b.className='freeLibraryCard';b.type='button';b.setAttribute('aria-label',item.title);
          const thumb=document.createElement('div');thumb.className='freeCardPicture';
          if(item.coverImage){const img=document.createElement('img');img.src=item.coverImage;img.alt='';img.loading='lazy';img.dataset.independentCover='';thumb.append(img)}
          else if(coverStyle(item.cover)){thumb.classList.add('freeCover');thumb.style.cssText=coverStyle(item.cover)}
          else if(item.image){const img=document.createElement('img');img.src=item.image;img.alt='';img.loading='lazy';thumb.append(img)}
          else{const icon=document.createElement('span');icon.className='freeFallbackIcon';icon.textContent=item.kind==='music'?'♫':item.kind==='review'?'▶':'📖';thumb.append(icon)}
          if(item.number){const num=document.createElement('span');num.className='freeNumber';num.textContent=String(item.number).padStart(2,'0');thumb.append(num)}
          if(item.duration){const dur=document.createElement('span');dur.className='freeDuration';dur.textContent=item.duration;thumb.append(dur)}
          const body=document.createElement('div');body.className='freeCardBody';
          const category=document.createElement('small');category.textContent=item.category||(item.kind==='music'?'Âm nhạc':'Video');
          const title=document.createElement('strong');title.textContent=item.title;
          const footer=document.createElement('span');footer.className='freeCardAction';footer.textContent=(item.kind==='music'?'Nghe nhạc':item.kind==='review'?'Xem video':'Đọc truyện')+'  ›';
          body.append(category,title,footer);b.append(thumb,body);b.onclick=()=>onChoose(item);results.append(b);
        }
        if(!filtered.length){const empty=document.createElement('p');empty.className='storyHint freeEmpty';empty.textContent='Không có nội dung phù hợp.';results.append(empty)}
        const info=document.createElement('small');info.textContent=`${filtered.length} nội dung`;nav.append(info);
        if(pages>1){for(const [label,delta] of [['‹ Trước',-1],['Sau ›',1]]){const b=document.createElement('button');b.textContent=label;b.disabled=delta<0?page===0:page>=pages-1;b.onclick=()=>{page+=delta;draw()};nav.append(b)}}
      };
      input.oninput=()=>{query=input.value;page=0;draw()};draw();
    }
  };
})();

// Shared pronunciation lookup; never guess missing readings.
window.learningPronunciation={get(row,lang){const value=row?.reading?.[lang]||row?.[lang+'Read'];return typeof value==='string'?value.replace(/\|/g,' ').trim():'';}};
