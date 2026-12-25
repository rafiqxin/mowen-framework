/* 墨问 · 错题本 / 收藏 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};

  function subjectCounts(tab) {
    const counts = { all: 0 };
    if (tab === 'wrong') {
      M.Store.wrongList().forEach(function (x) {
        const q = M.maps.question.get(x.questionId);
        if (q) { counts.all++; counts[q.subject] = (counts[q.subject] || 0) + 1; }
      });
    } else {
      M.Store.bookmarkList().forEach(function (x) {
        if (x.question) { counts.all++; counts[x.question.subject] = (counts[x.question.subject] || 0) + 1; }
      });
    }
    return counts;
  }

  function listFor(tab, subject) {
    if (tab === 'wrong') {
      return M.Store.wrongList(subject).map(function (x) {
        const q = M.maps.question.get(x.questionId);
        return q ? { question: q, count: x.count, lastAt: x.lastAt } : null;
      }).filter(Boolean);
    }
    return M.Store.bookmarkList(subject).map(function (x) {
      const q = x.question;
      return q ? { question: q, count: 0, lastAt: null } : null;
    }).filter(Boolean);
  }

  function reviewCard(item, tab) {
    const q = item.question;
    let h = '<article class="review-card reveal-item">';
    h += '<div class="review-card-head">' +
      '<div class="review-meta">' + C.subjectPill(q.subject) + C.typeBadge(q) + C.statusBadge(q) +
      (tab === 'wrong' ? '<span class="review-wrong-count">错 ' + item.count + ' 次</span>' + (item.lastAt ? '<span class="review-date">' + M.relativeTime(item.lastAt) + '</span>' : '') : '<span class="review-date">已收藏</span>') +
      '</div>' +
      '<div class="review-actions">' +
      '<button type="button" class="btn btn-soft btn-sm" data-action="review-start-one" data-id="' + M.esc(q.id) + '">' + M.icon('play') + '重做</button>' +
      '<button type="button" class="btn btn-quiet btn-sm" data-action="review-remove" data-id="' + M.esc(q.id) + '">' + (tab === 'wrong' ? '移出错题本' : '取消收藏') + '</button>' +
      '</div></div>';
    h += '<h3 class="review-stem">' + M.lines(q.stem.length > 180 ? q.stem.slice(0, 180) + '…' : q.stem) + '</h3>';
    h += '<details class="review-detail"><summary><span>' + M.icon('eye') + '查看题目与解析</span>' + M.icon('chevronDown') + '</summary><div class="review-detail-body">' + C.questionDetail(q, { linkKnowledge: true, showSource: false }) + '</div></details>';
    h += '</article>';
    return h;
  }

  function render(state) {
    const rv = state.review;
    const tab = rv.tab === 'bookmarks' ? 'bookmarks' : 'wrong';
    const subject = rv.subject || 'all';
    const stats = M.Store.stats();
    const counts = subjectCounts(tab);
    const list = listFor(tab, subject);
    const totalAll = (tab === 'wrong' ? M.Store.wrongList() : M.Store.bookmarkList()).length;

    let h = '';
    h += '<div class="page-head review-head">' +
      '<h1 class="page-title">错题本</h1>' +
      '</div>';

    h += '<div class="review-tabs-row">' +
      '<div class="lib-tabs review-tabs" role="tablist">' +
      '<button type="button" role="tab" aria-selected="' + (tab === 'wrong') + '" class="lib-tab ' + (tab === 'wrong' ? 'is-active' : '') + '" data-action="review-tab" data-id="wrong">错题本<span>' + M.Store.wrongList().length + '</span></button>' +
      '<button type="button" role="tab" aria-selected="' + (tab === 'bookmarks') + '" class="lib-tab ' + (tab === 'bookmarks' ? 'is-active' : '') + '" data-action="review-tab" data-id="bookmarks">收藏<span>' + M.Store.bookmarkList().length + '</span></button>' +
      '</div>' +
      (list.length ? '<button type="button" class="btn btn-primary" data-action="review-start-all">' + M.icon('play') + (tab === 'wrong' ? '重练全部错题' : '重做全部收藏') + '</button>' : '') +
      '</div>';

    if (totalAll > 0) {
      h += '<div class="filter-row review-filter"><span class="filter-label">学科</span><div class="chip-row">' +
        '<button type="button" class="chip ' + (subject === 'all' ? 'is-active' : '') + '" data-action="review-subject" data-id="all">全部<span class="chip-count">' + counts.all + '</span></button>';
      M.data.subjects.forEach(function (s) {
        if (!counts[s.id]) return;
        h += '<button type="button" class="chip ' + (subject === s.id ? 'is-active' : '') + '" data-action="review-subject" data-id="' + s.id + '">' + M.esc(s.name) + '<span class="chip-count">' + (counts[s.id] || 0) + '</span></button>';
      });
      h += '</div></div>';
    }

    if (!list.length) {
      if (tab === 'wrong') {
        h += '<div class="review-empty-wrap">' + C.emptyState('check', '错题本还是空的', '做错的题会自动收进这里。',
          '<a class="btn btn-primary" href="#/practice">' + M.icon('pen') + '去组卷</a><button type="button" class="btn btn-ghost" data-action="quick-start" data-mode="daily">今日八题</button>') + '</div>';
      } else {
        h += '<div class="review-empty-wrap">' + C.emptyState('bookmark', '还没有收藏的题目', '刷题时点击右上角书签即可收藏。',
          '<a class="btn btn-primary" href="#/practice">' + M.icon('pen') + '去刷题</a>') + '</div>';
      }
    } else {
      h += '<div class="review-list">' + list.map(function (item) { return reviewCard(item, tab); }).join('') + '</div>';
      h += '<div class="review-foot"><span>共 ' + list.length + ' 道' + (subject === 'all' ? '' : ' · 已按学科筛选') + '</span></div>';
    }
    return h;
  }

  const actions = {
    'review-tab': function (el, ctx) {
      ctx.state.review.tab = el.dataset.id;
      ctx.state.review.subject = 'all';
      ctx.refresh({ preserveScroll: true });
    },
    'review-subject': function (el, ctx) {
      ctx.state.review.subject = el.dataset.id;
      ctx.refresh({ preserveScroll: true });
    },
    'review-start-one': function (el, ctx) {
      const q = M.maps.question.get(el.dataset.id);
      if (!q) return;
      M.Quiz.start([q.id], { subjects: [q.subject], chapters: [q.chapter], types: [], scope: 'all', order: 'sequential', count: 1 }, ctx);
    },
    'review-start-all': function (el, ctx) {
      const tab = ctx.state.review.tab === 'bookmarks' ? 'bookmarks' : 'wrong';
      const list = listFor(tab, ctx.state.review.subject || 'all');
      if (!list.length) { M.toast('当前列表是空的。', 'soft'); return; }
      M.Quiz.start(list.map(function (x) { return x.question.id; }), {
        subjects: [], chapters: [], types: [], scope: tab === 'wrong' ? 'wrong' : 'bookmark', order: 'random', count: 0
      }, ctx);
    },
    'review-remove': function (el, ctx) {
      const id = el.dataset.id;
      const tab = ctx.state.review.tab === 'bookmarks' ? 'bookmarks' : 'wrong';
      if (tab === 'wrong') { M.Store.removeWrong(id); M.toast('已移出错题本。', 'soft'); }
      else { M.Store.removeBookmark(id); M.toast('已取消收藏。', 'soft'); }
      ctx.refresh({ preserveScroll: true });
    }
  };

  const applyQuery = function (state, query) {
    if (query.tab === 'bookmarks' || query.tab === 'wrong') state.review.tab = query.tab;
    if (query.subject && (query.subject === 'all' || M.maps.subject.has(query.subject))) state.review.subject = query.subject;
  };

  V.review = { render: render, actions: actions, applyQuery: applyQuery };
})();
