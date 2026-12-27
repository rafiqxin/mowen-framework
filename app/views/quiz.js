/* 墨问 · 刷题与自动解析 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const V = (M.Views = M.Views || {});
  const C = M.components || {};
  let timer = null;

  const SELF_TYPES = ['short', 'calc', 'case', 'matching'];

  function isSelf(q) { return SELF_TYPES.indexOf(q.type) >= 0; }
  function now() { return Date.now(); }

  function ensure(state) {
    if (state.quizSession && state.quizSession.questionIds) return state.quizSession;
    const saved = M.Store.state().currentSession;
    if (saved && Array.isArray(saved.questionIds)) {
      saved.questionIds = saved.questionIds.filter(function (id) { return M.maps.question.has(id); });
      if (saved.questionIds.length) {
        if (saved.index >= saved.questionIds.length) saved.index = 0;
        state.quizSession = saved;
        return saved;
      }
    }
    return null;
  }

  function start(ids, config, ctx) {
    ids = (ids || []).filter(function (id) { return M.maps.question.has(id); });
    if (!ids.length) { M.toast('没有可练习的题目。', 'soft'); return; }
    const session = {
      id: M.uid('session'),
      createdAt: now(),
      startedAt: now(),
      completed: false,
      config: config || {},
      questionIds: ids,
      index: 0,
      answers: {},
      historySaved: false
    };
    M.Store.saveCurrentSession(session);
    ctx.state.quizSession = session;
    ctx.state.quizDraft = { qid: null, selected: [] };
    if (location.hash === '#/quiz') ctx.refresh();
    else ctx.navigate('#/quiz');
  }

  function save(session) { M.Store.saveCurrentSession(session); }
  function current(session) { return session ? M.maps.question.get(session.questionIds[session.index]) : null; }
  function answerOf(session, qid) { return session.answers[qid] || null; }
  function isAnswered(session, qid) {
    const a = session.answers[qid];
    const q = M.maps.question.get(qid);
    if (!a || !a.submitted || !q) return false;
    if (isSelf(q)) return a.selfGrade === 'correct' || a.selfGrade === 'wrong';
    return true;
  }
  function isCorrect(a, q) {
    if (!a) return false;
    return isSelf(q) ? a.selfGrade === 'correct' : a.correct === true;
  }
  function countStats(session) {
    let correct = 0, answered = 0, wrong = 0;
    session.questionIds.forEach(function (qid) {
      if (isAnswered(session, qid)) {
        answered++;
        const q = M.maps.question.get(qid);
        if (isCorrect(session.answers[qid], q)) correct++; else wrong++;
      }
    });
    return { total: session.questionIds.length, answered: answered, correct: correct, wrong: wrong, unanswered: session.questionIds.length - answered };
  }

  function finalize(session) {
    if (session.completed) return;
    const st = countStats(session);
    session.completed = true;
    session.completedAt = now();
    session.elapsedMs = Math.max(0, session.completedAt - session.startedAt);
    if (!session.historySaved) {
      const subjects = M.uniq(session.questionIds.map(function (id) { return (M.maps.question.get(id) || {}).subject; }).filter(Boolean));
      M.Store.addSession({
        id: session.id,
        ts: session.createdAt,
        total: st.total,
        answered: st.answered,
        correct: st.correct,
        wrong: st.wrong,
        accuracy: st.answered ? Math.round((st.correct / st.answered) * 100) : 0,
        elapsedMs: session.elapsedMs,
        subjects: subjects,
        config: session.config || {}
      });
      session.historySaved = true;
    }
    save(session);
  }

  function optionClass(q, o, selected, submitted, ans) {
    let cls = 'quiz-option';
    if (!submitted) {
      if (selected.indexOf(o.key) >= 0) cls += ' is-selected';
      return cls;
    }
    const correct = (q.answer.choices || []).indexOf(o.key) >= 0;
    const picked = (ans.response || []).indexOf(o.key) >= 0;
    if (correct) cls += ' is-correct';
    if (picked && !correct) cls += ' is-wrong';
    if (picked && correct) cls += ' is-picked';
    return cls;
  }

  function renderQuestion(session, state) {
    const q = current(session);
    if (!q) return C.emptyState('alert', '题目不存在', '这组题的数据似乎有问题，请重新组卷。', '<a class="btn btn-primary" href="#/practice">重新组卷</a>');
    const ans = answerOf(session, q.id);
    const submitted = !!(ans && ans.submitted);
    const gradedSelf = submitted && isSelf(q) && (ans.selfGrade === 'correct' || ans.selfGrade === 'wrong');
    const draft = state.quizDraft || { qid: null, selected: [] };
    if (draft.qid !== q.id) {
      draft.qid = q.id;
      draft.selected = submitted && ans.response ? ans.response.slice() : [];
      state.quizDraft = draft;
    }
    const selected = submitted ? (ans.response || []) : draft.selected;
    const isLast = session.index === session.questionIds.length - 1;
    const bookmarked = M.Store.isBookmarked(q.id);
    const result = submitted ? (isSelf(q) ? { self: true } : M.Explain.grade(q, ans.response)) : null;
    if (result && !isSelf(q) && ans.overridden) {
      result.correct = true;
      if (result.blanks) result.blanks.forEach(function (b) { b.correct = true; });
    }

    const subj = M.maps.subject.get(q.subject);
    const accent = subj ? ('var(--accent-' + subj.accent + ')') : 'var(--moss)';
    const motion = state.quizMotion ? (' motion-' + state.quizMotion) : '';
    const reviewIds = (session.config && session.config.wrongReviewIds) || [];
    const isWrongReview = reviewIds.indexOf(q.id) >= 0;
    let h = '<div class="quiz-main"><div class="quiz-card' + motion + '" style="--subject-accent:' + accent + '">';

    // 题头
    h += '<div class="quiz-card-head">' +
      '<div class="quiz-card-meta"><span class="quiz-chapter">' + M.esc(q.chapterName || '') + '</span>' + C.typeBadge(q) + C.statusBadge(q) + (isWrongReview ? '<span class="review-reappear" title="此前做错，按概率再次出现">错题复现</span>' : '') + '</div>' +
      '<span class="quiz-qnum">第 ' + (session.index + 1) + ' 题 <small>/ 共 ' + session.questionIds.length + ' 题</small></span>' +
      '</div>';

    h += '<h1 class="quiz-stem">' + M.lines(q.stem) + '</h1>';
    if (q.image) h += C.imageButton(q);

    // 选项/填空/主观
    if (q.options && (q.type === 'single' || q.type === 'multiple' || q.type === 'tf')) {
      h += '<div class="quiz-options" role="group" aria-label="选项">';
      q.options.forEach(function (o) {
        const cls = optionClass(q, o, selected, submitted, ans);
        const correct = (q.answer.choices || []).indexOf(o.key) >= 0;
        const picked = submitted && (ans.response || []).indexOf(o.key) >= 0;
        h += '<button type="button" class="' + cls + '" data-action="quiz-select" data-key="' + M.esc(o.key) + '"' + (submitted ? ' disabled' : '') + ' aria-pressed="' + (selected.indexOf(o.key) >= 0) + '">' +
          '<span class="quiz-option-key">' + M.esc(o.key) + '</span>' +
          '<span class="quiz-option-text">' + M.lines(o.text) + '</span>' +
          (submitted && correct ? '<span class="quiz-option-tag is-ok">' + M.icon('check') + '正确</span>' : '') +
          (picked && !correct ? '<span class="quiz-option-tag is-bad">你选了</span>' : '') +
          '</button>';
      });
      h += '</div>';
      if (q.type === 'multiple') h += '<p class="quiz-hint">' + M.icon('info') + '多选：选出所有正确选项后提交。</p>';
    } else if (q.type === 'fill') {
      const blanks = (q.answer && q.answer.blanks) || [];
      let res = submitted ? M.Explain.grade(q, ans.response) : null;
      h += '<div class="quiz-fill">';
      blanks.forEach(function (b, i) {
        const val = submitted ? ((ans.response || [])[i] || '') : '';
        const ok = res && res.blanks[i] && res.blanks[i].correct;
        h += '<label class="blank-field ' + (submitted ? (ok ? 'is-ok' : 'is-bad') : '') + '">' +
          '<span class="blank-label">第 ' + (i + 1) + ' 空</span>' +
          '<input type="text" class="blank-input" data-blank-index="' + i + '" value="' + M.esc(val) + '" placeholder="填写答案…" autocomplete="off"' + (submitted ? ' disabled' : '') + '>' +
          (submitted && !ok ? '<span class="blank-correct">应为：' + M.esc(b.split('|')[0]) + '</span>' : '') +
          '</label>';
      });
      h += '</div>';
      if (blanks.length > 1) h += '<p class="quiz-hint">' + M.icon('info') + '多个空按顺序填写。</p>';
    } else {
      h += '<div class="quiz-subjective">' +
        '<textarea class="subjective-input" data-quiz-text rows="' + (q.type === 'case' ? 7 : 4) + '" placeholder="' + (isSelf(q) ? '写下答题要点（可选）…' : '') + '"' + (submitted ? ' readonly' : '') + '>' + M.esc(submitted ? (ans.response || '') : '') + '</textarea>' +
        '<p class="quiz-hint">' + M.icon('info') + (submitted ? '对照采分点，给自己一个判断。' : '主观题不自动判分：先写要点，再对照参考答案自评。') + '</p>' +
        '</div>';
    }

    // 反馈 + 解析
    if (submitted) {
      let feedback;
      if (isSelf(q)) {
        if (!gradedSelf) {
          feedback = '<div class="quiz-feedback is-neutral"><span class="qf-icon">' + M.icon('eye') + '</span><div><strong>参考答案已展开</strong><p>对照采分点，选择“已记住”或“还没掌握”。</p></div></div>';
        } else if (ans.selfGrade === 'correct') {
          feedback = '<div class="quiz-feedback is-ok"><span class="qf-icon">' + M.icon('check') + '</span><div><strong>已记住</strong><p>已移出错题本。</p></div></div>';
        } else {
          feedback = '<div class="quiz-feedback is-bad"><span class="qf-icon">' + M.icon('x') + '</span><div><strong>还没掌握</strong><p>已加入错题本。</p></div></div>';
        }
      } else if (result && result.correct) {
        feedback = '<div class="quiz-feedback is-ok"><span class="qf-icon">' + M.icon('check') + '</span><div><strong>' + (ans.overridden ? '已按“答对”处理' : '答对了') + '</strong><p>已记入本机记录。</p></div></div>';
      } else {
        feedback = '<div class="quiz-feedback is-bad"><span class="qf-icon">' + M.icon('x') + '</span><div><strong>答错了</strong><p>已加入错题本，之后组卷会按概率复现。</p></div></div>';
      }
      h += feedback;
      const explanation = M.Explain.render(q, {
        result: result,
        userResponse: ans.response,
        showSource: false,
        linkKnowledge: false,
        compact: false
      });
      if (isSelf(q)) {
        h += explanation;
      } else {
        const built = M.Explain.build(q);
        h += '<div class="ed-core"><h3>核心解释</h3><p>' + M.lines(built.core) + '</p></div>';
        h += '<details class="ed-explain"><summary><span>完整解析与知识依据</span><span class="ed-disclosure" aria-hidden="true">＋</span></summary>' + explanation + '</details>';
      }
    }

    // 底部操作
    h += '<div class="quiz-actions">';
    const prevDisabled = session.index <= 0;
    h += '<button type="button" class="btn btn-quiet" data-action="quiz-prev"' + (prevDisabled ? ' disabled' : '') + '>' + M.icon('arrowLeft') + '上一题</button>';
    h += '<div class="quiz-actions-main">';
    if (!submitted) {
      h += '<button type="button" class="btn btn-primary btn-lg" data-action="quiz-submit">' + M.icon('check') + (isSelf(q) ? '查看参考答案' : '提交答案') + '</button>';
    } else if (isSelf(q) && !gradedSelf) {
      h += '<button type="button" class="btn btn-soft btn-grade" data-action="quiz-selfgrade" data-grade="correct">' + M.icon('check') + '已记住</button>' +
        '<button type="button" class="btn btn-ghost btn-grade" data-action="quiz-selfgrade" data-grade="wrong">' + M.icon('x') + '还没掌握</button>';
    } else {
      if (q.type === 'fill' && ans && ans.correct === false && !ans.overridden) {
        h += '<button type="button" class="btn btn-quiet btn-sm" data-action="quiz-override">' + M.icon('check') + '我答对了，判为正确</button>';
      }
      h += '<button type="button" class="btn btn-primary btn-lg" data-action="quiz-next">' + (isLast ? '完成练习' : '下一题') + M.icon(isLast ? 'check' : 'arrowRight') + '</button>';
    }
    h += '</div>';
    h += '</div>'; // actions
    h += '</div></div>'; // card, main
    return h;
  }

  function summaryHtml(session) {
    const st = countStats(session);
    const accuracy = st.answered ? Math.round((st.correct / st.answered) * 100) : 0;
    const wrongIds = session.questionIds.filter(function (qid) {
      return isAnswered(session, qid) && !isCorrect(session.answers[qid], M.maps.question.get(qid));
    });
    // 学科拆分
    const bySub = {};
    session.questionIds.forEach(function (qid) {
      const q = M.maps.question.get(qid);
      if (!q) return;
      if (!bySub[q.subject]) bySub[q.subject] = { total: 0, answered: 0, correct: 0 };
      bySub[q.subject].total++;
      if (isAnswered(session, qid)) {
        bySub[q.subject].answered++;
        if (isCorrect(session.answers[qid], q)) bySub[q.subject].correct++;
      }
    });
    const elapsed = session.elapsedMs || (session.completedAt ? session.completedAt - session.startedAt : 0);
    let h = '<div class="summary-page">';
    h += '<div class="summary-hero">' +
      '<div class="summary-copy">' +
      '<h1 class="page-title">本组完成</h1></div>' +
      '<div class="summary-ring">' + C.ring(accuracy, 154, 4) + '<div class="summary-ring-center"><strong>' + accuracy + '<small>%</small></strong><span>本组正确率</span></div></div>' +
      '</div>';
    h += '<div class="summary-stats">' +
      '<div><span>题目</span><b>' + st.total + '</b><em>道</em></div>' +
      '<div><span>作答</span><b>' + st.answered + '</b><em>道</em></div>' +
      '<div><span>答对</span><b>' + st.correct + '</b><em>道</em></div>' +
      '<div><span>答错</span><b class="' + (st.wrong ? 'is-bad' : '') + '">' + st.wrong + '</b><em>道</em></div>' +
      '<div><span>用时</span><b>' + M.fmtDuration(elapsed).replace(/\s/g, '') + '</b><em></em></div>' +
      '</div>';
    // 学科拆分
    const subIds = Object.keys(bySub);
    if (subIds.length > 1) {
      h += '<div class="summary-section"><h3>学科分布</h3><div class="summary-subjects">';
      subIds.forEach(function (sid) {
        const s = M.maps.subject.get(sid);
        const b = bySub[sid];
        const pct = b.answered ? Math.round((b.correct / b.answered) * 100) : 0;
        h += '<div class="summary-subject-row"><span class="summary-subject-name">' + M.esc(s ? s.name : sid) + '</span>' + C.progress(pct) + '<span class="summary-subject-meta">' + b.correct + ' / ' + b.answered + ' 正确</span></div>';
      });
      h += '</div></div>';
    }
    // 错题列表
    if (wrongIds.length) {
      h += '<div class="summary-section"><div class="summary-section-head"><h3>本组错题</h3><a class="text-link" href="#/review">去错题本 ' + M.icon('arrowRight') + '</a></div><div class="summary-wrong-list">';
      wrongIds.forEach(function (qid, i) {
        const q = M.maps.question.get(qid);
        if (!q) return;
        h += '<a class="summary-wrong-row" href="#/library?subject=' + encodeURIComponent(q.subject) + '&tab=questions&focus=' + encodeURIComponent(q.id) + '">' +
          '<span class="summary-wrong-num">' + M.pad(i + 1) + '</span>' +
          '<span class="summary-wrong-main"><span class="summary-wrong-meta">' + C.subjectPill(q.subject) + '<span>' + M.esc(q.chapterName || '') + '</span></span><span class="summary-wrong-stem">' + M.esc(q.stem.length > 90 ? q.stem.slice(0, 90) + '…' : q.stem) + '</span></span>' +
          '<span class="summary-wrong-arrow">' + M.icon('arrowUpRight') + '</span></a>';
      });
      h += '</div></div>';
    }
    // 回看本组全部题目
    const reviewRows = session.questionIds.map(function (qid, i) {
      const q = M.maps.question.get(qid);
      if (!q) return '';
      const a = session.answers[qid];
      let label = '未作答';
      let cls = 'is-unseen';
      if (isAnswered(session, qid)) {
        const ok = isCorrect(a, q);
        label = ok ? '答对' : '答错';
        cls = ok ? 'is-ok' : 'is-bad';
      } else if (a && a.submitted) {
        label = '已看答案';
        cls = 'is-revealed';
      }
      return '<a class="summary-review-row ' + cls + '" href="#/library?subject=' + encodeURIComponent(q.subject) + '&tab=questions&focus=' + encodeURIComponent(q.id) + '">' +
        '<span class="summary-review-num">' + M.pad(i + 1) + '</span>' +
        '<span class="summary-review-type">' + C.typeBadge(q) + '</span>' +
        '<span class="summary-review-stem">' + M.esc(q.stem.length > 100 ? q.stem.slice(0, 100) + '…' : q.stem) + '</span>' +
        '<span class="summary-review-result">' + label + '</span>' +
        '<span class="summary-review-arrow">' + M.icon('arrowUpRight') + '</span></a>';
    }).join('');
    h += '<details class="summary-review"' + (session.questionIds.length <= 8 ? ' open' : '') + '><summary><span>' + M.icon('book') + '回看本组题目与解析</span><span class="summary-review-count">' + session.questionIds.length + ' 题' + M.icon('chevronDown') + '</span></summary><div class="summary-review-list">' + reviewRows + '</div></details>';
    h += '<div class="summary-actions">' +
      (wrongIds.length ? '<button type="button" class="btn btn-primary btn-lg" data-action="quiz-restart-wrong">' + M.icon('refresh') + '重做本组错题</button>' : '') +
      '<button type="button" class="btn ' + (wrongIds.length ? 'btn-ghost' : 'btn-primary') + ' btn-lg" data-action="quiz-new">' + M.icon('pen') + '重新组卷</button>' +
      (wrongIds.length ? '<a class="btn btn-ghost btn-lg" href="#/review">' + M.icon('bookmark') + '打开错题本</a>' : '') +
      '<button type="button" class="btn btn-quiet btn-lg" data-action="quiz-home">' + M.icon('home') + '回到总览</button>' +
      '</div>';
    h += '</div>';
    return h;
  }

  function render(state) {
    const session = state.quizSession;
    if (!session) {
      return '<div class="quiz-empty">' + C.emptyState('pen', '还没有进行中的练习', '去选一组题开始。', '<a class="btn btn-primary" href="#/practice">去刷题</a>') + '</div>';
    }
    if (session.completed) {
    return '<div class="quiz-shell is-summary" id="main"><div class="quiz-topbar"><a class="quiz-brand-mini" href="#/"><span class="seal">墨</span><span>墨问</span></a><div class="quiz-top-actions"><button type="button" class="icon-btn" data-action="quiz-home" aria-label="回到总览">' + M.icon('home') + '</button></div></div>' + summaryHtml(session) + '</div>';
    }
    const q = current(session);
    const done = countStats(session);
    const total = session.questionIds.length;
    const progressPct = Math.round(((session.index + 1) / total) * 100);
    const bookmarked = q && M.Store.isBookmarked(q.id);
    const topSubj = q ? M.maps.subject.get(q.subject) : null;
    const topAccent = topSubj ? ('var(--accent-' + topSubj.accent + ')') : 'var(--moss)';
    let h = '<div class="quiz-shell" id="main">';
    h += '<header class="quiz-topbar">' +
      '<button type="button" class="quiz-exit" data-action="quiz-exit">' + M.icon('arrowLeft') + '<span>退出</span></button>' +
      '<div class="quiz-top-center"><div class="quiz-top-title"><span class="quiz-top-subject"><i style="background:' + topAccent + '"></i>' + M.esc(q ? (q.subjectName || '') : '') + '</span><span class="quiz-top-chapter">' + M.esc(q ? (q.chapterName || '') : '') + '</span></div>' +
      '<div class="quiz-progress"><span style="width:' + progressPct + '%"></span></div></div>' +
      '<div class="quiz-top-actions">' +
      '<span class="quiz-timer" title="本组用时">' + M.icon('clock') + '<span data-quiz-timer>' + M.fmtTimer(now() - session.startedAt) + '</span></span>' +
      '<button type="button" class="icon-btn ' + (bookmarked ? 'is-active' : '') + '" data-action="quiz-bookmark" aria-label="' + (bookmarked ? '取消收藏' : '收藏本题') + '" title="' + (bookmarked ? '取消收藏' : '收藏本题') + '">' + M.icon(bookmarked ? 'bookmarkFilled' : 'bookmark') + '</button>' +
      '<button type="button" class="icon-btn" data-action="quiz-sheet" aria-label="答题卡" title="答题卡">' + M.icon('list') + '</button>' +
      '</div>' +
      '</header>';
    h += renderQuestion(session, state);
    h += '</div>';
    return h;
  }

  function sheetHtml(session) {
    const total = session.questionIds.length;
    let h = '<div class="sheet-modal"><div class="sheet-head"><div><h3>答题卡</h3></div><button type="button" class="icon-btn" data-action="close-sheet" aria-label="关闭">' + M.icon('x') + '</button></div>';
    h += '<div class="sheet-legend"><span><i class="dot-current"></i>当前</span><span><i class="dot-correct"></i>答对</span><span><i class="dot-wrong"></i>答错</span><span><i class="dot-revealed"></i>已看答案</span><span><i class="dot-unseen"></i>未作答</span></div>';
    h += '<div class="sheet-grid">';
    session.questionIds.forEach(function (qid, i) {
      const q = M.maps.question.get(qid);
      const a = session.answers[qid];
      let cls = 'sheet-cell';
      if (i === session.index) cls += ' is-current';
      if (isAnswered(session, qid)) cls += isCorrect(a, q) ? ' is-correct' : ' is-wrong';
      else if (a && a.submitted) cls += ' is-revealed';
      h += '<button type="button" class="' + cls + '" data-action="quiz-jump" data-index="' + i + '" aria-label="第 ' + (i + 1) + ' 题">' + (i + 1) + '</button>';
    });
    h += '</div><div class="sheet-foot"><span>共 ' + total + ' 题</span><button type="button" class="btn btn-primary btn-sm" data-action="close-sheet">继续作答</button></div></div>';
    return h;
  }

  function updateOptionDom(q, selected) {
    document.querySelectorAll('.quiz-option').forEach(function (el) {
      const key = el.dataset.key;
      const on = selected.indexOf(key) >= 0;
      el.classList.toggle('is-selected', on);
      el.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function readFill() {
    const inputs = Array.prototype.slice.call(document.querySelectorAll('[data-blank-index]'));
    return inputs.map(function (i) { return i.value; });
  }

  function scrollToExplanation() {
    setTimeout(function () {
      const el = document.querySelector('.quiz-feedback') || document.querySelector('.explanation-panel');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  function scrollTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const actions = {
    'quiz-select': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      if (!q || q.type === 'fill' || isSelf(q)) return;
      const a = answerOf(session, q.id);
      if (a && a.submitted) return;
      const key = el.dataset.key;
      let sel = (ctx.state.quizDraft && ctx.state.quizDraft.selected) || [];
      if (q.type === 'multiple') {
        const i = sel.indexOf(key);
        if (i >= 0) sel.splice(i, 1); else sel.push(key);
      } else {
        sel = [key];
      }
      ctx.state.quizDraft = { qid: q.id, selected: sel };
      updateOptionDom(q, sel);
    },
    'quiz-submit': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      if (!q) return;
      const existing = answerOf(session, q.id);
      if (existing && existing.submitted) return;
      let response;
      if (q.options && (q.type === 'single' || q.type === 'multiple' || q.type === 'tf')) {
        const sel = (ctx.state.quizDraft && ctx.state.quizDraft.selected) || [];
        if (!sel.length) { M.toast('先选一个答案，再提交。', 'soft'); return; }
        response = sel.slice().sort();
      } else if (q.type === 'fill') {
        response = readFill();
        if (!response.some(function (v) { return String(v).trim(); })) { M.toast('先填写答案，再提交。', 'soft'); return; }
      } else {
        const ta = document.querySelector('[data-quiz-text]');
        response = ta ? ta.value : '';
      }
      if (isSelf(q)) {
        session.answers[q.id] = { response: response, submitted: true, correct: null, selfGrade: null, ts: now() };
        save(session);
        ctx.refresh();
        scrollToExplanation();
        return;
      }
      const result = M.Explain.grade(q, response);
      const attemptId = M.uid('att');
      M.Store.recordAttempt({
        attemptId: attemptId, questionId: q.id, subject: q.subject, chapter: q.chapter, type: q.type,
        correct: result.correct, ts: now(), sessionId: session.id
      });
      session.answers[q.id] = { response: response, submitted: true, correct: result.correct, attemptId: attemptId, ts: now() };
      save(session);
      ctx.refresh();
      scrollToExplanation();
    },
    'quiz-selfgrade': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      if (!q) return;
      const a = answerOf(session, q.id);
      if (!a || !a.submitted || !isSelf(q) || a.selfGrade) return;
      const grade = el.dataset.grade === 'correct';
      const attemptId = M.uid('att');
      M.Store.recordAttempt({
        attemptId: attemptId, questionId: q.id, subject: q.subject, chapter: q.chapter, type: q.type,
        correct: grade, ts: now(), sessionId: session.id
      });
      a.correct = grade;
      a.selfGrade = grade ? 'correct' : 'wrong';
      a.attemptId = attemptId;
      save(session);
      ctx.refresh({ preserveScroll: true });
      M.toast(grade ? '已标记为记住，移出错题本。' : '已加入错题本。', grade ? 'ok' : 'soft');
    },
    'quiz-override': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      const a = answerOf(session, q.id);
      if (!q || !a || q.type !== 'fill' || a.correct !== false || a.overridden) return;
      M.Store.overrideAttempt(a.attemptId);
      a.correct = true;
      a.overridden = true;
      save(session);
      ctx.refresh({ preserveScroll: true });
      M.toast('已按“答对”处理，并移出错题本。', 'ok');
    },
    'quiz-next': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      if (!q) return;
      const a = answerOf(session, q.id);
      if (!a || !a.submitted) { M.toast('先提交答案，再继续。', 'soft'); return; }
      if (isSelf(q) && !a.selfGrade) { M.toast('先给自己一个判断：已记住 / 还没掌握。', 'soft'); return; }
      if (session.index < session.questionIds.length - 1) {
        session.index++;
        save(session);
        ctx.state.quizDraft = { qid: null, selected: [] };
        ctx.state.quizMotion = 'next';
        ctx.refresh();
        scrollTop();
      } else {
        finalize(session);
        ctx.refresh();
        scrollTop();
      }
    },
    'quiz-prev': function (el, ctx) {
      const session = ctx.state.quizSession;
      if (session.index <= 0) return;
      session.index--;
      save(session);
      ctx.state.quizDraft = { qid: null, selected: [] };
      ctx.state.quizMotion = 'prev';
      ctx.refresh();
      scrollTop();
    },
    'quiz-bookmark': function (el, ctx) {
      const session = ctx.state.quizSession;
      const q = current(session);
      if (!q) return;
      const on = M.Store.toggleBookmark(q.id);
      el.classList.toggle('is-active', on);
      el.innerHTML = M.icon(on ? 'bookmarkFilled' : 'bookmark');
      el.setAttribute('aria-label', on ? '取消收藏' : '收藏本题');
      el.setAttribute('title', on ? '取消收藏' : '收藏本题');
      M.toast(on ? '已收藏本题。' : '已取消收藏。', 'soft');
    },
    'quiz-sheet': function (el, ctx) {
      ctx.openSheet();
    },
    'quiz-jump': function (el, ctx) {
      const session = ctx.state.quizSession;
      const i = Number(el.dataset.index);
      if (isNaN(i) || i < 0 || i >= session.questionIds.length) return;
      const direction = i < session.index ? 'prev' : (i > session.index ? 'next' : null);
      session.index = i;
      save(session);
      ctx.state.quizDraft = { qid: null, selected: [] };
      ctx.state.quizMotion = direction;
      ctx.closeSheet();
      ctx.refresh();
      scrollTop();
    },
    'quiz-exit': function (el, ctx) {
      const session = ctx.state.quizSession;
      if (session && !session.completed) save(session);
      if (session && session.completed) {
        M.Store.clearCurrentSession();
        ctx.state.quizSession = null;
      }
      ctx.navigate('#/practice');
    },
    'quiz-home': function (el, ctx) {
      M.Store.clearCurrentSession();
      ctx.state.quizSession = null;
      ctx.navigate('#/');
    },
    'quiz-new': function (el, ctx) {
      M.Store.clearCurrentSession();
      ctx.state.quizSession = null;
      ctx.navigate('#/practice');
    },
    'quiz-restart-wrong': function (el, ctx) {
      const session = ctx.state.quizSession;
      if (!session) return;
      const ids = session.questionIds.filter(function (qid) {
        return isAnswered(session, qid) && !isCorrect(session.answers[qid], M.maps.question.get(qid));
      });
      if (!ids.length) { M.toast('本组没有错题。', 'soft'); return; }
      start(ids, { subjects: [], chapters: [], types: [], scope: 'wrong', order: 'random', count: 0 }, ctx);
    }
  };

  function afterRender() {
    if (timer) { clearInterval(timer); timer = null; }
    const el = document.querySelector('[data-quiz-timer]');
    const session = M.Store.state().currentSession;
    if (!el || !session || session.completed) return;
    const tick = function () {
      const target = document.querySelector('[data-quiz-timer]');
      if (!target) { clearInterval(timer); timer = null; return; }
      target.textContent = M.fmtTimer(now() - session.startedAt);
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function stopTimer() {
    if (timer) { clearInterval(timer); timer = null; }
  }

  M.Quiz = {
    ensure: ensure,
    start: start,
    render: render,
    actions: actions,
    sheetHtml: sheetHtml,
    afterRender: afterRender,
    stopTimer: stopTimer
  };
  V.quiz = { render: render, actions: actions };
})();
