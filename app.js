"use strict";
var $ = function (id) { return document.getElementById(id); };
var home = null;
var session = null;
var savedStudent = null;
try { savedStudent = JSON.parse(localStorage.getItem("madrassaSavedStudent") || "null"); } catch (e) { savedStudent = null; }
if (!savedStudent) {
  // Older version saved the full session; keep only id + name, PIN unlocks it.
  try {
    var oldSession = JSON.parse(localStorage.getItem("madrassaStudent") || "null");
    if (oldSession && oldSession.id) savedStudent = { id: oldSession.id, name: oldSession.name || "" };
  } catch (e) {}
  localStorage.removeItem("madrassaStudent");
}

function api(action, params) {
  return new Promise(function (resolve, reject) {
    if (!CONFIG.API_URL || CONFIG.API_URL.indexOf("PASTE_") === 0) {
      reject(new Error("ആപ്പ് ഇനിയും സെറ്റ് ചെയ്തിട്ടില്ല. ഉസ്താദിനോട് പറയൂ."));
      return;
    }
    var cb = "cb" + Date.now() + Math.floor(Math.random() * 100000);
    var q = ["action=" + encodeURIComponent(action), "callback=" + cb];
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v !== undefined && v !== null) q.push(k + "=" + encodeURIComponent(typeof v === "object" ? JSON.stringify(v) : v));
    });
    var s = document.createElement("script");
    var timer = setTimeout(function () { cleanup(); reject(new Error("ഇന്റർനെറ്റ് കിട്ടിയില്ല. വീണ്ടും ശ്രമിക്കൂ.")); }, 30000);
    function cleanup() { clearTimeout(timer); delete window[cb]; if (s.parentNode) s.parentNode.removeChild(s); }
    window[cb] = function (data) { cleanup(); resolve(data); };
    s.onerror = function () { cleanup(); reject(new Error("ഇന്റർനെറ്റ് കിട്ടിയില്ല. വീണ്ടും ശ്രമിക്കൂ.")); };
    s.src = CONFIG.API_URL + "?" + q.join("&");
    document.body.appendChild(s);
  });
}
function busy(form, on) {
  var b = form.querySelector("button[type=submit], button:not([type])");
  if (!b) return;
  if (on) { b.dataset.label = b.textContent; b.textContent = "കാത്തിരിക്കുക..."; b.disabled = true; }
  else { b.textContent = b.dataset.label || b.textContent; b.disabled = false; }
}
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function show(view) {
  ["todayView", "quizView", "yaseenView", "haddadView", "marksView"].forEach(function (v) {
    $(v).classList.toggle("hide", v !== view);
  });
  Array.prototype.forEach.call(document.querySelectorAll("#mainNav button"), function (b) {
    b.classList.toggle("on", b.getAttribute("data-view") === view);
  });
  window.scrollTo(0, 0);
}
Array.prototype.forEach.call(document.querySelectorAll("#mainNav button"), function (b) {
  b.addEventListener("click", function () { show(b.getAttribute("data-view")); });
});
function showAuthTab(login) {
  $("tabLogin").classList.toggle("on", login); $("tabReg").classList.toggle("on", !login);
  $("loginForm").classList.toggle("hide", !login); $("regForm").classList.toggle("hide", login);
  $("setPinForm").classList.add("hide"); $("authErr").textContent = "";
}
$("tabReg").addEventListener("click", function () { showAuthTab(false); });
$("tabLogin").addEventListener("click", function () { showAuthTab(true); });
$("showSetPin").addEventListener("click", function () {
  $("loginForm").classList.add("hide"); $("regForm").classList.add("hide");
  $("setPinForm").classList.remove("hide"); $("authErr").textContent = "";
});
function refreshSavedStudent() {
  var line = $("savedStudentLine");
  if (savedStudent && savedStudent.id) {
    line.textContent = "അസ്സലാമു അലൈക്കും, " + (savedStudent.name || "") + " PIN നൽകുക.";
    line.classList.remove("hide"); $("switchStudent").classList.remove("hide");
  } else {
    line.classList.add("hide"); $("switchStudent").classList.add("hide");
  }
}
$("switchStudent").addEventListener("click", function () {
  savedStudent = null; localStorage.removeItem("madrassaSavedStudent");
  refreshSavedStudent(); $("loginPin").value = ""; $("loginPin").focus();
});
refreshSavedStudent();

function authDone(data) {
  if (!data || !data.ok) { $("authErr").textContent = (data && data.error) || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
  session = { id: data.student.id, token: data.token, name: data.student.name };
  localStorage.setItem("madrassaSession", JSON.stringify(session));
  savedStudent = { id: data.student.id, name: data.student.name };
  localStorage.setItem("madrassaSavedStudent", JSON.stringify(savedStudent));
  localStorage.removeItem("madrassaStudent");
  refreshSavedStudent();
  loadHome();
}
function pinPairOk(pin, pin2) {
  if (!/^[0-9]{4}$/.test(pin)) { $("authErr").textContent = "PIN 4 അക്കം വേണം."; return false; }
  if (pin !== pin2) { $("authErr").textContent = "രണ്ട് PIN-ഉം ഒരുപോലെ അല്ല. വീണ്ടും നൽകുക."; return false; }
  return true;
}
$("regForm").addEventListener("submit", function (e) {
  e.preventDefault(); if (e.target.dataset.busy) return; e.target.dataset.busy = "1"; busy(e.target, true); $("authErr").textContent = "";
  var pin = $("regPin").value.trim();
  if (!pinPairOk(pin, $("regPin2").value.trim())) return;
  api("register", { name: $("regName").value.trim(), roll: $("regRoll").value.trim(),
    mobile: $("regMobile").value.trim(), pin: pin })
    .then(function (d) { delete e.target.dataset.busy; busy(e.target, false); authDone(d); }).catch(function (err) { delete e.target.dataset.busy; busy(e.target, false); $("authErr").textContent = err.message; });
});
$("loginForm").addEventListener("submit", function (e) {
  e.preventDefault(); if (e.target.dataset.busy) return; e.target.dataset.busy = "1"; busy(e.target, true); $("authErr").textContent = "";
  var pin = $("loginPin").value.trim();
  if (!/^[0-9]{4}$/.test(pin)) { $("authErr").textContent = "PIN 4 അക്കം വേണം."; return; }
  api("loginPin", { pin: pin, id: savedStudent ? savedStudent.id : "" })
    .then(function (d) { delete e.target.dataset.busy; busy(e.target, false); authDone(d); }).catch(function (err) { delete e.target.dataset.busy; busy(e.target, false); $("authErr").textContent = err.message; });
});
$("setPinForm").addEventListener("submit", function (e) {
  e.preventDefault(); if (e.target.dataset.busy) return; e.target.dataset.busy = "1"; busy(e.target, true); $("authErr").textContent = "";
  var pin = $("setPinPin").value.trim();
  if (!pinPairOk(pin, $("setPinPin2").value.trim())) return;
  api("setPin", { roll: $("setPinRoll").value.trim(), mobile: $("setPinMobile").value.trim(), pin: pin })
    .then(function (d) { delete e.target.dataset.busy; busy(e.target, false); authDone(d); }).catch(function (err) { delete e.target.dataset.busy; busy(e.target, false); $("authErr").textContent = err.message; });
});
$("logoutBtn").addEventListener("click", function () {
  session = null; home = null; localStorage.removeItem("madrassaSession");
  $("mainNav").classList.add("hide"); show("todayView"); $("todayView").classList.add("hide");
  $("roleView").classList.add("hide"); $("authView").classList.remove("hide");
  showAuthTab(true); refreshSavedStudent(); $("loginPin").value = "";
});

function taskRow(icon, title, desc, done, view) {
  return '<div class="task' + (done ? " doneTask" : "") + '"><div class="icon">' + icon + '</div><div class="grow"><b>' + esc(title) + '</b><p>' + esc(desc) + '</p></div>' +
    '<button type="button" data-go="' + view + '">' +
    (done ? '<span class="done">കഴിഞ്ഞു ✓</span>' : '<span class="todo">ചെയ്യുക →</span>') + "</button></div>";
}
function loadHome() {
  if (!session) return;
  api("home", { id: session.id, token: session.token }).then(function (data) {
    if (!data.ok) { $("authErr").textContent = data.error || "വീണ്ടും ലോഗിൻ ചെയ്യുക."; return; }
    home = data;
    $("authView").classList.add("hide"); $("roleView").classList.add("hide"); $("mainNav").classList.remove("hide");
    $("dateLine").textContent = data.dateText + " · അഞ്ചാം ക്ലാസ്";
    $("hello").textContent = "അസ്സലാമു അലൈക്കും, " + data.student.name + " ";
    $("dayLine").textContent = "ദിവസം " + data.day + " / 10 · ഇന്ന് 3 കാര്യങ്ങൾ ചെയ്യണം";
    var t = data.today;
    var doneCount = [t.quiz, t.yaseen, t.haddad].filter(Boolean).length;
    $("stars").textContent = "★".repeat(doneCount) + "☆".repeat(3 - doneCount);
    $("progressBar").style.width = Math.round(doneCount * 100 / 3) + "%";
    $("progressText").textContent = doneCount === 3 ? "ഇന്നത്തെ എല്ലാ ജോലികളും പൂർത്തിയായി. മാഷാ അല്ലാഹ്." : doneCount + " / 3 കഴിഞ്ഞു. ബാക്കിയുള്ളവയും പൂർത്തിയാക്കുക.";
    $("taskList").innerHTML =
      taskRow("ചോ", "ഇന്നത്തെ ചോദ്യങ്ങൾ", data.quizTitle + " · " + data.questions.length + " ചോദ്യങ്ങൾ", t.quiz, "quizView") +
      taskRow("യാ", "സൂറത്തു യാസീൻ", data.yaseenText, t.yaseen, "yaseenView") +
      taskRow("ഹ", "ഹദ്ദാദ്", "മുഴുവൻ ഹദ്ദാദ് ഓതുക", t.haddad, "haddadView");
      taskRow("ഖു", "ഖുർആൻ പാരായണം", data.quranPortion, t.quran, "quranView");
    Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (b) {
      b.addEventListener("click", function () { show(b.getAttribute("data-go")); });
    });
    var voiceNotes = (data.voices || []).map(function (v) {
      return "<p>" + esc(v.date) + " · AI മാർക്ക്: <b>" + esc(v.mark) + " / 10</b><br>" + esc(v.feedback) + "</p>";
    }).join("");
    $("notes").innerHTML = voiceNotes + (data.feedback.length
      ? data.feedback.map(function (f) { return "<p>" + esc(f.text) + ' <span class="small">(' + esc(f.date) + ")</span></p>"; }).join("")
      : (voiceNotes ? "" : '<p class="small">ഇപ്പോൾ കുറിപ്പ് ഇല്ല.</p>'));
    renderQuiz(); renderYaseen(); renderHaddad(); renderMarks();
    
    show("todayView");
  }).catch(function (err) { $("authErr").textContent = err.message; });
}

function renderQuiz() {
  $("quizTitle").textContent = "ഇന്നത്തെ ചോദ്യങ്ങൾ — " + home.quizTitle;
  $("quizSub").textContent = home.questions.length + " ചോദ്യങ്ങൾ. ശരിയായ ഉത്തരം തിരഞ്ഞെടുക്കുക.";
  $("quizResult").innerHTML = ""; $("quizErr").textContent = "";
  $("quizList").innerHTML = home.questions.length ? home.questions.map(function (q, i) {
    return '<div class="q"><p>' + (i + 1) + ". " + esc(q.question) + ' <span class="small">(' + esc(q.subject) + ")</span></p>" +
      q.options.map(function (o, j) {
        return '<label class="opt"><input type="radio" name="q' + q.id + '" value="' + j + '">' + esc(o) + "</label>";
      }).join("") + "</div>";
  }).join("") : "<p>ഇന്ന് ചോദ്യം ഇല്ല. </p>";
  $("quizSubmit").style.display = home.questions.length ? "" : "none";
}
$("quizSubmit").addEventListener("click", function () {
  var answers = [], missing = 0;
  home.questions.forEach(function (q) {
    var picked = document.querySelector('input[name="q' + q.id + '"]:checked');
    if (!picked) missing++; else answers.push({ id: q.id, choice: Number(picked.value) });
  });
  if (missing) { $("quizErr").textContent = missing + " ചോദ്യത്തിന് ഉത്തരം ഇല്ല. എല്ലാം ചെയ്യുക."; return; }
  $("quizErr").textContent = "";
  api("submitQuiz", { id: session.id, token: session.token, answers: answers }).then(function (data) {
    if (!data.ok) { $("quizErr").textContent = data.error; return; }
    $("quizResult").innerHTML = '<p class="ok">മാർക്ക്: ' + data.mark + " / " + data.total + "</p>" +
      data.results.map(function (r, i) {
        return "<p>" + (i + 1) + ". " + (r.correct ? "ശരിയാണ്" : "തെറ്റാണ്. ശരിയുത്തരം: " + esc(r.correctText)) +
          '<br><span class="small">' + esc(r.explanation) + "</span></p>";
      }).join("");
    loadHomeKeep("quizView");
  }).catch(function (err) { $("quizErr").textContent = err.message; });
});
function loadHomeKeep(view) {
  api("home", { id: session.id, token: session.token }).then(function (data) {
    if (data.ok) { home = data; renderMarks(); renderYaseen(); }
    show(view);
  });
}

function renderYaseen() {
  $("yaseenRange").innerHTML = "<b>" + esc(home.yaseenText) + "</b>";
  var nums = [];
  for (var n = home.yaseenFrom; n <= home.yaseenTo; n++) nums.push(n);
  $("ayatPick").innerHTML = nums.map(function (n) {
    return '<span class="ayat"><label><input type="checkbox" class="wrongAyat" value="' + n + '"> ' + n + "</label></span>";
  }).join("");
  renderRepeats();
}
function renderRepeats() {
  var reps = home.repeats || [];
  $("repeatBox").innerHTML = reps.length
    ? "<p><b>വീണ്ടും ഓതേണ്ട ആയത്തുകൾ:</b></p>" + reps.map(function (n) {
        return '<p>ആയത്ത് ' + n + ' <button type="button" class="btn2" style="border:0;border-radius:9px;padding:8px 12px;font-weight:800;cursor:pointer" data-clear="' + n + '">ശരിയായി ഓതി ✓</button></p>';
      }).join("")
    : "";
  Array.prototype.forEach.call(document.querySelectorAll("[data-clear]"), function (b) {
    b.addEventListener("click", function () {
      api("clearAyat", { id: session.id, token: session.token, ayat: b.getAttribute("data-clear") }).then(function (data) {
        $("yaseenMsg").textContent = data.message || data.error || "";
        loadHomeKeep("yaseenView");
      });
    });
  });
}
$("yaseenSubmit").addEventListener("click", function () {
  var wrong = Array.prototype.map.call(document.querySelectorAll(".wrongAyat:checked"), function (c) { return Number(c.value); });
  api("submitDaily", { id: session.id, token: session.token, type: "yaseen", wrongAyat: wrong }).then(function (data) {
    $("yaseenMsg").textContent = data.message || data.error || "";
    loadHomeKeep("yaseenView");
  }).catch(function (err) { $("yaseenMsg").textContent = err.message; });
});

function renderHaddad() {
  $("haddadSched").innerHTML = home.haddadPlan.map(function (p) {
    return '<div class="' + (p.day === home.day ? "today" : "") + '">ദിവസം ' + p.day + ": മുഴുവൻ ഹദ്ദാദ് ഓതുക</div>";
  }).join("");
}
$("haddadSubmit").addEventListener("click", function () {
  api("submitDaily", { id: session.id, token: session.token, type: "haddad", wrongText: $("haddadWrong").value.trim() }).then(function (data) {
    $("haddadMsg").textContent = data.message || data.error || "";
    loadHomeKeep("haddadView");
  }).catch(function (err) { $("haddadMsg").textContent = err.message; });
});

function renderMarks() {
  var names = { quiz: "ചോദ്യങ്ങൾ", yaseen: "യാസീൻ", haddad: "ഹദ്ദാദ്", quran: "ഖുർആൻ" };
  $("marksList").innerHTML = home.marks.length ? home.marks.map(function (m) {
    return '<div class="mark"><span>' + esc(m.date) + " · " + esc(names[m.type] || m.type) + "</span><b>" + m.mark + " / " + m.total + "</b></div>";
  }).join("") : '<p class="small">ഇപ്പോൾ മാർക്ക് ഇല്ല. ഇന്ന് പഠിക്കാം.</p>';
}


// ---------- Voice recording (WAV, AI-friendly) ----------
function encodeWav(buffers, sampleRate) {
  var length = buffers.reduce(function (s, b) { return s + b.length; }, 0);
  var pcm = new Float32Array(length), offset = 0;
  buffers.forEach(function (b) { pcm.set(b, offset); offset += b.length; });
  var ratio = sampleRate / 16000, outLen = Math.floor(length / ratio);
  var out = new Int16Array(outLen);
  for (var i = 0; i < outLen; i++) {
    var v = pcm[Math.floor(i * ratio)];
    out[i] = Math.max(-1, Math.min(1, v)) * 32767;
  }
  var buffer = new ArrayBuffer(44 + out.length * 2), view = new DataView(buffer);
  function str(o, s) { for (var j = 0; j < s.length; j++) view.setUint8(o + j, s.charCodeAt(j)); }
  str(0, "RIFF"); view.setUint32(4, 36 + out.length * 2, true); str(8, "WAVEfmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true); view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); str(36, "data");
  view.setUint32(40, out.length * 2, true);
  out.forEach(function (v, j) { view.setInt16(44 + j * 2, v, true); });
  return new Blob([buffer], { type: "audio/wav" });
}
["yaseen", "haddad"].forEach(function (type) {
  var btn = $("recBtn-" + type), send = $("recSend-" + type), msg = $("recMsg-" + type), audioEl = $("recAudio-" + type);
  var ctx = null, stream = null, buffers = [], blob = null, state = "idle", processor = null, sampleRate = 44100, timer = null, seconds = 0;
  send.classList.add("hide");
  function setBtn(text, cls) { btn.textContent = text; btn.className = "btn recMain " + cls; btn.disabled = false; }
  setBtn("🎙 ഓതി റെക്കോർഡ് ചെയ്യുക", "recStart");
  function startRec() {
    if (!navigator.mediaDevices) { msg.textContent = "ഈ ഫോണിൽ റെക്കോർഡ് ചെയ്യാൻ കഴിയില്ല."; return; }
    btn.disabled = true; msg.textContent = "മൈക്ക് തുറക്കുന്നു...";
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
      stream = s; buffers = []; blob = null; seconds = 0;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.resume) ctx.resume();
      sampleRate = ctx.sampleRate || 44100;
      var source = ctx.createMediaStreamSource(stream);
      processor = ctx.createScriptProcessor(4096, 1, 1);
      processor.onaudioprocess = function (e) { buffers.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
      source.connect(processor); processor.connect(ctx.destination);
      state = "recording";
      setBtn("⏹ നിർത്തുക", "recStop");
      msg.innerHTML = "<b>🔴 റെക്കോർഡ് ചെയ്യുന്നു... ഓതുക.</b> <span id='recTime-" + type + "'>0:00</span>";
      timer = setInterval(function () {
        seconds++;
        var el = $("recTime-" + type);
        if (el) el.textContent = Math.floor(seconds / 60) + ":" + ("0" + (seconds % 60)).slice(-2);
        if (seconds >= 180) stopRec();
      }, 1000);
    }).catch(function () {
      state = "idle"; setBtn("🎙 ഓതി റെക്കോർഡ് ചെയ്യുക", "recStart");
      msg.textContent = "മൈക്ക് അനുവദിക്കുക (Allow). എന്നിട്ട് വീണ്ടും ശ്രമിക്കുക.";
    });
  }
  function stopRec() {
    clearInterval(timer);
    processor.disconnect(); stream.getTracks().forEach(function (t) { t.stop(); });
    blob = encodeWav(buffers, sampleRate); ctx.close();
    audioEl.src = URL.createObjectURL(blob); audioEl.classList.remove("hide");
    state = "recorded";
    setBtn("📤 അയയ്ക്കുക", "recSendBtn");
    msg.innerHTML = "കേട്ട് നോക്കുക. ശരിയാണെങ്കിൽ <b>അയയ്ക്കുക</b> തിരഞ്ഞെടുക്കുക. " +
      "<a href='#' id='recAgain-" + type + "'>വീണ്ടും റെക്കോർഡ് ചെയ്യുക</a>";
    $("recAgain-" + type).addEventListener("click", function (e) {
      e.preventDefault(); audioEl.classList.add("hide"); startRec();
    });
  }
  function sendRec() {
    if (!blob) return;
    state = "sending"; btn.disabled = true; btn.textContent = "അയയ്ക്കുന്നു... കാത്തിരിക്കുക";
    msg.innerHTML = "<b>AI കേൾക്കുന്നു...</b> സാധാരണ 10–20 സെക്കൻഡ് എടുക്കും.";
    var reader = new FileReader();
    reader.onload = function () {
      var beforeIds = {};
      (home && home.voices || []).forEach(function (v) { beforeIds[v.id] = true; });
      var form = document.createElement("form");
      form.method = "POST"; form.action = CONFIG.API_URL; form.target = "voiceFrame"; form.style.display = "none";
      var input = document.createElement("input"); input.name = "payload";
      input.value = JSON.stringify({ action: "uploadVoice", id: session.id, token: session.token,
        type: type, mime: "audio/wav", audio: String(reader.result).split(",")[1] });
      form.appendChild(input); document.body.appendChild(form); form.submit(); form.remove();
      var tries = 0;
      var poll = setInterval(function () {
        tries++;
        api("voiceStatus", { id: session.id, token: session.token }).then(function (data) {
          var v = data.ok && data.voices && data.voices.filter(function (x) { return !beforeIds[x.id]; })[0];
          if (v) {
            clearInterval(poll); state = "idle"; blob = null;
            if (home) home.voices = data.voices;
            setBtn("🎙 വീണ്ടും ഓതി റെക്കോർഡ് ചെയ്യുക", "recStart");
            msg.innerHTML = "<b>AI മാർക്ക്: " + esc(v.mark) + " / 10</b><br>" + esc(v.feedback || "");
            loadHomeKeep();
          } else if (tries >= 30) {
            clearInterval(poll); state = "recorded";
            setBtn("📤 വീണ്ടും അയയ്ക്കുക", "recSendBtn");
            msg.innerHTML = "<b>ഫീഡ്‌ബാക്ക് കിട്ടിയില്ല.</b> ശബ്ദം വ്യക്തമല്ലായിരിക്കാം, അല്ലെങ്കിൽ നെറ്റ് വേഗത കുറവാണ്. വീണ്ടും അയയ്ക്കുക, അല്ലെങ്കിൽ ഉസ്താദിനോട് പറയുക.";
          }
        }).catch(function () {});
      }, 2000);
    };
    reader.readAsDataURL(blob);
  }
  btn.addEventListener("click", function () {
    if (state === "idle") startRec();
    else if (state === "recording") stopRec();
    else if (state === "recorded") sendRec();
  });
});

/* One page, both logins */
var teacherToken = localStorage.getItem("madrassaTeacherToken") || sessionStorage.getItem("madrassaTeacherToken") || "";
if (teacherToken) localStorage.setItem("madrassaTeacherToken", teacherToken);
function tickT(b){return b?"✓":"—";}
$("roleStudent").addEventListener("click",function(){$("roleView").classList.add("hide");$("authView").classList.remove("hide");});
$("roleTeacher").addEventListener("click",function(){if(teacherToken){loadTeacher();}else{$("roleView").classList.add("hide");$("teacherAuthView").classList.remove("hide");}});
$("studentBack").addEventListener("click",function(){$("authView").classList.add("hide");$("roleView").classList.remove("hide");});
$("teacherBack").addEventListener("click",function(){$("teacherAuthView").classList.add("hide");$("roleView").classList.remove("hide");});
$("teacherLoginForm").addEventListener("submit",function(e){e.preventDefault();$("teacherAuthErr").textContent="";
 api("teacherLogin",{username:$("teacherUsername").value.trim(),password:$("teacherPassword").value}).then(function(d){
  if(!d.ok){$("teacherAuthErr").textContent=d.error||"തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ.";return;}
  teacherToken=d.token;localStorage.setItem("madrassaTeacherToken",teacherToken);$("teacherPassword").value="";loadTeacher();
 }).catch(function(err){$("teacherAuthErr").textContent=err.message;});});
function loadTeacher(){api("teacherData",{token:teacherToken}).then(function(d){
 if(!d.ok){teacherToken="";localStorage.removeItem("madrassaTeacherToken");sessionStorage.removeItem("madrassaTeacherToken");$("teacherDashView").classList.add("hide");$("roleView").classList.add("hide");$("teacherAuthView").classList.remove("hide");$("teacherAuthErr").textContent=d.error||"വീണ്ടും ലോഗിൻ ചെയ്യുക.";return;}
 $("roleView").classList.add("hide");$("teacherAuthView").classList.add("hide");$("teacherDashView").classList.remove("hide");
 $("teacherDashSub").textContent=d.dateText+" · ദിവസം "+d.day+" / 10 · "+d.students.length+" കുട്ടികൾ";
 $("teacherStudentList").innerHTML=d.students.length?"<table><tr><th>കുട്ടി</th><th>ചോദ്യം</th><th>യാസീൻ</th><th>ഹദ്ദാദ്</th><th>ഖുർആൻ</th><th>മാർക്ക്</th><th></th></tr>"+d.students.map(function(s){return "<tr><td><b>"+esc(s.name)+"</b><br><span class='small'>റോൾ "+esc(s.roll)+(s.mobile?"<br>"+esc(s.mobile):"")+(s.repeats.length?"<br>വീണ്ടും: ആയത്ത് "+s.repeats.join(", "):"")+"</span></td><td>"+tickT(s.today.quiz)+"</td><td>"+tickT(s.today.yaseen)+"</td><td>"+tickT(s.today.haddad)+"</td><td>"+tickT(s.today.quran)+"</td><td>"+esc(s.recentMarks)+"</td><td><button type='button' class='removeBtn' data-remove-student='"+esc(s.id)+"' data-student-name='"+esc(s.name)+"'>നീക്കൂ</button></td></tr>";}).join("")+"</table>":'<p class="small">ഇപ്പോൾ കുട്ടികൾ ഇല്ല.</p>';
 $("teacherVoiceList").innerHTML=(d.voices&&d.voices.length)?d.voices.map(function(v){return "<p><b>"+esc(v.name)+"</b> · "+esc(v.date)+" · "+esc(v.portion)+"<br>AI മാർക്ക്: <b>"+esc(v.mark)+" / 10</b> · "+esc(v.feedback)+'<br><a href="'+esc(v.fileUrl)+'" target="_blank">ശബ്ദരേഖ കേൾക്കുക</a></p>';}).join(""):'<p class="small">ഇപ്പോൾ വോയ്സ് ഇല്ല.</p>';
 $("teacherFbStudent").innerHTML=d.students.map(function(s){return '<option value="'+esc(s.id)+'">'+esc(s.name)+" (റോൾ "+esc(s.roll)+")</option>";}).join("");
}).catch(function(err){$("teacherAuthErr").textContent=err.message;});}
$("teacherFbSend").addEventListener("click",function(){api("teacherFeedback",{token:teacherToken,studentId:$("teacherFbStudent").value,text:$("teacherFbText").value.trim()}).then(function(d){$("teacherFbMsg").textContent=d.ok?"കുറിപ്പ് അയച്ചു ✓":(d.error||"തെറ്റാണ്.");if(d.ok)$("teacherFbText").value="";});});
$("teacherAddForm").addEventListener("submit",function(e){e.preventDefault();$("teacherAddMsg").textContent="";
 api("teacherAddStudent",{token:teacherToken,name:$("teacherAddName").value.trim(),roll:$("teacherAddRoll").value.trim(),mobile:$("teacherAddMobile").value.trim(),pin:$("teacherAddPin").value.trim()}).then(function(d){
  if(!d.ok){$("teacherAddMsg").textContent=d.error||"തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ.";return;}
  $("teacherAddMsg").textContent=d.message||"കുട്ടിയെ ചേർത്തു ✓";
  $("teacherAddName").value="";$("teacherAddRoll").value="";$("teacherAddMobile").value="";$("teacherAddPin").value="";loadTeacher();
 }).catch(function(err){$("teacherAddMsg").textContent=err.message;});});
$("teacherStudentList").addEventListener("click",function(e){
 var b=e.target.closest?e.target.closest("[data-remove-student]"):null;if(!b)return;
 var name=b.getAttribute("data-student-name")||"ഈ കുട്ടി";
 if(!window.confirm(name+" നീക്കണോ? മാർക്കും വോയ്സും എല്ലാം പോകും."))return;
 b.disabled=true;$("teacherStudentMsg").textContent="";
 api("teacherRemoveStudent",{token:teacherToken,studentId:b.getAttribute("data-remove-student")}).then(function(d){
  if(!d.ok){b.disabled=false;$("teacherStudentMsg").textContent=d.error||"തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ.";return;}
  $("teacherStudentMsg").textContent=d.message||"നീക്കി ✓";loadTeacher();
 }).catch(function(err){b.disabled=false;$("teacherStudentMsg").textContent=err.message;});});
$("teacherRefresh").addEventListener("click",loadTeacher);
$("teacherLogout").addEventListener("click",function(){teacherToken="";localStorage.removeItem("madrassaTeacherToken");sessionStorage.removeItem("madrassaTeacherToken");$("teacherDashView").classList.add("hide");$("roleView").classList.add("hide");$("teacherAuthView").classList.remove("hide");});

$("teacherClearAll").addEventListener("click",function(){
 if(!window.confirm("എല്ലാ ഡെമോ ഡാറ്റയും മായ്ക്കണോ?"))return;
 if(!window.confirm("ഉറപ്പാണോ? ഈ പ്രവർത്തനം തിരികെ എടുക്കാനാവില്ല."))return;
 var b=$("teacherClearAll");b.disabled=true;$("teacherClearMsg").textContent="മായ്ക്കുന്നു...";
 api("teacherClearAllData",{token:teacherToken,confirm:"CLEAR"}).then(function(d){
  b.disabled=false;$("teacherClearMsg").textContent=d.ok?(d.message||"മായ്ച്ചു."):(d.error||"മായ്ക്കാൻ കഴിഞ്ഞില്ല.");if(d.ok)loadTeacher();
 }).catch(function(e){b.disabled=false;$("teacherClearMsg").textContent=e.message;});
});

// Saved login: open straight to home, no PIN typing every time.
try {
  var savedSession = JSON.parse(localStorage.getItem("madrassaSession") || "null");
  if (savedSession && savedSession.id && savedSession.token) {
    session = savedSession;
    $("roleView").classList.add("hide"); $("authView").classList.add("hide");
    $("todayView").classList.remove("hide");
    $("hello").textContent = "അസ്സലാമു അലൈക്കും, " + (savedSession.name || "");
    $("dayLine").textContent = "തുറക്കുന്നു... കാത്തിരിക്കുക.";
    loadHome();
  }
} catch (e) {}
