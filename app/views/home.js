/* 墨问 · 总览 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};

  const ACCENTS = {
    moss: 'var(--accent-moss)', clay: 'var(--accent-clay)', slate: 'var(--accent-slate)',
    ochre: 'var(--accent-ochre)', taupe: 'var(--accent-taupe)', pine: 'var(--accent-pine)'
  };

  function subjectCard(s) {
    const st = M.Store.subjectStats(s.id);
    const pct = st.pct || 0;
    const accent = ACCENTS[s.accent] || ACCENTS.moss;
    const kCount = (M.maps.subjectKnowledge && M.maps.subjectKnowledge.get(s.id) || []).length;
    return '<a class="subject-card" href="#/library?subject=' + encodeURIComponent(s.id) + '" style="--subject-accent:' + accent + '">' +
      '<div class="subject-card-top"><h3 class="subject-name">' + M.esc(s.name) + '</h3><span class="subject-arrow">' + M.icon('arrowUpRight') + '</span></div>' +
      '<div class="subject-card-foot"><span class="subject-meta">' + st.total + ' 题 · ' + kCount + ' 卡</span></div>' +
      '<div class="subject-progress"><div class="subject-progress-label"><span>已掌握</span><strong>' + pct + '%</strong></div>' + C.progress(pct, 'progress-subject') + '</div>' +
      '</a>';
  }

  function wrongPreview() {
    const list = M.Store.wrongList().slice(0, 4);
    if (!list.length) return '';
    let h = '<section class="section wrong-preview">' +
      '<div class="section-head"><div><h2>最近错题</h2></div>' +
      '<a class="text-link" href="#/review">全部错题 ' + M.icon('arrowRight') + '</a></div>' +
      '<div class="wrong-list">';
    list.forEach(function (item) {
      const q = M.maps.question.get(item.questionId);
      if (!q) return;
      h += '<a class="wrong-row" href="#/library?subject=' + encodeURIComponent(q.subject) + '&tab=questions&focus=' + encodeURIComponent(q.id) + '">' +
        '<span class="wrong-row-subject">' + C.subjectPill(q.subject) + '</span>' +
        '<span class="wrong-row-stem">' + M.esc(q.stem.length > 78 ? q.stem.slice(0, 78) + '…' : q.stem) + '</span>' +
        '<span class="wrong-row-count">错 ' + item.count + ' 次</span>' +
        '<span class="wrong-row-arrow">' + M.icon('arrowUpRight') + '</span></a>';
    });
    h += '</div></section>';
    return h;
  }

  function render(state) {
    const stats = M.Store.stats();
    const current = state.quizSession;
    const inProgress = current && !current.completed;
    const subjects = M.data.subjects;
    const lastPractice = stats.lastAttemptAt ? M.fmtDate(stats.lastAttemptAt, true).slice(5) : '';

    let h = '';

    h += '<section class="hero">' +
      '<div class="hero-copy">' +
      '<h1 class="hero-title">温故，<span class="hero-accent">而知新。</span></h1>' +
      '<p class="hero-meta"><span>' + subjects.length + ' 门学科</span><span>' + M.num(M.data.meta.counts.questions) + ' 道题</span><span>' + M.num(M.data.meta.counts.knowledge) + ' 张知识卡</span></p>' +
      '<div class="hero-actions">' +
      '<a class="btn btn-primary btn-lg" href="#/practice">' + M.icon('pen') + '开始刷题</a>' +
      '<a class="btn btn-ghost btn-lg" href="#/library">' + M.icon('book') + '知识库</a>' +
      '</div>' +
      '</div>' +
      '<aside class="hero-aside" aria-label="本机学习记录">' +
      '<div class="ledger-card">' +
      '<div class="ledger-head"><h2 class="ledger-title">学习记录</h2></div>' +
      '<div class="ledger-ring">' + C.ring(stats.masteryPct, 132, 4) + '<div class="ledger-ring-center"><strong>' + stats.masteryPct + '<small>%</small></strong><span>总体掌握</span></div></div>' +
      '<div class="ledger-stats">' +
      '<div class="ledger-stat"><span>已练题目</span><b>' + stats.seen + '</b></div>' +
      '<div class="ledger-stat"><span>正确率</span><b>' + (stats.attempts ? stats.accuracy + '%' : '—') + '</b></div>' +
      '<div class="ledger-stat"><span>错题待复习</span><b class="' + (stats.wrongCount ? 'is-warn' : '') + '">' + stats.wrongCount + '</b></div>' +
      '<div class="ledger-stat"><span>知识卡已读</span><b>' + stats.knowledgeRead + '</b></div>' +
      '</div>' +
      '<div class="ledger-foot">' +
      (inProgress ? '<a class="btn btn-primary btn-block btn-lg" href="#/quiz">' + M.icon('play') + '继续上次练习</a>' :
        '<button type="button" class="btn btn-primary btn-block btn-lg" data-action="quick-start" data-mode="daily">' + M.icon('play') + '今日八题</button>') +
      '<p class="ledger-note">' + (lastPractice ? '上次练习 ' + lastPractice + (stats.streak ? ' · 连续 ' + stats.streak + ' 天' : '') : '还没有练习记录') + '</p>' +
      '</div>' +
      '</div>' +
      '</aside>' +
      '</section>';

    h += '<section class="section subjects-section">' +
      '<div class="section-head"><div><h2>学科</h2></div>' +
      '<a class="text-link" href="#/library">进入知识库 ' + M.icon('arrowRight') + '</a></div>' +
      '<div class="subject-grid">' + subjects.map(subjectCard).join('') + '</div>' +
      '</section>';

    h += wrongPreview();
    return h;
  }

  V.home = { render: render };
})();
