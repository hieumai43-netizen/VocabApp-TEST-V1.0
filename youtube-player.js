/* Vocab Stories: official iframe only; never download audio/video. */
(() => {
  'use strict';
  let loading;
  function loadAPI(){
    if(window.YT?.Player)return Promise.resolve(window.YT);
    if(loading)return loading;
    loading=new Promise((resolve,reject)=>{
      let settled=false, timer;
      const finish=(err)=>{if(settled)return;settled=true;clearInterval(poll);clearTimeout(timer);err?reject(err):resolve(window.YT);};
      const poll=setInterval(()=>{if(window.YT?.Player)finish()},100);
      timer=setTimeout(()=>finish(Error('Không kết nối được API YouTube.')),15000);
      let script=document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if(!script){script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;document.head.append(script)}
      script.addEventListener('error',()=>finish(Error('Không tải được API YouTube.')),{once:true});
    }).catch(e=>{loading=null;throw e});
    return loading;
  }
  function create(host,item,status){
    const id=String(item.youtubeId||'');
    if(!/^[A-Za-z0-9_-]{11}$/.test(id))throw Error('Video ID YouTube không hợp lệ');
    const apiEvents=new EventTarget(), iframe=document.createElement('iframe');
    const wrap=document.createElement('div');wrap.className='ytVideoWrap';
    iframe.title=item.title+' – YouTube';iframe.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';iframe.allowFullscreen=true;
    iframe.referrerPolicy='strict-origin-when-cross-origin';
    const url=new URL('https://www.youtube.com/embed/'+id);
    url.searchParams.set('enablejsapi','1');url.searchParams.set('playsinline','1');
    url.searchParams.set('rel','0');url.searchParams.set('autoplay','0');
    if(/^https?:$/.test(location.protocol))url.searchParams.set('origin',location.origin);
    iframe.src=url.href;wrap.append(iframe);host.append(wrap);
    const link=document.createElement('a');link.href='https://www.youtube.com/watch?v='+id;link.target='_blank';link.rel='noopener noreferrer';link.className='ytOriginalLink';link.textContent='▶ YouTube · Mở video gốc';host.append(link);
    let yt=null,ready=false,dead=false,state=-1,clock=0,wait;
    const emit=t=>apiEvents.dispatchEvent(new Event(t));
    function call(name,...args){try{return ready&&!dead&&typeof yt?.[name]==='function'?yt[name](...args):undefined}catch{return undefined}}
    function visibility(){if(document.hidden)call('pauseVideo')}
    document.addEventListener('visibilitychange',visibility);
    const adapter={
      youtube:true,
      get ready(){return ready},
      get currentTime(){const t=call('getCurrentTime');return Number.isFinite(t)?t:clock},
      set currentTime(v){if(ready&&Number.isFinite(v)){clock=Math.max(0,v);call('seekTo',clock,true);emit('seeked')}},
      get duration(){return Number(call('getDuration'))||Number(item.durationSeconds)||0},
      get paused(){return state!==1},
      get playbackRate(){return Number(call('getPlaybackRate'))||1},
      set playbackRate(v){if(ready){const rates=call('getAvailablePlaybackRates')||[];if(rates.includes(v))call('setPlaybackRate',v);else status('YouTube không hỗ trợ tốc độ này trên video/thiết bị hiện tại.');}},
      pause(){call('pauseVideo')},
      play(){if(!ready)return Promise.reject(Error('YouTube chưa sẵn sàng.'));call('playVideo');return Promise.resolve()},
      addEventListener(...args){apiEvents.addEventListener(...args)},
      dispose(){dead=true;clearTimeout(wait);document.removeEventListener('visibilitychange',visibility);try{yt?.destroy()}catch{};iframe.remove();wrap.remove();link.remove();}
    };
    status('Đang kết nối YouTube… Bạn có thể mở video gốc nếu trình phát không tải được.');
    loadAPI().then(YT=>{
      if(dead||!host.isConnected)return;
      yt=new YT.Player(iframe,{events:{
        onReady(){if(dead)return;clearTimeout(wait);ready=true;status('');emit('loadedmetadata');emit('durationchange');},
        onStateChange(e){if(dead)return;state=e.data;const t=call('getCurrentTime');if(Number.isFinite(t))clock=t;emit('timeupdate');if(state===1)emit('playing');else if(state===2)emit('pause');else if(state===0)emit('ended');},
        onError(e){if(dead)return;clearTimeout(wait);status('YouTube không phát được trong App (mã '+e.data+'). Hãy kiểm tra quyền nhúng hoặc mở video gốc.');emit('error');}
      }});
      wait=setTimeout(()=>{if(!ready&&!dead)status('Chưa nhận được đồng bộ từ YouTube. Video gốc vẫn có thể mở ở link bên dưới.');},12000);
    }).catch(()=>{if(!dead)status('Không kết nối được đồng bộ YouTube. Hãy thử lại hoặc mở video gốc.');});
    return adapter;
  }
  window.vocabYouTube={create};
})();
