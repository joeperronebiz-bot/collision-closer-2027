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

  function formatMoney(val){
    var num = Number(val);
    if(!isFinite(num)) return "$0";
    var hasCents = Math.abs(num % 1) > 0.001;
    return "$" + num.toLocaleString("en-US", {
      minimumFractionDigits: hasCents ? 2 : 0,
      maximumFractionDigits: 2
    });
  }

  function clearErrors(errId, ids){
    var box = $(errId);
    if(box){ box.textContent = ""; box.hidden = true; }
    ids.forEach(function(id){
      var el = $(id);
      if(el) el.classList.remove("invalid");
    });
  }

  function showErrors(errId, missing){
    var box = $(errId);
    if(box){
      box.textContent = "Please fill in the required fields before building your letter: " + missing.map(function(m){ return m.label; }).join(", ") + ".";
      box.hidden = false;
    }
    missing.forEach(function(m, idx){
      var el = $(m.id);
      if(el){
        el.classList.add("invalid");
        if(idx === 0) el.focus();
      }
    });
  }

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

  function buildMailto(to, subj, body){
    var addr = (to || "").trim();
    return "mailto:" + (addr ? encodeURIComponent(addr) : "") + "?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(body);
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
        banner.textContent = "Whole-Shop License active" + (memberEmail ? " for " + memberEmail : "") + ". Unlimited access unlocked.";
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

  function showDay1Welcome(verified){
    var box = $("day1Welcome");
    if(!box) return;
    box.hidden = false;
    var status = $("day1Status");
    if(!status) return;
    if(verified){
      status.textContent = "Your Whole-Shop License is active. Use these 3 steps on a real car today.";
    } else {
      status.textContent = "If this device is not unlocked yet, tap Account and enter the billing email from checkout. Use these 3 steps on a real car today.";
    }
  }

  async function initAuth(){
    var params = new URLSearchParams(location.search);
    var sessionId = params.get("session_id");
    var magic = params.get("magic");
    var paidReturn = params.get("paid") === "1";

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
        memberActive = true;
      }
    }
    refreshAccessUI();
    if(paidReturn || (sessionId && memberActive)){
      showDay1Welcome(memberActive);
    }
  }

  // ---- TAB NAVIGATION ----
  var pendingTrainingQuery = "";

  function syncStartButtons(name){
    var map = { "training": "startCourseBtn", "short-pay": "startShortPayBtn", "total-loss": "startTotalLossBtn" };
    ["startCourseBtn", "startShortPayBtn", "startTotalLossBtn"].forEach(function(id){
      var b = $(id);
      if(b) b.classList.toggle("on", map[name] === id);
    });
  }

  function switchTab(name, preserveHashQuery){
    var valid = ["training", "short-pay", "total-loss", "wins"];
    if(valid.indexOf(name) === -1) name = "training";
    valid.forEach(function(t){
      var p = $("panel-" + t);
      if(p) p.classList.toggle("on", t === name);
    });
    document.querySelectorAll(".tab").forEach(function(b){
      b.classList.toggle("on", b.getAttribute("data-tab") === name);
    });
    syncStartButtons(name);
    if(!preserveHashQuery && location.hash !== "#" + name){
      history.replaceState(null, "", location.pathname + location.search + "#" + name);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll(".tab").forEach(function(b){
    b.addEventListener("click", function(){ switchTab(b.getAttribute("data-tab")); });
  });

  function applyHash(){
    var rawHash = (location.hash || "").replace(/^#/, "");
    var hashParts = rawHash.split("?");
    var tabName = hashParts[0];
    var hashParams = new URLSearchParams(hashParts[1] || "");
    var searchParams = new URLSearchParams(location.search);

    var q = hashParams.get("q") || searchParams.get("q") || "";
    if(tabName){
      switchTab(tabName, Boolean(hashParts[1]));
    } else if(searchParams.get("mode") === "1" || searchParams.get("mode") === "2"){
      // Old links that carry only ?mode= still open the Short-Pay Gap Letter.
      switchTab("short-pay");
    } else {
      // Clean /app/ (with or without ?paid=1) opens Tab 1: The Collision Closer Sales Trainer.
      switchTab("training");
    }
    if(searchParams.get("mode") === "2") setSpMode(2);
    if(searchParams.get("mode") === "1") setSpMode(1);
    // A plain #short-pay link opens the Short-Pay Gap Letter (mode 2) unless mode 1 is asked for.
    if(tabName === "short-pay" && searchParams.get("mode") !== "1" && searchParams.get("mode") !== "2") setSpMode(2);

    if(tabName === "training" && q){
      pendingTrainingQuery = q;
      applyTrainingQuery(q);
    }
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
    clearErrors("m1Error", ["m1Shop", "m1Veh"]);
    var shop = ($("m1Shop").value || "").trim();
    var veh = ($("m1Veh").value || "").trim();
    var claim = ($("m1Claim").value || "").trim();
    var email = ($("m1Email").value || "").trim();

    var missing = [];
    if(!shop) missing.push({ id: "m1Shop", label: "Your Shop Name" });
    if(!veh) missing.push({ id: "m1Veh", label: "Vehicle" });
    if(missing.length){
      showErrors("m1Error", missing);
      return;
    }

    var checked = [];
    document.querySelectorAll("#m1Checks input:checked").forEach(function(c){ checked.push("- " + c.value); });
    var nowStr = new Date().toLocaleString("en-US");
    var claimLine = claim ? (" | Claim/RO: " + claim) : "";
    var subj = "Day-1 Written Repair Plan & File Notice - " + veh + (claim ? " (Claim/RO: " + claim + ")" : "");
    var body = [
      "Date/Time Stamp: " + nowStr,
      "Shop: " + shop,
      "Vehicle: " + veh + claimLine,
      "",
      "Hello,",
      "",
      "This vehicle is currently in teardown at " + shop + ". To prevent repair delays and keep the file clear for all parties, our Day-1 documentation package is ready for your written review.",
      "",
      "Supporting documentation ready to attach below before sending:",
      checked.length ? checked.join("\n") : "- Complete Day-1 teardown notes, OEM procedures, and posted shop rate sheet",
      "",
      "Written Communication Preference: Please send all line approvals, denials, or requests for additional photos in writing by reply to this email so our file and the vehicle owner have an accurate written record.",
      "",
      "Please respond in writing within 2 business days so we can keep this repair moving without delay.",
      "",
      "Thank you,",
      shop
    ].join("\n");
    $("m1Out").textContent = "Subject: " + subj + "\n\n" + body;
    $("m1MailBtn").href = buildMailto(email, subj, body);
    $("m1Result").hidden = false;
    toast("Day-1 File Protection email ready");
  });
  $("m1CopyBtn").addEventListener("click", function(){ copyText($("m1Out").textContent); });

  function buildMode2Sections(cut, shop, veh, st, gapFmt){
    switch(cut){
      case "Posted Labor Rate Cut":
        return {
          insurer: "Our shop's posted labor rates at " + shop + " are publicly displayed at our front counter, apply uniformly to all customers, and reflect local skilled technician wages, equipment, and facility overhead. Your current estimate applies a lower rate, leaving an unpaid difference of " + gapFmt + " on this repair.\nPlease confirm in writing within 2 business days whether the carrier will pay our posted shop rate or leave the " + gapFmt + " balance for the vehicle owner to review before repairs proceed.",
          owner: shop + " charges its standard posted labor rate uniformly to every customer. Your insurer has currently approved a lower hourly rate on this estimate, leaving a " + gapFmt + " difference. You have the right to see your insurer's written position on this balance before we proceed."
        };
      case "Pre/Post Diagnostic Scan":
        return {
          insurer: "We have documented the vehicle manufacturer's requirement for pre- and post-repair diagnostic scans totaling " + gapFmt + " on this " + veh + " to identify fault codes and verify safety systems prior to delivery.\nPlease confirm written approval within 2 business days, or provide a written explanation of why the carrier is declining these diagnostic scans so the vehicle owner has a clear record.",
          owner: "Modern vehicles require pre- and post-repair electronic diagnostic scans to verify safety systems after a collision. Your insurer has currently left " + gapFmt + " unpaid for these scans. You have the right to see your insurer's written position before we proceed."
        };
      case "OEM Factory Repair Procedure":
        return {
          insurer: "We have documented the vehicle manufacturer's published repair procedures for this " + veh + " totaling " + gapFmt + ", which are necessary to restore structural integrity and safety systems to OEM specifications.\nPlease confirm written approval within 2 business days, or state in writing why the carrier is declining these manufacturer procedures so the vehicle owner has an accurate record.",
          owner: "Your vehicle manufacturer publishes specific repair steps required to restore crash safety properly. Your insurer has currently left " + gapFmt + " unpaid for these documented factory procedures. You have the right to review their written response before repairs proceed."
        };
      case "Blend / Refinish Operations":
        return {
          insurer: "We have documented the adjacent panel blending and refinish operations totaling " + gapFmt + " required on this " + veh + " to achieve a proper color match and durable finish consistent with estimating database standards.\nPlease confirm written approval within 2 business days, or provide a written explanation of any declined refinish lines so the vehicle owner can review the file.",
          owner: "Blending adjacent panels and completing full refinish steps are required so the repaired paint matches the rest of your vehicle properly. Your insurer has currently left " + gapFmt + " unpaid on these refinish operations."
        };
      case "ADAS Calibration / Aiming":
        return {
          insurer: "We have documented the manufacturer-specified ADAS sensor and camera calibration totaling " + gapFmt + " required on this " + veh + " following collision repair so driver-assistance and safety systems operate accurately.\nPlease confirm written approval within 2 business days, or provide a written explanation of why the carrier is declining calibration so the vehicle owner has a clear written record.",
          owner: "Your vehicle's safety sensors and cameras must be calibrated after collision repair so features like emergency braking and lane warnings work properly. Your insurer has currently left " + gapFmt + " unpaid for this required calibration."
        };
      case "OEM vs Aftermarket Parts":
        return {
          insurer: "We have documented a " + gapFmt + " difference on this " + veh + " between original manufacturer (OEM) replacement parts and non-OEM parts listed on the insurer's estimate, based on fit, finish, corrosion protection, and safety considerations.\nPlease confirm in writing within 2 business days whether the carrier will approve OEM parts or leave the " + gapFmt + " difference documented in writing for the vehicle owner to review.",
          owner: "There is a " + gapFmt + " difference between original factory (OEM) parts and the aftermarket or recycled parts listed on your insurer's estimate. You have the right to see your options and your insurer's written position before parts are ordered."
        };
      default:
        return {
          insurer: "We have documented teardown labor, posted storage, and administrative handling charges totaling " + gapFmt + " incurred on this " + veh + " in accordance with " + shop + "'s posted shop rates.\nPlease confirm written approval and payment within 2 business days, or provide a written line-by-line explanation of any disputed item so the file remains accurately documented.",
          owner: "Teardown, posted storage, and file handling charges totaling " + gapFmt + " have been incurred to inspect and document the damage to your vehicle. Your insurer has currently left this balance unpaid, and we are providing this written record so you can see where the claim stands."
        };
    }
  }

  $("m2BuildBtn").addEventListener("click", function(){
    clearErrors("m2Error", ["m2Shop", "m2State", "m2Veh", "m2Gap", "m2Cut"]);

    var shop = ($("m2Shop").value || "").trim();
    var st = ($("m2State").value || "").trim();
    var veh = ($("m2Veh").value || "").trim();
    var gapRaw = ($("m2Gap").value || "").trim();
    var gapNum = Number(gapRaw);
    var cut = ($("m2Cut").value || "").trim();
    var adjEmail = ($("m2Email").value || "").trim();
    var leadEmail = ($("m2LeadEmail").value || "").trim();

    var missing = [];
    if(!shop) missing.push({ id: "m2Shop", label: "Your Shop Name" });
    if(!st) missing.push({ id: "m2State", label: "State" });
    if(!veh) missing.push({ id: "m2Veh", label: "Vehicle" });
    if(!gapRaw || !isFinite(gapNum) || gapNum <= 0) missing.push({ id: "m2Gap", label: "Short-Pay Dollar Gap ($)" });
    if(!cut) missing.push({ id: "m2Cut", label: "What Insurance Cut" });

    if(missing.length){
      showErrors("m2Error", missing);
      return;
    }

    if(!memberActive && runsLeft() <= 0){
      $("paywallCard").hidden = false;
      $("paywallCard").scrollIntoView({ behavior: "smooth" });
      toast("3 free runs used. Unlock Whole-Shop Access below.");
      return;
    }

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

    var gapFmt = formatMoney(gapNum);
    var nowStr = new Date().toLocaleString("en-US");
    var sec = buildMode2Sections(cut, shop, veh, st, gapFmt);
    var subj = "Written Short-Pay Notice & Car Owner Summary - " + veh + " (" + gapFmt + " Balance)";
    var body = [
      "WRITTEN FILE NOTICE (" + nowStr + ")",
      "Shop: " + shop + " (" + st + ")",
      "Vehicle: " + veh,
      "Item in Question: " + cut,
      "Unpaid Balance: " + gapFmt,
      "",
      "Hello,",
      "",
      "1. WRITTEN NOTICE TO INSURER:",
      sec.insurer,
      "",
      "2. PLAIN-ENGLISH SUMMARY FOR THE VEHICLE OWNER:",
      sec.owner,
      "",
      "Please reply in writing to this email so all dates, dollar figures, and coverage decisions remain clearly documented for the file.",
      "",
      "Thank you,",
      shop
    ].join("\n");

    $("m2Out").textContent = "Subject: " + subj + "\n\n" + body;
    $("m2MailBtn").href = buildMailto(adjEmail, subj, body);
    $("m2Result").hidden = false;
    toast("Short-Pay Gap Letter ready");
  });
  $("m2CopyBtn").addEventListener("click", function(){ copyText($("m2Out").textContent); });

  // ---- TAB 2: TOTAL LOSS ----
  $("tlBuildBtn").addEventListener("click", function(){
    clearErrors("tlError", ["tlShop", "tlVeh", "tlAmt", "tlRate"]);

    var shop = ($("tlShop").value || "").trim();
    var veh = ($("tlVeh").value || "").trim();
    var claim = ($("tlClaim").value || "").trim();
    var amtRaw = ($("tlAmt").value || "").trim();
    var rateRaw = ($("tlRate").value || "").trim();
    var amtNum = Number(amtRaw);
    var rateNum = Number(rateRaw);
    var email = ($("tlEmail").value || "").trim();

    var missing = [];
    if(!shop) missing.push({ id: "tlShop", label: "Your Shop Name" });
    if(!veh) missing.push({ id: "tlVeh", label: "Vehicle" });
    if(!amtRaw || !isFinite(amtNum) || amtNum <= 0) missing.push({ id: "tlAmt", label: "Total Posted Charges ($)" });
    if(!rateRaw || !isFinite(rateNum) || rateNum <= 0) missing.push({ id: "tlRate", label: "Posted Daily Storage Rate ($/day)" });

    if(missing.length){
      showErrors("tlError", missing);
      return;
    }

    var amtFmt = formatMoney(amtNum);
    var rateFmt = formatMoney(rateNum);
    var nowStr = new Date().toLocaleString("en-US");
    var claimPart = claim ? (" | Claim #: " + claim) : "";
    var subj = "Written-Only Total Loss Invoice & Release Notice - " + veh + (claim ? " (Claim " + claim + ")" : "");
    var body = [
      "Date/Time Stamp: " + nowStr,
      "Shop: " + shop,
      "Vehicle: " + veh + claimPart,
      "Current Posted Charges Due: " + amtFmt,
      "Posted Daily Storage Rate: " + rateFmt + "/day",
      "",
      "Hello,",
      "",
      "Please note our written policy for total-loss vehicles at " + shop + ":",
      "",
      "1. WRITTEN COMMUNICATION ONLY: We do not negotiate posted charges by phone with third-party fee-auditing vendors. All communication must be in writing by email directly with the assigned licensed carrier representative.",
      "2. POSTED CHARGES & STORAGE ACCRUAL: Posted charges currently total " + amtFmt + ". Posted daily storage (" + rateFmt + "/day) continues to accrue each calendar day until full payment is received and the vehicle is picked up.",
      "3. CLEAN RELEASE: Upon receipt of full payment for posted charges and signed owner release, we will make the vehicle available immediately during business hours.",
      "",
      "Please reply in writing to confirm payment issuance and pickup scheduling.",
      "",
      "Thank you,",
      shop
    ].join("\n");
    $("tlOut").textContent = "Subject: " + subj + "\n\n" + body;
    $("tlMailBtn").href = buildMailto(email, subj, body);
    $("tlResult").hidden = false;
    toast("Total Loss Written Notice ready");
  });
  $("tlCopyBtn").addEventListener("click", function(){ copyText($("tlOut").textContent); });

  // ---- TAB 3: DAILY SALES PLAYS ----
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
    if(p.playId === "T6-07"){
      audioBtn.disabled = true;
      audioBtn.textContent = "Audio is not available for this play. Use the written script below.";
    } else {
      audioBtn.disabled = false;
      audioBtn.textContent = "Play Eric's Audio Narration (" + p.playId + ")";
    }
    $("trKicker").textContent = (isToday ? "Today's Counter Play" : "Selected Counter Play") + " \u00b7 " + p.playId;
    $("trTitle").textContent = p.title;
    $("trRule").textContent = p.why || p.opener || "Keep it calm, repeatable, and on paper.";
    var lines = Array.isArray(p.script) ? p.script : [String(p.script || "")];
    $("trScript").innerHTML = lines.map(function(l){
      var d = document.createElement("div"); d.textContent = l;
      return "<p>" + d.innerHTML + "</p>";
    }).join("");
  }

  audioBtn.addEventListener("click", function(){
    if(!activePlay || activePlay.playId === "T6-07") return;
    if(!audioEl.paused){
      audioEl.pause();
      audioBtn.textContent = "Resume Eric's Audio (" + activePlay.playId + ")";
      return;
    }
    var srcFull = (CFG.fullAudioBase || "audio/eric-full/") + activePlay.playId + ".mp3";
    var srcShort = (CFG.audioBase || "audio/eric/") + activePlay.playId + ".mp3";
    if(audioEl.getAttribute("data-pid") !== activePlay.playId){
      audioEl.setAttribute("data-pid", activePlay.playId);
      audioEl.src = srcFull;
      audioEl.onerror = function(){
        if(audioEl.src.indexOf("eric-full") !== -1){
          audioEl.src = srcShort;
          audioEl.play().catch(function(){});
          return;
        }
        audioBtn.textContent = "Audio is not available for this play. Use the written script below.";
      };
    }
    audioEl.play().then(function(){
      audioBtn.textContent = "Pause Eric's Audio (" + activePlay.playId + ")";
    }).catch(function(){
      toast("Audio clip unavailable for this play; use the written script below.");
    });
  });
  audioEl.addEventListener("ended", function(){
    if(activePlay) audioBtn.textContent = "Replay Eric's Audio (" + activePlay.playId + ")";
  });

  $("trCopyBtn").addEventListener("click", function(){
    if(!activePlay) return;
    var lines = Array.isArray(activePlay.script) ? activePlay.script.join("\n\n") : String(activePlay.script || "");
    copyText(activePlay.title + "\n\n" + lines);
  });
  $("trActionBtn").addEventListener("click", function(){
    var t = ((activePlay && (activePlay.title + " " + activePlay.sub)) || "").toLowerCase();
    if(t.indexOf("total") !== -1) switchTab("total-loss");
    else { switchTab("short-pay"); setSpMode(2); }
  });

  function scorePlay(p, needle){
    if(!needle) return 1;
    var title = (p.title || "").toLowerCase();
    var sub = (p.sub || "").toLowerCase();
    var why = (p.why || "").toLowerCase();
    var opener = (p.opener || "").toLowerCase();
    var script = (Array.isArray(p.script) ? p.script.join(" ") : String(p.script || "")).toLowerCase();
    var pid = (p.playId || "").toLowerCase();

    var terms = [needle];
    if(needle === "steer" || needle === "steering") terms.push("steering", "program shop", "their shop", "preferred shop", "drp");
    if(needle === "drp") terms.push("drp", "program shop", "preferred shop", "steering");
    if(needle === "keys") terms.push("drop-off", "drop off", "walk-in", "quote", "estimate", "steering");

    var score = 0;
    for(var i=0;i<terms.length;i++){
      var w = terms[i];
      if(sub.indexOf(w) !== -1) score += 10;
      if(title.indexOf(w) !== -1) score += 8;
      if(pid.indexOf(w) !== -1) score += 6;
      if(opener.indexOf(w) !== -1) score += 4;
      if(why.indexOf(w) !== -1) score += 3;
      if(script.indexOf(w) !== -1) score += 2;
    }
    if(score > 0 && (p.playId === "T4-02" || p.playId === "T2-07" || p.playId === "T6-07")) score += 15;
    return score;
  }

  function renderPlayList(q){
    var list = $("trList");
    var needle = (q || "").trim().toLowerCase();
    var scored = [];
    uniquePlays.forEach(function(p){
      var sc = scorePlay(p, needle);
      if(sc > 0) scored.push({ p: p, sc: sc });
    });
    if(needle){
      scored.sort(function(a, b){ return b.sc - a.sc; });
    }
    list.innerHTML = "";
    scored.forEach(function(item){
      var p = item.p;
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
    return scored.map(function(x){ return x.p; });
  }

  function applyTrainingQuery(q){
    if(!q) return;
    var inp = $("trSearch");
    if(inp) inp.value = q;
    var lib = $("trLibrary");
    if(lib) lib.open = true;
    if(uniquePlays.length){
      var matches = renderPlayList(q);
      if(matches.length) renderPlay(matches[0], false);
    }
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
      if(pendingTrainingQuery){
        applyTrainingQuery(pendingTrainingQuery);
      } else {
        var idx = dayOfYear() % uniquePlays.length;
        renderPlay(uniquePlays[idx], true);
        renderPlayList("");
      }
    }
  }).catch(function(){
    $("trTitle").textContent = "Reload to load Today's Play";
  });

  // ---- TAB 4: SHOP WINS WALL ----
  function renderLedger(d){
    var amt = Number(d.total_recovered || 15853);
    var cnt = Number(d.win_count || 2);
    $("wLedgerAmt").textContent = "$" + Math.round(amt).toLocaleString("en-US");
    $("wLedgerMeta").textContent = cnt.toLocaleString("en-US") + " verified " + (cnt === 1 ? "win" : "wins") + " logged in writing";

    var list = $("wList");
    list.innerHTML = "";
    (d.wins || []).forEach(function(w){
      var el = document.createElement("div");
      el.className = "win-item";
      var head = document.createElement("div"); head.className = "win-head";
      var a = document.createElement("div"); a.className = "win-amt"; a.textContent = "$" + Number(w.amount).toLocaleString("en-US") + " Recovered";
      var m = document.createElement("div"); m.className = "win-meta"; m.textContent = (w.win_type || "Shop Win") + " \u00b7 " + (w.state || "US") + " \u00b7 " + (w.shop_label || "Independent Shop");
      head.appendChild(a); head.appendChild(m);
      var p = document.createElement("p"); p.className = "muted"; p.style.marginBottom = "10px"; p.textContent = w.summary || "";
      var shareBtn = document.createElement("button");
      shareBtn.type = "button"; shareBtn.className = "btn-sm"; shareBtn.textContent = "Copy Shareable Win Card";
      shareBtn.addEventListener("click", function(){
        var cardTxt = "$" + Number(w.amount).toLocaleString("en-US") + " recovered in writing (" + (w.win_type || "Collision Closer") + ", zero phone haggling).\n\nRun 1 free car: https://collisioncloser.com/";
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
        toast("Win added to the Shop Wins Wall!");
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
      if($("startCourseBtn")) $("startCourseBtn").classList.remove("on");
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
      if($("startCourseBtn")) $("startCourseBtn").classList.remove("on");
      switchTab("total-loss");
      setTimeout(function(){
        var el = $("tlShop");
        if(el){ el.scrollIntoView({ behavior: "smooth", block: "center" }); el.focus(); }
      }, 120);
    });
  }
  if($("startCourseBtn")){
    $("startCourseBtn").addEventListener("click", function(){
      $("startCourseBtn").classList.add("on");
      if($("startShortPayBtn")) $("startShortPayBtn").classList.remove("on");
      if($("startTotalLossBtn")) $("startTotalLossBtn").classList.remove("on");
      switchTab("training");
      var tr = $("panel-training");
      if(tr) tr.scrollIntoView({behavior:"smooth", block:"start"});
    });
  }
  document.querySelectorAll(".js-go-training").forEach(function(btn){
    btn.addEventListener("click", function(){ switchTab("training"); });
  });

  applyHash();
  initAuth();
  loadLedger();
})();
