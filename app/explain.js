/* 墨问 · 答案判定与解析自动编排引擎
 * 输入：题目（答案、选项、选项辨析、步骤/采分点、知识卡引用）
 * 输出：可直接渲染的答案判定与结构化解析。
 * 若某题缺少解析字段，引擎会依据答案与知识卡自动补写，保证“每题都有解析”。
 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});

  function str(v) { return v == null ? '' : String(v); }

  function optionText(q, key) {
    const o = (q.options || []).find(function (x) { return x.key === key; });
    return o ? o.text : key;
  }

  function toItems(v) {
    if (!v) return [];
    if (!Array.isArray(v)) v = [v];
    return v.map(function (x) {
      if (typeof x === 'string') return x.trim();
      if (x && typeof x === 'object') return str(x.text || x.detail || x.content || '').trim();
      return '';
    }).filter(Boolean);
  }

  /* ---------- 填空判定：宽松但可控 ---------- */
  function normFill(v) {
    return str(v).trim().toLowerCase()
      .replace(/\u3000/g, ' ')
      .replace(/[，。；：、,.;:!?！？（）()【】\[\]“”"'‘’《》<>]/g, '')
      .replace(/[～~—–－]/g, '-')
      .replace(/\s+/g, '')
      .replace(/毫秒/g, 'ms')
      .replace(/秒/g, 's')
      .replace(/公里|千米/g, 'km')
      .replace(/厘米/g, 'cm')
      .replace(/毫米/g, 'mm')
      .replace(/米/g, 'm')
      .replace(/千克|公斤/g, 'kg')
      .replace(/小时/g, 'h')
      .replace(/分钟/g, 'min')
      .replace(/[·•]/g, '')
      .replace(/[^0-9a-z\u4e00-\u9fa5%./+\-=]/g, '');
  }

  function matchBlank(user, accepted) {
    const u = normFill(user);
    const a = normFill(accepted);
    if (!u) return false;
    if (u === a) return true;
    if (a.length >= 3 && Math.min(u.length, a.length) >= 2 && (u.indexOf(a) >= 0 || a.indexOf(u) >= 0)) return true;
    const an = a.match(/\d+(?:\.\d+)?/g);
    const un = u.match(/\d+(?:\.\d+)?/g);
    if (an && un && an.join('|') === un.join('|')) {
      const rest = a.replace(/\d+(?:\.\d+)?/g, '')
        .replace(/(ms|s|m|km|cm|mm|kg|h|min|%|\/|\.|-)/g, '')
        .replace(/[项个条种次名人岁年月日]/g, '');
      if (!rest) return true;
    }
    return false;
  }

  /* ---------- 答案摘要 ---------- */
  function answerSummary(q) {
    const ans = q.answer || {};
    if (q.type === 'single' || q.type === 'multiple' || q.type === 'tf') {
      const keys = (ans.choices || []).slice().sort();
      const items = keys.map(function (k) { return { key: k, text: optionText(q, k) }; });
      let label;
      if (q.type === 'tf') {
        label = keys[0] === 'A' ? '正确' : '错误';
      } else {
        label = keys.join('、');
      }
      return {
        kind: 'choice',
        keys: keys,
        items: items,
        label: label,
        text: q.type === 'tf' ? label : items.map(function (i) { return i.text; }).join('；')
      };
    }
    if (q.type === 'fill') {
      const raw = ans.blanks || [];
      const blanks = raw.map(function (b, i) {
        const alts = str(b).split('|').map(function (s) { return s.trim(); }).filter(Boolean);
        return { index: i, canonical: alts[0] || str(b), alternatives: alts };
      });
      return { kind: 'fill', blanks: blanks, label: blanks.length > 1 ? ('第 1–' + blanks.length + ' 空') : '第 1 空', text: blanks.map(function (b) { return b.canonical; }).join('；') };
    }
    return { kind: 'text', label: '参考答案', text: str(ans.text), hasText: !!str(ans.text).trim() };
  }

  /* ---------- 自动判定 ---------- */
  function grade(q, response) {
    if (q.type === 'single' || q.type === 'multiple' || q.type === 'tf') {
      const expected = ((q.answer && q.answer.choices) || []).slice().sort();
      let got = response;
      if (!Array.isArray(got)) got = got ? [got] : [];
      got = got.slice().sort();
      const correct = got.length === expected.length && got.every(function (v, i) { return v === expected[i]; });
      return { correct: correct, expected: expected, got: got, self: false };
    }
    if (q.type === 'fill') {
      const user = Array.isArray(response) ? response : (response ? [response] : []);
      const raw = (q.answer && q.answer.blanks) || [];
      const blanks = raw.map(function (b, i) {
        const alts = str(b).split('|').map(function (s) { return s.trim(); }).filter(Boolean);
        const u = str(user[i] || '');
        const ok = alts.some(function (a) { return matchBlank(u, a); });
        return { index: i, user: u, accepted: alts[0] || str(b), alternatives: alts, correct: ok };
      });
      return { correct: blanks.length > 0 && blanks.every(function (b) { return b.correct; }), blanks: blanks, self: false };
    }
    return { correct: null, self: true };
  }

  /* ---------- 自动补写 ---------- */
  function synthesizeCore(q, ans) {
    if (q.type === 'single' || q.type === 'multiple') {
      const parts = ans.items.map(function (i) { return i.key + '「' + i.text + '」'; });
      return '本题正确答案为 ' + ans.label + '。正确选项为：' + parts.join('；') + '。其余选项均与题干条件或知识依据不符。';
    }
    if (q.type === 'tf') {
      return '本题判断为「' + ans.label + '」。判断时应回到题干中的关键限定词与教材定义逐项核对。';
    }
    if (q.type === 'fill') {
      return '本题共 ' + ans.blanks.length + ' 空，参考答案依次为：' + ans.blanks.map(function (b, i) { return '第 ' + (i + 1) + ' 空「' + b.canonical + '」'; }).join('，') + '。';
    }
    return ans.hasText ? '参考答案见上方。答题时先写出核心概念，再按要点展开，最后回到题干限定条件作结论。' : '请结合知识卡与教材要点作答。';
  }

  function fallbackOptionNote(q, o, isCorrect) {
    if (isCorrect) return '与本题答案一致，符合题干要求。';
    return '该选项不是本题答案，排除。';
  }

  function build(q) {
    const exp = q.explanation || {};
    const ans = answerSummary(q);
    let core = str(exp.core).trim();
    let coreFallback = false;
    if (!core) { core = synthesizeCore(q, ans); coreFallback = true; }

    let options = [];
    let analysisFallback = false;
    const expOa = exp.optionAnalysis || {};
    if ((q.type === 'single' || q.type === 'multiple' || q.type === 'tf') && Array.isArray(q.options)) {
      options = q.options.map(function (o) {
        const isCorrect = (q.answer.choices || []).indexOf(o.key) >= 0;
        let note = str(expOa[o.key]).trim();
        if (!note) {
          analysisFallback = true;
          note = fallbackOptionNote(q, o, isCorrect);
        }
        return { key: o.key, text: o.text, isCorrect: isCorrect, analysis: note };
      });
    }

    const knowledge = (q.knowledgeRefs || []).map(function (kid) {
      const k = (M.maps && M.maps.knowledge && M.maps.knowledge.get(kid)) || null;
      if (!k) return null;
      const subject = (M.maps && M.maps.subject && M.maps.subject.get(k.subject)) || null;
      const chapter = (M.maps && M.maps.chapter && M.maps.chapter.get(k.id)) || null;
      return {
        id: k.id, title: k.title, summary: k.summary, subject: k.subject,
        subjectName: subject ? subject.name : k.subject,
        chapterName: chapter ? chapter.name : '',
        href: '#/library?subject=' + encodeURIComponent(k.subject) + '&tab=knowledge&focus=' + encodeURIComponent(k.id)
      };
    }).filter(Boolean);

    const steps = toItems(exp.steps);
    const scoringPoints = toItems(exp.scoringPoints);
    const formula = str(exp.formula || q.formula || '').trim();
    const memory = str(exp.memory || '').trim();
    const note = str(exp.note || '').trim();

    return {
      type: q.type,
      answer: ans,
      core: core,
      coreFallback: coreFallback,
      options: options,
      analysisFallback: analysisFallback,
      steps: steps,
      scoringPoints: scoringPoints,
      formula: formula,
      memory: memory,
      note: note,
      knowledge: knowledge,
      source: q.source || null,
      status: q.status || 'ready',
      statusNote: str(q.statusNote || '').trim(),
      basis: {
        answer: ans.label,
        options: options.length,
        knowledge: knowledge.length,
        steps: steps.length,
        scoring: scoringPoints.length
      }
    };
  }

  /* ---------- 渲染 ---------- */
  function renderKnowledgeRefs(built, opts) {
    if (!built.knowledge.length) return '';
    const link = !!(opts && opts.linkKnowledge);
    const items = built.knowledge.map(function (k) {
      const inner = '<span class="k-ref-title">' + M.esc(k.title) + '</span>' +
        '<span class="k-ref-sum">' + M.esc(k.summary) + '</span>';
      if (link) {
        return '<a class="k-ref" href="' + k.href + '" data-action="open-knowledge" data-subject="' + M.esc(k.subject) + '" data-focus="' + M.esc(k.id) + '">' + inner + '<span class="k-ref-arrow">' + M.icon('arrowUpRight') + '</span></a>';
      }
      return '<div class="k-ref">' + inner + '</div>';
    }).join('');
    return '<div class="exp-block exp-knowledge"><h4>知识依据</h4><div class="k-refs">' + items + '</div></div>';
  }

  function render(q, opts) {
    opts = opts || {};
    const built = build(q);
    const result = opts.result || null;
    const userResponse = opts.userResponse;
    const showSource = opts.showSource !== false;
    const compact = !!opts.compact;
    const auto = true;

    let h = '<section class="explanation-panel' + (compact ? ' is-compact' : '') + '" data-explanation="' + M.esc(q.id) + '">';

    h += '<div class="explanation-head">' +
      '<div class="exp-title-wrap"><h3 class="exp-title">解析</h3></div>' +
      '<span class="auto-badge" title="解析由答案、选项辨析与知识卡自动编排">' + M.icon('auto') + '自动生成</span>' +
      '</div>';

    /* 用户作答回显 */
    if (result) {
      if (result.self) {
        /* 主观题：显示自评状态，不显示对错 */
        if (userResponse && str(userResponse).trim()) {
          h += '<div class="user-answer"><span class="ua-label">你的作答</span><div class="ua-text">' + M.lines(userResponse) + '</div></div>';
        }
      } else if (result.correct !== null && result.correct !== undefined) {
        if (q.type === 'fill') {
          h += '<div class="blank-results">' + (result.blanks || []).map(function (b) {
            return '<div class="blank-result ' + (b.correct ? 'is-ok' : 'is-bad') + '">' +
              '<span class="br-index">第 ' + (b.index + 1) + ' 空</span>' +
              '<span class="br-user">你的答案：' + (b.user ? M.esc(b.user) : '<em>未填</em>') + '</span>' +
              '<span class="br-status">' + (b.correct ? M.icon('check') + '正确' : M.icon('x') + '应为「' + M.esc(b.accepted) + '」') + '</span>' +
              '</div>';
          }).join('') + '</div>';
        } else {
          const gotLabel = result.self ? '' : (q.type === 'tf' ? (result.got[0] === 'A' ? '正确' : '错误') : (result.got.length ? result.got.join('、') : '未作答'));
          h += '<div class="user-answer ' + (result.correct ? 'is-ok' : 'is-bad') + '">' +
            '<span class="ua-label">你的答案</span>' +
            '<span class="ua-value">' + M.esc(gotLabel) + '</span>' +
            '<span class="ua-verdict">' + (result.correct ? M.icon('check') + '答对了' : M.icon('x') + '答错了') + '</span>' +
            '</div>';
        }
      }
    }

    /* 答案区 */
    if (built.answer.kind === 'choice') {
      let keysHtml;
      if (q.type === 'tf') {
        keysHtml = '<span class="ans-key">' + M.esc(built.answer.label) + '</span>';
      } else {
        keysHtml = '<span class="ans-key">' + M.esc(built.answer.label) + '</span><span class="ans-text">' + M.lines(built.answer.text) + '</span>';
      }
      h += '<div class="answer-strip"><span class="answer-label">答案</span><div class="answer-main">' + keysHtml + '</div></div>';
    } else if (built.answer.kind === 'fill') {
      h += '<div class="answer-strip"><span class="answer-label">答案</span><div class="answer-main ans-blanks">' +
        built.answer.blanks.map(function (b) {
          return '<span class="ans-blank"><em>第 ' + (b.index + 1) + ' 空</em>' + M.esc(b.canonical) + '</span>';
        }).join('') + '</div></div>';
    } else {
      h += '<div class="reference-answer">' +
        '<div class="ref-head"><span class="answer-label">参考答案</span></div>' +
        '<div class="ref-body">' + (built.answer.hasText ? M.lines(built.answer.text) : '<em>暂无文字答案</em>') + '</div></div>';
    }

    /* 题干判断/核心解析 */
    const coreTitle = q.type === 'tf' ? '判断依据' : (q.type === 'short' || q.type === 'case' || q.type === 'matching') ? '答题主线' : '为什么';
    h += '<div class="exp-block exp-core"><h4>' + coreTitle + '</h4><div class="exp-prose">' + M.lines(built.core) + '</div>' +
      (built.coreFallback ? '<p class="fallback-hint">该题原始资料未附解析，以上内容由答案与知识卡自动补写。</p>' : '') + '</div>';

    if (built.formula) {
      h += '<div class="formula-block"><span class="formula-label">公式</span><div class="formula-text">' + M.lines(built.formula) + '</div></div>';
    }

    if (q.type === 'single' || q.type === 'multiple') {
      h += '<div class="exp-block exp-options"><h4>选项辨析</h4><div class="option-analysis">' +
        built.options.map(function (o) {
          const picked = result && result.got && result.got.indexOf(o.key) >= 0;
          const cls = o.isCorrect ? 'is-correct' : 'is-wrong';
          return '<div class="oa-item ' + cls + '">' +
            '<span class="oa-key">' + M.esc(o.key) + '</span>' +
            '<div class="oa-body"><div class="oa-head"><span class="oa-text">' + M.lines(o.text) + '</span>' +
            '<span class="oa-tag">' + (o.isCorrect ? M.icon('check') + '正确' : M.icon('x') + '排除') + '</span>' +
            (picked && !o.isCorrect ? '<span class="oa-picked">你选了</span>' : '') +
            '</div><p class="oa-note">' + M.lines(o.analysis) + '</p></div></div>';
        }).join('') + '</div>' +
        (built.analysisFallback ? '<p class="fallback-hint">部分选项辨析由答案自动补写。</p>' : '') +
        '</div>';
    }

    if (built.steps.length) {
      h += '<div class="exp-block exp-steps"><h4>' + (q.type === 'calc' ? '解题步骤' : '作答步骤') + '</h4><ol>' +
        built.steps.map(function (s) { return '<li>' + M.lines(s) + '</li>'; }).join('') + '</ol></div>';
    }

    if (built.scoringPoints.length) {
      h += '<div class="exp-block exp-scoring"><h4>采分点</h4><ul class="scoring-list">' +
        built.scoringPoints.map(function (s) { return '<li>' + M.lines(s) + '</li>'; }).join('') + '</ul></div>';
    }

    if (built.memory) {
      h += '<div class="exp-memory"><span class="em-icon">' + M.icon('target') + '</span><div><span class="em-label">记忆锚点</span><p>' + M.lines(built.memory) + '</p></div></div>';
    }

    h += renderKnowledgeRefs(built, opts);

    if (built.note) {
      h += '<div class="exp-note"><span class="en-icon">' + M.icon('info') + '</span><div><span class="en-label">资料说明</span><p>' + M.lines(built.note) + '</p></div></div>';
    }
    if (built.status === 'partial') {
      h += '<div class="exp-note is-warning"><span class="en-icon">' + M.icon('alert') + '</span><div><span class="en-label">资料不全</span><p>' + M.lines(built.statusNote || '原题缺少图/表或数据，已保留题干并给出可用的方法说明。') + '</p></div></div>';
    }

    h += '</section>';
    return h;
  }

  M.Explain = {
    build: build,
    render: render,
    grade: grade,
    answerSummary: answerSummary,
    optionText: optionText,
    normFill: normFill,
    synthesizeCore: synthesizeCore
  };
})();
