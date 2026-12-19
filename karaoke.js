window.createKaraoke = function(detail, video, sync) {
  const tools = document.createElement('div');
  tools.className='storyRow songTools';
  tools.innerHTML='<button>−5 giây</button><button>+5 giây</button><button>Lặp câu</button><button>Phiên âm</button><button>⛶ Toàn màn hình</button>';
  video.after(tools);
  const [back,next,repeat,phon,expand]=tools.children;
  const reading=document.createElement('div');
  reading.className='songReading';
  const vi=detail.querySelector('[data-vi]');
  vi.before(reading);
  let loop=null, frame, song, roman=false;
  function toggle(btn,on){
    btn.classList.toggle('selected',on);
    btn.setAttribute('aria-pressed',String(on));
  }
  function lock(cue){
    loop=cue;
    toggle(repeat,!!loop);
    repeat.textContent=loop?'Dừng lặp':'Lặp câu';
  }
  function seek(delta){
    lock(null);
    video.currentTime=Math.max(0,Math.min(video.duration||0,video.currentTime+delta));
    sync();
  }
  back.onclick=()=>seek(-5);
  next.onclick=()=>seek(5);
  repeat.onclick=()=>{
    if(loop) return lock(null);
    const cue=song.cues.find(c=>c.end>video.currentTime)||song.cues.at(-1);
    lock(cue);
    video.currentTime=cue.start;
    video.play().catch(()=>{});
  };
  phon.onclick=()=>{roman=!roman;sync()};
  function full(on){
    detail.classList.toggle('songFull',on);
    expand.textContent=on?'Thu nhỏ':'⛶ Toàn màn hình';
    if(on)detail.scrollTop=0;
  }
  expand.onclick=()=>full(!detail.classList.contains('songFull'));
  detail.addEventListener('keydown',e=>{if(e.key==='Escape')full(false)});
  function tick(){
    if(!video.isConnected||video.paused||!song)return;
    if(loop&&video.currentTime>=loop.end)video.currentTime=loop.start;
    sync();
    frame=requestAnimationFrame(tick);
  }
  video.addEventListener('playing',()=>{cancelAnimationFrame(frame);tick()});
  video.addEventListener('seeking',()=>{
    if(loop&&(video.currentTime<loop.start-.05||video.currentTime>=loop.end))lock(null);
  });
  return {
    set(item){
      cancelAnimationFrame(frame);
      song=item?.karaoke?item:null;
      lock(null);
      full(false);
      tools.hidden=reading.hidden=!song;
      vi.classList.toggle('songLyric',!!song);
      vi.style.removeProperty('font-size');
      video.controlsList?.toggle('nofullscreen',!!song);
    },
    draw(cue,lang,display,size){
      if(!song)return;
      toggle(phon,roman);
      phon.disabled=display==='vi';
      reading.hidden=!roman||!cue||display==='vi';
      const value=cue?.reading?.[lang]||'';
      if(reading.textContent!==value)reading.textContent=value;
      vi.style.fontSize=size+'px';
      const pct=cue?100*(video.currentTime-cue.start)/(cue.end-cue.start):0;
      vi.style.setProperty('--sung',pct+'%');
    }
  };
};
