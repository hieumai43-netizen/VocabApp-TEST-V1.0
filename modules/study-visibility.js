/* Independent visibility settings for the vocabulary study card only. */
(() => {
  'use strict';
  const codes = ['ja', 'en', 'cn', 'ko'];
  const $ = id => document.getElementById(id);
  const app = document.querySelector('.app');
  const bar = document.querySelector('.smartLangs');
  const study = $('studyMode');
  const studyTab = $('modeStudy');
  const commercial = $('commercialPage');
  const nav = $('commercialNav');
  const menu = document.querySelector('.smartNav');
  const filters = document.querySelector('.smartFilters');
  if (!app || !bar || !study || !studyTab || !commercial || !menu || !filters) return;

  const toggles = [...bar.querySelectorAll('[data-study-lang-toggle]')];
  const labels = [...bar.querySelectorAll('[data-study-lang-label]')];
  const rows = [...study.querySelectorAll('[data-study-lang]')];
  let identity = null;
  let storageKey = null;
  let selected = new Set(codes);
  // Retain session preferences even if localStorage is blocked. Preview is isolated.
  const session = new Map();

  function loadAccount() {
    const member = window.vocabMember;
    const uid = member?.uid || '';
    const preview = member?.preview;
    const key = uid ? 'vocab_study_visible_v1_' + uid : null;
    const nextIdentity = JSON.stringify([uid, preview || null]);
    if (identity === nextIdentity) return;
    identity = nextIdentity;
    storageKey = uid && !preview ? key : null;
    let saved = session.get(identity);
    if (storageKey) {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw !== null && saved === undefined) saved = JSON.parse(raw);
      } catch (_) { /* unavailable or invalid data: use session or defaults */ }
    }
    selected = new Set(Array.isArray(saved) && saved.every(code => codes.includes(code)) ? saved : codes);
  }

  function inStudy() {
    return !app.hidden && !menu.hidden && commercial.hidden &&
      studyTab.classList.contains('active') && !study.hidden &&
      !study.classList.contains('hidden') && !filters.hidden &&
      !filters.classList.contains('hidden');
  }

  function sync() {
    loadAccount();
    const active = inStudy();
    bar.classList.toggle('study-language-controls', active);
    for (const label of labels) label.hidden = !active;
    for (const input of toggles) input.checked = selected.has(input.dataset.studyLangToggle);
    for (const row of rows) row.hidden = !selected.has(row.dataset.studyLang);
  }

  for (const input of toggles) {
    input.addEventListener('change', () => {
      // Capture the requested checked state before syncing or loading an account.
      const checked = input.checked;
      const before = identity;
      loadAccount();
      if (before !== identity || !inStudy()) { sync(); return; }
      const code = input.dataset.studyLangToggle;
      if (!codes.includes(code)) return;
      if (checked) selected.add(code);
      else selected.delete(code);
      const saved = codes.filter(code => selected.has(code));
      session.set(identity, saved);
      if (storageKey) {
        try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
        catch (_) { /* session remains usable */ }
      }
      sync();
    });
  }

  const observer = new MutationObserver(sync);
  const attrs = {attributes: true, attributeFilter: ['class', 'hidden']};
  for (const el of [app, study, studyTab, commercial, menu, filters]) observer.observe(el, attrs);
  if (nav) observer.observe(nav, {childList: true, subtree: true});
  const previewBar = $('previewBar');
  if (previewBar) observer.observe(previewBar, attrs);
  document.addEventListener('DOMContentLoaded', sync);
  window.vocabStudyVisibility = {sync};
  sync();
})();
