/* 墨问 · 学情 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};

  const ACCENTS = {
    moss: 'var(--accent-moss)', clay: 'var(--accent-clay)', slate: 'var(--accent-slate)',
    ochre: 'var(--accent-ochre)', taupe: 'var(--accent-taupe)', pine: 'var(--accent-pine)'
  };
  const SHORT = {};


  function accentOf(s) { return ACCENTS[s.accent] || ACCENTS.moss; }
  function shortOf(ch) { return SHORT[ch.id] || ch.name; }

  function chapterData(subject) {
    return subject.chapters.map(function (ch) {
      const st = M.Store.chapterStats(subject.id, ch.id);
      return {
        id: ch.id, name: ch.name, short: shortOf(ch),
        total: st.total, seen: st.seen, mastered: st.mastered,
        pct: st.total ? Math.round((st.mastered / st.total) * 100) : 0,
        rate: st.seen ? Math.round((st.mastered / st.seen) * 100) : 0
      };
    }).filter(function (c) { return c.total > 0; });
  }

  function radarSvg(items, subject) {
    const W = 560, H = 540, cx = 280, cy = 258, R = 146;
    const n = items.length;
    if (!n) return '';
    const angle = function (i) { return -Math.PI / 2 + (i * Math.PI * 2) / n; };
    const pt = function (i, r) {
      return [cx + Math.cos(angle(i)) * r, cy + Math.sin(angle(i)) * r];
    };
    let s = '<svg class="radar" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + M.esc(subject.name) + '各知识点掌握度雷达图">';
    [0.25, 0.5, 0.75, 1].forEach(function (r) {
      const pts = items.map(function (_, i) { return pt(i, R * r).map(function (v) { return v.toFixed(1); }).join(','); }).join(' ');
      s += '<polygon class="radar-ring' + (r === 1 ? ' is-outer' : '') + '" points="' + pts + '"/>';
    });
    items.forEach(function (it, i) {
      const p = pt(i, R);
      s += '<line class="radar-axis" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>';
    });
    const any = items.some(function (it) { return it.rate > 0; });
    if (any) {
      const area = items.map(function (it, i) {
        const p = pt(i, R * Math.max(0, Math.min(100, it.rate)) / 100);
        return p.map(function (v) { return v.toFixed(1); }).join(',');
      }).join(' ');
      s += '<polygon class="radar-area" points="' + area + '"/>';
      items.forEach(function (it, i) {
        if (it.rate <= 0) return;
        const p = pt(i, R * Math.min(100, it.rate) / 100);
        s += '<circle class="radar-dot" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="4"/>';
      });
    }
    items.forEach(function (it, i) {
      const a = angle(i);
      const p = pt(i, R + 38);
      let anchor = 'middle';
      if (Math.cos(a) > 0.25) anchor = 'start';
      else if (Math.cos(a) < -0.25) anchor = 'end';
      let y = p[1] + 5;
      if (Math.sin(a) < -0.8) y = p[1] - 2;
      if (Math.sin(a) > 0.8) y = p[1] + 15;
      s += '<text class="radar-label" x="' + p[0].toFixed(1) + '" y="' + y.toFixed(1) + '" text-anchor="' + anchor + '">' + M.esc(it.short) + '</text>';
    });
    s += '</svg>';
    return s;
  }

  function activityDays() {
    const attempts = M.Store.state().attempts;
    const byDay = {};
    attempts.forEach(function (a) { const k = M.dateKey(a.ts); byDay[k] = (byDay[k] || 0) + 1; });
    const today = M.startOfDay();
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getTime() - i * 86400000);
      const key = M.dateKey(d);
      days.push({ key: key, date: d, count: byDay[key] || 0 });
    }
    return days;
  }

  function wrongGroups() {
    const items = M.Store.wrongList().map(function (x) {
      const q = M.maps.question.get(x.questionId);
      return q ? { q: q, count: x.count, chapter: q.chapter } : null;
    }).filter(Boolean);
    const groups = {};
    items.forEach(function (it) {
      const key = it.q.subject + '|' + it.q.chapter;
      if (!groups[key]) {
        const s = M.maps.subject.get(it.q.subject);
        const ch = M.maps.chapter.get(it.q.chapter);
        groups[key] = { key: key, subject: it.q.subject, subjectName: s ? s.name : '', chapterName: ch ? ch.name : '', count: 0, accent: s ? s.accent : 'moss' };
      }
      groups[key].count += 1;
    });
    return Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (a, b) { return b.count - a.count; });
  }

  function render(state) {
    const stats = M.Store.stats();
    const animate = state.insights && state.insights.animate;
    const subjectId = (state.insights && state.insights.subject) || M.data.subjects[0].id;
    const subject = M.maps.subject.get(subjectId) || M.data.subjects[0];
    const chapters = chapterData(subject);
    const wrong = wrongGroups();
    const wrongTotal = M.Store.wrongList().length;
    const days = activityDays();
    const maxDay = Math.max.apply(null, days.map(function (d) { return d.count; }).concat([1]));
    const activeDays = days.filter(function (d) { return d.count > 0; }).length;
    const weakest = chapters.filter(function (c) { return c.seen > 0; }).sort(function (a, b) { return a.rate - b.rate; })[0];
    const anyData = stats.attempts > 0;

    let h = '';
    h += '<div class="page-head insights-head">' +
      '<h1 class="page-title">学情</h1>' +
      '</div>';

    h += '<div class="insights-body">';

    h += '<div class="metrics">' +
      '<div class="metric"><span class="metric-label">已练题目</span><div class="metric-value"><strong>' + stats.seen + '</strong><span>/ ' + stats.readyQuestions + '</span></div></div>' +
      '<div class="metric"><span class="metric-label">正确率</span><div class="metric-value"><strong>' + (stats.attempts ? stats.accuracy : '—') + '</strong>' + (stats.attempts ? '<span>%</span>' : '') + '</div></div>' +
      '<div class="metric"><span class="metric-label">错题待复习</span><div class="metric-value"><strong class="' + (wrongTotal ? 'is-warn' : '') + '">' + wrongTotal + '</strong><span>道</span></div></div>' +
      '<div class="metric"><span class="metric-label">已读知识卡</span><div class="metric-value"><strong>' + stats.knowledgeRead + '</strong><span>/ ' + stats.totalKnowledge + '</span></div></div>' +
      '</div>';

    if (!anyData) {
      h += '<div class="insight-empty"><div><h2>还没有作答记录。</h2><p>完成一组题后，这里会自动生成。</p></div><a class="btn btn-primary" href="#/practice">' + M.icon('pen') + '去做一组题</a></div>';
    }

    h += '<section class="insight-section">' +
      '<div class="insight-head"><div><h2>知识点掌握</h2></div>' +
      '<div class="subject-switch" role="tablist" aria-label="选择学科">' +
      M.data.subjects.map(function (s) {
        return '<button type="button" role="tab" aria-selected="' + (s.id === subject.id) + '" class="subject-switch-btn ' + (s.id === subject.id ? 'is-active' : '') + '" data-action="insights-subject" data-id="' + s.id + '">' + M.esc(s.name) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="radar-grid">' +
      '<div class="radar-panel' + (animate ? ' is-entering' : '') + '" style="--chart-accent:' + accentOf(subject) + '">' +
      '<div class="radar-panel-head"><h3>' + M.esc(subject.name) + '</h3><span>' + chapters.length + ' 个知识点</span></div>' +
      '<div class="radar-wrap">' + radarSvg(chapters, subject) + '</div>' +
      '<p class="chart-note">掌握率 = 已练题目中当前答对的比例；未练计为 0%。</p>' +
      '</div>' +
      '<div class="chapter-panel' + (animate ? ' is-entering' : '') + '">' +
      '<div class="chapter-panel-head"><h3>章节明细</h3><span>' + chapters.reduce(function (a, c) { return a + c.mastered; }, 0) + ' / ' + chapters.reduce(function (a, c) { return a + c.total; }, 0) + ' 道已掌握</span></div>' +
      '<div class="chapter-mastery-list">' +
      chapters.map(function (c) {
        return '<div class="chapter-mastery-row"><div class="chapter-mastery-top"><span class="chapter-mastery-name">' + M.esc(c.name) + '</span><span class="chapter-mastery-pct">' + c.rate + '%</span></div>' +
          '<div class="chapter-mastery-bar"><span style="width:' + c.rate + '%"></span></div>' +
          '<div class="chapter-mastery-meta"><span>已练 ' + c.seen + ' / ' + c.total + ' 题</span><span>已掌握 ' + c.mastered + ' 题</span></div></div>';
      }).join('') +
      '</div>' +
      (weakest ? '<div class="weak-note"><span class="weak-note-label">下一步先补</span><strong>' + M.esc(weakest.name) + '</strong><span>' + weakest.rate + '%</span><a href="#/practice?subject=' + encodeURIComponent(subject.id) + '&chapter=' + encodeURIComponent(weakest.id) + '">练这一章 ' + M.icon('arrowRight') + '</a></div>' : '') +
      '</div>' +
      '</div>' +
      '</section>';

    h += '<section class="insight-section">' +
      '<div class="insight-head"><div><h2>错题分布</h2></div><a class="text-link" href="#/review">打开错题本 ' + M.icon('arrowRight') + '</a></div>';
    if (wrong.length) {
      h += '<div class="wrong-analysis">' +
        '<div class="wrong-total"><strong>' + wrongTotal + '</strong><span>道题在错题本里<br>分布在 ' + wrong.length + ' 个章节</span></div>' +
        '<div class="wrong-groups">' +
        wrong.slice(0, 7).map(function (g) {
          return '<a class="wrong-group" href="#/review?subject=' + encodeURIComponent(g.subject) + '">' +
            '<div class="wrong-group-top"><span class="wrong-group-name"><i style="background:' + accentOf({ accent: g.accent }) + '"></i>' + M.esc(g.subjectName) + '<em>' + M.esc(g.chapterName) + '</em></span><span class="wrong-group-count">' + g.count + ' 道</span></div>' +
            '<div class="wrong-group-bar"><span style="width:' + Math.round((g.count / wrong[0].count) * 100) + '%;background:' + accentOf({ accent: g.accent }) + '"></span></div>' +
            '</a>';
        }).join('') +
        '</div>' +
        '</div>';
    } else {
      h += '<div class="wrong-empty"><div><h3>错题本是空的。</h3><p>做错的题会自动集中到这里。</p></div><a class="btn btn-ghost" href="#/practice">去组一组题</a></div>';
    }
    h += '</section>';

    h += '<section class="insight-section">' +
      '<div class="insight-head"><div><h2>近 14 天</h2></div><div class="rhythm-stats"><span><b>' + stats.streak + '</b> 天连续</span><span><b>' + stats.studyDays + '</b> 天有练习</span><span><b>' + activeDays + '</b> / 14 天</span></div></div>' +
      '<div class="activity-card">' +
      '<div class="activity-bars">' +
      days.map(function (d, idx) {
        const height = d.count ? Math.max(8, Math.round((d.count / maxDay) * 100)) : 2;
        return '<div class="activity-day" title="' + d.key + '：' + d.count + ' 题"><div class="activity-bar-wrap"><span class="activity-bar' + (d.count ? '' : ' is-empty') + '" style="height:' + height + '%"></span></div>' +
          '<span class="activity-count">' + (d.count ? d.count : '') + '</span><span class="activity-date">' + ((idx === 0 || idx === 6 || idx === 13) ? (d.date.getMonth() + 1) + '/' + d.date.getDate() : '') + '</span></div>';
      }).join('') +
      '</div>' +
      '<p class="activity-note">' + (stats.todayAttempts ? '今天已练 ' + stats.todayAttempts + ' 题。' : '今天还没有练习。') + '</p>' +
      '</div>' +
      '</section>';

    h += '<div class="insights-foot"><p>记录保存在当前浏览器，关闭后再打开仍在；换浏览器或清理站点数据会丢失。</p><button type="button" class="btn btn-quiet btn-sm" data-action="reset-data">' + M.icon('trash') + '清空本机学习记录</button></div>';
    h += '</div>';

    state.insights.animate = null;
    return h;
  }

  const actions = {
    'insights-subject': function (el, ctx) {
      const id = el.dataset.id;
      if (M.maps.subject.has(id)) {
        ctx.state.insights.subject = id;
        ctx.state.insights.animate = 'subject';
        ctx.refresh({ preserveScroll: true });
      }
    },
    'reset-data': function (el, ctx) {
      ctx.openConfirmReset();
    }
  };

  const applyQuery = function (state, query) {
    if (query && query.subject && M.maps.subject.has(query.subject)) state.insights.subject = query.subject;
  };

  V.insights = { render: render, actions: actions, applyQuery: applyQuery };
})();
