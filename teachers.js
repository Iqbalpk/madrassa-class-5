"use strict";
var $ = function (id) { return document.getElementById(id); };
var token = localStorage.getItem("madrassaTeacherToken") || sessionStorage.getItem("madrassaTeacherToken") || "";
if (token) localStorage.setItem("madrassaTeacherToken", token);

function api(action, params) {
  return new Promise(function (resolve, reject) {
    if (!CONFIG.API_URL || CONFIG.API_URL.indexOf("PASTE_") === 0) {
      reject(new Error("ആപ്പ് ഇനിയും സെറ്റ് ചെയ്തിട്ടില്ല. config.js-ൽ Apps Script URL ഇടൂ."));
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
function tick(b) { return b ? "✓" : "—"; }

$("loginForm").addEventListener("submit", function (e) {
  e.preventDefault(); $("loginErr").textContent = "";
  api("teacherLogin", { username: $("username").value.trim(), password: $("password").value }).then(function (data) {
    if (!data.ok) { $("loginErr").textContent = data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
    token = data.token;
    localStorage.setItem("madrassaTeacherToken", token);
    $("password").value = "";
    loadDash();
  }).catch(function (err) { $("loginErr").textContent = err.message; });
});

function loadDash() {
  api("teacherData", { token: token }).then(function (data) {
    if (!data.ok) { token = ""; localStorage.removeItem("madrassaTeacherToken"); sessionStorage.removeItem("madrassaTeacherToken"); $("dashView").classList.add("hide"); $("loginView").classList.remove("hide"); $("loginErr").textContent = data.error || "വീണ്ടും ലോഗിൻ ചെയ്യുക."; return; }
    $("loginView").classList.add("hide"); $("dashView").classList.remove("hide");
    $("dashSub").textContent = data.dateText + " · ദിവസം " + data.day + " / 10 · " + data.students.length + " കുട്ടികൾ";
    $("studentList").innerHTML = data.students.length
      ? "<table><tr><th>കുട്ടി</th><th>ചോദ്യം</th><th>യാസീൻ</th><th>ഹദ്ദാദ്</th><th>ഖുർആൻ</th><th>മാർക്ക്</th><th></th></tr>" +
        data.students.map(function (s) {
          return "<tr><td><b>" + esc(s.name) + "</b><br><span class='small'>റോൾ " + esc(s.roll) +
            (s.mobile ? "<br>" + esc(s.mobile) : "") +
            (s.repeats.length ? "<br>വീണ്ടും: ആയത്ത് " + s.repeats.join(", ") : "") + "</span></td>" +
            "<td>" + tick(s.today.quiz) + "</td><td>" + tick(s.today.yaseen) + "</td><td>" + tick(s.today.haddad) +
            "</td><td>" + tick(s.today.quran) + "</td><td>" + esc(s.recentMarks) + "</td>" +
            "<td><button type='button' class='removeBtn' data-remove-student='" + esc(s.id) +
            "' data-student-name='" + esc(s.name) + "'>നീക്കൂ</button></td></tr>";
        }).join("") + "</table>"
      : '<p class="small">ഇപ്പോൾ കുട്ടികൾ ഇല്ല.</p>';
    $("voiceList").innerHTML = (data.voices && data.voices.length)
      ? data.voices.map(function (v) {
          return "<p><b>" + esc(v.name) + "</b> · " + esc(v.date) + " · " + esc(v.portion) +
            "<br>AI മാർക്ക്: <b>" + esc(v.mark) + " / 10</b> · " + esc(v.feedback) +
            '<br><a href="' + esc(v.fileUrl) + '" target="_blank">ശബ്ദരേഖ കേൾക്കുക</a></p>';
        }).join("")
      : '<p class="small">ഇപ്പോൾ വോയ്സ് ഇല്ല.</p>';
    $("fbStudent").innerHTML = data.students.map(function (s) {
      return '<option value="' + esc(s.id) + '">' + esc(s.name) + " (റോൾ " + esc(s.roll) + ")</option>";
    }).join("");
  }).catch(function (err) { $("loginErr").textContent = err.message; });
}

$("fbSend").addEventListener("click", function () {
  api("teacherFeedback", { token: token, studentId: $("fbStudent").value, text: $("fbText").value.trim() }).then(function (data) {
    $("fbMsg").textContent = data.ok ? "കുറിപ്പ് അയച്ചു ✓" : (data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ.");
    if (data.ok) $("fbText").value = "";
  }).catch(function (err) { $("fbMsg").textContent = err.message; });
});
$("addForm").addEventListener("submit", function (e) {
  e.preventDefault(); $("addMsg").textContent = "";
  api("teacherAddStudent", { token: token, name: $("addName").value.trim(),
    roll: $("addRoll").value.trim(), mobile: $("addMobile").value.trim(),
    pin: $("addPin").value.trim() }).then(function (data) {
    if (!data.ok) { $("addMsg").textContent = data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
    $("addMsg").textContent = data.message || "കുട്ടിയെ ചേർത്തു ✓";
    $("addName").value = ""; $("addRoll").value = ""; $("addMobile").value = ""; $("addPin").value = "";
    loadDash();
  }).catch(function (err) { $("addMsg").textContent = err.message; });
});
$("studentList").addEventListener("click", function (e) {
  var b = e.target.closest ? e.target.closest("[data-remove-student]") : null;
  if (!b) return;
  var name = b.getAttribute("data-student-name") || "ഈ കുട്ടി";
  if (!window.confirm(name + " നീക്കണോ? മാർക്കും വോയ്സും എല്ലാം പോകും.")) return;
  b.disabled = true; $("studentMsg").textContent = "";
  api("teacherRemoveStudent", { token: token, studentId: b.getAttribute("data-remove-student") }).then(function (data) {
    if (!data.ok) { b.disabled = false; $("studentMsg").textContent = data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
    $("studentMsg").textContent = data.message || "നീക്കി ✓"; loadDash();
  }).catch(function (err) { b.disabled = false; $("studentMsg").textContent = err.message; });
});
$("refreshBtn").addEventListener("click", loadDash);
$("logoutBtn").addEventListener("click", function () {
  token = ""; localStorage.removeItem("madrassaTeacherToken"); sessionStorage.removeItem("madrassaTeacherToken");
  $("dashView").classList.add("hide"); $("loginView").classList.remove("hide");
});

if (token) loadDash();

$("clearAllBtn").addEventListener("click", function () {
  if (!window.confirm("എല്ലാ ഡെമോ ഡാറ്റയും മായ്ക്കണോ?")) return;
  if (!window.confirm("ഉറപ്പാണോ? ഈ പ്രവർത്തനം തിരികെ എടുക്കാനാവില്ല.")) return;
  var b = $("clearAllBtn"); b.disabled = true; $("clearAllMsg").textContent = "മായ്ക്കുന്നു...";
  api("teacherClearAllData", { token: token, confirm: "CLEAR" }).then(function (data) {
    b.disabled = false;
    $("clearAllMsg").textContent = data.ok ? (data.message || "മായ്ച്ചു.") : (data.error || "മായ്ക്കാൻ കഴിഞ്ഞില്ല.");
    if (data.ok) loadDash();
  }).catch(function (err) { b.disabled = false; $("clearAllMsg").textContent = err.message; });
});
