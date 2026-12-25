/* 墨问 · 本机学习记录 */
window.MOWEN_BANK.ready.then(function () {
  'use strict';
  const M = (window.MOWEN = window.MOWEN || {});
  const KEY = window.MOWEN_BANK.isDemo ? 'mowen.demo.v1' : 'mowen.v1';
  const MAX_ATTEMPTS = 6000;
  const MAX_SESSIONS = 24;
  const DB_NAME = window.MOWEN_BANK.isDemo ? 'mowen-demo-local' : 'mowen-local';
  const DB_STORE = 'backup';
  const DB_KEY = 'state';

  function defaults() {
    return {
      version: 1,
      theme: 'light',
      attempts: [],
      wrong: {},
      bookmarks: [],
      knowledgeSeen: {},
      sessions: [],
      currentSession: null
    };
  }

  function normalize(parsed) {
    const base = defaults();
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      version: 1,
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
      attempts: Array.isArray(parsed.attempts) ? parsed.attempts.slice(-MAX_ATTEMPTS) : [],
      wrong: parsed.wrong && typeof parsed.wrong === 'object' ? parsed.wrong : {},
      bookmarks: Array.isArray(parsed.bookmarks) ? Array.from(new Set(parsed.bookmarks)) : [],
      knowledgeSeen: parsed.knowledgeSeen && typeof parsed.knowledgeSeen === 'object' ? parsed.knowledgeSeen : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, MAX_SESSIONS) : [],
      currentSession: parsed.currentSession || null
    };
  }

  function read() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return normalize(JSON.parse(raw));
    } catch (e) {
      return defaults();
    }
  }

  function probeStorage() {
    try {
      const probe = '__mowen_probe__';
      localStorage.setItem(probe, '1');
      localStorage.removeItem(probe);
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ---------- IndexedDB 后备：localStorage 不可用或被清时恢复本机记录 ---------- */
  let dbPromise = null;
  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve) {
      let req;
      try {
        if (!window.indexedDB) { resolve(null); return; }
        req = window.indexedDB.open(DB_NAME, 1);
      } catch (e) { resolve(null); return; }
      req.onupgradeneeded = function () {
        if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
    });
    return dbPromise;
  }

  function idbWrite(data) {
    return openDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          const tx = db.transaction(DB_STORE, 'readwrite');
          tx.objectStore(DB_STORE).put({ savedAt: Date.now(), data: data }, DB_KEY);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
          tx.onabort = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }

  function idbRead() {
    return openDb().then(function (db) {
      if (!db) return null;
      return new Promise(function (resolve) {
        try {
          const req = db.transaction(DB_STORE, 'readonly').objectStore(DB_STORE).get(DB_KEY);
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { resolve(null); };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }

  let state = defaults();
  let hadStoredState = false;
  let storageOk = true;
  let backupTimer = null;
  let lastRaw = null, stale = false;
  function primaryValid(raw) {
    try {
      const v = JSON.parse(raw);
      return !!v && v.version === 1 && Array.isArray(v.attempts) && v.wrong && typeof v.wrong === 'object' && !Array.isArray(v.wrong);
    } catch(e) { return false; }
  }
  function changedElsewhere() {
    if (stale) return true;
    try { return storageOk && localStorage.getItem(KEY) !== lastRaw; }
    catch(e) { return false; }
  }
  function blockStale() {
    if (!stale) {
      stale = true;
      alert('其他标签页已更新学习记录。为避免覆盖，这次修改未保存，请刷新后再继续。');
    }
  }

  function queueBackup() {
    if (backupTimer) return;
    backupTimer = setTimeout(function () {
      backupTimer = null;
      if (!changedElsewhere()) try { idbWrite(JSON.parse(JSON.stringify(state))); } catch (e) {}
    }, 140);
  }

  function save() {
    if (changedElsewhere()) { blockStale(); return false; }
    try {
      const raw = JSON.stringify(state);
      localStorage.setItem(KEY, raw);
      lastRaw = raw;
    } catch (e) {
      /* 存储空间不足或隐私模式：静默降级，仅本次会话有效 */
    }
    queueBackup();
  }

  function clampAttempts() {
    if (state.attempts.length > MAX_ATTEMPTS) {
      state.attempts = state.attempts.slice(-MAX_ATTEMPTS);
    }
  }

  const Store = {
    init: function () {
      let raw = null;
      try { raw = localStorage.getItem(KEY); } catch (e) {}
      storageOk = probeStorage();
      lastRaw = raw;
      hadStoredState = primaryValid(raw);
      state = read();
      // 首次打开（尚无本地记录）时跟随系统深浅色。
      if (!hadStoredState && window.matchMedia) {
        try { state.theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'; } catch (e) {}
      }
      this.applyTheme(state.theme);
      return state;
    },
    storageOk: function () { return storageOk; },
    restoreBackup: function () {
      if (hadStoredState) return Promise.resolve(false);
      return idbRead().then(function (rec) {
        if (!rec || !rec.data || changedElsewhere()) return false;
        const restored = normalize(rec.data);
        const meaningful = restored.attempts.length || Object.keys(restored.wrong).length || restored.bookmarks.length ||
          Object.keys(restored.knowledgeSeen).length || restored.currentSession || restored.sessions.length;
        if (!meaningful) return false;
        state = restored;
        hadStoredState = true;
        save();
        return true;
      }).catch(function () { return false; });
    },
    state: function () { return state; },
    profile: function () { return state; },
    save: save,
    applyTheme: function (theme) {
      const t = theme === 'dark' ? 'dark' : 'light';
      document.documentElement.dataset.theme = t;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', t === 'dark' ? '#1c211e' : '#f5f2eb');
    },
    setTheme: function (theme) {
      state.theme = theme === 'dark' ? 'dark' : 'light';
      this.applyTheme(state.theme);
      save();
    },
    toggleTheme: function () {
      this.setTheme(state.theme === 'dark' ? 'light' : 'dark');
      return state.theme;
    },

    /* ---------- 作答记录 ---------- */
    recordAttempt: function (payload) {
      const qid = payload.questionId;
      const ts = payload.ts || Date.now();
      const attempt = {
        id: payload.attemptId || M.uid('att'),
        questionId: qid,
        subject: payload.subject,
        chapter: payload.chapter,
        type: payload.type,
        correct: !!payload.correct,
        ts: ts,
        sessionId: payload.sessionId || null
      };
      state.attempts.push(attempt);
      clampAttempts();
      if (attempt.correct) {
        if (state.wrong[qid]) delete state.wrong[qid];
      } else {
        const prev = state.wrong[qid] || { count: 0, firstAt: ts };
        state.wrong[qid] = { count: (prev.count || 0) + 1, firstAt: prev.firstAt || ts, lastAt: ts };
      }
      save();
      return attempt;
    },
    overrideAttempt: function (attemptId) {
      const a = state.attempts.find(function (x) { return x.id === attemptId; });
      if (!a || a.correct) return a;
      a.correct = true;
      a.overridden = true;
      if (state.wrong[a.questionId]) delete state.wrong[a.questionId];
      save();
      return a;
    },
    removeWrong: function (qid) {
      if (state.wrong[qid]) {
        delete state.wrong[qid];
        save();
        return true;
      }
      return false;
    },
    clearWrong: function () {
      state.wrong = {};
      save();
    },
    toggleBookmark: function (qid) {
      const i = state.bookmarks.indexOf(qid);
      if (i >= 0) { state.bookmarks.splice(i, 1); save(); return false; }
      state.bookmarks.push(qid); save(); return true;
    },
    removeBookmark: function (qid) {
      const i = state.bookmarks.indexOf(qid);
      if (i >= 0) { state.bookmarks.splice(i, 1); save(); return true; }
      return false;
    },
    markKnowledgeSeen: function (kid) {
      if (!kid || state.knowledgeSeen[kid]) return;
      state.knowledgeSeen[kid] = Date.now();
      save();
    },

    /* ---------- 会话 ---------- */
    saveCurrentSession: function (session) {
      state.currentSession = session;
      save();
    },
    clearCurrentSession: function () {
      state.currentSession = null;
      save();
    },
    addSession: function (summary) {
      state.sessions.unshift(summary);
      if (state.sessions.length > MAX_SESSIONS) state.sessions.length = MAX_SESSIONS;
      save();
    },
    getSessions: function () { return state.sessions; },

    /* ---------- 查询与统计 ---------- */
    isBookmarked: function (qid) { return state.bookmarks.indexOf(qid) >= 0; },
    isWrong: function (qid) { return !!state.wrong[qid]; },
    getWrong: function (qid) { return state.wrong[qid] || null; },
    getAttemptsFor: function (qid) { return state.attempts.filter(function (a) { return a.questionId === qid; }); },
    hasAttempt: function (qid) { return state.attempts.some(function (a) { return a.questionId === qid; }); },
    wrongReviewProbability: function (qid) {
      const w = state.wrong[qid];
      if (!w) return 0;
      const count = Math.max(1, Number(w.count) || 1);
      // 错得越多、搁置越久，下一次组卷被抽中的概率越高；最高 80%。
      const base = 0.35 + 0.15 * (count - 1);
      const days = w.lastAt ? Math.max(0, (Date.now() - w.lastAt) / 86400000) : 0;
      const recency = days >= 1 ? Math.min(0.10, Math.floor(days) * 0.025) : 0;
      return Math.min(0.80, Math.round((base + recency) * 100) / 100);
    },
    latestAttempt: function (qid) {
      for (let i = state.attempts.length - 1; i >= 0; i--) {
        if (state.attempts[i].questionId === qid) return state.attempts[i];
      }
      return null;
    },
    wrongList: function (subject) {
      const list = Object.keys(state.wrong).map(function (qid) {
        return { questionId: qid, count: state.wrong[qid].count, lastAt: state.wrong[qid].lastAt };
      });
      return list
        .filter(function (x) {
          if (!subject || subject === 'all') return true;
          const q = M.maps.question.get(x.questionId);
          return q && q.subject === subject;
        })
        .sort(function (a, b) { return (b.lastAt || 0) - (a.lastAt || 0); });
    },
    bookmarkList: function (subject) {
      return state.bookmarks.map(function (qid) { return M.maps.question.get(qid); })
        .filter(function (q) { return q && (!subject || subject === 'all' || q.subject === subject); })
        .map(function (q) { return { questionId: q.id, question: q }; });
    },
    seenQuestionSet: function () {
      const s = new Set();
      state.attempts.forEach(function (a) { s.add(a.questionId); });
      return s;
    },
    stats: function () {
      const questions = (M.data && M.data.questions) || [];
      const ready = questions.filter(function (q) { return q.status === 'ready'; });
      const seen = new Set();
      const masteredSet = new Set();
      let correctAttempts = 0;
      let todayAttempts = 0;
      const days = new Set();
      const today = M.dateKey();
      let lastAttemptAt = 0;
      state.attempts.forEach(function (a) {
        seen.add(a.questionId);
        if (a.correct) { correctAttempts++; masteredSet.add(a.questionId); }
        days.add(M.dateKey(a.ts));
        if (M.dateKey(a.ts) === today) todayAttempts++;
        if (a.ts > lastAttemptAt) lastAttemptAt = a.ts;
      });
      Object.keys(state.wrong).forEach(function (qid) { masteredSet.delete(qid); });
      const readySeen = ready.filter(function (q) { return seen.has(q.id); }).length;
      const readyMastered = ready.filter(function (q) { return masteredSet.has(q.id); }).length;
      const totalAttempts = state.attempts.length;
      const studyDays = days.size;
      // 连续学习天数：今天或昨天为终点，向前数连续日期
      let streak = 0;
      if (studyDays > 0) {
        const sortedDays = Array.from(days).sort().reverse();
        const todayD = M.startOfDay();
        const yesterdayD = new Date(todayD.getTime() - 86400000);
        let cursor = null;
        if (sortedDays[0] === M.dateKey(todayD)) cursor = new Date(todayD);
        else if (sortedDays[0] === M.dateKey(yesterdayD)) cursor = new Date(yesterdayD);
        if (cursor) {
          while (days.has(M.dateKey(cursor))) {
            streak++;
            cursor = new Date(cursor.getTime() - 86400000);
          }
        }
      }
      const knownKnowledge = (M.data && M.data.knowledge) || [];
      const knowledgeRead = knownKnowledge.filter(function (k) { return !!state.knowledgeSeen[k.id]; }).length;
      return {
        totalQuestions: questions.length,
        readyQuestions: ready.length,
        seen: seen.size,
        readySeen: readySeen,
        mastered: masteredSet.size,
        readyMastered: readyMastered,
        attempts: totalAttempts,
        correctAttempts: correctAttempts,
        accuracy: totalAttempts ? Math.round((correctAttempts / totalAttempts) * 100) : 0,
        masteryPct: ready.length ? Math.round((readyMastered / ready.length) * 100) : 0,
        todayAttempts: todayAttempts,
        studyDays: studyDays,
        streak: streak,
        wrongCount: Object.keys(state.wrong).length,
        bookmarkCount: state.bookmarks.length,
        totalKnowledge: knownKnowledge.length,
        knowledgeRead: knowledgeRead,
        knowledgePct: knownKnowledge.length ? Math.round((knowledgeRead / knownKnowledge.length) * 100) : 0,
        lastAttemptAt: lastAttemptAt
      };
    },
    subjectStats: function (subjectId) {
      const questions = ((M.data && M.data.questions) || []).filter(function (q) { return q.subject === subjectId; });
      const ready = questions.filter(function (q) { return q.status === 'ready'; });
      const seen = new Set();
      const mastered = new Set();
      state.attempts.forEach(function (a) {
        if (a.subject === subjectId) {
          seen.add(a.questionId);
          if (a.correct) mastered.add(a.questionId);
        }
      });
      Object.keys(state.wrong).forEach(function (qid) {
        const q = M.maps.question.get(qid);
        if (q && q.subject === subjectId) mastered.delete(qid);
      });
      const seenReady = ready.filter(function (q) { return seen.has(q.id); }).length;
      const masteredReady = ready.filter(function (q) { return mastered.has(q.id); }).length;
      return {
        total: questions.length,
        ready: ready.length,
        seen: seenReady,
        mastered: masteredReady,
        pct: ready.length ? Math.round((masteredReady / ready.length) * 100) : 0,
        wrong: Object.keys(state.wrong).filter(function (qid) {
          const q = M.maps.question.get(qid);
          return q && q.subject === subjectId;
        }).length
      };
    },
    chapterStats: function (subjectId, chapterId) {
      const qs = ((M.data && M.data.questions) || []).filter(function (q) {
        return q.subject === subjectId && q.chapter === chapterId && q.status === 'ready';
      });
      const seen = new Set();
      const mastered = new Set();
      state.attempts.forEach(function (a) {
        if (a.subject === subjectId && a.chapter === chapterId) {
          seen.add(a.questionId);
          if (a.correct) mastered.add(a.questionId);
        }
      });
      Object.keys(state.wrong).forEach(function (qid) {
        const q = M.maps.question.get(qid);
        if (q && q.chapter === chapterId) mastered.delete(qid);
      });
      return {
        total: qs.length,
        seen: qs.filter(function (q) { return seen.has(q.id); }).length,
        mastered: qs.filter(function (q) { return mastered.has(q.id); }).length
      };
    },
    resetAll: function () {
      const theme = state.theme;
      state = defaults();
      state.theme = theme;
      save();
    }
  };

  function flushBackup() {
    if (!backupTimer) return;
    clearTimeout(backupTimer);
    backupTimer = null;
    if (!changedElsewhere()) try { idbWrite(JSON.parse(JSON.stringify(state))); } catch (e) {}
  }
  window.addEventListener('pagehide', flushBackup);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flushBackup();
  });

  M.Store = Store;
});
