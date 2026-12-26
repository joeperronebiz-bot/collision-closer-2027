(function(){
  var CFG = window.CLOSER_CONFIG || {};
  var API = CFG.apiBase || "https://collision-closer-api.joeperrone.workers.dev";
  var FREE_LIMIT = CFG.freeRunsLimit || 3;
  var K_TOKEN = "cc_one_access_token";
  var K_EMAIL = "cc_one_member_email";
  var K_RUNS = "cc_one_free_runs";

  function $(id){ return document.getElementById(id); }
  function lsGet(k){ try{ return localStorage.getItem(k); }catch(e){ return null; } }
  function lsSet(k,v){ try{ localStorage.setItem(k,v); }catch(e){} }
  function lsDel(k){ try{ localStorage.removeItem(k); }catch(e){} }

  var toastTimer = null;
  function toast(msg){
    var t = $("toast");
    if(!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.hidden = true; }, 3200);
  }

  function copyText(txt){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){ toast("Copied to clipboard"); }).catch(function(){ fallbackCopy(txt); });
    } else { fallbackCopy(txt); }
  }
  function fallbackCopy(txt){
    var ta = document.createElement("textarea");
    ta.value = txt; document.body.appendChild(ta); ta.select();
    try{ document.execCommand("copy"); toast("Copied to clipboard"); }catch(e){}
    document.body.removeChild(ta);
  }

  // ---- MEMBERSHIP & PAYWALL STATE ----
  var memberActive = false;
  var memberEmail = lsGet(K_EMAIL) || "";

  function runsUsed(){
    var n = parseInt(lsGet(K_RUNS) || "0", 10);
    return isFinite(n) && n > 0 ? Math.min(n, FREE_LIMIT) : 0;
  }
  function runsLeft(){ return Math.max(0, FREE_LIMIT - runsUsed()); }

  function refreshAccessUI(){
    var pill = $("accessPill");
    var pw = $("paywallCard");
    var banner = $("paidBanner");
    var acctTxt = $("acctStatusText");
    if(memberActive){
      pill.textContent = "Whole-Shop License Active";
      pill.className = "pill active";
      if(pw) pw.hidden = true;
      if(banner){
        banner.textContent = "ONE SYSTEM Whole-Shop License active" + (memberEmail ? " for " + memberEmail : "") + ". Unlimited access unlocked.";
        banner.hidden = false;
      }
      if(acctTxt) acctTxt.textContent = "Active license verified for " + (memberEmail || "your shop") + ".";
    } else {
      var left = runsLeft();
      pill.textContent = left + " of " + FREE_LIMIT + " free runs left";
      pill.className = left === 0 ? "pill zero" : "pill";
      if(pw) pw.hidden = left > 0;
      if(banner) banner.hidden = true;
    }
  }

  async function initAuth(){
    var params = new URLSearchParams(location.search);
    var sessionId = params.get("session_id");
    var magic = params.get("magic");

    // 1. Verify real Stripe Checkout session_id (blocks raw ?paid=1 bypass)
    if(sessionId && sessionId.indexOf("cs_") === 0){
      try{
        var r = await fetch(API + "/api/verify-session", {
          method: "POST",
          headers: {"Content-Type": "application/json"},
          body: JSON.stringify({ session_id: sessionId })
        });
        var d = await r.json();
        if(d && d.ok && d.active && d.accessToken){
          lsSet(K_TOKEN, d.accessToken);
          lsSet(K_EMAIL, d.email || "");
          memberActive = true;
          memberEmail = d.email || "";
          toast("License verified and unlocked!");
          history.replaceState(null, "", location.pathname + location.hash);
        }
      }catch(e){}
    }

    // 2. Verify magic link token if present
    if(!memberActive && magic){
      try{
        var r2 = await fetch(API + "/api/auth/verify?token=" + encodeURIComponent(magic));
        var d2 = await r2.json();
        if(d2 && d2.ok && d2.active && d2.accessToken){
          lsSet(K_TOKEN, d2.accessToken);
          lsSet(K_EMAIL, d2.email || "");
          memberActive = true;
          memberEmail = d2.email || "";
          toast("Cross-device access unlocked!");
          history.replaceState(null, "", location.pathname + location.hash);
        }
      }catch(e){}
    }

    // 3. Validate stored signed token against D1 membership status
    var savedTok = lsGet(K_TOKEN);
    if(!memberActive && savedTok){
      try{
        var r3 = await fetch(API + "/api/auth/status?token=" + encodeURIComponent(savedTok));
        var d3 = await r3.json();
        if(d3 && d3.ok && d3.active){
          memberActive = true;
          memberEmail = d3.email || memberEmail;
        } else if(d3 && d3.ok && !d3.active){
          lsDel(K_TOKEN);
        }
      }catch(e){
        // Offline fallback: trust previously signed token until back online
        memberActive = true;
      }
    }
    refreshAccessUI();
  }

  // ---- TAB NAVIGATION ----
  function switchTab(name){
    var valid = ["short-pay", "total-loss", "training", "wins"];
    if(valid.indexOf(name) === -1) name = "short-pay";
    valid.forEach(function(t){
      var p = $("panel-" + t);
      if(p) p.classList.toggle("on", t === name);
    });
    document.querySelectorAll(".tab").forEach(function(b){
      b.classList.toggle("on", b.getAttribute("data-tab") === name);
    });
    if(location.hash !== "#" + name) history.replaceState(null, "", "#" + name);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".tab").forEach(function(b){
    b.addEventListener("click", function(){ switchTab(b.getAttribute("data-tab")); });
  });

  function applyHash(){
    var h = (location.hash || "").replace("#", "");
    if(h) switchTab(h);
    var p = new URLSearchParams(location.search);
    if(p.get("mode") === "2") setSpMode(2);
  }
  window.addEventListener("hashchange", applyHash);

  // ---- TAB 1: SHORT-PAY ----
  function setSpMode(m){
    $("spMode1Btn").classList.toggle("on", m === 1);
    $("spMode2Btn").classList.toggle("on", m === 2);
    $("spMode1").hidden = m !== 1;
    $("spMode2").hidden = m !== 2;
  }
  $("spMode1Btn").addEventListener("click", function(){ setSpMode(1); });
  $("spMode2Btn").addEventListener("click", function(){ setSpMode(2); });

  $("m1BuildBtn").addEventListener("click", function(){
    var shop = ($("m1Shop").value || "Our Shop").trim();
    var veh = ($("m1Veh").value || "Customer Vehicle").trim();
    var claim = ($("m1Claim").value || "Pending").trim();
    var email = ($("m1Email").value || "").trim();
    var checked = [];
    document.querySelectorAll("#m1Checks input:checked").forEach(function(c){ checked.push("- " + c.value); });
    var nowStr = new Date().toLocaleString("en-US");
    var subj = "Day-1 Written Repair Plan & File Lock - " + veh + " (Claim/RO: " + claim + ")";
    var body = [
      "Date/Time Stamp: " + nowStr,
      "Shop: " + shop,
      "Vehicle: " + veh + " | Claim/RO: " + claim,
      "",
      "Hello,",
      "",
      "This vehicle is in teardown at " + shop + ". To prevent repair delays and undocumented short-pays, our complete Day-1 documentation package is ready for written review:",
      "",
      checked.length ? checked.join("\n") : "- Complete Day-1 teardown, OEM procedures, and posted rate sheet ready.",
      "",
      "Written-Only Rule: All line approvals, denials, or requests for additional photos must be sent in writing by reply to this email. We do not accept verbal phone approvals.",
      "",
      "Please reply in writing within 24 hours with full written approval or a written line-by-line explanation of any refused factory-required operation so the vehicle owner has an accurate written record.",
      "",
      "Thank you,",
      shop
    ].join("\n");
    $("m1Out").textContent = "Subject: " + subj + "\n\n" + body;
    $("m1MailBtn").href = "mailto:" + encodeURIComponent(email) + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
    $("m1Result").hidden = false;
    toast("Day-1 Written Lock ready");
  });
  $("m1CopyBtn").addEventListener("click", function(){ copyText($("m1Out").textContent); });

  $("m2BuildBtn").addEventListener("click", function(){
    if(!memberActive && runsLeft() <= 0){
      $("paywallCard").hidden = false;
      $("paywallCard").scrollIntoView({ behavior: "smooth" });
      toast("3 free runs used. Unlock ONE SYSTEM below.");
      return;
    }
    var shop = ($("m2Shop").value || "Our Shop").trim();
    var st = ($("m2State").value || "US").trim();
    var veh = ($("m2Veh").value || "Vehicle").trim();
    var gap = ($("m2Gap").value || "0").trim();
    var cut = $("m2Cut").value;
    var adjEmail = ($("m2Email").value || "").trim();
    var leadEmail = ($("m2LeadEmail").value || "").trim();

    if(!memberActive){
      lsSet(K_RUNS, String(runsUsed() + 1));
      refreshAccessUI();
    }
    if(leadEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leadEmail)){
      fetch(API + "/api/lead", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email: leadEmail, shop_name: shop, state: st, source: "short-pay-mode2" })
      }).catch(function(){});
    }

    var nowStr = new Date().toLocaleString("en-US");
    var subj = "Timestamped Written Refusal Record & Car Owner Notice - " + veh + " ($" + gap + " Gap)";
    var body = [
      "TIMESTAMPED WRITTEN RECORD (" + nowStr + ")",
      "Shop: " + shop + " (" + st + ")",
      "Vehicle: " + veh,
      "Unpaid / Short-Paid Operation: " + cut,
      "Short-Pay Gap: $" + gap,
      "",
      "1. WRITTEN NOTICE TO INSURER:",
      "Our shop has documented the required " + cut + " operation(s) totaling $" + gap + ". Company guidelines do not replace OEM repair procedures or safe repair standards.",
      "Please approve this line in writing within 24 hours, OR state in writing why the carrier is refusing to pay for this factory-required operation so the vehicle owner has a clear written record.",
      "",
      "2. PLAIN-ENGLISH SUMMARY FOR THE CAR OWNER:",
      "Your vehicle needs " + cut + " to be restored safely and properly. Your insurer has currently left $" + gap + " unpaid on this item. You have the right to see what your insurer refuses to cover in writing before we proceed.",
      "",
      "3. HOLD-THE-LINE RULE (ZERO PHONE HAGGLING):",
      "Do not debate this by phone. Reply in writing only so every date, dollar, and refusal is permanently documented.",
      "",
      "Thank you,",
      shop
    ].join("\n");

    $("m2Out").textContent = "Subject: " + subj + "\n\n" + body;
    $("m2MailBtn").href = "mailto:" + encodeURIComponent(adjEmail) + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
    $("m2Result").hidden = false;
    toast("Written Notice & Refusal Record built");
  });
  $("m2CopyBtn").addEventListener("click", function(){ copyText($("m2Out").textContent); });

  // ---- TAB 2: TOTAL LOSS ----
  $("tlBuildBtn").addEventListener("click", function(){
    var shop = ($("tlShop").value || "Our Shop").trim();
    var veh = ($("tlVeh").value || "Total-Loss Vehicle").trim();
    var claim = ($("tlClaim").value || "Pending").trim();
    var amt = ($("tlAmt").value || "0").trim();
    var rate = ($("tlRate").value || "125").trim();
    var email = ($("tlEmail").value || "").trim();
    var nowStr = new Date().toLocaleString("en-US");
    var subj = "Written-Only Total Loss Invoice & Release Notice - " + veh + " (Claim " + claim + ")";
    var body = [
      "Date/Time Stamp: " + nowStr,
      "Shop: " + shop,
      "Vehicle: " + veh + " | Claim #: " + claim,
      "Current Posted Charges Due: $" + amt,
      "Posted Daily Storage Rate: $" + rate + "/day",
      "",
      "Hello,",
      "",
      "Please note our written policy for total-loss vehicles at " + shop + ":",
      "",
      "1. WRITTEN COMMUNICATION ONLY: We do not negotiate posted charges by phone with third-party fee-auditing vendors. All communication must be in writing by email directly with the assigned licensed carrier representative.",
      "2. POSTED CHARGES & STORAGE ACCRUAL: Posted charges currently total $" + amt + ". Posted daily storage ($" + rate + "/day) continues to accrue each calendar day until full payment is received and the vehicle is picked up.",
      "3. CLEAN RELEASE: Upon receipt of full payment for posted charges and signed owner release, we will make the vehicle available immediately during business hours.",
      "",
      "Please reply in writing to confirm payment issuance and pickup scheduling.",
      "",
      "Thank you,",
      shop
    ].join("\n");
    $("tlOut").textContent = "Subject: " + subj + "\n\n" + body;
    $("tlMailBtn").href = "mailto:" + encodeURIComponent(email) + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
    $("tlResult").hidden = false;
    toast("Total Loss Written Notice ready");
  });
  $("tlCopyBtn").addEventListener("click", function(){ copyText($("tlOut").textContent); });

  // ---- TAB 3: RADICALLY SIMPLIFIED 1 DAILY UNIVERSAL TRAINING ----
  var uniquePlays = [];
  var activePlay = null;
  var audioEl = $("trAudio");
  var audioBtn = $("trAudioBtn");

  function dayOfYear(){
    var now = new Date();
    var start = new Date(now.getFullYear(), 0, 0);
    return Math.floor((now - start) / 86400000);
  }

  function renderPlay(p, isToday){
    activePlay = p;
    audioEl.pause();
    audioEl.currentTime = 0;
    audioBtn.innerHTML = "&#9654; Play Eric's Audio Narration (" + p.playId + ")";
    $("trKicker").textContent = (isToday ? "Today's 1 Universal Play" : "Selected Universal Play") + " · " + p.playId;
    $("trTitle").textContent = p.title;
    $("trRule").textContent = "Remove Human Elements Rule: " + (p.why || p.opener || "Keep it calm, repeatable, and on paper.");
    var lines = Array.isArray(p.script) ? p.script : [String(p.script || "")];
    $("trScript").innerHTML = lines.map(function(l){
      var d = document.createElement("div"); d.textContent = l;
      return "<p>" + d.innerHTML + "</p>";
    }).join("");
  }

  audioBtn.addEventListener("click", function(){
    if(!activePlay) return;
    if(!audioEl.paused){
      audioEl.pause();
      audioBtn.innerHTML = "&#9654; Resume Eric's Audio (" + activePlay.playId + ")";
      return;
    }
    var srcFull = (CFG.fullAudioBase || "audio/eric-full/") + activePlay.playId + ".mp3";
    var srcShort = (CFG.audioBase || "audio/eric/") + activePlay.playId + ".mp3";
    if(audioEl.getAttribute("data-pid") !== activePlay.playId){
      audioEl.setAttribute("data-pid", activePlay.playId);
      audioEl.src = srcFull;
      audioEl.onerror = function(){
        if(audioEl.src.indexOf("eric-full") !== -1){ audioEl.src = srcShort; audioEl.play().catch(function(){}); }
      };
    }
    audioEl.play().then(function(){
      audioBtn.innerHTML = "&#9208; Pause Eric's Audio (" + activePlay.playId + ")";
    }).catch(function(){
      toast("Tap again to play audio");
    });
  });
  audioEl.addEventListener("ended", function(){
    if(activePlay) audioBtn.innerHTML = "&#9654; Replay Eric's Audio (" + activePlay.playId + ")";
  });

  $("trCopyBtn").addEventListener("click", function(){
    if(!activePlay) return;
    var lines = Array.isArray(activePlay.script) ? activePlay.script.join("\n\n") : String(activePlay.script || "");
    copyText(activePlay.title + "\n\n" + lines);
  });
  $("trActionBtn").addEventListener("click", function(){
    var t = ((activePlay && (activePlay.title + " " + activePlay.sub)) || "").toLowerCase();
    if(t.indexOf("total") !== -1) switchTab("total-loss");
    else switchTab("short-pay");
  });

  function renderPlayList(q){
    var list = $("trList");
    var needle = (q || "").trim().toLowerCase();
    var filtered = uniquePlays.filter(function(p){
      if(!needle) return true;
      return (p.title + " " + (p.sub || "") + " " + (p.why || "") + " " + p.playId).toLowerCase().indexOf(needle) !== -1;
    });
    list.innerHTML = "";
    filtered.forEach(function(p){
      var b = document.createElement("button");
      b.type = "button";
      b.className = "play-row";
      b.innerHTML = "<b></b><span></span>";
      b.querySelector("b").textContent = p.playId + ": " + p.title;
      b.querySelector("span").textContent = p.sub || "Universal Shop Play";
      b.addEventListener("click", function(){
        renderPlay(p, false);
        $("trLibrary").open = false;
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      list.appendChild(b);
    });
  }

  $("trSearch").addEventListener("input", function(e){ renderPlayList(e.target.value); });

  fetch("data/scenarios-2027.json").then(function(r){ return r.json(); }).then(function(d){
    var seen = {};
    (d.scenarios || []).forEach(function(s){
      if(s.playId && !seen[s.playId]){
        seen[s.playId] = true;
        uniquePlays.push(s);
      }
    });
    if(uniquePlays.length){
      var idx = dayOfYear() % uniquePlays.length;
      renderPlay(uniquePlays[idx], true);
      renderPlayList("");
    }
  }).catch(function(){
    $("trTitle").textContent = "Reload to load Today's 1 Play";
  });

  // ---- TAB 4: SHOP WINS & $1B MISSION LEDGER ----
  function renderLedger(d){
    var amt = Number(d.total_recovered || 15853);
    var cnt = Number(d.win_count || 2);
    $("wLedgerAmt").textContent = "$" + Math.round(amt).toLocaleString("en-US");
    $("wLedgerMeta").textContent = "Verified progress toward our $1,000,000,000 aspirational goal (" + cnt.toLocaleString("en-US") + " verified " + (cnt === 1 ? "win" : "wins") + " logged)";
    var pct = Math.max(1, Math.min(100, (amt / 1000000000) * 100));
    $("wLedgerFill").style.width = pct + "%";

    var list = $("wList");
    list.innerHTML = "";
    (d.wins || []).forEach(function(w){
      var el = document.createElement("div");
      el.className = "win-item";
      var head = document.createElement("div"); head.className = "win-head";
      var a = document.createElement("div"); a.className = "win-amt"; a.textContent = "$" + Number(w.amount).toLocaleString("en-US") + " Recovered";
      var m = document.createElement("div"); m.className = "win-meta"; m.textContent = (w.win_type || "Shop Win") + " · " + (w.state || "US") + " · " + (w.shop_label || "Independent Shop");
      head.appendChild(a); head.appendChild(m);
      var p = document.createElement("p"); p.className = "muted"; p.style.marginBottom = "10px"; p.textContent = w.summary || "";
      var shareBtn = document.createElement("button");
      shareBtn.type = "button"; shareBtn.className = "btn-sm"; shareBtn.textContent = "Copy Shareable Win Card";
      shareBtn.addEventListener("click", function(){
        var cardTxt = "$" + Number(w.amount).toLocaleString("en-US") + " recovered in writing (" + (w.win_type || "Collision Closer") + ", zero phone haggling).\n\nOur Mission: $1 Billion Recovered for Independent Collision Shops.\nRun 1 free car: https://collisioncloser.com/";
        copyText(cardTxt);
      });
      el.appendChild(head); el.appendChild(p); el.appendChild(shareBtn);
      list.appendChild(el);
    });
  }

  function loadLedger(){
    fetch(API + "/api/ledger").then(function(r){ return r.json(); }).then(function(d){
      if(d && d.ok) renderLedger(d);
    }).catch(function(){});
  }

  $("wSubmitBtn").addEventListener("click", async function(){
    var amount = Number($("wAmt").value);
    var summary = ($("wSummary").value || "").trim();
    if(!isFinite(amount) || amount < 50){ toast("Enter amount recovered ($50+)"); return; }
    if(summary.length < 10){ toast("Add a short summary of the win"); return; }
    $("wSubmitBtn").disabled = true;
    try{
      var r = await fetch(API + "/api/win", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({
          shop_label: ($("wShop").value || "Independent Shop Owner").trim(),
          state: ($("wState").value || "US").trim(),
          win_type: $("wType").value,
          amount: amount,
          summary: summary
        })
      });
      var d = await r.json();
      if(d && d.ok){
        $("wAmt").value = ""; $("wSummary").value = "";
        toast("Win added to the live $1B Mission Counter!");
        loadLedger();
      } else {
        toast((d && d.error) || "Could not save win");
      }
    }catch(e){
      toast("Network error, please try again");
    }finally{
      $("wSubmitBtn").disabled = false;
    }
  });

  // ---- ACCOUNT MODAL ----
  function openAcct(){ $("acctModal").hidden = false; if(memberEmail) $("acctEmail").value = memberEmail; }
  function closeAcct(){ $("acctModal").hidden = true; }
  $("acctBtn").addEventListener("click", openAcct);
  $("acctCloseBtn").addEventListener("click", closeAcct);
  if($("alreadyPaidBtn")) $("alreadyPaidBtn").addEventListener("click", openAcct);

  $("acctVerifyBtn").addEventListener("click", async function(){
    var email = ($("acctEmail").value || "").trim().toLowerCase();
    if(!email){ toast("Enter your billing email"); return; }
    try{
      var r = await fetch(API + "/api/auth/request-link", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email: email })
      });
      var d = await r.json();
      if(d && d.ok && d.token){
        var r2 = await fetch(API + "/api/auth/verify?token=" + encodeURIComponent(d.token));
        var d2 = await r2.json();
        if(d2 && d2.ok && d2.accessToken){
          lsSet(K_TOKEN, d2.accessToken);
          lsSet(K_EMAIL, d2.email || email);
          memberActive = true;
          memberEmail = d2.email || email;
          refreshAccessUI();
          closeAcct();
          toast("Device unlocked!");
          return;
        }
      }
      toast((d && (d.message || d.error)) || "No active license found for that email.");
    }catch(e){
      toast("Network error checking license");
    }
  });

  $("acctPortalBtn").addEventListener("click", async function(){
    var email = ($("acctEmail").value || memberEmail || "").trim().toLowerCase();
    try{
      var r = await fetch(API + "/api/billing-portal", {
        method: "POST",
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify({ email: email })
      });
      var d = await r.json();
      window.open((d && d.url) || CFG.portalUrl || "https://billing.stripe.com/p/login/8x2aEPfCr4W5dLV65V2Fa00", "_blank", "noopener");
    }catch(e){
      window.open(CFG.portalUrl || "https://billing.stripe.com/p/login/8x2aEPfCr4W5dLV65V2Fa00", "_blank", "noopener");
    }
  });


  // ---- START HERE CHOOSER & WHAT TO DO NEXT ----
  if($("startShortPayBtn")){
    $("startShortPayBtn").addEventListener("click", function(){
      $("startShortPayBtn").classList.add("on");
      if($("startTotalLossBtn")) $("startTotalLossBtn").classList.remove("on");
      switchTab("short-pay");
      setSpMode(2);
      setTimeout(function(){
        var el = $("m2Shop");
        if(el){ el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus(); }
      }, 120);
    });
  }
  if($("startTotalLossBtn")){
    $("startTotalLossBtn").addEventListener("click", function(){
      $("startTotalLossBtn").classList.add("on");
      if($("startShortPayBtn")) $("startShortPayBtn").classList.remove("on");
      switchTab("total-loss");
      setTimeout(function(){
        var el = $("tlShop");
        if(el){ el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus(); }
      }, 120);
    });
  }
  document.querySelectorAll(".js-go-training").forEach(function(btn){
    btn.addEventListener("click", function(){ switchTab("training"); });
  });

  applyHash();
  initAuth();
  loadLedger();
})();
