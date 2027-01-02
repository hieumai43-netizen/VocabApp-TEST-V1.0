/* Layout only: no change to vocabulary, permission, player, quiz or storage logic. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const app=document.querySelector('.app'), collapse=$('layoutCollapse'), dock=$('layoutActions');
  if(!app||!collapse||!dock)return;
  const views=['commercialPage','studyMode','listenMode','practiceMode','grammarMode','storyMode','videoMode','ideasMode'].map($).filter(Boolean);
  const study=$('studyMode'),grammar=$('grammarMode'),practice=$('practiceMode'),nav=$('commercialNav');
  const studyActions=$('layoutStudyActions'),grammarActions=$('layoutGrammarActions'),continueButton=$('layoutContinue');
  const studyPrev=$('layoutStudyPrev'),studyNext=$('layoutStudyNext'),grammarPrev=$('layoutGrammarPrev'),grammarNext=$('layoutGrammarNext');
  let userCompact=null, viewportHeight=0, keyboard=false, flow=false, baseline=0, widthBefore=0, lastView=null, lastWordSignature='', continueId='';
  let raf=0;
  const toggle=(el,cls,value)=>{if(el&&el.classList.contains(cls)!==!!value)el.classList.toggle(cls,!!value);};
  const hidden=(el,value)=>{if(el&&el.hidden!==!!value)el.hidden=!!value;};
  const visible=el=>!!el&&!el.hidden&&!el.classList.contains('hidden');
  const activeView=()=>app.hidden?null:views.find(visible)||null;
  function reset(target=activeView()){
    if(typeof target==='string')target=$(target);
    if(target)target.scrollTop=0;
    if(flow&&target&&visible(target))window.scrollTo(0,0);
  }
  const canDock=()=>!keyboard&&!flow;
  function copyState(proxy,original){
    proxy.disabled=!original||original.disabled;
    if(original&&proxy.textContent!==original.textContent)proxy.textContent=original.textContent;
    // The module focuses its original Next after feedback. Transfer that focus to the visible dock.
    if(original&&document.activeElement===original&&!proxy.disabled)proxy.focus({preventScroll:true});
  }
  function sync(){
    const view=activeView();
    if(view!==lastView){
      lastView=view;
      if(view)reset(view);
    }
    const counter=$('counter'),word=$('mainWord'),selected=$('langSelect');
    const signature=[counter?.textContent,word?.textContent,selected?.value].join('|');
    if(view===study&&lastWordSignature!==signature)reset(study);
    lastWordSignature=signature;
    const isStudy=view===study&&canDock();
    const gpPrev=grammar?.querySelector('#gpPrev'),gpNext=grammar?.querySelector('#gpNext');
    const isGrammar=view===grammar&&!!gpPrev&&!!gpNext&&canDock();
    const next=view===practice?practice.querySelector('#vpNext'):view===grammar?grammar.querySelector('#gpQuizNext'):null;
    const isContinue=!!next&&canDock();
    continueId=isContinue?next.id:'';
    hidden(studyActions,!isStudy);hidden(grammarActions,!isGrammar);hidden(continueButton,!isContinue);
    hidden(dock,!isStudy&&!isGrammar&&!isContinue);
    // Render the new visible control first; then hide only the duplicate in the original module.
    if(isStudy){copyState(studyPrev,$('prevBtn'));copyState(studyNext,$('nextBtn'));}
    if(isGrammar){copyState(grammarPrev,gpPrev);copyState(grammarNext,gpNext);}
    if(isContinue)copyState(continueButton,next);
    toggle(study,'layout-study-docked',isStudy);
    toggle(grammar,'layout-grammar-docked',isGrammar);
    toggle(practice,'layout-continue-docked',view===practice&&isContinue);
    toggle(grammar,'layout-continue-docked',view===grammar&&isContinue);
  }
  function forward(id){
    const original=$(id);
    if(original&&!original.disabled)original.click();
    sync();
  }
  studyPrev.onclick=()=>{forward('prevBtn');reset(study);};
  studyNext.onclick=()=>{forward('nextBtn');reset(study);};
  grammarPrev.onclick=()=>forward('gpPrev');
  grammarNext.onclick=()=>forward('gpNext');
  continueButton.onclick=()=>{if(continueId)forward(continueId);};

  function writing(){
    const el=document.activeElement;
    if(!el||!app.contains(el))return false;
    if(el.isContentEditable||el.tagName==='TEXTAREA')return true;
    return el.tagName==='INPUT'&&!['button','submit','reset','checkbox','radio','range','file','color','hidden','image'].includes(el.type);
  }
  function applyCompact(){
    const compact=keyboard||(userCompact===null?viewportHeight<680:userCompact);
    toggle(app,'layout-compact',compact);
    const label=compact?'Mở rộng menu học tập':'Thu gọn menu học tập';
    collapse.setAttribute('aria-expanded',String(!compact));
    collapse.setAttribute('aria-label',label);collapse.title=label;
  }
  function updateViewport(){
    raf=0;
    const vv=window.visualViewport, scale=Number(vv?.scale)||1;
    const height=Math.round(Number(vv?.height)||window.innerHeight||800);
    const width=Math.round(Number(vv?.width)||window.innerWidth||390);
    const edit=writing();
    if(!edit||Math.abs(width-widthBefore)>60){baseline=height;widthBefore=width;}
    keyboard=edit&&(Math.max(window.innerHeight||0,baseline)-height>110);
    viewportHeight=height;
    flow=height<240||scale>1.15;
    if(scale<=1.15&&height>0)app.style.setProperty('--vl-height',height+'px');
    else app.style.removeProperty('--vl-height');
    toggle(app,'layout-keyboard',keyboard);
    toggle(app,'layout-flow',flow);
    applyCompact();sync();
    if(keyboard&&edit){
      const field=document.activeElement;
      requestAnimationFrame(()=>{
        if(field!==document.activeElement||!field?.isConnected)return;
        const r=field.getBoundingClientRect(),v=activeView()?.getBoundingClientRect();
        if(v&&(r.bottom>v.bottom-8||r.top<v.top+8))field.scrollIntoView({block:'nearest',inline:'nearest'});
      });
    }
  }
  function queueViewport(){
    if(!raf)raf=requestAnimationFrame(updateViewport);
  }
  collapse.onclick=()=>{
    userCompact=!app.classList.contains('layout-compact');
    applyCompact();
  };
  window.addEventListener('resize',queueViewport,{passive:true});
  window.visualViewport?.addEventListener('resize',queueViewport,{passive:true});
  document.addEventListener('focusin',queueViewport);
  document.addEventListener('focusout',queueViewport);
  // Preserve each module's own listeners. Observe visibility and dynamic question rendering,
  // but do not observe all descendants of the player (captions update every frame).
  const observer=new MutationObserver(sync);
  observer.observe(app,{attributes:true,attributeFilter:['hidden']});
  for(const view of views)observer.observe(view,{attributes:true,attributeFilter:['class','hidden']});
  if(grammar)observer.observe(grammar,{attributes:true,attributeFilter:['class','hidden'],childList:true});
  if(practice)observer.observe(practice,{attributes:true,attributeFilter:['class','hidden'],childList:true});
  for(const id of ['counter','mainWord'])if($(id))observer.observe($(id),{childList:true,characterData:true,subtree:true});
  // Reopening a visible tab or the free video library also returns to the top of its inner view.
  nav?.addEventListener('click',()=>{queueMicrotask(()=>{sync();reset();});});
  document.querySelector('.modeSwitch')?.addEventListener('click',()=>{queueMicrotask(()=>{sync();reset();});});
  $('videoMode')?.addEventListener('click',event=>{
    if(event.target.closest?.('[data-back],[data-personal-back],[data-kind]'))queueMicrotask(()=>reset('videoMode'));
  });
  window.vocabLayout={reset,sync};
  app.classList.add('vocab-fixed-layout');
  updateViewport();
})();
