/* 墨问 · 共享组件 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});

  function subjectAccent(id) {
    const s = M.maps.subject.get(id);
    return s ? s.accent : 'moss';
  }

  function subjectPill(id) {
    const s = M.maps.subject.get(id);
    if (!s) return '';
    return '<span class="subject-pill" style="--accent:var(--accent-' + M.esc(s.accent) + ')">' + M.esc(s.name) + '</span>';
  }

  function typeBadge(q) {
    return '<span class="type-badge type-' + M.esc(q.type) + '">' + M.esc(q.typeLabel || M.typeLabel(q.type)) + '</span>';
  }

  function statusBadge(q) {
    if (q.status !== 'partial') return '';
    return '<span class="status-badge" title="原资料缺图/缺数据，默认不进入组卷">资料不全</span>';
  }

  function progress(pct, cls) {
    const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
    return '<span class="progress ' + (cls || '') + '" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><span style="width:' + p + '%"></span></span>';
  }

  function ring(pct, size, stroke) {
    size = size || 128;
    stroke = stroke || 3;
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const r = (size - stroke) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - p / 100);
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '" aria-hidden="true">' +
      '<circle class="ring-track" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '"/>' +
      '<circle class="ring-value" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(2) + '" stroke-dashoffset="' + off.toFixed(2) + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg>';
  }

  function emptyState(icon, title, text, actionHtml) {
    return '<div class="empty-state"><div class="empty-icon">' + M.icon(icon || 'book') + '</div>' +
      '<h3>' + M.esc(title || '这里还是空的') + '</h3>' +
      (text ? '<p>' + M.esc(text) + '</p>' : '') +
      (actionHtml || '') + '</div>';
  }

  function imageButton(q) {
    if (!q.image) return '';
    return '<button type="button" class="q-figure" data-action="open-lightbox" data-src="' + M.esc(q.image) + '" data-caption="' + M.esc(q.chapterName || '题目配图') + '" aria-label="查看题目配图">' +
      '<img src="' + M.esc(q.image) + '" alt="' + M.esc(q.id + ' 配图') + '" loading="lazy">' +
      '<span class="q-figure-hint">' + M.icon('search') + '查看大图</span></button>';
  }

  function readonlyOptions(q) {
    if (!Array.isArray(q.options)) return '';
    const keys = (q.answer && q.answer.choices) || [];
    return '<div class="ro-options">' + q.options.map(function (o) {
      const ok = keys.indexOf(o.key) >= 0;
      return '<div class="ro-option ' + (ok ? 'is-correct' : '') + '">' +
        '<span class="ro-key">' + M.esc(o.key) + '</span>' +
        '<span class="ro-text">' + M.lines(o.text) + '</span>' +
        (ok ? '<span class="ro-tag">' + M.icon('check') + '正确</span>' : '') +
        '</div>';
    }).join('') + '</div>';
  }

  function questionDetail(q, opts) {
    opts = opts || {};
    let h = '<div class="q-detail" data-question-id="' + M.esc(q.id) + '">';
    h += '<div class="q-detail-meta">' + typeBadge(q) + statusBadge(q) +
      '<span class="q-meta-subject">' + M.esc(q.subjectName || '') + '</span>' +
      '<span class="q-meta-dot">·</span>' +
      '<span>' + M.esc(q.chapterName || '') + '</span>' +
      '</div>';
    h += '<h3 class="q-detail-stem">' + M.lines(q.stem) + '</h3>';
    h += imageButton(q);
    h += readonlyOptions(q);
    h += M.Explain.render(q, {
      showSource: opts.showSource === true,
      linkKnowledge: opts.linkKnowledge !== false
    });
    h += '</div>';
    return h;
  }

  M.components = {
    subjectAccent: subjectAccent,
    subjectPill: subjectPill,
    typeBadge: typeBadge,
    statusBadge: statusBadge,
    progress: progress,
    ring: ring,
    emptyState: emptyState,
    imageButton: imageButton,
    questionDetail: questionDetail
  };
})();
