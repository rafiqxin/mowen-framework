/* 墨问 · 编辑式研习桌 */
(function () {
  'use strict';
  const M = window.MOWEN = window.MOWEN || {};
  const V = M.Views = M.Views || {};
  const C = M.components;
  function course(s) {
    const st = M.Store.subjectStats(s.id);
    const count = (M.maps.subjectKnowledge.get(s.id) || []).length;
    return '<a class="ed-course" href="#/library?subject='+encodeURIComponent(s.id)+'">'+
      '<div class="ed-course-copy"><h3>'+M.esc(s.name)+'</h3><p>'+M.esc(s.description||'课程复习')+'</p></div>'+
      '<div class="ed-course-meta"><span>'+st.total+' 题 · '+count+' 卡</span><strong>'+st.pct+'%</strong></div>'+
      '<div class="ed-course-progress">'+C.progress(st.pct,'progress-subject')+'</div></a>';
  }
  function render(state) {
    const stats=M.Store.stats(), current=state.quizSession, ongoing=current&&!current.completed;
    const date=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'long'}).format(new Date());
    let h='<div class="ed-desk"><section class="ed-head"><div><p class="ed-date">'+M.esc(date)+'</p><h1>今日研习<span>。</span></h1><p class="ed-sub">按自己的节奏，温习与练习。</p></div><div class="ed-volume"><span>研习目录</span><strong>'+M.data.subjects.length+'<small> 科</small></strong><span>'+M.num(M.data.meta.counts.questions)+' 题 · '+M.num(M.data.meta.counts.knowledge)+' 张知识卡</span></div></section>';
    h+='<section class="ed-workbench" aria-label="学习任务"><div class="ed-action"><h2>'+(ongoing?'接着上一次练习':'开启今日练习')+'</h2><p>'+(ongoing?'保持之前的练习进度，专注完成当前组卷。':'先独立作答，提交后再读解析。')+'</p><div class="ed-ctas">'+(ongoing?'<a class="btn btn-primary btn-lg" href="#/quiz">继续练习</a>':'<button class="btn btn-primary btn-lg" data-action="quick-start" data-mode="daily">开始今日练习</button>')+'<a class="ed-quiet" href="#/practice">自定义组卷</a></div></div>'+
      '<aside class="ed-ledger"><div class="ed-ledger-heading"><h2>学习记录</h2><a href="#/insights" class="ed-quiet">查看学情</a></div><dl><div><dt>已练题目</dt><dd>'+stats.seen+'</dd></div><div><dt>正确率</dt><dd>'+(stats.attempts?stats.accuracy+'%':'—')+'</dd></div><div><dt>待复习错题</dt><dd>'+stats.wrongCount+'</dd></div><div><dt>知识卡已读</dt><dd>'+stats.knowledgeRead+'</dd></div></dl></aside></section>';
    h+='<section class="ed-directory"><div class="ed-section-head"><h2>课程目录</h2><a class="ed-quiet" href="#/library">进入知识库</a></div><div class="ed-course-grid">'+M.data.subjects.map(course).join('')+'</div></section>';
    const wrong=M.Store.wrongList().slice(0,3);if(wrong.length){h+='<section class="ed-directory"><div class="ed-section-head"><h2>最近错题</h2><a href="#/review" class="ed-quiet">查看全部</a></div>';wrong.forEach(item=>{const q=M.maps.question.get(item.questionId);if(q)h+='<a class="ed-wrong" href="#/library?subject='+encodeURIComponent(q.subject)+'&tab=questions&focus='+encodeURIComponent(q.id)+'">'+M.esc(q.stem)+'<span>错 '+item.count+' 次</span></a>';});h+='</section>';}
    return h+'</div>';
  }
  V.home={render};
})();
