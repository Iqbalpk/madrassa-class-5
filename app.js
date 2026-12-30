"use strict";
var $ = function (id) { return document.getElementById(id); };
var home = null;
var session = null;
try { session = JSON.parse(localStorage.getItem("madrassaStudent") || "null"); } catch (e) { session = null; }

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
function esc(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function show(view) {
  ["todayView", "quizView", "yaseenView", "haddadView", "quranView", "marksView"].forEach(function (v) {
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
$("tabReg").addEventListener("click", function () {
  $("tabReg").classList.add("on"); $("tabLogin").classList.remove("on");
  $("regForm").classList.remove("hide"); $("loginForm").classList.add("hide");
});
$("tabLogin").addEventListener("click", function () {
  $("tabLogin").classList.add("on"); $("tabReg").classList.remove("on");
  $("loginForm").classList.remove("hide"); $("regForm").classList.add("hide");
});

function authDone(data) {
  if (!data || !data.ok) { $("authErr").textContent = (data && data.error) || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
  session = { id: data.student.id, token: data.token, name: data.student.name };
  localStorage.setItem("madrassaStudent", JSON.stringify(session));
  loadHome();
}
$("regForm").addEventListener("submit", function (e) {
  e.preventDefault(); $("authErr").textContent = "";
  api("register", { name: $("regName").value.trim(), roll: $("regRoll").value.trim(), mobile: $("regMobile").value.trim() })
    .then(authDone).catch(function (err) { $("authErr").textContent = err.message; });
});
$("loginForm").addEventListener("submit", function (e) {
  e.preventDefault(); $("authErr").textContent = "";
  api("login", { roll: $("loginRoll").value.trim(), mobile: $("loginMobile").value.trim() })
    .then(authDone).catch(function (err) { $("authErr").textContent = err.message; });
});
$("logoutBtn").addEventListener("click", function () {
  session = null; home = null; localStorage.removeItem("madrassaStudent");
  $("authView").classList.remove("hide"); $("mainNav").classList.add("hide"); show("todayView");
  $("todayView").classList.add("hide");
});

function taskRow(icon, title, desc, done, view) {
  return '<div class="task' + (done ? " doneTask" : "") + '"><div class="icon">' + icon + '</div><div class="grow"><b>' + esc(title) + '</b><p>' + esc(desc) + '</p></div>' +
    '<button type="button" data-go="' + view + '">' +
    (done ? '<span class="done">കഴിഞ്ഞു ✓</span>' : '<span class="todo">ചെയ്യൂ →</span>') + "</button></div>";
}
function loadHome() {
  if (!session) return;
  api("home", { id: session.id, token: session.token }).then(function (data) {
    if (!data.ok) { $("authErr").textContent = data.error || "വീണ്ടും ലോഗിൻ ചെയ്യൂ."; return; }
    home = data;
    $("authView").classList.add("hide"); $("mainNav").classList.remove("hide");
    $("dateLine").textContent = data.dateText + " · അഞ്ചാം ക്ലാസ്";
    $("hello").textContent = "അസ്സലാമു അലൈക്കും, " + data.student.name + " 👋";
    $("dayLine").textContent = "ദിവസം " + data.day + " / 10 · ഇന്ന് 4 കാര്യങ്ങൾ ചെയ്യണം";
    var t = data.today;
    var doneCount = [t.quiz, t.yaseen, t.haddad, t.quran].filter(Boolean).length;
    $("stars").textContent = "⭐".repeat(doneCount) + "☆".repeat(4 - doneCount);
    $("progressBar").style.width = (doneCount * 25) + "%";
    $("progressText").textContent = doneCount === 4 ? "🎉 എല്ലാം കഴിഞ്ഞു! മാഷാ അല്ലാഹ്!" : doneCount + " / 4 കഴിഞ്ഞു. ബാക്കിയും ചെയ്യൂ, നിനക്ക് കഴിയും! 💪";
    $("taskList").innerHTML =
      taskRow("❓", "ഇന്നത്തെ ചോദ്യങ്ങൾ", data.quizTitle + " · " + data.questions.length + " ചോദ്യങ്ങൾ", t.quiz, "quizView") +
      taskRow("🌙", "യാസീൻ ഓതാം", data.yaseenText, t.yaseen, "yaseenView") +
      taskRow("📿", "ഹദ്ദാദ്", "മുഴുവൻ ഹദ്ദാദ് ഓതൂ", t.haddad, "haddadView") +
      taskRow("📖", "ഖുർആൻ ഓതാം", data.quranPortion, t.quran, "quranView");
    Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (b) {
      b.addEventListener("click", function () { show(b.getAttribute("data-go")); });
    });
    var voiceNotes = (data.voices || []).map(function (v) {
      return "<p>🎙️ " + esc(v.date) + " · AI മാർക്ക്: <b>" + esc(v.mark) + " / 10</b><br>" + esc(v.feedback) + "</p>";
    }).join("");
    $("notes").innerHTML = voiceNotes + (data.feedback.length
      ? data.feedback.map(function (f) { return "<p>📝 " + esc(f.text) + ' <span class="small">(' + esc(f.date) + ")</span></p>"; }).join("")
      : (voiceNotes ? "" : '<p class="small">ഇപ്പോൾ കുറിപ്പ് ഇല്ല.</p>'));
    renderQuiz(); renderYaseen(); renderHaddad(); renderMarks();
    $("quranPortion").textContent = data.quranPortion;
    show("todayView");
  }).catch(function (err) { $("authErr").textContent = err.message; });
}

function renderQuiz() {
  $("quizTitle").textContent = "ഇന്നത്തെ ചോദ്യങ്ങൾ — " + home.quizTitle;
  $("quizSub").textContent = home.questions.length + " ചോദ്യങ്ങൾ. ശരിയായ ഉത്തരം തൊടൂ.";
  $("quizResult").innerHTML = ""; $("quizErr").textContent = "";
  $("quizList").innerHTML = home.questions.length ? home.questions.map(function (q, i) {
    return '<div class="q"><p>' + (i + 1) + ". " + esc(q.question) + ' <span class="small">(' + esc(q.subject) + ")</span></p>" +
      q.options.map(function (o, j) {
        return '<label class="opt"><input type="radio" name="q' + q.id + '" value="' + j + '">' + esc(o) + "</label>";
      }).join("") + "</div>";
  }).join("") : "<p>ഇന്ന് ചോദ്യം ഇല്ല. നന്നായി പഠിച്ചു! 🎉</p>";
  $("quizSubmit").style.display = home.questions.length ? "" : "none";
}
$("quizSubmit").addEventListener("click", function () {
  var answers = [], missing = 0;
  home.questions.forEach(function (q) {
    var picked = document.querySelector('input[name="q' + q.id + '"]:checked');
    if (!picked) missing++; else answers.push({ id: q.id, choice: Number(picked.value) });
  });
  if (missing) { $("quizErr").textContent = missing + " ചോദ്യത്തിന് ഉത്തരം ഇല്ല. എല്ലാം ചെയ്യൂ."; return; }
  $("quizErr").textContent = "";
  api("submitQuiz", { id: session.id, token: session.token, answers: answers }).then(function (data) {
    if (!data.ok) { $("quizErr").textContent = data.error; return; }
    $("quizResult").innerHTML = '<p class="ok">മാർക്ക്: ' + data.mark + " / " + data.total + "</p>" +
      data.results.map(function (r, i) {
        return "<p>" + (i + 1) + ". " + (r.correct ? "✅ ശരിയാണ്" : "❌ തെറ്റാണ്. ശരിയുത്തരം: " + esc(r.correctText)) +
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
    return '<div class="' + (p.day === home.day ? "today" : "") + '">ദിവസം ' + p.day + ": മുഴുവൻ ഹദ്ദാദ് ഓതൂ</div>";
  }).join("");
}
$("haddadSubmit").addEventListener("click", function () {
  api("submitDaily", { id: session.id, token: session.token, type: "haddad", wrongText: $("haddadWrong").value.trim() }).then(function (data) {
    $("haddadMsg").textContent = data.message || data.error || "";
    loadHomeKeep("haddadView");
  }).catch(function (err) { $("haddadMsg").textContent = err.message; });
});
$("quranSubmit").addEventListener("click", function () {
  api("submitDaily", { id: session.id, token: session.token, type: "quran", wrongText: $("quranWrong").value.trim() }).then(function (data) {
    $("quranMsg").textContent = data.message || data.error || "";
    loadHomeKeep("quranView");
  }).catch(function (err) { $("quranMsg").textContent = err.message; });
});

function renderMarks() {
  var names = { quiz: "ചോദ്യങ്ങൾ", yaseen: "യാസീൻ", haddad: "ഹദ്ദാദ്", quran: "ഖുർആൻ" };
  $("marksList").innerHTML = home.marks.length ? home.marks.map(function (m) {
    return '<div class="mark"><span>' + esc(m.date) + " · " + esc(names[m.type] || m.type) + "</span><b>" + m.mark + " / " + m.total + "</b></div>";
  }).join("") : '<p class="small">ഇപ്പോൾ മാർക്ക് ഇല്ല. ഇന്ന് പഠിക്കാം.</p>';
}

if (session && session.id && session.token) loadHome();

// ---------- Voice recording ----------
["yaseen", "haddad", "quran"].forEach(function (type) {
  var btn = $("recBtn-" + type), send = $("recSend-" + type), msg = $("recMsg-" + type), audioEl = $("recAudio-" + type);
  var recorder = null, chunks = [], blob = null, recording = false;
  btn.addEventListener("click", function () {
    if (recording) { recorder.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { msg.textContent = "ഈ ഫോണിൽ റെക്കോർഡ് ചെയ്യാൻ കഴിയില്ല."; return; }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      chunks = []; blob = null;
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = function () {
        recording = false; btn.textContent = "● വീണ്ടും റെക്കോർഡ് ചെയ്യൂ";
        stream.getTracks().forEach(function (t) { t.stop(); });
        blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        audioEl.src = URL.createObjectURL(blob); audioEl.classList.remove("hide");
        send.classList.remove("hide"); msg.textContent = "കേട്ട് നോക്കൂ. ശരിയാണെങ്കിൽ അയക്കൂ.";
      };
      recorder.start(); recording = true;
      btn.textContent = "⏹ ഓതി കഴിഞ്ഞാൽ ഇവിടെ തൊടൂ";
      msg.textContent = "🔴 റെക്കോർഡ് ചെയ്യുന്നു... ഓതൂ.";
    }).catch(function () { msg.textContent = "മൈക്ക് അനുവദിക്കൂ (Allow)."; });
  });
  send.addEventListener("click", function () {
    if (!blob) return;
    send.disabled = true; msg.textContent = "അയക്കുന്നു... AI കേൾക്കുന്നു... കുറച്ച് കാത്തിരിക്കൂ ⏳";
    var reader = new FileReader();
    reader.onload = function () {
      var b64 = String(reader.result).split(",")[1];
      fetch(CONFIG.API_URL, { method: "POST", headers: { "Content-Type": "text/plain" },
        body: JSON.stringify({ action: "uploadVoice", id: session.id, token: session.token,
          type: type, mime: blob.type, audio: b64 }) })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          send.disabled = false;
          msg.innerHTML = data.ok ? "<b>" + esc(data.message) + "</b><br>" + esc(data.feedback || "")
            : esc(data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ.");
          if (data.ok) loadHomeKeep(type + "View");
        }).catch(function () { send.disabled = false; msg.textContent = "ഇന്റർനെറ്റ് കിട്ടിയില്ല. വീണ്ടും ശ്രമിക്കൂ."; });
    };
    reader.readAsDataURL(blob);
  });
});
