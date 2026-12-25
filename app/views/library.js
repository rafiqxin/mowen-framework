/* 墨问 · 知识库 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};
  const PER_PAGE = 30;

  const ACCENTS = {
    moss: 'var(--accent-moss)', clay: 'var(--accent-clay)', slate: 'var(--accent-slate)',
    ochre: 'var(--accent-ochre)', taupe: 'var(--accent-taupe)', pine: 'var(--accent-pine)'
  };

  function accentOf(s) { return ACCENTS[s.accent] || ACCENTS.moss; }

  function renderBlocks(card) {
    let h = '';
    (card.content || []).forEach(function (b) {
      if (b.type === 'p') h += '<p>' + M.lines(b.text) + '</p>';
      else if (b.type === 'list') h += '<ul>' + (b.items || []).map(function (i) { return '<li>' + M.lines(i) + '</li>'; }).join('') + '</ul>';
      else if (b.type === 'formula') h += '<div class="formula-block"><span class="formula-label">公式</span><div class="formula-text">' + M.lines(b.text) + '</div></div>';
      else if (b.type === 'tip') h += '<div class="tip-block"><span class="tip-icon">' + M.icon('target') + '</span><div><span class="tip-label">记忆锚点</span><p>' + M.lines(b.text) + '</p></div></div>';
    });
    return h;
  }

  function chapterName(k) {
    return M.maps.chapter.get(k.chapter) ? M.maps.chapter.get(k.chapter).name : (k.chapterName || '');
  }

  function knowledgeCard(card, focus) {
    const seen = !!M.Store.state().knowledgeSeen[card.id];
    let h = '<details class="k-card" data-knowledge-id="' + M.esc(card.id) + '"' + (focus === card.id ? ' open' : '') + '>' +
      '<summary class="k-card-summary">' +
      '<div class="k-card-head">' +
      '<div class="k-card-meta"><span>' + M.esc(chapterName(card)) + '</span>' + (seen ? '<span class="read-dot">已读</span>' : '') + '</div>' +
      '<h3 class="k-card-title">' + M.esc(card.title) + '</h3>' +
      '<p class="k-card-summary-text">' + M.esc(card.summary) + '</p>' +
      '</div>' +
      '<span class="k-card-toggle">' + M.icon('chevronDown') + '</span>' +
      '</summary>' +
      '<div class="k-card-body">' +
      '<div class="k-content">' + renderBlocks(card) + '</div>' +
      (card.image ? C.imageButton({ image: card.image, id: card.id, chapterName: chapterName(card) }) : '') +
      '<div class="k-card-actions">' +
      '<a class="btn btn-ghost btn-sm" href="#/practice?subject=' + encodeURIComponent(card.subject) + '&chapter=' + encodeURIComponent(card.chapter) + '">' + M.icon('pen') + '练这一章</a>' +
      '<a class="text-link" href="#/library?subject=' + encodeURIComponent(card.subject) + '&tab=questions&chapter=' + encodeURIComponent(card.chapter) + '">查看本章题目 ' + M.icon('arrowRight') + '</a>' +
      '</div>' +
      '</div></details>';
    return h;
  }

  function taskCard(t) {
    return '<article class="task-card"><div><h3 class="task-title">' + M.esc(t.title) + '</h3><p class="task-detail">' + M.lines(t.detail) + '</p></div></article>';
  }

  function typeFilter(counts, type) {
    const types = ['single', 'multiple', 'tf', 'fill', 'short', 'calc', 'case', 'matching'].filter(function (t) { return counts[t] || type === t; });
    if (!types.length) return '';
    let h = '<div class="filter-row"><span class="filter-label">题型</span><div class="chip-row">';
    h += '<button type="button" class="chip ' + (type === 'all' ? 'is-active' : '') + '" data-action="library-type" data-id="all">全部<span class="chip-count">' + Object.keys(counts).reduce(function (a, k) { return a + counts[k]; }, 0) + '</span></button>';
    types.forEach(function (t) {
      h += '<button type="button" class="chip ' + (type === t ? 'is-active' : '') + '" data-action="library-type" data-id="' + t + '">' + M.typeLabel(t) + '<span class="chip-count">' + (counts[t] || 0) + '</span></button>';
    });
    h += '</div></div>';
    return h;
  }

  function tabForSubject(s, tab) {
    if (tab === 'tasks' && !M.data.tasks.some(function (t) { return t.subject === s.id; })) return 'knowledge';
    return tab;
  }

  function libraryTree(subject, lib, openId, animateTree) {
    let h = '<aside class="library-tree" aria-label="学科与章节">';
    M.data.subjects.forEach(function (s) {
      const active = s.id === subject.id;
      const open = openId === s.id;
      const qs = M.maps.subjectQuestions.get(s.id) || [];
      const ks = M.maps.subjectKnowledge.get(s.id) || [];
      const targetTab = tabForSubject(s, lib.tab);
      h += '<div class="tree-subject ' + (active ? 'is-active ' : '') + (open ? 'is-open' : '') + '" data-tree-subject="' + M.esc(s.id) + '">' +
        '<button type="button" class="tree-subject-link" data-action="library-subject" data-id="' + M.esc(s.id) + '" aria-expanded="' + open + '" aria-controls="tree-panel-' + M.esc(s.id) + '">' +
        '<span class="tree-dot" style="--tree-accent:' + accentOf(s) + '"></span>' +
        '<span class="tree-subject-name">' + M.esc(s.name) + '</span>' +
        '<span class="tree-subject-count">' + qs.length + '</span>' +
        '<span class="tree-chevron">' + M.icon('chevronDown') + '</span>' +
        '</button>';
      h += '<div class="tree-panel' + (open && animateTree ? ' is-opening' : '') + '" id="tree-panel-' + M.esc(s.id) + '" data-tree-panel="' + M.esc(s.id) + '"' + (open ? '' : ' inert aria-hidden="true"') + '>' +
        '<div class="tree-panel-inner"><div class="tree-chapters">' +
          '<a class="tree-chapter tree-chapter-all ' + (lib.chapter === 'all' ? 'is-active' : '') + '" href="#/library?subject=' + encodeURIComponent(s.id) + '&tab=' + targetTab + '">' +
          '<span class="tree-branch"></span><span class="tree-chapter-name">全部</span><span class="tree-chapter-count">' + qs.length + ' 题</span></a>';
        s.chapters.forEach(function (ch) {
          const qc = qs.filter(function (q) { return q.chapter === ch.id; }).length;
          const kc = ks.filter(function (k) { return k.chapter === ch.id; }).length;
          if (!qc && !kc) return;
          h += '<a class="tree-chapter ' + (lib.chapter === ch.id && active ? 'is-active' : '') + '" href="#/library?subject=' + encodeURIComponent(s.id) + '&tab=' + targetTab + '&chapter=' + encodeURIComponent(ch.id) + '">' +
            '<span class="tree-branch"></span><span class="tree-chapter-name">' + M.esc(ch.name) + '</span><span class="tree-chapter-count">' + (qc ? qc + ' 题' : kc + ' 卡') + '</span></a>';
        });
        h += '</div></div></div>';
      h += '</div>';
    });
    h += '</aside>';
    return h;
  }

  function mobilePicker(subject, lib) {
    const chapter = lib.chapter !== 'all' && M.maps.chapter.get(lib.chapter) ? M.maps.chapter.get(lib.chapter).name : '全部章节';
    return '<div class="mobile-picker">' +
      '<button type="button" class="picker-trigger" data-action="library-picker" aria-haspopup="dialog" aria-label="切换学科或章节">' +
      '<span class="picker-trigger-dot" style="--tree-accent:' + accentOf(subject) + '"></span>' +
      '<span class="picker-trigger-text"><strong>' + M.esc(subject.name) + '</strong><span>' + M.esc(chapter) + '</span></span>' +
      '<span class="picker-trigger-icon">' + M.icon('chevronDown') + '</span>' +
      '</button></div>';
  }

  function pickerHtml(state) {
    const lib = state.library;
    const activeSubject = lib.subject;
    const openId = state.overlays.pickerOpen || activeSubject;
    let h = '<div class="picker-head"><h3>选择章节</h3><button type="button" class="icon-btn" data-action="close-picker" aria-label="关闭">' + M.icon('x') + '</button></div>' +
      '<div class="picker-list">';
    M.data.subjects.forEach(function (s) {
      const open = s.id === openId;
      const qs = M.maps.subjectQuestions.get(s.id) || [];
      const ks = M.maps.subjectKnowledge.get(s.id) || [];
      h += '<div class="picker-subject' + (open ? ' is-open' : '') + (s.id === activeSubject ? ' is-active' : '') + '" data-picker-subject="' + M.esc(s.id) + '">' +
        '<button type="button" class="picker-subject-btn" data-action="picker-subject" data-id="' + M.esc(s.id) + '" aria-expanded="' + open + '">' +
        '<span class="tree-dot" style="--tree-accent:' + accentOf(s) + '"></span>' +
        '<span class="picker-name">' + M.esc(s.name) + '</span>' +
        '<span class="picker-count">' + qs.length + ' 题</span>' +
        '<span class="picker-chevron">' + M.icon('chevronDown') + '</span></button>';
      h += '<div class="picker-chapters"' + (open ? '' : ' hidden') + '>' +
          '<button type="button" class="picker-chapter' + (s.id === activeSubject && lib.chapter === 'all' ? ' is-active' : '') + '" data-action="library-choose" data-subject="' + M.esc(s.id) + '" data-chapter="all"><span>全部</span><span class="picker-chapter-count">' + qs.length + ' 题</span></button>';
      s.chapters.forEach(function (ch) {
        const qc = qs.filter(function (q) { return q.chapter === ch.id; }).length;
        const kc = ks.filter(function (k) { return k.chapter === ch.id; }).length;
        if (!qc && !kc) return;
        h += '<button type="button" class="picker-chapter' + (s.id === activeSubject && lib.chapter === ch.id ? ' is-active' : '') + '" data-action="library-choose" data-subject="' + M.esc(s.id) + '" data-chapter="' + M.esc(ch.id) + '"><span>' + M.esc(ch.name) + '</span><span class="picker-chapter-count">' + (qc ? qc + ' 题' : kc + ' 卡') + '</span></button>';
      });
      h += '</div>';
      h += '</div>';
    });
    h += '</div>';
    return h;
  }

  function render(state) {
    const lib = state.library;
    const animate = lib.animate || null;
    const subject = M.maps.subject.get(lib.subject) || M.data.subjects[0];
    const subjectQs = M.data.questions.filter(function (q) { return q.subject === subject.id; });
    const subjectKs = M.data.knowledge.filter(function (k) { return k.subject === subject.id; });
    const subjectTasks = M.data.tasks.filter(function (t) { return t.subject === subject.id; });
    const openId = lib.openSubject === undefined ? subject.id : lib.openSubject;
    const animateTree = !!lib.treeOpening;
    let tab = lib.tab;
    if (tab === 'tasks' && !subjectTasks.length) tab = 'knowledge';
    const chapterQs = subjectQs.filter(function (q) { return lib.chapter === 'all' || q.chapter === lib.chapter; });
    const chapterKs = subjectKs.filter(function (k) { return lib.chapter === 'all' || k.chapter === lib.chapter; });
    const typeCounts = {};
    chapterQs.forEach(function (q) { typeCounts[q.type] = (typeCounts[q.type] || 0) + 1; });
    const filteredQs = chapterQs.filter(function (q) { return lib.type === 'all' || q.type === lib.type; });
    const st = M.Store.subjectStats(subject.id);
    const chapter = lib.chapter !== 'all' ? subject.chapters.find(function (c) { return c.id === lib.chapter; }) : null;
    if (lib.focus && tab === 'questions') {
      const idx = filteredQs.findIndex(function (q) { return q.id === lib.focus; });
      if (idx >= 0) lib.page = Math.floor(idx / PER_PAGE) + 1;
    }

    let h = '';
    h += '<div class="library-layout">';
    h += libraryTree(subject, lib, openId, animateTree);
    h += '<div class="library-main' + (animate === 'nav' ? ' is-entering' : '') + '">';
    h += mobilePicker(subject, lib);

    h += '<header class="subject-head">' +
      '<div class="subject-head-copy">' +
      '<div class="subject-head-row"><h2 class="subject-title">' + M.esc(subject.name) + '</h2>' +
      '<div class="subject-actions">' +
      '<a class="btn btn-primary" href="#/practice?subject=' + encodeURIComponent(subject.id) + (lib.chapter !== 'all' ? '&chapter=' + encodeURIComponent(lib.chapter) : '') + '">' + M.icon('pen') + (lib.chapter !== 'all' ? '练这一章' : '练这一科') + '</a>' +
      '</div></div>' +
      '<div class="subject-meta"><span>' + subjectQs.length + ' 道题</span><span>' + subjectKs.length + ' 张知识卡</span>' + (subjectTasks.length ? '<span>' + subjectTasks.length + ' 项实践任务</span>' : '') + '<span>已掌握 ' + st.pct + '%</span></div>' +
      '<div class="subject-progress">' + C.progress(st.pct, 'progress-library') + '</div>' +
      '</div>' +
      '</header>';

    if (chapter && tab !== 'tasks') {
      h += '<div class="chapter-head"><h3>' + M.esc(chapter.name) + '</h3><span class="chapter-head-meta">' + (tab === 'knowledge' ? chapterKs.length + ' 张知识卡' : chapterQs.length + ' 道题') + '</span></div>';
    }

    const tabs = [
      ['knowledge', '知识卡', lib.chapter === 'all' ? subjectKs.length : chapterKs.length],
      ['questions', '题库', lib.chapter === 'all' ? subjectQs.length : chapterQs.length],
      ['tasks', '实践任务', subjectTasks.length]
    ];
    h += '<div class="lib-tabs" role="tablist">';
    tabs.forEach(function (t) {
      if (t[0] === 'tasks' && !t[2]) return;
      h += '<a role="tab" aria-selected="' + (tab === t[0]) + '" class="lib-tab ' + (tab === t[0] ? 'is-active' : '') + '" href="#/library?subject=' + encodeURIComponent(subject.id) + '&tab=' + t[0] + (lib.chapter !== 'all' ? '&chapter=' + encodeURIComponent(lib.chapter) : '') + '">' + t[1] + '<span>' + t[2] + '</span></a>';
    });
    h += '</div>';

    if (tab === 'knowledge') {
      if (!chapterKs.length) {
        h += C.emptyState('book', '这一章还没有知识卡', '', '<a class="btn btn-ghost" href="#/library?subject=' + encodeURIComponent(subject.id) + '&tab=knowledge">查看全部知识卡</a>');
      } else {
        h += '<div class="k-list">' + chapterKs.map(function (k) { return knowledgeCard(k, lib.focus); }).join('') + '</div>';
      }
    } else if (tab === 'questions') {
      h += typeFilter(typeCounts, lib.type);
      h += '<div class="bank-head"><span class="bank-count">共 ' + filteredQs.length + ' 道题' + (lib.type !== 'all' ? ' · ' + M.typeLabel(lib.type) : '') + (chapter ? ' · ' + M.esc(chapter.name) : '') + '</span>' +
        '<a class="text-link" href="#/practice?subject=' + encodeURIComponent(subject.id) + (lib.chapter !== 'all' ? '&chapter=' + encodeURIComponent(lib.chapter) : '') + (lib.type !== 'all' ? '&type=' + lib.type : '') + '">练这些题 ' + M.icon('arrowRight') + '</a></div>';
      if (!filteredQs.length) {
        h += C.emptyState('filter', '没有符合条件的题目', '', '<button type="button" class="btn btn-ghost" data-action="library-type" data-id="all">清除题型筛选</button>');
      } else {
        const page = Math.max(1, lib.page || 1);
        const show = filteredQs.slice(0, page * PER_PAGE);
        h += '<div class="q-list' + (animate === 'type' ? ' is-entering' : '') + '">' + show.map(function (q) {
          const isFocus = lib.focus === q.id;
          return '<details class="q-item" data-question-id="' + M.esc(q.id) + '"' + (isFocus ? ' open' : '') + '>' +
            '<summary class="q-item-summary">' +
            '<span class="q-item-type">' + C.typeBadge(q) + '</span>' +
            '<span class="q-item-stem">' + M.esc(q.stem.length > 128 ? q.stem.slice(0, 128) + '…' : q.stem) + '</span>' +
            (q.status === 'partial' ? C.statusBadge(q) : '') +
            '<span class="q-item-toggle">' + M.icon('chevronDown') + '</span>' +
            '</summary><div class="q-item-body">' + C.questionDetail(q, { linkKnowledge: true, showSource: false }) + '</div></details>';
        }).join('') + '</div>';
        if (show.length < filteredQs.length) {
          h += '<div class="load-more-wrap"><button type="button" class="btn btn-ghost" data-action="library-load-more">加载更多<span class="load-count">还有 ' + (filteredQs.length - show.length) + ' 道</span></button></div>';
        }
      }
    } else {
      if (!subjectTasks.length) h += C.emptyState('folder', '没有实践任务', '', '<a class="btn btn-ghost" href="#/library?subject=' + encodeURIComponent(subject.id) + '&tab=knowledge">去读知识卡</a>');
      else h += '<div class="task-list">' + subjectTasks.map(taskCard).join('') + '</div>';
    }
    h += '</div>'; // main
    h += '</div>'; // layout
    lib.animate = null;
    lib.treeOpening = false;
    return h;
  }

  const actions = {
    'library-subject': function (el, ctx) {
      const id = el.dataset.id;
      if (!M.maps.subject.has(id)) return;
      const lib = ctx.state.library;
      if (lib.subject === id) {
        // 同一科目只做展开/收起，不重新渲染页面，也不改变滚动位置。
        lib.openSubject = lib.openSubject === id ? null : id;
        syncTreeOpen(lib.openSubject);
        return;
      }
      // 切换科目时保留当前滚动位置；只展开当前科目，其他科目自动收起。
      lib.openSubject = id;
      lib.animate = 'nav';
      lib.treeOpening = true;
      ctx.state.preserveScrollOnce = true;
      const tab = lib.tab === 'tasks' ? 'knowledge' : lib.tab;
      ctx.navigate('#/library?subject=' + encodeURIComponent(id) + '&tab=' + tab);
    },
    'library-type': function (el, ctx) {
      ctx.state.library.type = el.dataset.id || 'all';
      ctx.state.library.page = 1;
      ctx.state.library.focus = null;
      ctx.state.library.animate = 'type';
      ctx.refresh({ preserveScroll: true });
    },
    'picker-subject': function (el, ctx) {
      const id = el.dataset.id;
      if (!M.maps.subject.has(id)) return;
      ctx.state.overlays.pickerOpen = id;
      const sheet = document.querySelector('.picker-sheet');
      if (!sheet) return;
      sheet.querySelectorAll('.picker-subject').forEach(function (row) {
        const open = row.getAttribute('data-picker-subject') === id;
        row.classList.toggle('is-open', open);
        const btn = row.querySelector('.picker-subject-btn');
        if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
        const chapters = row.querySelector('.picker-chapters');
        if (chapters) chapters.hidden = !open;
      });
    },
    'library-choose': function (el, ctx) {
      const subject = el.dataset.subject;
      if (!M.maps.subject.has(subject)) return;
      const chapter = el.dataset.chapter || 'all';
      const ch = chapter !== 'all' ? M.maps.chapter.get(chapter) : null;
      const lib = ctx.state.library;
      lib.subject = subject;
      lib.chapter = ch && ch.subject === subject ? chapter : 'all';
      lib.openSubject = subject;
      lib.animate = 'nav';
      lib.treeOpening = false;
      lib.page = 1;
      lib.focus = null;
      ctx.state.overlays.picker = false;
      ctx.state.overlays.pickerOpen = null;
      ctx.renderOverlays();
      const tab = lib.tab === 'tasks' ? 'knowledge' : lib.tab;
      ctx.navigate('#/library?subject=' + encodeURIComponent(subject) + '&tab=' + tab + (lib.chapter !== 'all' ? '&chapter=' + encodeURIComponent(lib.chapter) : ''));
    },
    'library-load-more': function (el, ctx) {
      ctx.state.library.page = (ctx.state.library.page || 1) + 1;
      ctx.refresh({ preserveScroll: true });
    }
  };

  function syncTreeOpen(openId) {
    const tree = document.querySelector('.library-tree');
    if (!tree) return;
    tree.querySelectorAll('.tree-subject').forEach(function (row) {
      const open = row.getAttribute('data-tree-subject') === openId;
      row.classList.toggle('is-open', open);
      const btn = row.querySelector('.tree-subject-link');
      if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      const panel = row.querySelector('.tree-panel');
      if (panel) {
        panel.toggleAttribute('inert', !open);
        if (open) panel.removeAttribute('aria-hidden');
        else panel.setAttribute('aria-hidden', 'true');
      }
    });
  }

  const applyQuery = function (state, query) {
    const lib = state.library;
    const prevSubject = lib.subject;
    if (query.subject && M.maps.subject.has(query.subject)) lib.subject = query.subject;
    else if (!M.maps.subject.has(lib.subject)) lib.subject = M.data.subjects[0].id;
    if (query.tab && ['knowledge', 'questions', 'tasks'].indexOf(query.tab) >= 0) lib.tab = query.tab;
    else if (!lib.tab) lib.tab = 'knowledge';
    if (query.chapter && (query.chapter === 'all' || M.maps.chapter.has(query.chapter))) lib.chapter = query.chapter;
    else if (!query.chapter) lib.chapter = 'all';
    if (query.type && (query.type === 'all' || M.TYPE_LABELS[query.type])) lib.type = query.type;
    else if (!query.type) lib.type = 'all';
    lib.focus = query.focus || null;

    // 搜索/解析跳转：自动定位到目标题/卡所在学科、章节与页签。
    if (lib.focus) {
      const q = M.maps.question.get(lib.focus);
      const k = M.maps.knowledge.get(lib.focus);
      const item = q || k;
      if (item) {
        lib.subject = item.subject;
        lib.chapter = item.chapter;
        lib.tab = q ? 'questions' : 'knowledge';
        lib.type = 'all';
        lib.page = 1;
      } else {
        lib.focus = null;
      }
    }

    if (query.subject && query.subject !== prevSubject && !lib.focus) {
      lib.chapter = query.chapter || 'all';
      lib.page = 1;
    }
    if (query.page) lib.page = Math.max(1, Number(query.page) || 1);
    if (!query.focus) lib.page = 1;

    if (lib.chapter !== 'all') {
      const ch = M.maps.chapter.get(lib.chapter);
      if (!ch || ch.subject !== lib.subject) lib.chapter = 'all';
    }
    lib.openSubject = lib.subject;
  };

  V.library = { render: render, actions: actions, applyQuery: applyQuery, pickerHtml: pickerHtml, PER_PAGE: PER_PAGE };
})();
