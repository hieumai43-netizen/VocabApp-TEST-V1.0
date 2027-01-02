/* Shared compact menu and real vocabulary filters. Existing modules retain all lifecycle hooks. */
(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const app=document.querySelector('.app'), menu=document.querySelector('.modeSwitch');
  const filters=document.querySelector('.filters'), header=document.querySelector('.smartHeader');
  if(!app||!menu||!filters||!header)return;
  const tabs=[
    ['modeStudy','Từ vựng','curriculum'],['modeListen','Luyện nghe','curriculum'],
    ['modePractice','Luyện tập','curriculum'],['modeGrammar','100 mẫu câu','curriculum'],
    ['modeStory','Truyện','passion'],['modeVideo','Video','passion'],
    ['modeLinks','Thêm link','passion'],['modeIdeas','Ý tưởng','passion']
  ];
  const names={ja:'Nhật',en:'Anh',cn:'Trung',ko:'Hàn'};
  const langButtons=[...filters.querySelectorAll('[data-smart-lang]')];
  const dropdown=byId('smartFilterValue'), legacy=byId('categorySelect');
  const primary=byId('smartCurriculum'), passion=byId('smartPassion');
  const level=byId('smartLevel'), topic=byId('smartTopic');
  let optionsSignature='', group='curriculum';
  const setPressed=(element,value)=>element.setAttribute('aria-pressed',String(value));
  function renderGroup(next) {
    group=next;
    byId('smartCurriculumPanel').hidden=next!=='curriculum';
    byId('smartPassionPanel').hidden=next!=='passion';
    setPressed(primary,next==='curriculum');
    setPressed(passion,next==='passion');
  }
  function sync(){
    const current=tabs.find(([id])=>byId(id).classList.contains('active'));
    const inLearning=!menu.hidden&&!app.classList.contains('profileView')&&byId('commercialPage').hidden;
    if(current&&inLearning){
      renderGroup(current[2]);
      if(byId('appTitle').textContent!==current[1])byId('appTitle').textContent=current[1];
    }
    tabs.forEach(([id])=>setPressed(byId(id),current?.[0]===id&&inLearning));
    const showFilters=inLearning&&!!current&&['modeStudy','modeListen','modePractice'].includes(current[0]);
    filters.classList.toggle('hidden',!showFilters);
    header.hidden=!inLearning;
    const plan=String(window.vocabMember?.plan||'').toLowerCase();
    const badge=byId('smartPlan');
    badge.hidden=!window.vocabMember?.uid||!['free','standard','vip'].includes(plan);
    if(!badge.hidden&&badge.textContent!==plan.toUpperCase())badge.textContent=plan.toUpperCase();
    if(!showFilters)return;
    const selection=getVocabularySelection();
    setPressed(level,selection.type==='level');setPressed(topic,selection.type==='topic');
    for(const button of langButtons)setPressed(button,button.dataset.smartLang===selection.lang);
    const entries=[...legacy.options].map(o=>[o.value,o.textContent]);
    const signature=JSON.stringify(entries);
    if(signature!==optionsSignature){
      const options=entries.map(([value,label])=>{const o=document.createElement('option');o.value=value;o.textContent=label;return o;});
      dropdown.replaceChildren(...options);optionsSignature=signature;
    }
    dropdown.value=selection.value;
    byId('smartPair').textContent=(names[selection.lang]||'Nhật')+' — Việt';
    const label=legacy.selectedOptions[0]?.textContent||'';
    byId('smartSelected').textContent=selection.value==='all'?(selection.type==='level'?'Tất cả cấp độ':'Tất cả chủ đề'):label;
  }
  function apply(update){
    const old=getVocabularySelection(), next={...old,...update};
    if(old.lang!==next.lang&&next.type==='level')next.value='all';
    if(old.type!==next.type)next.value='all';
    if(old.lang===next.lang&&old.type===next.type&&old.value===next.value){sync();return;}
    if(!byId('practiceMode').classList.contains('hidden')&&window.vocabPracticeNavigation?.apply(next)===false){sync();return;}
    applyVocabularySelection(next);
    sync();
  }
  primary.onclick=()=>{if(group!=='curriculum')byId('modeStudy').click();sync();};
  passion.onclick=()=>{if(group!=='passion')byId('modeStory').click();sync();};
  level.onclick=()=>apply({type:'level'});
  topic.onclick=()=>apply({type:'topic'});
  dropdown.onchange=()=>apply({value:dropdown.value});
  langButtons.forEach(b=>b.onclick=()=>apply({lang:b.dataset.smartLang}));
  const observe=new MutationObserver(sync);
  for(const [id] of tabs)observe.observe(byId(id),{attributes:true,attributeFilter:['class']});
  observe.observe(menu,{attributes:true,attributeFilter:['hidden']});
  observe.observe(app,{attributes:true,attributeFilter:['hidden','class']});
  observe.observe(byId('commercialPage'),{attributes:true,attributeFilter:['hidden']});
  observe.observe(byId('commercialNav'),{childList:true});
  window.vocabNav={sync};
  app.classList.add('vocab-smart-ui');
  document.addEventListener('DOMContentLoaded',sync);
  sync();
})();
