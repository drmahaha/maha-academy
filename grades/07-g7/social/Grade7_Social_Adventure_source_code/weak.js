/* تقرير نقاط الضعف ومراجعة الأخطاء — يُحفظ في هذا الجهاز فقط */
(function () {
  "use strict";
  if (typeof finalizeRoundSuccess !== "function" || typeof showMistakeFeedback !== "function") return;
  var LAB = typeof startMachine === "function";
  var KEY = PROGRESS_KEY + "_weak", MIN = 4;
  function blank() { return { st: {}, bad: {} }; }
  var D = blank();
  try { D = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }

  function moduleOf(k) { return MODULES.find(function (m) { return m.machines.some(function (x) { return x.key === k; }); }); }
  function title(cat) {
    if (LAB) { var m = moduleOf(cat); var x = m && m.machines.find(function (y) { return y.key === cat; }); return x ? x.titleAr : null; }
    var g = ALL_GAMES.find(function (y) { return y.id === cat; }); return g ? g.titleAr : null;
  }
  // مفتاح ثابت للسؤال الحالي + ما يلزم لإعادته
  function current() {
    if (LAB) {
      var r = session.round; if (!r) return null;
      var hasFn = false;
      var json = JSON.stringify(r, function (k, v) { if (typeof v === "function") hasFn = true; return v; });
      var k = session.currentMachKey;
      return { cat: k, id: session.reviewId || (k + "|" + json), item: hasFn ? null : { k: k, d: json }, obj: r };
    }
    var g = session.gameId, a = session.activityIdx, i = session.roundIdx;
    return { cat: g, id: g + "|" + a + "|" + i, item: { g: g, a: a, i: i }, obj: session };
  }
  var seenRound = "";
  // تُحتسب أول محاولة فقط لكل سؤال
  function record(ok) {
    var c = current(); if (!c) return;
    var mark = c.id + "#" + (LAB ? session.roundIdx : "") + "#" + session.stamp;
    if (seenRound === mark) return;
    seenRound = mark;
    var s = D.st[c.cat] || (D.st[c.cat] = { r: 0, w: 0 });
    var b = D.bad[c.id];
    if (ok) { s.r++; if (b && ++b.streak >= 2) delete D.bad[c.id]; }
    else {
      s.w++;
      if (c.item) { c.item.streak = 0; D.bad[c.id] = c.item; }
      var keys = Object.keys(D.bad); if (keys.length > 60) delete D.bad[keys[0]];
    }
    save();
  }
  var stamp = 0;
  function mark() { if (session && !session.stamp) session.stamp = Date.now() + "-" + (++stamp); }
  var okFn = finalizeRoundSuccess, badFn = showMistakeFeedback;
  finalizeRoundSuccess = function () { mark(); record(true); return okFn.apply(this, arguments); };
  showMistakeFeedback = function () { mark(); record(false); return badFn.apply(this, arguments); };

  function wrong() {
    return Object.keys(D.bad).filter(function (id) {
      var b = D.bad[id];
      if (LAB) return !!moduleOf(b.k);
      var g = ALL_GAMES.find(function (y) { return y.id === b.g; });
      return !!(g && g.activities[b.a] && g.activities[b.a].rounds && g.activities[b.a].rounds[b.i]);
    });
  }

  /* ---------- مراجعة الأخطاء ---------- */
  function done() {
    session = null;
    if (LAB) { showScreen("hub"); renderHub(); } else { showScreen("map"); renderMap(); }
    open();
  }
  if (LAB) {
    var freshFn = freshRound, renderFn = renderActivityRound, finishFn = finishMachineSession, startFn = startMachine;
    freshRound = function () { return session.review ? JSON.parse(D_at(session.roundIdx).d) : freshFn.apply(this, arguments); };
    renderActivityRound = function () {
      if (!session.review) return renderFn.apply(this, arguments);
      var it = D_at(session.roundIdx), m = moduleOf(it.k);
      session.modKey = m.key; session.machKey = it.k; session.currentMachKey = it.k; session.reviewId = session.review[session.roundIdx].id;
      document.body.dataset.veh = m.vehicle || "";
      renderFn.apply(this, arguments);
      document.getElementById("activityTitleAr").textContent = "مراجعة أخطائي";
    };
    finishMachineSession = function () { return session.review ? done() : finishFn.apply(this, arguments); };
  } else {
    var advFn = advanceRound;
    advanceRound = function () {
      if (!session.review) return advFn.apply(this, arguments);
      if (++session.pos >= session.review.length) return done();
      show();
    };
  }
  function D_at(i) { return session.review[i].item; }
  function show() {
    var it = session.review[session.pos].item;
    session.gameId = it.g; session.activityIdx = it.a; session.roundIdx = it.i; session.stamp = null;
    renderActivity();
  }
  function review() {
    var ids = wrong();
    for (var i = ids.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = ids[i]; ids[i] = ids[j]; ids[j] = t; }
    var list = ids.slice(0, 10).map(function (id) { return { id: id, item: D.bad[id] }; });
    if (!list.length) return;
    close();
    if (LAB) {
      var first = list[0].item;
      startFn(moduleOf(first.k).key, first.k); // يهيئ الجلسة
      session.review = list; session.totalRounds = list.length; session.roundIdx = 0; session.stamp = null;
      renderActivityRound();
    } else {
      startGame(list[0].item.g);
      session.review = list; session.pos = 0; show();
    }
  }

  /* ---------- النافذة ---------- */
  var css = document.createElement("style");
  css.textContent = "#weakBtn{position:fixed;right:12px;bottom:12px;z-index:900;border:0;border-radius:999px;padding:10px 16px;background:#4b2a8c;color:#fff;font:700 15px inherit;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer}" +
    "#weakBox{position:fixed;inset:0;z-index:950;background:rgba(20,10,50,.6);display:flex;align-items:safe center;justify-content:center;overflow:auto;padding:16px}" +
    "#weakBox>div{background:#fff;color:#2b1d5c;border-radius:18px;padding:18px;width:100%;max-width:430px;direction:rtl;text-align:right;margin:auto}" +
    "#weakBox button{border:0;border-radius:999px;padding:10px 16px;margin:10px 0 0 8px;font:700 15px inherit;cursor:pointer;background:#e9e4f7;color:#2b1d5c}" +
    "#weakBox button.go{background:#f4c542}#weakBox p{margin:6px 0}";
  document.head.appendChild(css);
  var box = null;
  function close() { if (box) { box.remove(); box = null; } }
  function open() {
    close();
    var rows = Object.keys(D.st).map(function (c) { var s = D.st[c], n = s.r + s.w; return { name: title(c), n: n, pct: Math.round(100 * s.r / n) }; })
      .filter(function (x) { return x.name; }).sort(function (a, b) { return a.pct - b.pct; });
    var weak = rows.filter(function (x) { return x.n >= MIN && x.pct < 75; }).slice(0, 3);
    box = document.createElement("div"); box.id = "weakBox";
    var card = document.createElement("div"); box.appendChild(card);
    function add(tag, text, cls) { var e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; card.appendChild(e); return e; }
    add("h3", "📊 نقاط ضعفي");
    if (weak.length) add("p", "🎯 ركّز على: " + weak.map(function (x) { return x.name; }).join("، ")).style.fontWeight = "700";
    else if (rows.some(function (x) { return x.n >= MIN; })) add("p", "👏 ممتاز! ما فيه جزء أقل من 75% في اللي جاوبت عليه.");
    else add("p", "جاوب على أسئلة أكثر، وبعدها يظهر لك الجزء اللي تركّز عليه.");
    rows.forEach(function (x) { add("p", x.name + " : " + x.pct + "% من أول محاولة (" + x.n + ")"); });
    var n = wrong().length;
    if (n) add("button", "🔁 راجع أخطاءك (" + n + ")", "go").onclick = review;
    add("button", "إغلاق").onclick = close;
    if (rows.length) add("button", "مسح سجلي").onclick = function () { if (window.confirm("نمسح سجل الإجابات على هذا الجهاز؟")) { D = blank(); save(); open(); } };
    document.body.appendChild(box);
  }
  var btn = document.createElement("button");
  btn.id = "weakBtn"; btn.type = "button"; btn.textContent = "📊 نقاط ضعفي"; btn.onclick = open;
  document.body.appendChild(btn);
  function sync() {
    var a = document.querySelector(".screen.active");
    btn.hidden = !a || !/screen-(splash|welcome|map|hub)$/.test(a.id);
  }
  var scr = showScreen;
  showScreen = function () { var r = scr.apply(this, arguments); sync(); return r; };
  sync();
})();
