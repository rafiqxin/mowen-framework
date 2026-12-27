/* 墨问 · 应用入口、路由、壳层与搜索 */
window.MOWEN_BANK.ready.then(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const DATA = window.MOWEN_DATA;
  const app = document.getElementById('app');
  const overlayRoot = document.getElementById('overlay-root');
  const toastRoot = document.getElementById('toast-root');

  if (!DATA) {
    app.innerHTML = '<div class="fatal"><h1>数据没有加载</h1><p>请确认 app/data.js 已生成，然后刷新页面。</p></div>';
    return;
  }

  M.data = DATA;
  M.maps = {
    subject: new Map(), chapter: new Map(), question: new Map(), knowledge: new Map(),
    subjectQuestions: new Map(), subjectKnowledge: new Map()
  };
  DATA.subjects.forEach(function (s) {
    M.maps.subject.set(s.id, s);
    (s.chapters || []).forEach(function (ch) {
      M.maps.chapter.set(ch.id, { id: ch.id, name: ch.name, subject: s.id, description: ch.description || '', questionCount: ch.questionCount || 0, knowledgeCount: ch.knowledgeCount || 0 });
    });
    M.maps.subjectQuestions.set(s.id, DATA.questions.filter(function (q) { return q.subject === s.id; }));
    M.maps.subjectKnowledge.set(s.id, DATA.knowledge.filter(function (k) { return k.subject === s.id; }));
  });
  DATA.questions.forEach(function (q) { M.maps.question.set(q.id, q); });
  DATA.knowledge.forEach(function (k) { M.maps.knowledge.set(k.id, k); });
  M.Store.init();

  const state = {
    route: { name: 'home', query: {} },
    library: { subject: DATA.subjects[0].id, tab: 'knowledge', chapter: 'all', type: 'all', page: 1, focus: null, openSubject: DATA.subjects[0].id, animate: null, treeOpening: false },
    practice: M.Practice.defaults(),
    review: { tab: 'wrong', subject: 'all' },
    insights: { subject: DATA.subjects[0].id },
    quizSession: null,
    quizMotion: null,
    quizDraft: { qid: null, selected: [] },
    preserveScrollOnce: false,
    overlays: { search: false, searchQuery: '', searchActive: 0, lightbox: null, sheet: false, confirm: null, picker: false, pickerOpen: null }
  };
  // 启动时恢复进行中的练习，保证首页 / 组卷台能显示“继续上次”
  state.quizSession = M.Quiz.ensure(state);

  const ROUTES = ['home', 'library', 'practice', 'quiz', 'review', 'insights'];
  const NAV = [
    { name: 'home', label: '总览', href: '#/', icon: 'home' },
    { name: 'library', label: '知识库', href: '#/library', icon: 'library' },
    { name: 'practice', label: '刷题', href: '#/practice', icon: 'pen' },
    { name: 'review', label: '错题本', href: '#/review', icon: 'bookmark' },
    { name: 'insights', label: '学情', href: '#/insights', icon: 'insights' }
  ];

  /* ---------------- 工具 ---------------- */
  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const qi = raw.indexOf('?');
    const path = qi >= 0 ? raw.slice(0, qi) : raw;
    const qs = qi >= 0 ? raw.slice(qi + 1) : '';
    const query = {};
    if (qs) {
      qs.split('&').forEach(function (pair) {
        if (!pair) return;
        const eq = pair.indexOf('=');
        const k = decodeURIComponent(eq >= 0 ? pair.slice(0, eq) : pair);
        const v = decodeURIComponent(eq >= 0 ? pair.slice(eq + 1) : '');
        query[k] = v;
      });
    }
    const parts = path.split('/').filter(Boolean);
    let name = parts[0] || 'home';
    if (name === 'sources') name = 'insights';
    if (ROUTES.indexOf(name) < 0) name = 'home';
    return { name: name, query: query, parts: parts };
  }

  function navigate(hash) {
    if (location.hash === hash) { onRouteChange(); return; }
    location.hash = hash;
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function runPageTransition(update, allowViewTransition) {
    if (allowViewTransition && document.startViewTransition && !prefersReducedMotion()) {
      try {
        document.startViewTransition(update);
        return;
      } catch (e) { /* 回退到普通渲染 */ }
    }
    if (!prefersReducedMotion()) document.body.classList.add('page-enter');
    update();
    if (!prefersReducedMotion()) {
      setTimeout(function () { document.body.classList.remove('page-enter'); }, 440);
    }
  }

  function toast(msg, type) {
    if (!toastRoot) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    toastRoot.appendChild(el);
    setTimeout(function () {
      el.classList.add('is-leaving');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
    }, 2400);
  }
  M.toast = toast;

  function closeOverlays() {
    state.overlays.search = false;
    state.overlays.lightbox = null;
    state.overlays.sheet = false;
    state.overlays.confirm = null;
    state.overlays.picker = false;
    state.overlays.pickerOpen = null;
    state.overlays.searchQuery = '';
    renderOverlays();
  }

  /* ---------------- 路由 ---------------- */
  function applyRoute(route) {
    state.route = route;
    if (route.name === 'library') M.Views.library.applyQuery(state, route.query || {});
    else if (route.name === 'practice') M.Views.practice.applyQuery(state, route.query || {});
    else if (route.name === 'review') M.Views.review.applyQuery(state, route.query || {});
    else if (route.name === 'insights') M.Views.insights.applyQuery(state, route.query || {});
    else if (route.name === 'quiz') {
      const s = M.Quiz.ensure(state);
      if (!s) { navigate('#/practice'); return false; }
    }
    return true;
  }

  function onRouteChange() {
    state.overlays.search = false;
    state.overlays.sheet = false;
    state.overlays.lightbox = null;
    state.overlays.confirm = null;
    state.overlays.picker = false;
    state.overlays.pickerOpen = null;
    const route = parseHash();
    if (!ROUTES.includes(route.name)) route.name = 'home';
    const previous = state.route.name;
    const preserveScroll = state.route.name === 'library' && !!state.preserveScrollOnce;
    state.preserveScrollOnce = false;
    // 仅在普通页面之间做整页 View Transition；答题页进入/退出保持即时，避免计时与快照干扰。
    const canView = route.name !== 'quiz' && previous !== 'quiz' && !(route.name === 'library' && route.query.focus) && !preserveScroll;
    if (preserveScroll) {
      // 知识库树内部切换只刷新右侧内容：保留滚动位置，避免整页跳回顶部。
      const ok = applyRoute(route);
      if (!ok) return;
      render({ preserveScroll: true });
      return;
    }
    runPageTransition(function () {
      const ok = applyRoute(route);
      if (!ok) return;
      render({ preserveScroll: false });
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }, canView);
  }

  /* ---------------- 壳层 ---------------- */
  function navActive(name) {
    if (name === 'quiz') return 'practice';
    return name;
  }

  function headerHtml() {
    const active = navActive(state.route.name);
    const wrong = M.Store.stats().wrongCount;
    const theme = M.Store.state().theme;
    let nav = '';
    NAV.forEach(function (n) {
      nav += '<a class="nav-link ' + (n.name === active ? 'is-active' : '') + '" href="' + n.href + '"' + (n.name === active ? ' aria-current="page"' : '') + '>' + n.label +
        (n.name === 'review' && wrong ? '<span class="nav-badge">' + wrong + '</span>' : '') + '</a>';
    });
    return '<header class="site-header"><div class="header-inner">' +
      '<a class="brand" href="#/" aria-label="墨问 · 返回总览">' +
      '<span class="brand-seal">墨</span><span class="brand-text"><span class="brand-name">墨问</span></span></a>' +
      '<nav class="main-nav" aria-label="主导航">' + nav + '</nav>' +
      '<div class="header-actions">' +
      '<button type="button" class="icon-btn search-trigger" data-action="open-search" aria-label="搜索题目与知识卡" title="搜索（Ctrl K）">' + M.icon('search') + '<span class="search-trigger-text">搜索</span></button>' +
      '<button type="button" class="icon-btn" data-action="toggle-theme" data-theme-toggle aria-label="切换深浅色" title="切换深浅色">' + M.icon(theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<a class="btn btn-primary btn-sm header-cta" href="#/practice">' + M.icon('pen') + '开始刷题</a>' +
      '</div></div></header>';
  }

  function bottomNavHtml() {
    const active = navActive(state.route.name);
    const wrong = M.Store.stats().wrongCount;
    let h = '<nav class="bottom-nav" aria-label="移动端导航">';
    NAV.forEach(function (n) {
      h += '<a class="bottom-link ' + (n.name === active ? 'is-active' : '') + '" href="' + n.href + '"' + (n.name === active ? ' aria-current="page"' : '') + '>' + M.icon(n.icon) + '<span>' + n.label + '</span>' + (n.name === 'review' && wrong ? '<i class="bottom-dot"></i>' : '') + '</a>';
    });
    h += '</nav>';
    return h;
  }

  function footerHtml() {
    return '<footer class="site-footer"><div class="footer-inner">' +
      '<div class="footer-brand"><span class="brand-seal small">墨</span><span class="footer-name">墨问</span></div>' +
      '<nav class="footer-links" aria-label="页脚导航"><a href="#/library">知识库</a><a href="#/practice">刷题</a><a href="#/review">错题本</a><a href="#/insights">学情</a></nav>' +
      '</div></footer>';
  }

  function titleForRoute() {
    const r = state.route;
    if (r.name === 'home') return '墨问 · 期末复习';
    if (r.name === 'library') {
      const s = M.maps.subject.get(state.library.subject);
      return (s ? s.name : '知识库') + ' · 墨问';
    }
    if (r.name === 'practice') return '刷题 · 墨问';
    if (r.name === 'quiz') return '刷题 · 墨问';
    if (r.name === 'review') return '错题本 · 墨问';
    if (r.name === 'insights') return '学情 · 墨问';
    return '墨问 · 期末复习';
  }

  /* ---------------- 渲染 ---------------- */
  function render(opts) {
    opts = opts || {};
    const y = window.scrollY;
    const route = state.route;
    document.body.classList.toggle('is-quiz-route', route.name === 'quiz');
    M.Quiz.stopTimer();
    if (route.name === 'quiz') {
      const s = M.Quiz.ensure(state);
      if (!s) { navigate('#/practice'); return; }
      app.innerHTML = M.Quiz.render(state);
    } else {
      const view = M.Views[route.name] || M.Views.home;
      const content = view.render(state);
      app.innerHTML = '<div class="site-shell">' + headerHtml() + '<main id="main" class="site-main">' + content + '</main>' + footerHtml() + bottomNavHtml() + '</div>';
    }
    renderOverlays();
    updateThemeButtons();
    document.title = titleForRoute();
    afterRender();
    if (opts.preserveScroll) window.scrollTo(0, y);
    else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }

  function afterRender() {
    const route = state.route;
    if (route.name === 'quiz') {
      M.Quiz.afterRender();
      document.querySelectorAll('.quiz-card img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; });
    }
    if (state.quizMotion) state.quizMotion = null;
    if (route.name === 'library') {
      const lib = state.library;
      if (lib.focus) {
        const sel = lib.tab === 'tasks' ? null : (lib.tab === 'knowledge' ? '[data-knowledge-id="' + lib.focus + '"]' : '[data-question-id="' + lib.focus + '"]');
        const el = sel ? document.querySelector(sel) : null;
        if (el) {
          if (el.tagName === 'DETAILS') el.open = true;
          // 聚焦展开的卡片/题目里如有配图，立即加载，避免懒加载在自动滚动后仍为 0 高度。
          el.querySelectorAll('img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; });
          if (lib.tab === 'knowledge') M.Store.markKnowledgeSeen(lib.focus);
          setTimeout(function () { try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 80);
        }
      }
    }
    if (state.overlays.search) {
      const input = document.querySelector('[data-search-input]');
      if (input) { input.focus(); const v = input.value; input.setSelectionRange(v.length, v.length); }
    }
  }

  function updateThemeButtons() {
    const theme = M.Store.state().theme;
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.innerHTML = M.icon(theme === 'dark' ? 'sun' : 'moon');
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#1c211e' : '#f5f2eb');
  }

  /* ---------------- 搜索 ---------------- */
  function textOfQuestion(q) {
    const opt = (q.options || []).map(function (o) { return o.text; }).join(' ');
    return [q.stem, opt, (q.tags || []).join(' '), q.chapterName || '', q.subjectName || '', q.answer && q.answer.text ? q.answer.text : '', (q.answer && q.answer.blanks ? q.answer.blanks.join(' ') : ''), q.explanation && q.explanation.core ? q.explanation.core : ''].join(' ');
  }
  function textOfKnowledge(k) {
    const content = (k.content || []).map(function (b) {
      if (b.type === 'list') return (b.items || []).join(' ');
      return b.text || '';
    }).join(' ');
    return [k.title, k.summary, (k.tags || []).join(' '), k.chapterName || '', content].join(' ');
  }
  function scoreText(hay, terms, weights) {
    const h = hay.toLowerCase();
    let score = 0;
    for (let i = 0; i < terms.length; i++) {
      const t = terms[i];
      if (h.indexOf(t) < 0) return 0;
      let n = 0, idx = 0;
      while ((idx = h.indexOf(t, idx)) >= 0 && n < 4) { n++; idx += t.length; }
      score += n * (weights ? weights[i] : 1);
    }
    return score;
  }
  function searchAll(query) {
    const q = M.normalizeSearch(query);
    if (!q) return { knowledge: [], questions: [] };
    const terms = q.split(' ').filter(Boolean);
    const knowledge = DATA.knowledge.map(function (k) {
      const title = (k.title || '').toLowerCase();
      let s = scoreText(textOfKnowledge(k), terms);
      if (!s) return null;
      if (terms.every(function (t) { return title.indexOf(t) >= 0; })) s += 40;
      return { item: k, score: s };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 6).map(function (x) { return x.item; });
    const questions = DATA.questions.map(function (q) {
      const stem = (q.stem || '').toLowerCase();
      let s = scoreText(textOfQuestion(q), terms);
      if (!s) return null;
      if (terms.every(function (t) { return stem.indexOf(t) >= 0; })) s += 30;
      return { item: q, score: s };
    }).filter(Boolean).sort(function (a, b) { return b.score - a.score; }).slice(0, 8).map(function (x) { return x.item; });
    return { knowledge: knowledge, questions: questions };
  }

  function searchSuggestions() {
    const terms = ['有效碰撞速度', '笔迹特征', '现场照相', '同一认定', 'EDR', '痕迹', '讯问', 'DNA'];
    let h = '<div class="search-suggest"><div class="search-suggest-title">学科</div><div class="search-subjects">';
    DATA.subjects.forEach(function (s) {
      h += '<a class="search-subject" href="#/library?subject=' + encodeURIComponent(s.id) + '" data-search-link><span style="--subject-accent:var(--accent-' + M.esc(s.accent) + ')"></span>' + M.esc(s.name) + '</a>';
    });
    h += '</div><div class="search-suggest-title">关键词</div><div class="search-chips">';
    terms.forEach(function (t) {
      h += '<button type="button" class="chip" data-action="search-suggest" data-q="' + M.esc(t) + '">' + M.esc(t) + '</button>';
    });
    h += '</div></div>';
    return h;
  }

  function searchResultHtml(k, q) {
    return '<div class="search-group"><div class="search-group-title"><span>' + (q ? '题目' : '知识卡') + '</span><span>' + k.length + '</span></div>' +
      k.map(function (item) { return q ? searchQuestionRow(item) : searchKnowledgeRow(item); }).join('') + '</div>';
  }
  function searchQuestionRow(q) {
    return '<a class="search-result" href="#/library?subject=' + encodeURIComponent(q.subject) + '&tab=questions&focus=' + encodeURIComponent(q.id) + '">' +
      '<span class="sr-badge">' + M.esc(q.typeLabel || M.typeLabel(q.type)) + '</span>' +
      '<span class="sr-main"><span class="sr-title">' + M.highlight(q.stem, state.overlays.searchQuery) + '</span><span class="sr-meta">' + M.esc(q.subjectName) + ' · ' + M.esc(q.chapterName) + '</span></span>' +
      '<span class="sr-arrow">' + M.icon('arrowUpRight') + '</span></a>';
  }
  function searchKnowledgeRow(k) {
    return '<a class="search-result" href="#/library?subject=' + encodeURIComponent(k.subject) + '&tab=knowledge&focus=' + encodeURIComponent(k.id) + '">' +
      '<span class="sr-badge is-knowledge">知识</span>' +
      '<span class="sr-main"><span class="sr-title">' + M.highlight(k.title, state.overlays.searchQuery) + '</span><span class="sr-meta">' + M.esc(k.subjectName) + ' · ' + M.esc(k.chapterName) + ' · ' + M.highlight(k.summary, state.overlays.searchQuery) + '</span></span>' +
      '<span class="sr-arrow">' + M.icon('arrowUpRight') + '</span></a>';
  }

  function renderSearchResults() {
    const q = state.overlays.searchQuery || '';
    const results = searchAll(q);
    const total = results.knowledge.length + results.questions.length;
    let h = '';
    if (!q) {
      h += searchSuggestions();
    } else if (!total) {
      h += '<div class="search-empty"><div class="search-empty-icon">' + M.icon('search') + '</div><h3>没有找到匹配的内容</h3><p>换个关键词试试。</p><button type="button" class="btn btn-ghost btn-sm" data-action="search-suggest" data-q="碰撞">试试“碰撞”</button></div>';
    } else {
      h += '<div class="search-count">找到 <b>' + total + '</b> 条结果<span> · 题目 ' + results.questions.length + ' · 知识卡 ' + results.knowledge.length + '</span></div>';
      if (results.knowledge.length) h += searchResultHtml(results.knowledge, false);
      if (results.questions.length) h += searchResultHtml(results.questions, true);
    }
    return h;
  }

  function refreshSearchResults() {
    const box = document.getElementById('search-results');
    if (!box) return;
    box.innerHTML = renderSearchResults();
    state.overlays.searchActive = 0;
    refreshSearchActive();
  }
  function refreshSearchActive() {
    const box = document.getElementById('search-results');
    if (!box) return;
    const items = Array.prototype.slice.call(box.querySelectorAll('.search-result'));
    if (!items.length) return;
    if (state.overlays.searchActive >= items.length) state.overlays.searchActive = 0;
    if (state.overlays.searchActive < 0) state.overlays.searchActive = items.length - 1;
    items.forEach(function (a, i) { a.classList.toggle('is-active', i === state.overlays.searchActive); });
  }

  /* ---------------- 覆盖层 ---------------- */
  function renderOverlays() {
    if (!overlayRoot) return;
    let h = '';
    if (state.overlays.search) {
      h += '<div class="modal-backdrop" data-action="close-search"><div class="modal search-modal" role="dialog" aria-modal="true" aria-label="搜索">' +
        '<div class="search-top"><span class="search-icon">' + M.icon('search') + '</span><input type="text" class="search-input" data-search-input placeholder="搜索题目、知识卡、章节与解析…" autocomplete="off" spellcheck="false" value="' + M.esc(state.overlays.searchQuery || '') + '">' +
        '<button type="button" class="icon-btn close-btn" data-action="close-search" aria-label="关闭搜索">' + M.icon('x') + '</button></div>' +
        '<div id="search-results" class="search-results">' + renderSearchResults() + '</div></div></div>';
    }
    if (state.overlays.lightbox) {
      const lb = state.overlays.lightbox;
      h += '<div class="modal-backdrop lightbox-backdrop" data-action="close-lightbox"><div class="lightbox-inner" role="dialog" aria-modal="true" aria-label="查看图片">' +
        '<button type="button" class="icon-btn lightbox-close" data-action="close-lightbox" aria-label="关闭图片">' + M.icon('x') + '</button>' +
        '<img src="' + M.esc(lb.src) + '" alt="' + M.esc(lb.caption || '题目配图') + '"><div class="lightbox-caption">' + M.esc(lb.caption || '') + '</div></div></div>';
    }
    if (state.overlays.sheet) {
      const s = state.quizSession;
      h += '<div class="modal-backdrop" data-action="close-sheet"><div class="modal sheet-wrap" role="dialog" aria-modal="true" aria-label="答题卡">' + (s ? M.Quiz.sheetHtml(s) : '') + '</div></div>';
    }
    if (state.overlays.picker) {
      h += '<div class="modal-backdrop picker-backdrop" data-action="close-picker"><div class="modal picker-sheet" role="dialog" aria-modal="true" aria-label="选择学科与章节">' + M.Views.library.pickerHtml(state) + '</div></div>';
    }
    if (state.overlays.confirm === 'reset') {
      h += '<div class="modal-backdrop" data-action="close-confirm"><div class="modal confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">' +
        '<div class="confirm-icon">' + M.icon('trash') + '</div><h3 id="confirm-title">清空本机学习记录？</h3><p>将清空做题记录、错题本、收藏、知识卡已读状态与当前练习，且不可恢复。</p>' +
        '<div class="confirm-actions"><button type="button" class="btn btn-ghost" data-action="close-confirm">保留记录</button><button type="button" class="btn btn-danger" data-action="confirm-reset">' + M.icon('trash') + '确认清空</button></div></div></div>';
    }
    overlayRoot.innerHTML = h;
    document.body.classList.toggle('has-overlay', !!(state.overlays.search || state.overlays.lightbox || state.overlays.sheet || state.overlays.confirm || state.overlays.picker));
  }

  function openSearch() {
    state.overlays.search = true;
    state.overlays.searchQuery = '';
    state.overlays.searchActive = 0;
    renderOverlays();
    setTimeout(function () {
      const input = document.querySelector('[data-search-input]');
      if (input) input.focus();
    }, 20);
  }
  function closeSearch() { state.overlays.search = false; state.overlays.searchQuery = ''; renderOverlays(); }
  function openLightbox(btn) {
    state.overlays.lightbox = { src: btn.dataset.src, caption: btn.dataset.caption || '' };
    renderOverlays();
  }
  function closeLightbox() { state.overlays.lightbox = null; renderOverlays(); }
  function openSheet() { state.overlays.sheet = true; renderOverlays(); }
  function closeSheet() { state.overlays.sheet = false; renderOverlays(); }
  function openPicker() {
    state.overlays.picker = true;
    state.overlays.pickerOpen = state.library.openSubject === null ? state.library.subject : (state.library.openSubject || state.library.subject);
    renderOverlays();
    setTimeout(function () {
      const row = document.querySelector('.picker-subject.is-open');
      const list = document.querySelector('.picker-list');
      if (row && list) {
        const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop - 8;
        if (top > 0) list.scrollTop = top;
      }
      const focusBtn = row ? row.querySelector('.picker-subject-btn') : null;
      if (focusBtn) focusBtn.focus({ preventScroll: true });
    }, 30);
  }
  function closePicker() {
    state.overlays.picker = false;
    state.overlays.pickerOpen = null;
    renderOverlays();
    const trigger = document.querySelector('.picker-trigger');
    if (trigger) trigger.focus({ preventScroll: true });
  }
  function openConfirmReset() { state.overlays.confirm = 'reset'; renderOverlays(); }
  function closeConfirm() { state.overlays.confirm = null; renderOverlays(); }

  /* ---------------- 上下文与交互 ---------------- */
  const ctx = {
    state: state,
    navigate: navigate,
    refresh: function (opts) { render(Object.assign({ preserveScroll: true }, opts || {})); },
    toast: toast,
    openSheet: openSheet,
    closeSheet: closeSheet,
    openSearch: openSearch,
    closeSearch: closeSearch,
    openConfirmReset: openConfirmReset,
    closeConfirm: closeConfirm,
    openLightbox: openLightbox,
    renderOverlays: renderOverlays
  };
  M.ctx = ctx;

  function currentActionMap() {
    const n = state.route.name;
    if (n === 'quiz') return M.Quiz.actions;
    const v = M.Views[n];
    return v && v.actions ? v.actions : {};
  }

  function globalAction(action, el) {
    if (action === 'toggle-theme') {
      M.Store.toggleTheme();
      updateThemeButtons();
      return true;
    }
    if (action === 'open-search') { openSearch(); return true; }
    if (action === 'library-picker') { openPicker(); return true; }
    if (action === 'close-picker') { closePicker(); return true; }
    if (action === 'close-search') { closeSearch(); return true; }
    if (action === 'close-lightbox') { closeLightbox(); return true; }
    if (action === 'close-sheet') { closeSheet(); return true; }
    if (action === 'close-confirm') { closeConfirm(); return true; }
    if (action === 'open-lightbox') { openLightbox(el); return true; }
    if (action === 'quick-start') { M.Practice.quickStart(el.dataset.mode || 'random20', ctx); return true; }
    if (action === 'search-suggest') {
      const input = document.querySelector('[data-search-input]');
      if (input) { input.value = el.dataset.q || ''; input.focus(); }
      state.overlays.searchQuery = el.dataset.q || '';
      refreshSearchResults();
      return true;
    }
    if (action === 'confirm-reset') {
      M.Store.resetAll();
      state.quizSession = null;
      state.quizDraft = { qid: null, selected: [] };
      state.overlays.confirm = null;
      state.overlays.sheet = false;
      state.overlays.search = false;
      M.Store.applyTheme(M.Store.state().theme);
      renderOverlays();
      render({ preserveScroll: true });
      toast('已清空本机学习记录。', 'ok');
      return true;
    }
    return false;
  }

  document.addEventListener('click', function (e) {
    const skip = e.target.closest('.skip-link');
    if (skip) {
      e.preventDefault();
      const target = document.getElementById('main');
      if (target) {
        if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: 'start' });
      }
      return;
    }
    // 搜索结果：先关闭搜索层，再让链接导航
    const sr = e.target.closest('.search-result');
    if (sr) {
      state.overlays.search = false;
      state.overlays.searchQuery = '';
      renderOverlays();
      return;
    }
    const searchLink = e.target.closest('[data-search-link]');
    if (searchLink) {
      state.overlays.search = false;
      state.overlays.searchQuery = '';
      renderOverlays();
      return;
    }

    // 知识库的树、页签与移动端 chips 属于页面内导航：保留滚动位置，只刷新右侧内容。
    const keepLink = e.target.closest('.library-tree a, .mobile-tree a, .lib-tab');
    if (keepLink && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && state.route.name === 'library') {
      const href = keepLink.getAttribute('href');
      if (href && href !== location.hash) {
        state.preserveScrollOnce = true;
        state.library.animate = 'nav';
      }
    }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;
    // 点击模态框内部空白不关闭
    if (el.classList.contains('modal-backdrop') && e.target !== el) return;

    if (globalAction(action, el)) return;
    const map = currentActionMap();
    if (map && map[action]) {
      map[action](el, ctx);
      return;
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.matches('[data-search-input]')) {
      state.overlays.searchQuery = e.target.value;
      refreshSearchResults();
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target && e.target.matches('[data-practice-count]')) {
      const n = Math.floor(Number(e.target.value));
      state.practice.count = (isFinite(n) && n > 0) ? n : 0;
      render({ preserveScroll: true });
    }
  });

  document.addEventListener('keydown', function (e) {
    const key = e.key;
    const isMod = e.ctrlKey || e.metaKey;

    if (isMod && key.toLowerCase() === 'k') {
      e.preventDefault();
      if (state.overlays.search) closeSearch(); else openSearch();
      return;
    }

    if (state.overlays.search) {
      if (key === 'Escape') { e.preventDefault(); closeSearch(); return; }
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        const box = document.getElementById('search-results');
        if (box) {
          const items = box.querySelectorAll('.search-result');
          if (items.length) {
            e.preventDefault();
            state.overlays.searchActive += key === 'ArrowDown' ? 1 : -1;
            refreshSearchActive();
            const active = box.querySelector('.search-result.is-active');
            if (active) active.scrollIntoView({ block: 'nearest' });
          }
        }
        return;
      }
      if (key === 'Enter') {
        e.preventDefault();
        const box = document.getElementById('search-results');
        if (box) {
          const items = box.querySelectorAll('.search-result');
          const active = box.querySelector('.search-result.is-active') || items[0];
          if (active) active.click();
        }
        return;
      }
    }

    if (key === 'Escape') {
      if (state.overlays.picker) { closePicker(); return; }
      if (state.overlays.lightbox) { closeLightbox(); return; }
      if (state.overlays.sheet) { closeSheet(); return; }
      if (state.overlays.confirm) { closeConfirm(); return; }
    }

    if (state.route.name !== 'quiz' || state.overlays.search || state.overlays.sheet || state.overlays.lightbox || state.overlays.confirm) return;
    const session = state.quizSession;
    if (!session || session.completed) return;
    const q = M.maps.question.get(session.questionIds[session.index]);
    if (!q) return;
    const a = session.answers[q.id];
    const submitted = !!(a && a.submitted);
    const target = e.target;
    const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA');

    if (typing) {
      if (key === 'Enter' && target.tagName === 'INPUT') {
        e.preventDefault();
        const btn = document.querySelector('[data-action="quiz-submit"]');
        if (btn) btn.click();
      } else if (key === 'Enter' && isMod && target.tagName === 'TEXTAREA') {
        e.preventDefault();
        const btn = document.querySelector('[data-action="quiz-submit"]');
        if (btn) btn.click();
      }
      return;
    }

    // 焦点在按钮/链接上时，让 Enter 触发原生点击，避免与自定义快捷键冲突。
    if (key === 'Enter' && target && target.closest && target.closest('button, a')) return;

    if (/^[a-fA-F]$/.test(key) && !submitted && q.options && ['single', 'multiple', 'tf'].indexOf(q.type) >= 0) {
      const opt = q.options.find(function (o) { return o.key === key.toUpperCase(); });
      if (!opt) return;
      e.preventDefault();
      let sel = (state.quizDraft && state.quizDraft.selected) || [];
      if (q.type === 'multiple') {
        const i = sel.indexOf(opt.key);
        if (i >= 0) sel.splice(i, 1); else sel.push(opt.key);
      } else {
        sel = [opt.key];
      }
      state.quizDraft = { qid: q.id, selected: sel };
      document.querySelectorAll('.quiz-option').forEach(function (el) {
        const on = sel.indexOf(el.dataset.key) >= 0;
        el.classList.toggle('is-selected', on);
        el.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      return;
    }

    if (key === 'Enter') {
      e.preventDefault();
      if (!submitted) {
        const btn = document.querySelector('[data-action="quiz-submit"]');
        if (btn) btn.click();
      } else if (q && ['short', 'calc', 'case', 'matching'].indexOf(q.type) >= 0 && (!a || !a.selfGrade)) {
        const btn = document.querySelector('[data-action="quiz-selfgrade"][data-grade="correct"]');
        if (btn) btn.focus();
        M.toast('先给自己一个判断：已记住 / 还没掌握。', 'soft');
      } else {
        const btn = document.querySelector('[data-action="quiz-next"]');
        if (btn) btn.click();
      }
      return;
    }
    if (key === 'ArrowLeft') {
      const btn = document.querySelector('[data-action="quiz-prev"]');
      if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
      return;
    }
    if (key === 'ArrowRight') {
      const btn = document.querySelector('[data-action="quiz-next"]');
      if (btn) { e.preventDefault(); btn.click(); }
    }
  });

  // 知识卡展开时标记已读
  document.addEventListener('toggle', function (e) {
    const t = e.target;
    if (t && t.open && t.querySelectorAll) {
      t.querySelectorAll('img[loading="lazy"]').forEach(function (img) { img.loading = 'eager'; });
    }
    if (t && t.matches && t.matches('details[data-knowledge-id]') && t.open) {
      const id = t.getAttribute('data-knowledge-id');
      M.Store.markKnowledgeSeen(id);
      const card = t.querySelector('.k-card-meta') || t.querySelector('.k-card-kicker');
      if (card && !card.querySelector('.read-dot')) {
        const dot = document.createElement('span');
        dot.className = 'read-dot';
        dot.textContent = '已读';
        card.insertBefore(dot, card.children[1] || null);
      }
    }
  }, true);

  window.addEventListener('hashchange', onRouteChange);

  // 启动：先尝试从 IndexedDB 后备恢复本机记录（localStorage 不可用或被清时），再渲染。
  function boot() {
    const route = parseHash();
    if (!ROUTES.includes(route.name)) route.name = 'home';
    if (applyRoute(route)) {
      render({ preserveScroll: false });
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }
  const restoreTimeout = new Promise(function (resolve) { setTimeout(function () { resolve(false); }, 420); });
  Promise.race([M.Store.restoreBackup().catch(function () { return false; }), restoreTimeout]).then(function (restored) {
    if (restored) {
      M.Store.applyTheme(M.Store.state().theme);
      state.quizSession = M.Quiz.ensure(state);
    }
    boot();
    if (restored) toast('已恢复本机学习记录。', 'ok');
  });
});
