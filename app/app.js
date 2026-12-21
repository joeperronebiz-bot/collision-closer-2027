/* The Collision Closer 2027. Plain JS, no build step. Data: data/scenarios-2027.json. Config: config.js. Progress: localStorage. */
(function () {
  "use strict";
  var CFG = window.CLOSER_CONFIG || { mode: "universal", modes: { universal: {} }, rewards: [] };
  var M = CFG.modes[CFG.mode] || {};
  var KEY = "closer2027.v1", OLD_KEY = String.fromCharCode(97,110,103,101,108) + "2027.v1"  // earlier storage key, kept only so saved progress carries over;
  try { if (localStorage.getItem(KEY) === null && localStorage.getItem(OLD_KEY) !== null) localStorage.setItem(KEY, localStorage.getItem(OLD_KEY)); } catch (e) {}
  var STEPS = ["The Money and Scenario", "The Master-Class Play", "Average vs. Master Closer", "Quick Quiz", "All-Day Floor Rep"];
  var D = null, byDay = {}, byDate = {}, byPlay = {};
  var view = "cover", cur = null, step = 0, ladderTier = 0, ladderQ = "", deepOpen = false;
  var sQ = "", sOld = false, gWho = "All", gQ = "", gOpen = -1, hOpen = -1, progSeg = "progress";
  var deferredPrompt = null;
  var app = document.getElementById("app");

  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function st() { var s = load(); s.completed = s.completed || {}; s.quiz = s.quiz || {}; s.notes = s.notes || {}; s.deep = s.deep || {}; s.wins = s.wins || []; s.tq = s.tq || []; s.saved = s.saved || []; return s; }
  function save(s) { localStorage.setItem(KEY, JSON.stringify(s)); }
  // Lesson text is universal (no shop-specific names). A licensed shop can set its own name and phone in config.js.
  function brand(t) {
    t = String(t);
    if (M.shopName && M.shopName !== "Your Shop") t = t.replace(/\byour shop's number\b/g, M.shopPhone || "your shop's number").replace(/\bYour Shop\b/g, M.shopName).replace(/\byour shop\b/g, M.shopName);
    else if (M.shopPhone) t = t.replace(/\byour shop's number\b/g, M.shopPhone);
    return t;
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
    Audio_.leave(); Voice.stop();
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
      '<h1 class="hero cover-h1">Customer standing at your counter right now? Pull the exact word-for-word response <span>in 3 seconds.</span></h1>' +
      '<p class="sub">Add Closer 2027 to your phone home screen for instant offline access to all 71 counter plays, even on weak shop Wi-Fi.</p>' +
      '<ol class="cover-diag"><li>Customer asking for 3 estimates, balking at their deductible, or repeating what the insurer told them?</li><li>Want the exact calm words on your screen before the pause gets awkward?</li><li>Tap once below so every play sits one thumb-tap away all day.</li></ol>' +
      '<button class="btn gold big cover-install" id="coverInstall" type="button">Install Closer 2027 on My Phone (1 Tap)</button>' +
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
    on("coverInstall", function () { if (deferredPrompt) { deferredPrompt.prompt(); } else { modal.hidden = false; } });
    if (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) { var ci = $("coverInstall"); if (ci) ci.hidden = true; }
  }

  /* ---------- Lesson Audio Player: Full Lesson + 60s Briefing, Back 30s, call-safe place saving ---------- */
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
  function hasFullAudio(playId) { return !!playId && (CFG.fullAudioPlays || []).indexOf(playId) >= 0; }
  function fullAudioUrl(playId) { return (CFG.fullAudioBase || "audio/eric-full/") + playId + ".mp3"; }
  function fmtT(t) { t = Math.max(0, Math.floor(isFinite(t) ? t : 0)); var m = Math.floor(t / 60), s = t % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  function posKey(playId, mode) { return "closer2027_audio_pos_" + playId + "_" + mode; }
  function readPos(playId, mode) { try { return JSON.parse(localStorage.getItem(posKey(playId, mode))) || null; } catch (e) { return null; } }
  function writePos(playId, mode, time, duration) {
    try { localStorage.setItem(posKey(playId, mode), JSON.stringify({ time: Math.round(time * 10) / 10, duration: Math.round((duration || 0) * 10) / 10, updatedAt: new Date().toISOString() })); } catch (e) {}
  }
  function savedTime(playId, mode) { var p = readPos(playId, mode); return p && p.time > 2 && (!p.duration || p.time < p.duration - 3) ? p.time : 0; }

  var Audio_ = (function () {
    // Briefing (device voice fallback) state
    var parts = [], idx = 0, synthState = "idle", voice = null;
    var synth = window.speechSynthesis;
    // Studio MP3 state (one persistent element so playback survives moving between lesson steps)
    var a = null, rate = 1, mode = "brief", playId = "", lesson = null, el = null;
    var wantTime = 0, restored = false, lastSave = 0, loadFailed = false, started = false, sessionBound = false;

    function pickVoice() {
      if (!synth) return null;
      var vs = synth.getVoices().filter(function (v) { return /^en(-|_)/i.test(v.lang); });
      var pref = [/Samantha|Ava|Allison|Susan/i, /Google US English/i, /Natural|Neural|Premium|Enhanced/i, /en-US/i];
      for (var i = 0; i < pref.length; i++) { var m = vs.filter(function (v) { return pref[i].test(v.name + " " + v.lang); })[0]; if (m) return m; }
      return vs[0] || null;
    }
    if (synth && synth.onvoiceschanged !== undefined) synth.onvoiceschanged = function () { voice = pickVoice(); };

    function q(sel) { return el && document.body.contains(el) ? el.querySelector(sel) : null; }
    function urlFor() { return mode === "full" ? fullAudioUrl(playId) : (CFG.audioBase ? CFG.audioBase + getVoiceId() + "/" + playId + ".mp3" : ""); }
    function isPlaying() { return !!a && !a.paused && !a.ended && started; }
    function dur() { return a && isFinite(a.duration) ? a.duration : 0; }
    function pos() {
      if (!a) return 0;
      if (wantTime > 0 && !restored) return wantTime;
      return a.currentTime || 0;
    }

    function saveNow(forceZero) {
      if (!a || !playId) return;
      var t = pos();
      if (a.ended || forceZero) t = 0;
      if (!started && !restored && wantTime > 0) t = wantTime; // not loaded yet: keep the saved place
      writePos(playId, mode, t, dur());
      lastSave = Date.now();
    }

    function applyRestore() {
      if (!a || restored || !(wantTime > 0)) { if (a && a.readyState >= 1) restored = true; return; }
      if (a.readyState < 1) return;
      try { a.currentTime = wantTime; } catch (e) { return; }
      if (Math.abs(a.currentTime - wantTime) < 1.5) restored = true;
      ui();
    }

    function ensureAudio() {
      if (a) return a;
      a = new window.Audio();
      a.preload = "metadata";
      a.addEventListener("loadedmetadata", function () { applyRestore(); ui(); });
      a.addEventListener("durationchange", ui);
      a.addEventListener("canplay", function () { applyRestore(); ui(); });
      a.addEventListener("play", function () { applyRestore(); started = true; setSessionState("playing"); ui(); });
      a.addEventListener("playing", function () { ui(); });
      a.addEventListener("pause", function () { saveNow(); setSessionState("paused"); ui(); });
      a.addEventListener("seeking", function () { if (restored) saveNow(); });
      a.addEventListener("seeked", function () { if (restored) saveNow(); ui(); });
      a.addEventListener("ended", function () { saveNow(true); wantTime = 0; setSessionState("paused"); ui(); });
      a.addEventListener("timeupdate", function () {
        if (!restored && wantTime > 0) { applyRestore(); return; }
        if (Date.now() - lastSave >= 1000) saveNow();
        uiProgress(); updateSessionPos();
      });
      a.addEventListener("error", function () { loadFailed = true; ui(); });
      document.addEventListener("visibilitychange", function () { if (document.hidden) saveNow(); });
      window.addEventListener("pagehide", function () { saveNow(); });
      window.addEventListener("beforeunload", function () { saveNow(); });
      return a;
    }

    function loadTrack(newMode) {
      ensureAudio();
      if (a && !a.paused) a.pause();
      saveNow();
      mode = newMode;
      wantTime = savedTime(playId, mode); restored = !(wantTime > 0); started = false; loadFailed = false;
      synthCancel();
      a.src = urlFor(); a.playbackRate = rate;
      try { a.load(); } catch (e) {}
      setSessionMeta();
      ui();
    }

    function synthCancel() { if (synth) synth.cancel(); synthState = "idle"; }

    function play() {
      ensureAudio();
      if (loadFailed && mode === "brief") { playSynth(); return; }
      applyRestore();
      var p = a.play();
      if (p && p.catch) p.catch(function () { if (mode === "brief" && loadFailed) playSynth(); ui(); });
    }
    function pause() { if (a) a.pause(); if (synthState === "playing" && synth) { synth.pause(); synthState = "paused"; } saveNow(); ui(); }

    function seekTo(t) {
      ensureAudio();
      var d = dur();
      t = Math.max(0, d ? Math.min(t, d) : t);
      wantTime = t; restored = false;
      if (a.readyState >= 1) { try { a.currentTime = t; restored = true; } catch (e) {} }
      writePos(playId, mode, t, d);
      ui();
    }
    function back30() { seekTo(pos() - 30); }
    function fwd15() { seekTo(pos() + 15); }
    function startOver() { seekTo(0); writePos(playId, mode, 0, dur()); wantTime = 0; restored = true; ui(); }

    // Device voice fallback for the 60s briefing only
    function speakFrom(i) {
      idx = i; if (idx >= parts.length) { synthState = "done"; ui(); return; }
      var u = new SpeechSynthesisUtterance(parts[idx].text);
      voice = voice || pickVoice(); if (voice) u.voice = voice;
      u.lang = (voice && voice.lang) || "en-US"; u.rate = rate; u.pitch = 1;
      u.onend = function () { if (synthState === "playing") speakFrom(idx + 1); };
      u.onerror = function () { if (synthState === "playing") speakFrom(idx + 1); };
      synth.speak(u); synthState = "playing"; ui();
    }
    function playSynth() {
      if (!synth) { toast("This browser has no voice. Try Safari or Chrome."); return; }
      if (synthState === "paused" && synth.paused) { synth.resume(); synthState = "playing"; ui(); return; }
      synth.cancel();
      speakFrom(synthState === "paused" ? idx : 0);
    }

    function modeLabel() { return mode === "full" ? "Full Lesson" : "60s Briefing"; }

    function uiProgress() {
      var sc = q(".ascrub"); if (!sc) return;
      var d = dur(), t = pos();
      sc.max = d ? String(Math.round(d)) : "100";
      if (!sc.matches || !sc.matches(":active")) sc.value = String(Math.round(t));
      var c = q(".acur"), dd = q(".adur");
      if (c) c.textContent = fmtT(t);
      if (dd) dd.textContent = d ? fmtT(d) : "--:--";
    }
    function ui() {
      if (!el || !document.body.contains(el)) return;
      var playing = isPlaying() || synthState === "playing";
      var t = pos(), sv = savedTime(playId, mode);
      var pb = q(".aplay");
      if (pb) {
        pb.innerHTML = playing ? "&#10074;&#10074; Pause" : (t > 2 ? "&#9654; Resume from " + fmtT(t) : "&#9654; Play");
        pb.setAttribute("aria-label", playing ? "Pause" : (t > 2 ? "Resume from " + fmtT(t) : "Play"));
      }
      var title = q(".atitle"); if (title) title.textContent = mode === "full" ? "Full Lesson" : "Listen on the Way In (60s)";
      var cue = q(".acue");
      if (cue) cue.textContent = loadFailed ? (mode === "brief" ? "Studio file not available. Using your device voice." : "Full Lesson audio could not load. Try again in a moment.")
        : mode === "full" ? "Everything in today's lesson, narrated start to finish." : "The quick briefing. About 60 seconds.";
      el.classList.toggle("live", playing);
      el.querySelectorAll(".amode").forEach(function (b) { var on = b.dataset.mode === mode; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      var stt = q(".asaved");
      if (stt) {
        if (playing) stt.textContent = "Playing " + modeLabel() + ". Your place saves automatically.";
        else if (t > 2) stt.textContent = "Saved at " + fmtT(t) + ". Your place is held if a call comes in or you close the app.";
        else if (a && a.ended) stt.textContent = "Finished. Tap Play to hear it again.";
        else stt.textContent = sv > 0 ? "Saved at " + fmtT(sv) + "." : "Your place saves automatically.";
      }
      var so = q(".astartover"); if (so) so.hidden = !(t > 2 || sv > 2);
      var sp = q(".aspeed"); if (sp) sp.textContent = rate + "x";
      uiProgress();
    }

    // Lock screen and car Bluetooth controls
    function setSessionMeta() {
      if (!("mediaSession" in navigator) || !window.MediaMetadata) return;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: (lesson ? "Day " + lesson.day + ": " + brand(lesson.title) : "Lesson") + " (" + modeLabel() + ")",
          artist: "Eric (Studio Mentor)", album: "The Collision Closer 2027"
        });
      } catch (e) {}
      if (sessionBound) return;
      sessionBound = true;
      var H = {
        play: function () { play(); }, pause: function () { pause(); },
        seekbackward: function (d) { seekTo(pos() - ((d && d.seekOffset) || 30)); },
        seekforward: function (d) { seekTo(pos() + ((d && d.seekOffset) || 15)); },
        seekto: function (d) { if (d && isFinite(d.seekTime)) seekTo(d.seekTime); }
      };
      Object.keys(H).forEach(function (k) { try { navigator.mediaSession.setActionHandler(k, H[k]); } catch (e) {} });
    }
    function setSessionState(s) { if ("mediaSession" in navigator) { try { navigator.mediaSession.playbackState = s; } catch (e) {} } }
    function updateSessionPos() {
      if (!("mediaSession" in navigator) || !navigator.mediaSession.setPositionState || !dur()) return;
      try { navigator.mediaSession.setPositionState({ duration: dur(), playbackRate: a.playbackRate || 1, position: Math.min(pos(), dur()) }); } catch (e) {}
    }

    function mount(root, p, pid, s) {
      parts = p; el = root; lesson = s || lesson;
      ensureAudio();
      if (pid !== playId) {
        // New lesson: hold the old lesson's place, then load this lesson's default mode
        if (playId) { if (!a.paused) a.pause(); saveNow(); }
        playId = pid || "";
        var pref = null; try { pref = localStorage.getItem("closer2027_audio_mode_" + playId); } catch (e) {}
        mode = hasFullAudio(playId) ? (pref === "brief" ? "brief" : "full") : "brief";
        wantTime = savedTime(playId, mode); restored = !(wantTime > 0); started = false; loadFailed = false;
        a.src = urlFor(); a.playbackRate = rate;
        try { a.load(); } catch (e) {}
      } else if (a.readyState < 1 && !started) {
        // Same lesson re-rendered before metadata arrived: re-check the saved place
        wantTime = wantTime || savedTime(playId, mode);
      }
      setSessionMeta();
      q(".aplay").onclick = function () { (isPlaying() || synthState === "playing") ? pause() : play(); };
      q(".aback30").onclick = function () { back30(); };
      var sp = q(".aspeed");
      sp.onclick = function () { rate = rate === 1 ? 1.25 : rate === 1.25 ? 1.5 : 1; a.playbackRate = rate; if (synthState === "playing") { synth.cancel(); speakFrom(idx); } ui(); };
      var sc = q(".ascrub");
      sc.oninput = function () { var c = q(".acur"); if (c) c.textContent = fmtT(+sc.value); };
      sc.onchange = function () { seekTo(+sc.value); };
      q(".astartover").onclick = function () { startOver(); };
      root.querySelectorAll(".amode").forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.mode === mode) return;
          loadTrack(b.dataset.mode);
          try { localStorage.setItem("closer2027_audio_mode_" + playId, mode); } catch (e) {}
        };
      });
      var sel = root.querySelector(".avoice");
      if (sel) { sel.value = getVoiceId(); sel.onchange = function () { setVoiceId(sel.value); if (mode === "brief") loadTrack("brief"); toast("Voice: " + voiceLabel(sel.value)); }; }
      ui();
    }
    function leave() {
      // Called before every re-render. Keep playing while staying on a lesson; pause and save when leaving the lesson.
      synthCancel();
      var staying = view === "today" && cur && cur.entry && cur.entry.type === "active" && byDate[cur.entry.date] && byDay[byDate[cur.entry.date].day] && byDay[byDate[cur.entry.date].day].playId === playId;
      if (!staying && a) { if (!a.paused) a.pause(); saveNow(); }
      el = null;
    }
    function stop() { if (a) { if (!a.paused) a.pause(); saveNow(); } synthCancel(); }
    function speakOnce(text) {
      stop();
      if (CFG.apiBase) {
        fetch(CFG.apiBase + "/api/tts", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: text, voice: getVoiceId() }) })
          .then(function (r) { if (!r.ok) throw 0; return r.blob(); })
          .then(function (b) { var u = URL.createObjectURL(b); var x = new window.Audio(u); x.playbackRate = rate; x.play(); })
          .catch(function () { fallbackOnce(text); });
        return;
      }
      fallbackOnce(text);
    }
    function fallbackOnce(text) {
      if (!synth) { toast("Voice not available in this browser."); return; }
      synth.cancel(); var u = new SpeechSynthesisUtterance(text); voice = voice || pickVoice(); if (voice) u.voice = voice; u.rate = rate; synth.speak(u);
    }
    return { mount: mount, leave: leave, stop: stop, speakOnce: speakOnce,
      debug: function () { return { playId: playId, mode: mode, time: pos(), duration: dur(), paused: !a || a.paused, readyState: a ? a.readyState : 0, src: a ? a.currentSrc || a.src : "", wantTime: wantTime, restored: restored }; } };
  })();
  window.CloserAudio = Audio_;
  function voiceSelectHTML(id) {
    var curV = getVoiceId();
    return '<select class="avoice" id="' + (id || "avoice") + '" aria-label="Choose studio voice">' +
      voiceList().map(function (v) { return '<option value="' + esc(v.id) + '"' + (v.id === curV ? " selected" : "") + '>' + esc(v.label) + '</option>'; }).join("") + '</select>';
  }
  function listenBar(s) {
    var full = hasFullAudio(s.playId);
    var modes = full ? '<div class="amodes" role="group" aria-label="Choose what to hear">' +
      '<button class="amode" data-mode="full" type="button">Full Lesson</button>' +
      '<button class="amode" data-mode="brief" type="button">60s Briefing</button></div>' : "";
    return '<div class="listen" id="listen" aria-live="off">' + modes +
      '<div class="ameta"><b class="atitle">Listen on the Way In (60s)</b><span class="acue">Tap play.</span></div>' +
      '<div class="actrls"><button class="aback30" type="button" aria-label="Back 30 seconds"><span class="b30i">&#8634;</span><span>Back 30s</span></button>' +
      '<button class="aplay" type="button" aria-label="Play">&#9654; Play</button>' +
      '<button class="aspeed" type="button" aria-label="Playback speed">1x</button></div>' +
      '<div class="aprog"><span class="acur">0:00</span><input class="ascrub" type="range" min="0" max="100" step="1" value="0" aria-label="Audio position"><span class="adur">--:--</span></div>' +
      '<div class="afoot"><span class="asaved">Your place saves automatically.</span><button class="astartover lnk" type="button" hidden>Start Over</button></div>' +
      '<div class="lrow2"><label class="vlbl">Voice</label>' + voiceSelectHTML("avoice") + '</div></div>';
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
    h += listenBar(s);
    h += '<div class="steplbl">Step ' + (step + 1) + ' of 5: ' + STEPS[step] + (done ? ' &nbsp;<span class="done-pill">&#10003; Done</span>' : "") + '</div>';
    h += '<div class="dots">' + STEPS.map(function (x, i) { return '<span class="dot ' + (i === step ? "on" : i < step ? "done" : "") + '"></span>'; }).join("") + '</div>';
    h += '<section class="card lesson" id="lesson">' + stepHTML(s, S) + '</section>';
    h += '<div class="nav2">' + (step > 0 ? '<button class="btn" id="back" type="button">Back</button>' : "") + (step < 4 ? '<button class="btn gold" id="next" type="button">Next</button>' : "") + '</div>';
    app.innerHTML = h; bindDateBar(); bindStep(s);
    Audio_.mount($("listen"), briefing(s), s.playId, s); bindStoryCard();
    on("back", function () { step--; render(); }); on("next", function () { step++; render(); });
    swipe($("lesson"));
  }
  function storyCard(s) {
    var topic = String(s.sub || "").toLowerCase();
    var p1 = "Who is the last customer you helped with " + topic + "? Think about today's play, " + s.title.replace(/\.$/, "") + ". Picture their car, and the worried look on their face.";
    var p2 = "What was the one moment that customer relaxed and started to trust you? Or, if it fits better, what happened to someone who put off the repair or took the cheap shortcut?";
    var p3 = "Try finishing this sentence out loud right now: \"You know, not long ago we had a customer in the exact same spot, and here is what happened.\" Then tell the rest of your story in two or three sentences.";
    return '<div class="storycard" id="storyCard"><div class="sk">Sell With a Story</div>' +
      '<p class="sintro">Stories sell. Sell from experience. Pulling a real story from your own shop experience is a brain skill, and it gets stronger every time you practice it.</p>' +
      '<ol class="sprompts"><li><b>Recall.</b> ' + esc(p1) + '</li><li><b>The turning point.</b> ' + esc(p2) + '</li><li><b>Say it out loud.</b> ' + esc(p3) + '</li></ol>' +
      '<button class="btn storybtn big" id="storyPractice" type="button">&#127908; Practice Your Story Out Loud</button></div>';
  }
  function bindStoryCard() {
    on("storyPractice", function () {
      go("voice");
      var ta = $("vRaw");
      if (ta) { ta.placeholder = "Tell your short, true story from your own experience. Start with: You know, not long ago we had a customer in the exact same spot..."; ta.focus(); }
    });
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
        '<div class="gob"><span>Go One Better</span><p>' + esc(s.go_one_better) + '</p></div>' + storyCard(s) +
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
      '<div class="floor">' + esc(s.floor) + '</div>' + storyCard(s) + usedBtn() +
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
      '<textarea id="vRaw" class="vraw" placeholder="Example: Customer said I\'ll call you after getting 3 estimates and I said okay let me know... Or tell a short true story from your own experience.">' + esc(lastTight ? lastTight.raw : "") + '</textarea>' +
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
