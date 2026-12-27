/* Private bank stays in this browser. No network or execution of imported code. */
(function () {
  'use strict';
  const status = document.getElementById('bank-status');
  const input = document.getElementById('bank-file');
  const clear = document.getElementById('bank-demo');
  const importButton = document.getElementById('bank-import');
  const tools = document.getElementById('bank-tools');
  function setBusy(on) {
    input.disabled = importButton.disabled = clear.disabled = on;
    tools.setAttribute('aria-busy', String(on));
  }
  const DB = 'mowen-private-bank-v1', STORE = 'banks', KEY = 'active';
  const bank = window.MOWEN_BANK = { isDemo: true, validate: validate, ready: null };
  let dbPromise;
  function validate(data) {
    const check = (v, depth = 0) => {
      if (depth > 40) throw Error('数据嵌套过深');
      if (v && typeof v === 'object') for (const k of Object.keys(v)) {
        if (['__proto__','constructor','prototype'].includes(k)) throw Error('不支持的字段');
        if (k === 'image' && v[k] && (typeof v[k] !== 'string' || !/^data:image\/(?:webp|png|jpeg|gif);base64,[A-Za-z0-9+/]+={0,2}$/.test(v[k]))) throw Error('图片必须嵌入题库文件，不能加载外链');
        check(v[k], depth+1);
      }
    };
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error('题库格式无效');
    for (const k of ['subjects','questions','knowledge','tasks','sources']) if (!Array.isArray(data[k])) throw Error('缺少 '+k);
    if (!data.subjects.length || !data.questions.length || !data.meta || !data.meta.counts) throw Error('题库为空或缺少元数据');
    check(data);
    const id = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(v);
    const ids = arr => { const out = new Set(); for (const x of arr) { if (!x || !id(x.id) || out.has(x.id)) throw Error('题库 ID 不合法或重复'); out.add(x.id); } return out; };
    const subjects = ids(data.subjects);
    const chapters = new Map();
    for (const s of data.subjects) {
      if (typeof s.name !== 'string' || !Array.isArray(s.chapters)) throw Error('学科格式不完整');
      for (const c of s.chapters) { if (!c || !id(c.id) || chapters.has(c.id) || typeof c.name !== 'string') throw Error('章节格式不完整'); chapters.set(c.id,s.id); }
    }
    ids(data.questions); ids(data.knowledge); ids(data.tasks); ids(data.sources);
    const refer = x => subjects.has(x.subject) && chapters.get(x.chapter) === x.subject;
    for (const q of data.questions) {
      if (!refer(q) || typeof q.stem !== 'string' || !['single','multiple','tf','fill','short','calc','case','matching'].includes(q.type) || !q.answer || typeof q.answer !== 'object') throw Error('题目格式不完整');
      if (['single','multiple','tf'].includes(q.type) && (!Array.isArray(q.options) || !Array.isArray(q.answer.choices))) throw Error('选项格式不完整');
      if (q.type === 'fill' && !Array.isArray(q.answer.blanks)) throw Error('填空格式不完整');
    }
    for (const k of data.knowledge) if (!refer(k) || typeof k.title !== 'string' || !Array.isArray(k.content)) throw Error('知识卡格式不完整');
    if (data.meta.counts.questions !== data.questions.length || data.meta.counts.knowledge !== data.knowledge.length) throw Error('题库数量不一致');
    return data;
  }
  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve,reject) => {
      if (!window.indexedDB) return reject(Error('本机存储不可用'));
      const req = indexedDB.open(DB,1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || Error('本机存储不可用'));
      req.onblocked = () => reject(Error('本机存储被其他标签页占用'));
    });
    return dbPromise;
  }
  async function read() {
    const db = await open();
    return new Promise((resolve,reject) => {
      const t = db.transaction(STORE,'readonly'), req = t.objectStore(STORE).get(KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
      t.onabort = () => reject(t.error || Error('读取失败'));
    });
  }
  async function write(data) {
    const db = await open();
    return new Promise((resolve,reject) => {
      const t = db.transaction(STORE,'readwrite'), s = t.objectStore(STORE);
      if (data === null) s.delete(KEY); else s.put(data,KEY);
      t.oncomplete = () => resolve();
      t.onerror = t.onabort = () => reject(t.error || Error('保存失败'));
    });
  }
  setBusy(true);
  bank.ready = read().then(data => {
    if (data) {
      window.MOWEN_DATA = validate(data);
      bank.isDemo = false;
      clear.hidden = false;
      status.textContent = '私有题库 · '+data.questions.length+' 题 · 仅保存在本机';
    } else status.textContent = '公开演示 · 尚未导入私有题库';
  }).catch(() => { status.textContent = '演示模式 · 无法读取本机题库，请重新导入（原记录未清除）'; }).finally(() => setBusy(false));
  importButton.addEventListener('click', () => input.click());
  input.addEventListener('change',async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    setBusy(true);
    try {
      if (file.size > 25*1024*1024) throw Error('题库文件超过 25 MB');
      const data = validate(JSON.parse(await file.text()));
      if (!bank.isDemo && !confirm('替换当前本机题库？原题库文件及已有学习记录不会删除。')) return;
      await write(data);
      status.textContent = '导入成功，正在重新加载…';
      location.reload();
    } catch(e) { status.textContent = '导入未完成：'+(e.message || '本机存储失败')+'。之前的题库未替换。'; }
    finally { setBusy(false); input.value = ''; }
  });
  clear.addEventListener('click', async () => {
    if (!confirm('移除本机导入的题库并进入演示模式？原题库文件和学习记录不会被删除，可以重新导入。')) return;
    setBusy(true);
    try { await write(null); location.reload(); } catch(e) {status.textContent='未能移除本机题库，请稍后再试。';} finally {setBusy(false);}
  });
})();
