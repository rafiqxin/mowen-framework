/* 墨问 · 组卷台 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};

  const ACCENTS = {
    moss: 'var(--accent-moss)', clay: 'var(--accent-clay)', slate: 'var(--accent-slate)',
    ochre: 'var(--accent-ochre)', taupe: 'var(--accent-taupe)', pine: 'var(--accent-pine)'
  };
  const SCOPE_LABELS = { all: '全部题目', unseen: '还没做过', wrong: '错题', bookmark: '收藏' };

  function allSubjects() { return M.data.subjects.map(function (s) { return s.id; }); }
  function accentOf(s) { return ACCENTS[s.accent] || ACCENTS.moss; }

  function defaults() {
    return {
      subjects: [allSubjects()[0]],
      chapters: [],
      types: [],
      scope: 'all',
      order: 'random',
      count: 20,
      more: false
    };
  }

  function readyQuestions() {
    return M.data.questions.filter(function (q) { return q.status === 'ready'; });
  }

  function baseFilter(config) {
    const subjects = config.subjects || [];
    const chapters = config.chapters || [];
    const scope = config.scope || 'all';
    const wrong = M.Store.state().wrong;
    const bookmarks = M.Store.state().bookmarks;
    const seen = M.Store.seenQuestionSet();
    return readyQuestions().filter(function (q) {
      if (subjects.length && subjects.indexOf(q.subject) < 0) return false;
      if (chapters.length && chapters.indexOf(q.chapter) < 0) return false;
      if (scope === 'wrong' && !wrong[q.id]) return false;
      if (scope === 'bookmark' && bookmarks.indexOf(q.id) < 0) return false;
      if (scope === 'unseen' && seen.has(q.id)) return false;
      return true;
    });
  }

  function resolve(config) {
    const types = config.types || [];
    return baseFilter(config).filter(function (q) {
      return !types.length || types.indexOf(q.type) >= 0;
    });
  }

  function reviewBudget(count) {
    if (!count || count < 1) return 0;
    return Math.min(4, Math.max(1, Math.round(count * 0.25)));
  }

  /**
   * 组卷：默认随机顺序时，错题会按概率被“复现”进本组（错得越多、搁置越久，概率越高），
   * 最多占题量的 25%（上限 4 道）；其余名额仍从符合条件的题目中抽取。
   * 仅 scope=all 时触发；“错题”范围仍然全量抽取；“没做过/收藏”不混入错题。
   */
  function build(config, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const list = resolve(config);
    const count = Number(config.count) || 0;
    let pickedWrong = [];

    if (config.scope === 'all' && count > 0 && list.length > count) {
      const candidates = list.filter(function (q) { return M.Store.isWrong(q.id); });
      const budget = reviewBudget(count);
      if (budget > 0 && candidates.length) {
        M.shuffle(candidates, rand).forEach(function (q) {
          if (pickedWrong.length >= budget) return;
          if (rand() < M.Store.wrongReviewProbability(q.id)) pickedWrong.push(q);
        });
      }
    }
    config.wrongReviewIds = pickedWrong.map(function (q) { return q.id; });

    if (count <= 0 || count >= list.length) {
      return config.order === 'sequential' ? list.slice() : M.shuffle(list, rand);
    }

    const pickedIds = new Set(pickedWrong.map(function (q) { return q.id; }));
    const rest = list.filter(function (q) { return !pickedIds.has(q.id); });
    const otherCount = Math.max(0, count - pickedWrong.length);
    let chosen;
    if (config.order === 'sequential') {
      const order = new Map();
      list.forEach(function (q, i) { order.set(q.id, i); });
      chosen = pickedWrong.concat(rest.slice(0, otherCount));
      chosen.sort(function (a, b) { return order.get(a.id) - order.get(b.id); });
    } else {
      chosen = pickedWrong.concat(M.shuffle(rest, rand).slice(0, otherCount));
      chosen = M.shuffle(chosen, rand);
    }
    return chosen;
  }

  function stats(config) {
    const all = baseFilter(config);
    const bySubject = {};
    const byChapter = {};
    const byType = {};
    all.forEach(function (q) {
      bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
      byChapter[q.chapter] = (byChapter[q.chapter] || 0) + 1;
      byType[q.type] = (byType[q.type] || 0) + 1;
    });
    const typesFiltered = all.filter(function (q) {
      return !(config.types || []).length || config.types.indexOf(q.type) >= 0;
    });
    return { all: all, count: typesFiltered.length, bySubject: bySubject, byChapter: byChapter, byType: byType };
  }

  function typeOrder() {
    return ['single', 'multiple', 'tf', 'fill', 'short', 'calc', 'case', 'matching'];
  }

  function quickStart(mode, ctx) {
    const base = defaults();
    if (mode === 'wrong') {
      base.subjects = allSubjects();
      base.scope = 'wrong';
      base.count = 20;
      const list = build(base);
      if (!list.length) { M.toast('错题本为空。', 'soft'); ctx.navigate('#/review'); return; }
      M.Quiz.start(list.map(function (q) { return q.id; }), base, ctx);
      return;
    }
    if (mode === 'continue') {
      if (ctx.state.quizSession) { ctx.navigate('#/quiz'); return; }
      M.toast('没有未完成的练习。', 'soft'); return;
    }
    if (mode === 'daily') {
      let target = null;
      const wrongBySubject = {};
      M.Store.wrongList().forEach(function (x) {
        const q = M.maps.question.get(x.questionId);
        if (q) wrongBySubject[q.subject] = (wrongBySubject[q.subject] || 0) + 1;
      });
      M.data.subjects.forEach(function (s) {
        const st = M.Store.subjectStats(s.id);
        if (st.ready < 1) return;
        const candidate = { id: s.id, pct: st.pct, ready: st.ready, wrong: wrongBySubject[s.id] || 0, maxWrong: target ? target.wrong : -1 };
        if (!target ||
          candidate.wrong > candidate.maxWrong ||
          (candidate.wrong === candidate.maxWrong && (candidate.pct < target.pct || (candidate.pct === target.pct && candidate.ready > target.ready)))) {
          target = candidate;
        }
      });
      if (target) base.subjects = [target.id];
      base.count = 8;
      const list = build(base);
      M.Quiz.start(list.map(function (q) { return q.id; }), base, ctx);
      return;
    }
    base.subjects = allSubjects();
    base.count = mode === 'random10' ? 10 : 20;
    const list = build(base);
    M.Quiz.start(list.map(function (q) { return q.id; }), base, ctx);
  }

  function chip(label, active, attrs, count, disabled) {
    return '<button type="button" class="chip ' + (active ? 'is-active' : '') + '" ' + attrs + (disabled ? ' disabled' : '') + '>' +
      M.esc(label) + (count != null ? '<span class="chip-count">' + count + '</span>' : '') + '</button>';
  }

  function subjectSelect(s, active) {
    const st = M.Store.subjectStats(s.id);
    return '<button type="button" class="subject-select ' + (active ? 'is-active' : '') + '" data-action="practice-subject" data-id="' + s.id + '" style="--subject-accent:' + accentOf(s) + '" aria-pressed="' + active + '">' +
      '<span class="subject-select-top"><span class="subject-select-dot"></span><span class="subject-select-name">' + M.esc(s.name) + '</span></span>' +
      '<span class="subject-select-count">可练 ' + st.ready + ' 题</span>' +
      '</button>';
  }

  function chapterSelect(c, active) {
    return '<button type="button" class="chapter-select ' + (active ? 'is-active' : '') + '" data-action="practice-chapter" data-id="' + c.id + '" aria-pressed="' + active + '">' +
      '<span class="chapter-check">' + (active ? M.icon('check') : '') + '</span>' +
      '<span class="chapter-select-name">' + M.esc(c.name) + '</span>' +
      '<span class="chapter-select-count">' + c.count + ' 题</span>' +
      '</button>';
  }

  function render(state) {
    const cfg = state.practice;
    const animate = cfg.animate || null;
    const subject = M.maps.subject.get(cfg.subjects[0]) || M.data.subjects[0];
    cfg.subjects = [subject.id];
    const chapters = subject.chapters.map(function (ch) {
      const count = readyQuestions().filter(function (q) { return q.subject === subject.id && q.chapter === ch.id; }).length;
      return { id: ch.id, name: ch.name, count: count };
    }).filter(function (c) { return c.count > 0; });
    const subjectReadyTotal = readyQuestions().filter(function (q) { return q.subject === subject.id; }).length;
    const validIds = chapters.map(function (c) { return c.id; });
    cfg.chapters = (cfg.chapters || []).filter(function (id) { return validIds.indexOf(id) >= 0; });
    const selectedChapters = chapters.filter(function (c) { return cfg.chapters.indexOf(c.id) >= 0; });
    const st = stats(cfg);
    const total = st.count;
    if (Number(cfg.count) > 0 && total && Number(cfg.count) > total) cfg.count = total;
    const effectiveCount = total ? (Number(cfg.count) > 0 ? cfg.count : total) : 0;
    const displayValue = total && Number(cfg.count) > 0 ? cfg.count : '';
    const selectedSubject = subject;
    const scopeCounts = {};
    ['all', 'unseen', 'wrong', 'bookmark'].forEach(function (sc) {
      scopeCounts[sc] = resolve(Object.assign({}, cfg, { scope: sc })).length;
    });
    const moreSummary = [
      cfg.types.length ? cfg.types.map(M.typeLabel).join('、') : '全部题型',
      SCOPE_LABELS[cfg.scope] || '全部题目',
      cfg.order === 'sequential' ? '顺序' : '随机'
    ].join(' · ');

    let h = '';
    h += '<div class="page-head practice-head">' +
      '<div class="practice-head-row"><div><h1 class="page-title">刷题</h1></div>' +
      '<div class="quick-start">' +
      '<button type="button" class="quick-btn" data-action="practice-preset" data-mode="random10">随机十题</button>' +
      '<button type="button" class="quick-btn" data-action="practice-preset" data-mode="daily">今日八题</button>' +
      '<button type="button" class="quick-btn" data-action="practice-preset" data-mode="wrong">错题重练</button>' +
      '</div></div>' +
      '</div>';

    h += '<div class="practice-layout">';
    h += '<div class="practice-form">';

    h += '<section class="step">' +
      '<div class="step-head"><div><h2>选择科目</h2></div></div>' +
      '<div class="subject-select-grid">' + M.data.subjects.map(function (s) { return subjectSelect(s, s.id === subject.id); }).join('') + '</div>' +
      '</section>';

    h += '<section class="step">' +
      '<div class="step-head"><div><h2>选择知识点</h2></div>' +
      '<button type="button" class="text-btn" data-action="practice-all-chapters">' + (cfg.chapters.length ? '全部知识点' : '已选全部') + '</button></div>';
    if (!chapters.length) {
      h += '<p class="step-empty">这一科暂时没有可练的题目。</p>';
    } else {
      h += '<div class="chapter-select-grid' + ((animate === 'subject' || animate === 'reset') ? ' is-entering' : '') + '">' +
        '<button type="button" class="chapter-select chapter-select-all ' + (!cfg.chapters.length ? 'is-active' : '') + '" data-action="practice-all-chapters" aria-pressed="' + (!cfg.chapters.length) + '">' +
        '<span class="chapter-check">' + (!cfg.chapters.length ? M.icon('check') : '') + '</span>' +
        '<span class="chapter-select-name">整科知识点</span><span class="chapter-select-count">' + subjectReadyTotal + ' 题</span></button>' +
        chapters.map(function (c) { return chapterSelect(c, cfg.chapters.indexOf(c.id) >= 0); }).join('') +
        '</div>';
    }
    h += '</section>';

    h += '<section class="step">' +
      '<div class="step-head"><div><h2>定题量</h2></div>' + (total ? '<span class="step-meta">共 ' + total + ' 题 · 抽取 ' + effectiveCount + ' 题</span>' : '<span class="step-meta">暂无题目</span>') + '</div>' +
      '<div class="count-control' + (animate ? ' is-entering' : '') + '">' +
      '<label class="count-field"><input type="number" inputmode="numeric" min="1" max="' + Math.max(1, total) + '" step="1" value="' + displayValue + '" placeholder="全部" data-practice-count' + (total ? '' : ' disabled') + ' aria-label="本次抽取题量"><span>题</span></label>' +
      '<div class="count-presets">' +
      [5, 10, 15, 20, 30].map(function (n) {
        return '<button type="button" class="count-preset ' + (Number(cfg.count) === n ? 'is-active' : '') + '" data-action="practice-count" data-id="' + n + '"' + (total && n > total ? ' disabled' : '') + '>' + n + ' 题</button>';
      }).join('') +
      '<button type="button" class="count-preset ' + (Number(cfg.count) === 0 ? 'is-active' : '') + '" data-action="practice-count" data-id="0">全部</button>' +
      '</div>' +
      '</div>' +
      '</section>';

    h += '<section class="step step-more">' +
      '<button type="button" class="more-toggle" data-action="practice-toggle-more" aria-expanded="' + !!cfg.more + '">' +
      '<span class="more-toggle-label">更多筛选</span>' +
      '<span class="more-toggle-value">' + M.esc(moreSummary) + '</span>' + M.icon(cfg.more ? 'chevronDown' : 'chevronRight') +
      '</button>';
    if (cfg.more) {
      h += '<div class="more-panel">' +
        '<div class="more-row"><div class="more-label"><h3>题型</h3><button type="button" class="text-btn" data-action="practice-all-types">' + (cfg.types.length ? '全部题型' : '已选全部') + '</button></div><div class="chip-row">' +
        typeOrder().filter(function (t) { return (st.byType[t] || 0) > 0 || cfg.types.indexOf(t) >= 0; }).map(function (t) {
          return chip(M.typeLabel(t), cfg.types.indexOf(t) >= 0, 'data-action="practice-type" data-id="' + t + '"', st.byType[t] || 0);
        }).join('') + '</div></div>' +
        '<div class="more-row"><div class="more-label"><h3>题目范围</h3></div><div class="segmented">' +
        ['all', 'unseen', 'wrong', 'bookmark'].map(function (sc) {
          return '<button type="button" class="' + (cfg.scope === sc ? 'is-active' : '') + '" data-action="practice-scope" data-id="' + sc + '">' + SCOPE_LABELS[sc] + '<span class="seg-count">' + (scopeCounts[sc] || 0) + '</span></button>';
        }).join('') + '</div></div>' +
        '<div class="more-row"><div class="more-label"><h3>出题顺序</h3></div><div class="segmented">' +
        [['random', '随机'], ['sequential', '顺序']].map(function (it) {
          return '<button type="button" class="' + (cfg.order === it[0] ? 'is-active' : '') + '" data-action="practice-order" data-id="' + it[0] + '">' + it[1] + '</button>';
        }).join('') + '</div></div>' +
        '</div>';
    }
    h += '</section>';

    h += '</div>'; // form

    h += '<aside class="practice-side"><div class="paper' + (animate ? ' is-entering' : '') + '">' +
      '<div class="paper-head"><span class="paper-subject" style="--subject-accent:' + accentOf(selectedSubject) + '"><i></i>' + M.esc(selectedSubject.name) + '</span></div>' +
      '<div class="paper-count"><strong>' + effectiveCount + '</strong><span>道题<br>本次练习</span></div>' +
      '<dl class="paper-lines">' +
      '<div><dt>知识点</dt><dd>' + (cfg.chapters.length ? (selectedChapters.length === chapters.length ? '整科知识点' : selectedChapters.map(function (c) { return c.name; }).join('、')) : '整科知识点') + '</dd></div>' +
      '<div><dt>题型</dt><dd>' + (cfg.types.length ? cfg.types.map(M.typeLabel).join('、') : '全部题型') + '</dd></div>' +
      '<div><dt>范围</dt><dd>' + (SCOPE_LABELS[cfg.scope] || '全部题目') + '</dd></div>' +
      '<div><dt>顺序</dt><dd>' + (cfg.order === 'sequential' ? '按学科顺序' : '随机打乱') + '</dd></div>' +
      '</dl>' +
      '<button type="button" class="btn btn-primary btn-block btn-lg" data-action="practice-start"' + (total ? '' : ' disabled') + '>' + M.icon('play') + '开始刷题</button>' +
      '<button type="button" class="btn btn-quiet btn-block btn-sm" data-action="practice-reset">重置条件</button>' +
      (state.quizSession && !state.quizSession.completed ? '<a class="resume-link" href="#/quiz" data-action="practice-resume"><span>继续上次练习</span><b>' + (state.quizSession.questionIds || []).length + ' 题 · 已答 ' + Object.keys(state.quizSession.answers || {}).length + '</b>' + M.icon('arrowRight') + '</a>' : '') +
      '</div>' +
      '</aside>';

    h += '</div>'; // layout
    cfg.animate = null;
    return h;
  }

  const actions = {
    'practice-subject': function (el, ctx) {
      const id = el.dataset.id;
      const cfg = ctx.state.practice;
      if (!M.maps.subject.has(id)) return;
      cfg.subjects = [id];
      cfg.chapters = [];
      cfg.animate = 'subject';
      ctx.refresh({ preserveScroll: true });
    },
    'practice-chapter': function (el, ctx) {
      const id = el.dataset.id;
      const cfg = ctx.state.practice;
      const i = cfg.chapters.indexOf(id);
      if (i >= 0) cfg.chapters.splice(i, 1); else cfg.chapters.push(id);
      cfg.animate = 'chapter';
      ctx.refresh({ preserveScroll: true });
    },
    'practice-all-chapters': function (el, ctx) {
      ctx.state.practice.chapters = [];
      ctx.state.practice.animate = 'chapter';
      ctx.refresh({ preserveScroll: true });
    },
    'practice-type': function (el, ctx) {
      const id = el.dataset.id;
      const cfg = ctx.state.practice;
      const i = cfg.types.indexOf(id);
      if (i >= 0) cfg.types.splice(i, 1); else cfg.types.push(id);
      ctx.refresh({ preserveScroll: true });
    },
    'practice-all-types': function (el, ctx) {
      ctx.state.practice.types = [];
      ctx.refresh({ preserveScroll: true });
    },
    'practice-scope': function (el, ctx) {
      ctx.state.practice.scope = el.dataset.id;
      ctx.refresh({ preserveScroll: true });
    },
    'practice-order': function (el, ctx) {
      ctx.state.practice.order = el.dataset.id;
      ctx.refresh({ preserveScroll: true });
    },
    'practice-count': function (el, ctx) {
      ctx.state.practice.count = Number(el.dataset.id) || 0;
      ctx.refresh({ preserveScroll: true });
    },
    'practice-toggle-more': function (el, ctx) {
      ctx.state.practice.more = !ctx.state.practice.more;
      ctx.refresh({ preserveScroll: true });
    },
    'practice-reset': function (el, ctx) {
      ctx.state.practice = defaults();
      ctx.state.practice.animate = 'reset';
      ctx.refresh({ preserveScroll: true });
      M.toast('已重置组卷条件。', 'soft');
    },
    'practice-preset': function (el, ctx) {
      quickStart(el.dataset.mode, ctx);
    },
    'practice-resume': function (el, ctx) {},
    'practice-start': function (el, ctx) {
      const cfg = ctx.state.practice;
      const list = build(cfg);
      if (!list.length) { M.toast('当前条件下没有题目。', 'soft'); return; }
      M.Quiz.start(list.map(function (q) { return q.id; }), cfg, ctx);
    }
  };

  const applyQuery = function (state, query) {
    if (!query || !Object.keys(query).length) return;
    const p = state.practice;
    if (query.subject) {
      const ids = String(query.subject).split(',').filter(function (id) { return M.maps.subject.has(id); });
      if (ids.length) { p.subjects = [ids[0]]; p.chapters = []; }
    }
    if (query.chapter) {
      const ids = String(query.chapter).split(',').filter(function (id) { return M.maps.chapter.has(id); });
      p.chapters = ids.filter(function (id) { const ch = M.maps.chapter.get(id); return ch && ch.subject === p.subjects[0]; });
    }
    if (query.type) {
      const ids = String(query.type).split(',').filter(function (id) { return M.TYPE_LABELS[id]; });
      p.types = ids;
    }
    if (query.scope && ['all', 'unseen', 'wrong', 'bookmark'].indexOf(query.scope) >= 0) p.scope = query.scope;
    if (query.order && ['random', 'sequential'].indexOf(query.order) >= 0) p.order = query.order;
    if (query.count != null) p.count = Number(query.count) || 0;
  };

  M.Practice = {
    defaults: defaults,
    build: build,
    reviewBudget: reviewBudget,
    stats: stats,
    quickStart: quickStart,
    applyQuery: applyQuery,
    readyQuestions: readyQuestions
  };
  V.practice = { render: render, actions: actions, applyQuery: applyQuery };
})();
