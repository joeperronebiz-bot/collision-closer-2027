/* The Collision Closer 2027. Plain JS, no build step. Data: data/scenarios-2027.json. Config: config.js. Progress: localStorage. */
(function () {
  "use strict";
  var CFG = window.CLOSER_CONFIG || { mode: "nec", modes: { nec: {} }, rewards: [] };
  var M = CFG.modes[CFG.mode] || {};
  var KEY = "angel2027.v1";
  var STEPS = ["The Money and Scenario", "The Master-Class Play", "Average vs. Master Closer", "Quick Quiz", "All-Day Floor Rep"];
  var D = null, byDay = {}, byDate = {}, byPlay = {};
  var view = "cover", cur = null, step = 0, ladderTier = 0, ladderQ = "", deepOpen = false;
  var sQ = "", sOld = false, gWho = "All", gQ = "", gOpen = -1, hOpen = -1, progSeg = "progress";
  var deferredPrompt = null;
  var app = document.getElementById("app");

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function st() { var s = load(); s.completed = s.completed || {}; s.quiz = s.quiz || {}; s.notes = s.notes || {}; s.deep = s.deep || {}; s.wins = s.wins || []; s.tq = s.tq || []; s.saved = s.saved || []; return s; }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  // Evergreen mode swaps the NEC names in lesson text for the configured closer and shop.
  function brand(t) {
    t = String(t);
    if (CFG.mode === "nec") return t;
    t = t.replace(/New England Collision/g, M.shopName || "our shop").replace(/\(203\) 389-6400/g, M.shopPhone || "the shop line");
    return t.replace(/\bAngel\b/g, M.closerName || "your writer");
  }
  function esc(t) { return brand(t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fmtDate(iso) { var p = iso.split("-"); var d = new Date(+p[0], +p[1] - 1, +p[2]); return d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }); }
  function localISO(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function toast(msg) { var t = document.getElementById("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(function () { t.hidden = true; }, 2200); }
  function $(id) { return document.getElementById(id); }
  function on(id, fn) { var el = $(id); if (el) el.onclick = fn; }

  function todayEntry() {
    var iso = localISO(new Date());
    if (byDate[iso]) return { entry: byDate[iso], preview: false };
    if (iso < "2027-01-01") return { entry: byDate["2027-01-01"], preview: "before" };
    return { entry: byDate["2027-12-31"], preview: "after" };
  }
  function refDay() { var iso = localISO(new Date()); if (iso < "2027-01-01") return 0; var n = 0; D.calendar.forEach(function (c) { if (c.type === "active" && c.date <= iso) n = c.day; }); return n; }
  function streaks(s) {
    var done = s.completed, best = 0, run = 0;
    for (var d = 1; d <= 313; d++) { if (done[d]) { run++; if (run > best) best = run; } else run = 0; }
    var ref = refDay(), top = 0; Object.keys(done).forEach(function (k) { if (+k > top) top = +k; });
    var start = ref ? (done[ref] ? ref : (done[ref - 1] ? ref - 1 : 0)) : top;
    var curS = 0; for (var i = start; i >= 1 && done[i]; i--) curS++;
    return { current: curS, best: best };
  }

  var VIEWS = ["cover", "today", "search", "glossary", "help", "progress", "ladder", "voice"];
  function route() {
    var q = new URLSearchParams(location.search), dy = q.get("day"), dt = q.get("date"), v = q.get("view");
    if (VIEWS.indexOf(v) >= 0) view = v;
    if (view === "ladder") progSeg = "ladder";
    if (dy && byDay[+dy]) { cur = { entry: byDate[byDay[+dy].date], preview: false, picked: true }; if (!v) view = "today"; return; }
    if (dt && byDate[dt]) { cur = { entry: byDate[dt], preview: false, picked: true }; if (!v) view = "today"; return; }
    cur = todayEntry();
  }
  function setURL() {
    var u = location.pathname;
    if (view === "cover") u += "";
    else if (view !== "today") u += "?view=" + view;
    else if (!cur || !cur.picked) u += "?view=today";
    else if (cur.entry.type === "active") u += "?day=" + cur.entry.day;
    else u += "?date=" + cur.entry.date;
    history.replaceState(null, "", u);
  }
  function render() {
    Audio_.stop(); Voice.stop();
    var tabv = view === "ladder" ? "progress" : view;
    document.querySelectorAll(".tab").forEach(function (b) { b.classList.toggle("on", b.dataset.view === tabv); });
    document.body.classList.toggle("on-lesson", view === "today" && !!cur && cur.entry.type === "active");
    ({ cover: renderCover, today: renderToday, search: renderSearch, glossary: renderGlossary, help: renderHelp, progress: renderProgress, ladder: renderProgress, voice: renderVoice }[view] || renderCover)();
    setURL(); window.scrollTo(0, 0);
  }
  function go(v) { view = v; if (v === "ladder") { progSeg = "ladder"; view = "progress"; } render(); }

  function dateBar(e) {
    return '<div class="datebar"><button class="sq" id="prevD" type="button" aria-label="Previous day">&#8249;</button>' +
      '<input type="date" id="pick" min="2027-01-01" max="2027-12-31" value="' + e.date + '" aria-label="Pick a 2027 date">' +
      '<button class="sq" id="nextD" type="button" aria-label="Next day">&#8250;</button>' +
      '<button class="chip" id="jump1" type="button">Jump to Day 1</button></div>';
  }
  function bindDateBar() {
    $("pick").onchange = function () { if (byDate[this.value]) { cur = { entry: byDate[this.value], picked: true }; step = 0; deepOpen = false; render(); } };
    on("jump1", function () { openDay(1); }); on("prevD", function () { shiftDate(-1); }); on("nextD", function () { shiftDate(1); });
  }
  function shiftDate(n) { var i = D.calendar.indexOf(cur.entry) + n; if (i < 0 || i >= D.calendar.length) return; cur = { entry: D.calendar[i], picked: true }; step = 0; deepOpen = false; render(); }
  function openDay(n, st_) { cur = { entry: byDate[byDay[n].date], picked: true }; step = st_ || 0; deepOpen = false; view = "today"; render(); }

  function renderCover() {
    var S = st(), n = Object.keys(S.completed).length, t = todayEntry(), e = t.entry;
    var target = e.type === "active" ? e : D.calendar.slice(D.calendar.indexOf(e)).filter(function (c) { return c.type === "active"; })[0] || byDate[byDay[313].date];
    var note = t.preview === "before" ? "Training starts Friday, January 1, 2027. Start with Day 1 now." : (e.type === "rest" ? "Sunday rest day. Family first." : "");
    var h = '<section class="cover" id="cover">' +
      '<div class="eyebrow">' + esc(M.shopName || "") + ' &middot; ' + esc(M.edition || "") + '</div>' +
      '<h1 class="hero">The Collision<br>Closer <span>2027</span></h1>' +
      '<p class="sub">One scenario all day, ranked from most money to least. 71 master plays. ' + esc(M.builtFor || "") + '</p>' +
      '<div class="pills"><span class="pill">313 Days</span><span class="pill">71 Master Plays</span><span class="pill">Done: <b id="coverDone">' + n + '</b> / 313</span></div>' +
      (note ? '<div class="banner">' + note + '</div>' : "") +
      '<button class="btn gold big" id="startToday" type="button">Start Today\'s 5-Minute Lesson</button>' +
      '<div class="dayline">Day ' + target.day + ' of 313 &middot; ' + esc(byDay[target.day].title) + '</div>' +
      '<div class="links"><button class="lnk" id="toLadder2" type="button">Browse Money Ladder</button><span class="sep">&middot;</span><button class="lnk" id="install2" type="button">Add to Home Screen</button></div>' +
      '<div class="core">' + (M.coreLines || []).map(function (l) { return "<span>" + esc(l) + "</span>"; }).join("") + '</div>' +
      '<div class="foot-note">Monday to Saturday. Sundays are rest days.</div>' +
      '<div class="ip">' + esc(M.ip || "") + '</div></section>';
    app.innerHTML = h;
    on("startToday", function () { cur = { entry: target, preview: t.preview, picked: false }; step = 0; deepOpen = false; view = "today"; render(); });
    on("toLadder2", function () { go("ladder"); });
    on("install2", function () { modal.hidden = false; });
  }

  /* ---------- Listen on the Way In (60s) + Studio Voice Picker ---------- */
  function voiceList() { return (CFG.voices && CFG.voices.length) ? CFG.voices : [{ id: "mentor", label: "Veteran Coach" }]; }
  function getVoiceId() { var S = st(), vs = voiceList(), v = S.voice || CFG.defaultVoice || vs[0].id; return vs.some(function (x) { return x.id === v; }) ? v : vs[0].id; }
  function setVoiceId(v) { var S = st(); S.voice = v; save(S); }
  function voiceLabel(id) { var m = voiceList().filter(function (v) { return v.id === id; })[0]; return m ? m.label : "Device Voice"; }
  function briefing(s) {
    return [
      { cue: "Play and Principle", text: "Today's play: " + brand(s.title) + ". The sales principle: " + s.principle + "." },
      { cue: "Scenario", text: "The scenario. " + brand(s.scenario) },
      { cue: "Talk Track", text: "Say it like this. " + s.script.map(brand).join(" ") },
      { cue: "Go One Better", text: "Go one better. " + brand(s.go_one_better) }
    ];
  }
  var Audio_ = (function () {
    var parts = [], idx = 0, rate = 1, state = "idle", el = null, voice = null, label = null, playBtn = null, scrub = null, mp3 = null, curPlayId = "", usingMp3 = false;
    var synth = window.speechSynthesis;
    function pickVoice() {
      if (!synth) return null;
      var vs = synth.getVoices().filter(function (v) { return /^en(-|_)/i.test(v.lang); });
      var pref = [/Samantha|Ava|Allison|Susan/i, /Google US English/i, /Natural|Neural|Premium|Enhanced/i, /en-US/i];
      for (var i = 0; i < pref.length; i++) { var m = vs.filter(function (v) { return pref[i].test(v.name + " " + v.lang); })[0]; if (m) return m; }
      return vs[0] || null;
    }
    if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () { voice = pickVoice(); };
    function ui() {
      if (!label) return;
      var vn = voiceLabel(getVoiceId());
      label.textContent = state === "playing" ? "Playing: " + (usingMp3 ? vn + " (Studio)" : (parts[idx] ? parts[idx].cue : "Briefing"))
        : state === "paused" ? "Paused: " + (usingMp3 ? vn : (parts[idx] ? parts[idx].cue : ""))
        : state === "done" ? "Done. Have a great day on the floor."
        : "Tap play (" + vn + "). About 60 seconds.";
      playBtn.innerHTML = state === "playing" ? "&#10074;&#10074;" : "&#9654;";
      playBtn.setAttribute("aria-label", state === "playing" ? "Pause" : "Play");
      if (el) el.classList.toggle("live", state === "playing");
      if (scrub) scrub.hidden = !usingMp3;
    }
    function speakFrom(i) {
      idx = i; if (idx >= parts.length) { state = "done"; ui(); return; }
      var u = new SpeechSynthesisUtterance(parts[idx].text);
      voice = voice || pickVoice(); if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || "en-US"; u.rate = rate; u.pitch = 1;
      u.onend = function () { if (state === "playing") speakFrom(idx + 1); };
      u.onerror = function () { if (state === "playing") speakFrom(idx + 1); };
      synth.speak(u); state = "playing"; ui();
    }
    function tryStudio(url, onFail) {
      var a = new window.Audio(); a.preload = "auto"; a.src = url; a.playbackRate = rate;
      var done = false;
      function fail() { if (done) return; done = true; usingMp3 = false; mp3 = null; onFail(); }
      a.onerror = fail;
      a.onended = function () { state = "done"; ui(); };
      a.ontimeupdate = function () { if (scrub && a.duration) scrub.value = Math.round(100 * a.currentTime / a.duration); };
      var p = a.play();
      if (p && p.then) {
        p.then(function () { if (done) return; done = true; mp3 = a; usingMp3 = true; state = "playing"; ui(); }).catch(fail);
      } else { done = true; mp3 = a; usingMp3 = true; state = "playing"; ui(); }
    }
    function play() {
      if (usingMp3 && mp3) { mp3.playbackRate = rate; mp3.play(); state = "playing"; ui(); return; }
      var url = curPlayId ? audioUrlFor(curPlayId) : "";
      if (url && state === "idle") {
        tryStudio(url, function () { playSynth(); });
        return;
      }
      playSynth();
    }
    function playSynth() {
      if (!synth) { toast("This browser has no voice. Try Safari or Chrome."); return; }
      if (state === "paused" && synth.paused) { synth.resume(); state = "playing"; ui(); return; }
      synth.cancel(); // iOS unlock inside tap
      speakFrom(state === "paused" ? idx : 0);
    }
    function pause() { if (usingMp3 && mp3) mp3.pause(); else if (synth) synth.pause(); state = "paused"; ui(); }
    function stop() { if (synth) synth.cancel(); if (mp3) { mp3.pause(); try { mp3.currentTime = 0; } catch (e) {} } usingMp3 = false; mp3 = null; state = "idle"; idx = 0; ui(); }
    function mount(root, p, playId) {
      stop(); el = root; parts = p; curPlayId = playId || ""; label = root.querySelector(".acue"); playBtn = root.querySelector(".aplay"); scrub = root.querySelector(".ascrub");
      playBtn.onclick = function () { state === "playing" ? pause() : play(); };
      root.querySelector(".astop").onclick = function () { stop(); play(); };
      var sp = root.querySelector(".aspeed");
      sp.onclick = function () { rate = rate === 1 ? 1.25 : 1; sp.textContent = rate + "x"; if (usingMp3 && mp3) mp3.playbackRate = rate; else if (state === "playing") { synth.cancel(); speakFrom(idx); } };
      sp.textContent = rate + "x";
      if (scrub) scrub.oninput = function () { if (mp3 && mp3.duration) mp3.currentTime = mp3.duration * (+scrub.value / 100); };
      var sel = root.querySelector(".avoice");
      if (sel) { sel.value = getVoiceId(); sel.onchange = function () { setVoiceId(sel.value); stop(); toast("Voice: " + voiceLabel(sel.value)); }; }
      state = "idle"; ui();
    }
    function speakOnce(text) {
      stop();
      if (CFG.apiBase) {
        fetch(CFG.apiBase + "/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text, voice: getVoiceId() }) })
          .then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { var u = URL.createObjectURL(b); var a = new window.Audio(u); a.playbackRate = rate; a.play(); mp3 = a; usingMp3 = true; })
          .catch(function () { fallbackOnce(text); });
        return;
      }
      fallbackOnce(text);
    }
    function fallbackOnce(text) {
      if (!synth) { toast("Voice not available in this browser."); return; }
      synth.cancel(); var u = new SpeechSynthesisUtterance(text); voice = voice || pickVoice(); if (voice) u.voice = voice; u.rate = rate; synth.speak(u);
    }
    return { mount: mount, stop: function () { if (synth) synth.cancel(); if (mp3) { mp3.pause(); mp3 = null; } usingMp3 = false; state = "idle"; }, speakOnce: speakOnce };
  })();
  function voiceSelectHTML(id) {
    var curV = getVoiceId();
    return '<select class="avoice" id="' + (id || "avoice") + '" aria-label="Choose studio voice">' +
      voiceList().map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === curV ? " selected" : "") + '>' + esc(v.label) + '</option>'; }).join("") + '</select>';
  }
  function listenBar() {
    return '<div class="listen" id="listen"><div class="lrow"><button class="aplay" type="button" aria-label="Play">&#9654;</button>' +
      '<div class="ameta"><b>Listen on the Way In (60s)</b><span class="acue">Tap play. About 60 seconds.</span></div>' +
      '<button class="astop" type="button" aria-label="Restart">&#8634;</button><button class="aspeed" type="button" aria-label="Speed">1x</button></div>' +
      '<div class="lrow2"><label class="vlbl">Voice</label>' + voiceSelectHTML("avoice") + '<input class="ascrub" type="range" min="0" max="100" value="0" aria-label="Audio position" hidden></div></div>';
  }
  function audioUrlFor(playId) { return CFG.audioBase ? CFG.audioBase + getVoiceId() + "/" + playId + ".mp3" : ""; }


  /* ---------- Today ---------- */
  function renderToday() {
    var e = cur.entry, h = "";
    if (cur.preview === "before") h += '<div class="banner"><b>Preview.</b> Training starts Friday, January 1, 2027. You are looking at Day 1 now.</div>';
    if (cur.preview === "after") h += '<div class="banner">The 2027 year is done. Here is Day 313. Browse any day in the Money Ladder.</div>';
    h += dateBar(e);
    if (e.type === "rest") {
      var nx = D.calendar.slice(D.calendar.indexOf(e)).filter(function (c) { return c.type === "active"; })[0];
      h += '<div class="card rest"><div class="big">&#9728;</div><h1>Sunday Rest Day</h1><p>No training today. Family first. No lesson, no email.</p>' +
        '<p class="muted">' + esc(fmtDate(e.date)) + '</p>' + (nx ? '<button class="btn gold big" id="goNext" type="button">See Monday\'s lesson (Day ' + nx.day + ')</button>' : "") + '</div>';
      app.innerHTML = h; bindDateBar(); if (nx) on("goNext", function () { openDay(nx.day); }); return;
    }
    var s = byDay[e.day], S = st(), done = S.completed[s.day];
    h += listenBar();
    h += '<div class="steplbl">Step ' + (step + 1) + ' of 5: ' + STEPS[step] + (done ? ' &nbsp;<span class="done-pill">&#10003; Done</span>' : "") + '</div>';
    h += '<div class="dots">' + STEPS.map(function (x, i) { return '<span class="dot ' + (i === step ? "on" : i < step ? "done" : "") + '"></span>'; }).join("") + '</div>';
    h += '<section class="card lesson" id="lesson">' + stepHTML(s, S) + '</section>';
    h += '<div class="nav2">' + (step > 0 ? '<button class="btn" id="back" type="button">Back</button>' : "") + (step < 4 ? '<button class="btn gold" id="next" type="button">Next</button>' : "") + '</div>';
    app.innerHTML = h; bindDateBar(); bindStep(s);
    Audio_.mount($("listen"), briefing(s), s.playId);
    on("back", function () { step--; render(); }); on("next", function () { step++; render(); });
    swipe($("lesson"));
  }
  function usedBtn() { return '<button class="btn used big" id="usedBtn" type="button">&#10003; I Used This Today</button>'; }
  function deepHTML(s, S) {
    var dq = S.deep[s.day] || { answers: [] }, right = 0;
    var qs = s.deep_quiz.map(function (q, qi) {
      var a = dq.answers[qi], ans = a !== undefined && a !== null; if (ans && a === q.answer) right++;
      return '<div class="q"><p>Bonus ' + (qi + 1) + '. ' + esc(q.q) + '</p>' + q.options.map(function (o, oi) {
        var cls = ans ? (oi === q.answer ? " ok" : oi === a ? " no" : "") : "";
        return '<button class="opt dopt' + cls + '" data-q="' + qi + '" data-o="' + oi + '" type="button"' + (ans ? " disabled" : "") + '>' + esc(o) + '</button>';
      }).join("") + (ans ? '<div class="ex">' + (a === q.answer ? "&#10003; Right. " : "&#10007; Not quite. ") + esc(q.explain) + '</div>' : "") + '</div>';
    }).join("");
    var mastered = right === s.deep_quiz.length;
    return '<div class="deep" id="deep"><div class="dk">Sales Psychology &middot; ' + esc(s.psyName) + '</div><p class="psy">' + esc(s.psychology) + '</p>' +
      s.deep_dive.map(function (b) { return '<h4>' + esc(b.h) + '</h4><p>' + esc(b.t) + '</p>'; }).join("") +
      '<h3>Bonus Quiz</h3>' + qs + '<div class="score">' + (mastered ? "&#9733; Deep Dive Mastery: +20 points (2x)" : "Bonus score: " + right + " / " + s.deep_quiz.length) + '</div>' + usedBtn() + '</div>';
  }
  function stepHTML(s, S) {
    var tb = '<span class="badge t t' + s.tier + '">Tier ' + s.tier + '</span><span class="badge">' + esc(s.sub) + '</span>';
    if (step === 0) {
      return '<div class="kicker">' + tb + '</div><div class="rank">#' + s.rank + ' <small>of 313 on the Money Ladder</small></div>' +
        '<div class="money">' + esc(s.money) + '</div><div class="mnote">Estimated job value at stake. For ranking, not a promise.</div>' +
        '<h1>' + esc(s.title) + '</h1><div class="muted">Day ' + s.day + ' of 313 &middot; ' + esc(fmtDate(s.date)) + (s.holiday ? ' &middot; ' + esc(s.holiday) + ': if the shop is closed, do this on your next workday.' : "") + '</div>' +
        '<h3>Today\'s one scenario</h3><div class="scen">' + esc(s.scenario) + '</div>' +
        '<div class="muted">Part ' + s.playStep + ' of ' + s.playSteps + ' on this play. Same skill, new car, so it turns into muscle memory.</div>';
    }
    if (step === 1) {
      return '<div class="principle"><span>Sales Principle</span><b>' + esc(s.principle) + '</b></div>' +
        '<h2>The Master-Class Play</h2><h3>Your opener today</h3><div class="scen opener">' + esc(s.opener) + '</div>' +
        '<h3>Master-class talk track</h3><ul class="say">' + s.script.map(function (l) { return "<li>" + esc(l) + "</li>"; }).join("") + '</ul>' +
        '<div class="gob"><span>Go One Better</span><p>' + esc(s.go_one_better) + '</p></div>' +
        '<h3>Why it works</h3><p class="why">' + esc(s.why) + '</p>' +
        '<button class="btn deepbtn big" id="deepBtn" type="button">' + (deepOpen ? "Hide Deep Dive" : "Go Deeper: Sales Psychology + Bonus Quiz") + '</button>' +
        (deepOpen ? deepHTML(s, S) : "");
    }
    if (step === 2) {
      return '<div class="principle sm"><span>Sales Principle</span><b>' + esc(s.principle) + '</b></div><h2>Average vs. Master Closer</h2><div class="vs">' +
        '<div class="bad"><h4>Average writer</h4><p>"' + esc(s.avg.say) + '"</p><p class="res">' + esc(s.avg.result) + '</p></div>' +
        '<div class="good"><h4>Master closer</h4><p>"' + esc(s.best.say) + '"</p><p class="res">' + esc(s.best.result) + '</p></div>' +
        '<div class="good gob2"><h4>Go one better</h4><p>' + esc(s.go_one_better) + '</p></div></div>';
    }
    if (step === 3) {
      var saved = S.quiz[s.day] || { answers: [] }, right = 0;
      var qs = s.quiz.map(function (q, qi) {
        var a = saved.answers[qi], answered = a !== undefined && a !== null; if (answered && a === q.answer) right++;
        return '<div class="q"><p>' + (qi + 1) + '. ' + esc(q.q) + '</p>' + q.options.map(function (o, oi) {
          var cls = answered ? (oi === q.answer ? " ok" : oi === a ? " no" : "") : "";
          return '<button class="opt qopt' + cls + '" data-q="' + qi + '" data-o="' + oi + '" type="button"' + (answered ? " disabled" : "") + '>' + esc(o) + '</button>';
        }).join("") + (answered ? '<div class="ex">' + (a === q.answer ? "&#10003; Right. " : "&#10007; Not quite. ") + esc(q.explain) + '</div>' : "") + '</div>';
      }).join("");
      var n = saved.answers.filter(function (x) { return x !== undefined && x !== null; }).length;
      return '<h2>Quick Quiz</h2>' + qs + '<div class="score" id="score">Score: ' + right + ' / ' + s.quiz.length + (n < s.quiz.length ? " (tap an answer)" : "") + '</div>';
    }
    var done = S.completed[s.day];
    return '<div class="kicker">' + tb + '</div><h2>All-Day Floor Rep</h2><p class="muted">The one thing you practice all day on the floor:</p>' +
      '<div class="floor">' + esc(s.floor) + '</div>' + usedBtn() +
      (s.weekend ? '<div class="weekend"><b>Saturday 5-minute family practice:</b> ' + esc(s.weekend) + ' <span class="muted">(Your choice. Family first.)</span></div>' : "") +
      '<h3>Notes for today</h3><textarea id="notes" placeholder="What happened when you tried it? Situation only, no customer names.">' + esc(S.notes[s.day] || "") + '</textarea>' +
      (done ? '<p><span class="done-pill">&#10003; Completed. Quiz ' + done.score + ' / ' + done.total + '</span></p><button class="btn big" id="undo" type="button">Mark not done</button>'
        : '<button class="btn green big" id="complete" type="button">Complete Today</button>');
  }
  function bindStep(s) {
    document.querySelectorAll(".qopt").forEach(function (b) {
      b.onclick = function () {
        var S = st(), qa = S.quiz[s.day] || { answers: [] }; qa.answers[+b.dataset.q] = +b.dataset.o;
        qa.score = s.quiz.reduce(function (n, q, i) { return n + (qa.answers[i] === q.answer ? 1 : 0); }, 0);
        S.quiz[s.day] = qa; save(S); render();
      };
    });
    document.querySelectorAll(".dopt").forEach(function (b) {
      b.onclick = function () {
        var S = st(), qa = S.deep[s.day] || { answers: [] }; qa.answers[+b.dataset.q] = +b.dataset.o;
        qa.score = s.deep_quiz.reduce(function (n, q, i) { return n + (qa.answers[i] === q.answer ? 1 : 0); }, 0);
        qa.mastered = qa.score === s.deep_quiz.length; S.deep[s.day] = qa; save(S);
        var y = window.scrollY; render(); window.scrollTo(0, y);
        if (qa.mastered) toast("Deep Dive Mastery! +20 points");
      };
    });
    on("deepBtn", function () { deepOpen = !deepOpen; render(); if (deepOpen) { var d = $("deep"); if (d) d.scrollIntoView({ block: "start" }); } });
    on("usedBtn", function () { openWin(s); });
    if (step === 4) {
      var ta = $("notes"); ta.oninput = function () { var S = st(); S.notes[s.day] = ta.value; save(S); };
      on("complete", function () {
        var S = st(), qa = S.quiz[s.day] || { answers: [], score: 0 };
        S.completed[s.day] = { at: new Date().toISOString(), score: qa.score || 0, total: s.quiz.length };
        save(S); toast("Day " + s.day + " complete. Keep the streak going!"); render();
      });
      on("undo", function () { var S = st(); delete S.completed[s.day]; save(S); render(); });
    }
  }
  function swipe(el) {
    var x0 = null;
    el.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    el.addEventListener("touchend", function (e) {
      if (x0 === null) return; var dx = e.changedTouches[0].clientX - x0; x0 = null;
      if (Math.abs(dx) < 60 || e.target.closest("textarea,.opt,.deep")) return;
      if (dx < 0 && step < 4) { step++; render(); } else if (dx > 0 && step > 0) { step--; render(); }
    });
  }

  /* ---------- I Used This Today: 3-tap win logger + anonymous telemetry ---------- */
  var OUTCOMES = [["booked", "Booked the Job"], ["next_step", "Locked Next Step"], ["working", "Got Pushback / Still Working"]];
  var BUCKETS = [["under_1k", "Under $1,000"], ["1k_3k", "$1,000 to $3,000"], ["3k_7500", "$3,000 to $7,500"], ["7500_plus", "$7,500+"]];
  var winSel = {};
  function openWin(s) {
    winSel = { s: s }; var w = $("winModal");
    w.querySelector(".wtitle").textContent = "I Used This Today: " + brand(s.title);
    w.querySelector("#wOut").innerHTML = OUTCOMES.map(function (o) { return '<button class="wopt" data-k="out" data-v="' + o[0] + '" type="button">' + o[1] + '</button>'; }).join("");
    w.querySelector("#wBuck").innerHTML = BUCKETS.map(function (o) { return '<button class="wopt" data-k="bucket" data-v="' + o[0] + '" type="button">' + esc(o[1]) + '</button>'; }).join("");
    w.querySelectorAll(".wopt").forEach(function (b) {
      b.onclick = function () { winSel[b.dataset.k] = b.dataset.v; w.querySelectorAll('.wopt[data-k="' + b.dataset.k + '"]').forEach(function (x) { x.classList.toggle("on", x === b); }); $("wLog").disabled = !(winSel.out && winSel.bucket); };
    });
    $("wLog").disabled = true; w.hidden = false;
  }
  function telemetryEvent(win) {
    // Strictly anonymous: no name, email, shop, customer or free text ever leaves the phone.
    return { package_id: CFG.packageId || "collision-closer-2027", play_id: win.playId, tier: win.tier, outcome: win.outcome, dollar_bucket: win.bucket, date_bucket: win.at.slice(0, 7) };
  }
  function flushTelemetry() {
    if (!CFG.telemetryUrl || !navigator.onLine) return;
    var S = st(); if (!S.tq.length) return;
    var batch = S.tq.slice();
    fetch(CFG.telemetryUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ events: batch }) })
      .then(function (r) { if (r.ok) { var S2 = st(); S2.tq = S2.tq.slice(batch.length); save(S2); } }).catch(function () {});
  }
  function logWin() {
    var s = winSel.s, S = st();
    var win = { day: s.day, playId: s.playId, tier: s.tier, outcome: winSel.out, bucket: winSel.bucket, at: new Date().toISOString() };
    S.wins.push(win); S.tq.push(telemetryEvent(win)); save(S);
    $("winModal").hidden = true; toast("Win logged. +" + (win.outcome === "booked" ? 25 : 15) + " points"); flushTelemetry();
    if (view === "progress") render();
  }

  /* ---------- Points, ranks, employer proof ---------- */
  var RANKS = [["Starter", 0], ["Bronze Writer", 150], ["Silver Closer", 600], ["Gold Master Closer", 1500], ["Platinum Floor Ace", 3000], ["Hall of Fame Closer", 5000]];
  function stats(S) {
    var lessons = Object.keys(S.completed).length, qRight = 0, qTot = 0, deepPassed = 0, deepTried = 0;
    Object.keys(S.quiz).forEach(function (d) { var q = S.quiz[d], sc = byDay[d]; if (!sc) return; qRight += q.score || 0; qTot += sc.quiz.length; });
    Object.keys(S.deep).forEach(function (d) { deepTried++; if (S.deep[d].mastered) deepPassed++; });
    var wins = S.wins.length, booked = S.wins.filter(function (w) { return w.outcome === "booked"; }).length, adv = S.wins.filter(function (w) { return w.outcome !== "working"; }).length;
    var pts = lessons * 10 + qRight * 2 + deepPassed * 20 + wins * 15 + booked * 10;
    var r = 0; for (var i = 0; i < RANKS.length; i++) if (pts >= RANKS[i][1]) r = i;
    return { lessons: lessons, qRight: qRight, qTot: qTot, acc: qTot ? Math.round(100 * qRight / qTot) : 0, deepPassed: deepPassed, deepTried: deepTried, wins: wins, booked: booked, adv: adv,
      rate: wins ? Math.round(100 * adv / wins) : 0, pts: pts, rank: RANKS[r][0], next: RANKS[r + 1] || null };
  }
  function hashCode(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36).toUpperCase(); }
  function proofCard() {
    var S = st(), x = stats(S), ts = new Date().toISOString();
    var code = "CC-" + hashCode([x.lessons, x.deepPassed, x.wins, x.adv, x.pts, ts].join("|")).slice(0, 6) + "-" + ts.slice(2, 10).replace(/-/g, "");
    var c = $("proofModal"); c.querySelector(".pbody").innerHTML =
      '<div class="eyebrow">' + esc(M.shopName || "") + ' &middot; Employer Proof Card</div><h2>The Collision Closer 2027</h2>' +
      '<div class="prow"><span>Current Closer Rank</span><b>' + x.rank + '</b></div>' +
      '<div class="prow"><span>Quick Lessons Completed</span><b>' + x.lessons + ' / 313</b></div>' +
      '<div class="prow"><span>Quiz Accuracy</span><b>' + x.acc + '%</b></div>' +
      '<div class="prow"><span>Deep Dives &amp; Psychology Quizzes Passed</span><b>' + x.deepPassed + '</b></div>' +
      '<div class="prow"><span>"I Used It" Floor Wins</span><b>' + x.wins + '</b></div>' +
      '<div class="prow"><span>Booked or Advanced</span><b>' + x.rate + '%</b></div>' +
      '<div class="prow"><span>Closer Points</span><b>' + x.pts + '</b></div>' +
      '<div class="vcode">Verification code <b id="vcode">' + code + '</b><span>' + esc(new Date(ts).toLocaleString("en-US", { timeZone: "America/New_York" })) + ' ET' + (CFG.apiBase ? "" : " &middot; local card, server check goes live when the backend is set up") + '</span></div>';
    c.hidden = false;
    if (CFG.apiBase) fetch(CFG.apiBase + "/api/employer-report", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ package_id: CFG.packageId, lessons: x.lessons, quiz_accuracy: x.acc, deep_dives: x.deepPassed, wins: x.wins, success_rate: x.rate, points: x.pts, rank: x.rank }) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j.code) $("vcode").textContent = j.code; }).catch(function () {});
  }
  function localProof(S) {
    var by = {}; S.wins.forEach(function (w) { var p = by[w.playId] = by[w.playId] || { n: 0, adv: 0 }; p.n++; if (w.outcome !== "working") p.adv++; });
    return Object.keys(by).map(function (k) { return { play: k, n: by[k].n, rate: Math.round(100 * by[k].adv / by[k].n) }; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
  }


  /* ---------- Search Tab ---------- */
  var SCHIPS = ["I'll call you", "3 estimates", "Insurance shop", "Deductible", "Too expensive", "Adjuster cut", "Upsell", "Workfile"];
  var SYNS = {
    "i'll call you": ["call you", "let me know", "thinking", "bamfam", "next step", "follow-up"],
    "3 estimates": ["three estimates", "compare", "shopping", "other shop"],
    "insurance shop": ["steering", "their shop", "right to choose", "drp", "insurer"],
    "deductible": ["waive", "out of pocket", "copay", "check"],
    "too expensive": ["too much", "cheaper", "price", "cost", "budget"],
    "adjuster cut": ["p-page", "supplement", "blend", "scan", "calibration", "r&i", "teardown"],
    "upsell": ["add-on", "walk-around", "while it's apart", "bundle", "scuff", "headlight"],
    "workfile": ["ccc", "vin", "walk-in", "phone lead", "photo"]
  };
  function renderSearch() {
    var S = st(), doneN = Object.keys(S.completed).length;
    var h = '<div class="card"><h2>Search Lessons</h2><p class="muted">Type the sales problem, what the customer said, or the objection.</p>' +
      '<input class="search" id="sq" placeholder="Type: I\'ll call you, 3 estimates, blend, deductible..." value="' + esc(sQ) + '">' +
      '<div class="seg" role="tablist"><button class="' + (!sOld ? "on" : "") + '" id="sAll" type="button">All 313 Lessons</button>' +
      '<button class="' + (sOld ? "on" : "") + '" id="sDone" type="button">Old / Completed (' + doneN + ')</button></div>' +
      '<div class="chips">' + SCHIPS.map(function (c) { return '<button class="qchip' + (sQ.toLowerCase() === c.toLowerCase() ? " on" : "") + '" data-q="' + esc(c) + '" type="button">' + esc(c) + '</button>'; }).join("") + '</div></div>' +
      '<div id="sRes"></div>';
    app.innerHTML = h;
    var inp = $("sq"); inp.oninput = function () { sQ = inp.value; drawSearch(); };
    on("sAll", function () { sOld = false; renderSearch(); });
    on("sDone", function () { sOld = true; renderSearch(); });
    document.querySelectorAll(".qchip").forEach(function (b) { b.onclick = function () { sQ = b.dataset.q; renderSearch(); }; });
    drawSearch();
  }
  function drawSearch() {
    var S = st(), q = sQ.trim().toLowerCase(), terms = [q];
    if (SYNS[q]) terms = terms.concat(SYNS[q]);
    else q.split(/\s+/).filter(function (w) { return w.length > 2; }).forEach(function (w) { terms.push(w); });
    var out = "";
    // Include saved Voice Capture plays at the top when they match
    var saved = (S.saved || []).filter(function (p) {
      if (!q) return true;
      var hay = (p.title + " " + p.principle + " " + p.talk + " " + p.gob + " " + p.raw).toLowerCase();
      return terms.some(function (t) { return t && hay.indexOf(t) >= 0; });
    });
    if (saved.length) {
      out += '<div class="tierhead">My Saved Plays (' + saved.length + ')</div>' + saved.map(function (p, i) {
        return '<div class="card scard"><div class="kicker"><span class="badge t t1">Saved Play</span><span class="badge">' + esc(p.principle) + '</span></div>' +
          '<b>' + esc(p.title) + '</b><p class="snip">"' + esc(p.talk.slice(0, 150)) + (p.talk.length > 150 ? "..." : "") + '"</p>' +
          '<button class="lnk" data-go-help="1" type="button">Open in Help &rarr;</button></div>';
      }).join("");
    }
    var hits = [];
    D.scenarios.forEach(function (s) {
      if (sOld && !S.completed[s.day]) return;
      var hay = (s.title + " " + s.sub + " " + s.scenario + " " + s.principle + " " + s.script.join(" ") + " " + s.go_one_better + " " + s.avg.say + " " + s.best.say + " " + s.floor + " " + s.psychology).toLowerCase();
      if (!q) { hits.push({ s: s, score: 1 }); return; }
      var sc = 0;
      if (hay.indexOf(q) >= 0) sc += 10;
      terms.forEach(function (t) { if (t && hay.indexOf(t) >= 0) sc += 2; });
      if (sc > 0) hits.push({ s: s, score: sc });
    });
    hits.sort(function (a, b) { return b.score - a.score || a.s.rank - b.s.rank; });
    var shown = hits.slice(0, 40);
    out += '<div class="tierhead">' + (q ? hits.length + ' matches for "' + esc(sQ.trim()) + '"' : (sOld ? "Completed Lessons" : "Top Ranked Lessons")) + '</div>';
    if (!shown.length) out += '<div class="card"><p class="muted">' + (sOld ? "No completed lessons match yet. Switch to All 313 Lessons or complete today's lesson." : "No lesson matched that phrase. Try a quick-tap chip above.") + '</p></div>';
    else out += shown.map(function (x) {
      var s = x.s, done = S.completed[s.day], sn = s.script.join(" ");
      return '<button class="scard tap" data-day="' + s.day + '" type="button">' +
        '<div class="srow"><span class="n">#' + s.rank + '</span><span class="badge">' + esc(s.principle) + '</span>' + (done ? '<span class="ck">&#10003;</span>' : "") + '</div>' +
        '<b>' + esc(s.title) + '</b><span class="smoney">' + esc(s.money) + ' &middot; Day ' + s.day + '</span>' +
        '<p class="snip">"' + esc(sn.slice(0, 145)) + (sn.length > 145 ? "..." : "") + '"</p></button>';
    }).join("");
    $("sRes").innerHTML = out;
    document.querySelectorAll(".scard.tap").forEach(function (b) { b.onclick = function () { openDay(+b.dataset.day, 1); }; });
    document.querySelectorAll("[data-go-help]").forEach(function (b) { b.onclick = function () { go("help"); }; });
  }

  /* ---------- Objections Glossary Tab ---------- */
  function renderGlossary() {
    var list = D.glossary || [];
    var h = '<div class="card"><h2>Objections Glossary</h2><p class="muted">' + list.length + ' real auto body sales objections. Tap any card for what they really mean, the principle, the word-for-word counter, and Go One Better.</p>' +
      '<input class="search" id="gq" placeholder="Filter: deductible, 3 estimates, blend, aftermarket..." value="' + esc(gQ) + '">' +
      '<div class="seg">' + ["All", "Customer", "Adjuster"].map(function (w) { return '<button class="' + (gWho === w ? "on" : "") + '" data-w="' + w + '" type="button">' + w + '</button>'; }).join("") + '</div></div><div id="gList"></div>';
    app.innerHTML = h;
    var inp = $("gq"); inp.oninput = function () { gQ = inp.value; drawGlossary(); };
    document.querySelectorAll("[data-w]").forEach(function (b) { b.onclick = function () { gWho = b.dataset.w; renderGlossary(); }; });
    drawGlossary();
  }
  function drawGlossary() {
    var q = gQ.trim().toLowerCase(), list = (D.glossary || []).filter(function (g) {
      if (gWho !== "All" && g.who !== gWho) return false;
      if (!q) return true;
      return (g.obj + " " + g.mean + " " + g.principle + " " + g.counter + " " + g.gob + " " + (g.tags || "")).toLowerCase().indexOf(q) >= 0;
    });
    $("gList").innerHTML = list.length ? list.map(function (g, i) {
      var open = gOpen === i;
      return '<div class="card gcard' + (open ? " open" : "") + '">' +
        '<button class="ghead" data-gi="' + i + '" type="button"><span class="badge ' + (g.who === "Adjuster" ? "t t3" : "t t1") + '">' + esc(g.who) + '</span>' +
        '<b>"' + esc(g.obj) + '"</b><span class="chev">' + (open ? "&#9652;" : "&#9662;") + '</span></button>' +
        (open ? '<div class="gbody"><div class="gsec"><span>What they really mean</span><p>' + esc(g.mean) + '</p></div>' +
          '<div class="principle sm"><span>Sales Principle</span><b>' + esc(g.principle) + '</b></div>' +
          '<div class="gsec"><span>Word-for-Word Counter</span><blockquote class="qscript">"' + esc(g.counter) + '"</blockquote></div>' +
          '<div class="gob"><span>Go One Better</span><p>' + esc(g.gob) + '</p></div>' +
          '<button class="btn gold big gday" data-day="' + g.day + '" type="button">Open Day ' + g.day + ' Full Lesson</button></div>' : "") + '</div>';
    }).join("") : '<div class="card"><p class="muted">No objection matched that filter.</p></div>';
    document.querySelectorAll(".ghead").forEach(function (b) { b.onclick = function () { var idx = +b.dataset.gi; gOpen = gOpen === idx ? -1 : idx; drawGlossary(); }; });
    document.querySelectorAll(".gday").forEach(function (b) { b.onclick = function () { openDay(+b.dataset.day, 1); }; });
  }

  /* ---------- Quick Help Scripts Tab ---------- */
  function renderHelp() {
    var list = D.help || [], S = st(), saved = S.saved || [];
    var h = '<div class="card vcta"><div class="eyebrow">Voice Capture &middot; Live Coach</div><h2>Voice Capture: Tighten My Pitch</h2>' +
      '<p class="muted">Speak raw thoughts after a customer talk or on the drive home. Turn them into a tightened word-for-word closer play.</p>' +
      '<button class="btn gold big" id="openVoice" type="button">&#127908; Open Voice Capture</button></div>';
    h += '<div class="card"><h2>5-Second Counter Scripts</h2><p class="muted">Tap the live moment you are in right now.</p></div><div id="hList"></div>';
    if (saved.length) {
      h += '<div class="tierhead">My Saved Plays (' + saved.length + ')</div>' + saved.map(function (p, i) {
        return '<div class="card hcard open"><div class="kicker"><span class="badge t t1">Saved</span><span class="badge">' + esc(p.principle) + '</span></div>' +
          '<b>' + esc(p.title) + '</b><blockquote class="qscript">"' + esc(p.talk) + '"</blockquote>' +
          '<div class="gob"><span>Go One Better</span><p>' + esc(p.gob) + '</p></div>' +
          '<div class="row"><button class="btn splay" data-si="' + i + '" type="button">&#9654; Listen</button>' +
          '<button class="btn ghost sdel" data-si="' + i + '" type="button">Remove</button></div></div>';
      }).join("");
    }
    app.innerHTML = h;
    on("openVoice", function () { go("voice"); });
    drawHelp(list);
    document.querySelectorAll(".splay").forEach(function (b) { b.onclick = function () { var p = st().saved[+b.dataset.si]; if (p) Audio_.speakOnce(p.title + ". " + p.talk + " Go one better: " + p.gob); }; });
    document.querySelectorAll(".sdel").forEach(function (b) { b.onclick = function () { var S2 = st(); S2.saved.splice(+b.dataset.si, 1); save(S2); toast("Removed"); renderHelp(); }; });
  }
  function drawHelp(list) {
    $("hList").innerHTML = list.map(function (x, i) {
      var open = hOpen === i;
      return '<div class="card hcard' + (open ? " open" : "") + '">' +
        '<button class="ghead" data-hi="' + i + '" type="button"><b>' + esc(x.moment) + '</b><span class="chev">' + (open ? "&#9652;" : "&#9662;") + '</span></button>' +
        (open ? '<div class="gbody"><blockquote class="qscript">"' + esc(x.script) + '"</blockquote>' +
          '<div class="gob"><span>Go One Better</span><p>' + esc(x.gob) + '</p></div>' +
          '<div class="row"><button class="btn hplay" data-hi="' + i + '" type="button">&#9654; Listen</button>' +
          '<button class="btn gold hday" data-day="' + x.day + '" type="button">Day ' + x.day + ' Lesson</button></div></div>' : "") + '</div>';
    }).join("");
    document.querySelectorAll("[data-hi].ghead").forEach(function (b) { b.onclick = function () { var idx = +b.dataset.hi; hOpen = hOpen === idx ? -1 : idx; drawHelp(list); }; });
    document.querySelectorAll(".hplay").forEach(function (b) { b.onclick = function () { var x = list[+b.dataset.hi]; if (x) Audio_.speakOnce(x.moment + ". " + brand(x.script) + " Go one better: " + brand(x.gob)); }; });
    document.querySelectorAll(".hday").forEach(function (b) { b.onclick = function () { openDay(+b.dataset.day, 1); }; });
  }

  /* ---------- Voice Capture + Tighten It Up ---------- */
  var Voice = (function () {
    var rec = null, listening = false;
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    function start(onText, onState) {
      if (!SR) { toast("Tap the box and use your phone keyboard mic, or type."); return; }
      if (listening && rec) { stop(); onState(false); return; }
      rec = new SR(); rec.continuous = true; rec.interimResults = true; rec.lang = "en-US";
      var base = $("vRaw").value;
      rec.onresult = function (e) {
        var fin = "", intr = "";
        for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) fin += e.results[i][0].transcript + " "; else intr += e.results[i][0].transcript; }
        onText((base ? base.trim() + " " : "") + (fin + intr).trim());
      };
      rec.onerror = function () { listening = false; onState(false); };
      rec.onend = function () { listening = false; onState(false); };
      listening = true; onState(true); rec.start();
    }
    function stop() { if (rec) { try { rec.stop(); } catch (e) {} rec = null; } listening = false; }
    return { start: start, stop: stop, supported: !!SR };
  })();
  var lastTight = null;
  function stripPII(t) {
    return t.replace(/\b\d{3}[-.\s]?\d{3}[-.\s]?\d{4}\b/g, "[phone]").replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]");
  }
  function localTighten(raw) {
    var clean = stripPII(raw).trim(), low = clean.toLowerCase();
    var weak = [];
    [["i'll call you", "weak exit (no time locked)"], ["let me know", "hands control back to a busy customer"],
     ["just checking in", "sounds like chasing with no new value"], ["think about it", "hides the real fear"],
     ["whenever", "no calendar commitment"], ["ballpark", "sets a trap anchor"], ["take your time", "lets the lead go cold"]].forEach(function (w) {
      if (low.indexOf(w[0]) >= 0) weak.push('"' + w[0] + '" (' + w[1] + ")");
    });
    // Match best glossary objection or play
    var bestG = null, gScore = 0;
    (D.glossary || []).forEach(function (g) {
      var hay = (g.obj + " " + (g.tags || "") + " " + g.principle).toLowerCase(), sc = 0;
      low.split(/\W+/).filter(function (w) { return w.length > 2; }).forEach(function (w) { if (hay.indexOf(w) >= 0) sc += 2; });
      if (sc > gScore) { gScore = sc; bestG = g; }
    });
    var bestS = D.scenarios[0], sScore = 0;
    D.scenarios.forEach(function (s) {
      var hay = (s.title + " " + s.sub + " " + s.principle + " " + s.scenario).toLowerCase(), sc = 0;
      low.split(/\W+/).filter(function (w) { return w.length > 2; }).forEach(function (w) { if (hay.indexOf(w) >= 0) sc += 1; });
      if (sc > sScore) { sScore = sc; bestS = s; }
    });
    if (bestG && gScore >= 4) {
      return {
        title: "Counter: " + bestG.obj,
        principle: bestG.principle,
        weak: weak,
        talk: brand(bestG.counter),
        gob: brand(bestG.gob),
        day: bestG.day,
        source: "Offline Closer Engine"
      };
    }
    return {
      title: brand(bestS.title),
      principle: bestS.principle,
      weak: weak,
      talk: bestS.script.map(brand).join(" "),
      gob: brand(bestS.go_one_better),
      day: bestS.day,
      source: "Offline Closer Engine"
    };
  }
  function renderVoice() {
    var h = '<div class="card"><h2>Voice Capture + Tighten It Up</h2>' +
      '<p class="muted">Speak raw thoughts after a customer talk or on the drive home. Turn them into a sharp word-for-word closer play.</p>' +
      '<div class="pnote">Privacy: Speak the situation, not customer names or phone numbers.</div>' +
      '<button class="btn gold big micbtn" id="micBtn" type="button">&#127908; Tap to Speak</button>' +
      '<textarea id="vRaw" class="vraw" placeholder="Example: Customer said I\'ll call you after getting 3 estimates and I said okay let me know...">' + esc(lastTight ? lastTight.raw : "") + '</textarea>' +
      '<div class="lrow2"><label class="vlbl">Playback Voice</label>' + voiceSelectHTML("vVoice") + '</div>' +
      '<button class="btn green big" id="tightBtn" type="button">Tighten It Up</button></div><div id="vOut"></div>';
    app.innerHTML = h;
    var vs = $("vVoice"); if (vs) vs.onchange = function () { setVoiceId(vs.value); toast("Voice: " + voiceLabel(vs.value)); };
    on("micBtn", function () {
      Voice.start(function (txt) { $("vRaw").value = txt; }, function (on_) {
        $("micBtn").textContent = on_ ? "Listening... Tap to Stop" : "Tap to Speak";
        $("micBtn").classList.toggle("live", on_);
      });
    });
    on("tightBtn", function () {
      var raw = $("vRaw").value.trim();
      if (!raw) { toast("Speak or type what happened first."); return; }
      var done = function (res) { res.raw = stripPII(raw); lastTight = res; drawTight(res); };
      if (CFG.apiBase) {
        fetch(CFG.apiBase + "/api/tighten", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: stripPII(raw) }) })
          .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(done).catch(function () { done(localTighten(raw)); });
      } else done(localTighten(raw));
    });
    if (lastTight) drawTight(lastTight);
  }
  function drawTight(res) {
    $("vOut").innerHTML = '<div class="card tight">' +
      '<div class="principle"><span>Real Situation &amp; Principle</span><b>' + esc(res.principle) + '</b></div>' +
      '<h3>' + esc(res.title) + '</h3>' +
      (res.weak && res.weak.length ? '<div class="wflag"><b>Weak habit caught:</b> ' + esc(res.weak.join("; ")) + '</div>' : "") +
      '<h3>Tightened Word-for-Word Talk Track</h3><blockquote class="qscript">"' + esc(res.talk) + '"</blockquote>' +
      '<div class="gob"><span>Go One Better</span><p>' + esc(res.gob) + '</p></div>' +
      '<div class="row"><button class="btn" id="tListen" type="button">&#9654; Listen</button>' +
      '<button class="btn gold" id="tSave" type="button">Save to My Playbook</button></div>' +
      (res.day ? '<button class="lnk" id="tDay" type="button">Open matching Day ' + res.day + ' lesson &rarr;</button>' : "") +
      '<div class="muted" style="margin-top:8px">Engine: ' + esc(res.source || "Offline Closer Engine") + '</div></div>';
    on("tListen", function () { Audio_.speakOnce(res.title + ". " + res.talk + " Go one better: " + res.gob); });
    on("tSave", function () {
      var S = st(); S.saved.unshift({ title: res.title, principle: res.principle, talk: res.talk, gob: res.gob, raw: res.raw, at: new Date().toISOString() });
      save(S); toast("Saved to My Playbook (Help + Search)");
    });
    if (res.day) on("tDay", function () { openDay(res.day, 1); });
  }

  /* ---------- Progress Tab (with 1-tap Progress | Money Ladder toggle + Rewards & Employer Proof) ---------- */
  function renderProgress() {
    var seg = '<div class="seg topseg" role="tablist"><button class="' + (progSeg === "progress" ? "on" : "") + '" id="segP" type="button">Progress</button>' +
      '<button class="' + (progSeg === "ladder" ? "on" : "") + '" id="segL" type="button">Money Ladder (313)</button></div>';
    if (progSeg === "ladder") {
      var h = seg + '<div class="card"><h2>The Money Ladder</h2><p class="muted">All 313 scenarios, ranked from most money to least. ' + esc(D.meta.moneyNote) + '</p>' +
        '<input class="search" id="lq" placeholder="Search: follow-up, P-page, deductible..." value="' + esc(ladderQ) + '">' +
        '<div class="filters">' + [0, 1, 2, 3, 4, 5, 6].map(function (t) { return '<button data-t="' + t + '" class="' + (t === ladderTier ? "on" : "") + '" type="button">' + (t ? "Tier " + t : "All") + '</button>'; }).join("") + '</div></div><div id="rungs"></div>';
      app.innerHTML = h;
      bindSeg();
      document.querySelectorAll(".filters button").forEach(function (b) { b.onclick = function () { ladderTier = +b.dataset.t; renderProgress(); }; });
      var lq = $("lq"); lq.oninput = function () { ladderQ = lq.value; drawRungs(); };
      drawRungs(); return;
    }
    var S = st(), x = stats(S), sk = streaks(S), pct = Math.round(1000 * x.lessons / 313) / 10;
    var lp = localProof(S);
    var h = seg + '<div class="card"><h2>2027 Progress</h2><div class="bar"><i style="width:' + pct + '%"></i></div>' +
      '<p><b>' + pct + '%</b> &middot; ' + x.lessons + ' / 313 days done</p><div class="stats">' +
      '<div class="stat"><b>' + sk.current + '</b><span>Current streak (Sundays skipped)</span></div>' +
      '<div class="stat"><b>' + sk.best + '</b><span>Best streak</span></div>' +
      '<div class="stat"><b>' + x.acc + '%</b><span>Quiz accuracy</span></div>' +
      '<div class="stat"><b>' + x.deepPassed + '</b><span>Deep Dives passed (2x)</span></div></div></div>';
    h += '<div class="card rewards"><div class="eyebrow">Rewards &amp; Employer Proof</div><h2>' + esc(x.rank) + '</h2>' +
      '<p class="muted"><b>' + x.pts + ' Closer Points</b>' + (x.next ? ' &middot; ' + (x.next[1] - x.pts) + ' pts to ' + esc(x.next[0]) : ' &middot; Top rank reached') + '</p>' +
      '<div class="stats"><div class="stat"><b>' + x.wins + '</b><span>"I Used It" Wins</span></div><div class="stat"><b>' + x.rate + '%</b><span>Booked or Advanced</span></div></div>' +
      '<div class="row" style="margin-top:12px"><button class="btn gold" id="showProof" type="button">Show Employer Proof Card</button>' +
      '<button class="btn used" id="logTodayWin" type="button">&#10003; I Used It</button></div>' +
      '<h3>Employer Reward Milestones</h3><ul class="rmlist">' + (CFG.rewards || []).map(function (r) {
        return '<li><b>' + esc(r.rank) + '</b><span>' + esc(r.reward) + '</span></li>';
      }).join("") + '</ul>' +
      '<h3>Anonymous Package Proof Stats</h3><p class="muted">Zero names, zero emails, zero shop data. Counts only play success rates.</p>' +
      (lp.length ? '<ul class="rmlist">' + lp.map(function (r) { return '<li><b>' + esc(r.play) + '</b><span>' + r.n + ' uses &middot; ' + r.rate + '% booked or advanced</span></li>'; }).join("") + '</ul>'
        : '<p class="muted">Tap "I Used This Today" after a real counter or phone rep to start your win stats.</p>') + '</div>';
    h += '<div class="card"><h2>Money Tiers</h2>' + D.tiers.map(function (t) {
      var tot = t.last - t.first + 1, d = 0; for (var i = t.first; i <= t.last; i++) if (S.completed[i]) d++;
      return '<div class="tierrow"><div class="lbl"><span><span class="badge t t' + t.n + '">T' + t.n + '</span> ' + esc(t.short) + '</span><span>' + d + ' / ' + tot + '</span></div><div class="bar"><i style="width:' + (100 * d / tot) + '%"></i></div></div>';
    }).join("") + '</div>';
    h += '<div class="card"><h2>Backup</h2><p class="muted">Progress lives on this phone. Save a backup file now and then.</p><div class="row">' +
      '<button class="btn" id="exp" type="button">Export backup</button><button class="btn" id="imp" type="button">Import backup</button></div>' +
      '<input type="file" id="impFile" accept="application/json,.json" hidden></div>';
    app.innerHTML = h;
    bindSeg();
    on("showProof", proofCard);
    on("logTodayWin", function () { var t = todayEntry().entry; openWin(byDay[t.day || 1]); });
    on("exp", exportBackup);
    on("imp", function () { $("impFile").click(); });
    $("impFile").onchange = importBackup;
  }
  function bindSeg() {
    on("segP", function () { progSeg = "progress"; view = "progress"; render(); });
    on("segL", function () { progSeg = "ladder"; view = "progress"; render(); });
  }
  function drawRungs() {
    var q = ladderQ.trim().toLowerCase(), out = "", last = 0;
    D.scenarios.forEach(function (s) {
      if (ladderTier && s.tier !== ladderTier) return;
      if (q && (s.title + " " + s.sub + " " + s.scenario + " " + s.principle).toLowerCase().indexOf(q) < 0) return;
      if (s.tier !== last) { var t = D.tiers[s.tier - 1]; out += '<div class="tierhead">Tier ' + t.n + ': ' + esc(t.name) + ' (Days ' + t.first + ' to ' + t.last + ')</div>'; last = s.tier; }
      out += rungHTML(s);
    });
    $("rungs").innerHTML = out || '<p class="muted">No match.</p>';
    bindRungs();
  }
  function rungHTML(s) {
    var done = st().completed[s.day];
    return '<button class="rung" data-day="' + s.day + '" type="button"><span class="n">#' + s.rank + '</span><span class="tt"><b>' + esc(s.title) + '</b><span>' +
      esc(s.money) + ' &middot; ' + s.date.slice(5) + ' ' + s.dow.slice(0, 3) + '</span></span><span class="ck">' + (done ? "&#10003;" : "") + '</span></button>';
  }
  function bindRungs() { document.querySelectorAll(".rung").forEach(function (b) { b.onclick = function () { openDay(+b.dataset.day); }; }); }

  function exportBackup() {
    var blob = new Blob([JSON.stringify({ app: "closer2027", exported: new Date().toISOString(), data: st() }, null, 1)], { type: "application/json" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "closer-2027-backup-" + localISO(new Date()) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); toast("Backup saved");
  }
  function importBackup(ev) {
    var f = ev.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try { var j = JSON.parse(r.result); var d = j.data || j; if (!d.completed) throw 0; save(d); toast("Backup restored"); render(); }
      catch (e) { toast("That file is not a Closer 2027 backup"); }
    };
    r.readAsText(f);
  }

  /* ---------- Modals, Header & Tabs ---------- */
  var modal = $("modal"), oneTap = $("oneTap");
  on("installBtn", function () { modal.hidden = false; });
  on("mClose", function () { modal.hidden = true; });
  modal.onclick = function (e) { if (e.target === modal) modal.hidden = true; };
  var wModal = $("winModal"); on("wClose", function () { wModal.hidden = true; }); on("wLog", logWin); wModal.onclick = function (e) { if (e.target === wModal) wModal.hidden = true; };
  var pModal = $("proofModal"); on("pClose", function () { pModal.hidden = true; }); pModal.onclick = function (e) { if (e.target === pModal) pModal.hidden = true; };

  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredPrompt = e; oneTap.hidden = false; });
  oneTap.onclick = function () { if (!deferredPrompt) return; deferredPrompt.prompt(); deferredPrompt.userChoice.then(function () { deferredPrompt = null; oneTap.hidden = true; modal.hidden = true; }); };
  if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) $("installBtn").hidden = true;

  document.querySelectorAll(".tab").forEach(function (b) {
    b.onclick = function () {
      view = b.dataset.view;
      if (view === "today") { cur = todayEntry(); step = 0; deepOpen = false; }
      if (view === "progress") progSeg = "progress";
      render();
    };
  });
  on("brandBtn", function () { view = "cover"; render(); });
  on("voiceHdrBtn", function () { go("voice"); });

  // Update header brand for evergreen mode if configured
  var bSpan = document.querySelector("#brandBtn span"); if (bSpan && M.shopName) bSpan.textContent = M.shopName;

  if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(function () {});
  window.addEventListener("online", flushTelemetry);

  fetch("data/scenarios-2027.json").then(function (r) { return r.json(); }).then(function (j) {
    D = j; D.scenarios.forEach(function (s) { byDay[s.day] = s; if (!byPlay[s.playId]) byPlay[s.playId] = s; });
    D.calendar.forEach(function (c) { byDate[c.date] = c; });
    route(); render();
  }).catch(function () { app.innerHTML = '<div class="card">Could not load lessons. Check your connection and reopen.</div>'; });
})();
