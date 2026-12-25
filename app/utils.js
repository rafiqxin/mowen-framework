/* 墨问 · 基础工具 */
(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ESC[c]; });
  }
  function lines(v) {
    return esc(v).replace(/\r?\n/g, '<br>');
  }
  function num(n) {
    return new Intl.NumberFormat('zh-CN').format(Number(n) || 0);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function dateKey(d) {
    d = d ? new Date(d) : new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function startOfDay(d) {
    d = d ? new Date(d) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  function fmtDate(d, withTime) {
    if (!d) return '—';
    const date = new Date(d);
    if (isNaN(date)) return '—';
    const base = date.getFullYear() + '.' + pad(date.getMonth() + 1) + '.' + pad(date.getDate());
    return withTime ? base + ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes()) : base;
  }
  function fmtClock(ts) {
    const date = new Date(ts);
    return pad(date.getHours()) + ':' + pad(date.getMinutes());
  }
  function relativeTime(ts) {
    if (!ts) return '';
    const diff = Date.now() - Number(ts);
    if (diff < 60 * 1000) return '刚刚';
    if (diff < 60 * 60 * 1000) return Math.floor(diff / 60000) + ' 分钟前';
    if (diff < 24 * 60 * 60 * 1000) return Math.floor(diff / 3600000) + ' 小时前';
    if (diff < 7 * 24 * 60 * 60 * 1000) return Math.floor(diff / 86400000) + ' 天前';
    return fmtDate(ts);
  }
  function fmtDuration(ms) {
    const s = Math.max(0, Math.round((Number(ms) || 0) / 1000));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    if (h > 0) return h + ' 小时 ' + m + ' 分';
    if (m > 0) return m + ' 分 ' + pad(sec) + ' 秒';
    return sec + ' 秒';
  }
  function fmtTimer(ms) {
    const s = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    return pad(Math.floor(s / 60)) + ':' + pad(s % 60);
  }
  function shuffle(arr, rng) {
    const rand = typeof rng === 'function' ? rng : Math.random;
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
  }
  function debounce(fn, wait) {
    let t;
    return function () {
      const args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait || 160);
    };
  }
  function groupBy(arr, keyFn) {
    const map = new Map();
    arr.forEach(function (item) {
      const k = keyFn(item);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(item);
    });
    return map;
  }
  function uniq(arr) { return Array.from(new Set(arr)); }
  function includesAny(text, terms) {
    return terms.some(function (t) { return text.indexOf(t) >= 0; });
  }
  function normalizeSearch(s) {
    return String(s || '').toLowerCase().replace(/[\s\u3000]+/g, ' ').trim();
  }
  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function highlight(text, query) {
    const q = normalizeSearch(query);
    if (!q) return esc(text);
    const terms = q.split(' ').filter(Boolean).map(escapeRegExp);
    if (!terms.length) return esc(text);
    const re = new RegExp('(' + terms.join('|') + ')', 'gi');
    return esc(text).replace(re, '<mark>$1</mark>');
  }
  function optionLetters(q) {
    return (q.options || []).map(function (o) { return o.key; });
  }
  const TYPE_LABELS = {
    single: '单选', multiple: '多选', tf: '判断', fill: '填空',
    short: '简答', calc: '计算', case: '案例', matching: '连线'
  };
  function typeLabel(t) { return TYPE_LABELS[t] || t || '题目'; }

  M.esc = esc;
  M.lines = lines;
  M.num = num;
  M.pad = pad;
  M.dateKey = dateKey;
  M.startOfDay = startOfDay;
  M.fmtDate = fmtDate;
  M.fmtClock = fmtClock;
  M.relativeTime = relativeTime;
  M.fmtDuration = fmtDuration;
  M.fmtTimer = fmtTimer;
  M.shuffle = shuffle;
  M.clamp = clamp;
  M.uid = uid;
  M.debounce = debounce;
  M.groupBy = groupBy;
  M.uniq = uniq;
  M.includesAny = includesAny;
  M.normalizeSearch = normalizeSearch;
  M.highlight = highlight;
  M.optionLetters = optionLetters;
  M.TYPE_LABELS = TYPE_LABELS;
  M.typeLabel = typeLabel;
})();
