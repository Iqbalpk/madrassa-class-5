"use strict";
var $ = function (id) { return document.getElementById(id); };
var token = sessionStorage.getItem("madrassaTeacherToken") || "";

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
function tick(b) { return b ? "✅" : "—"; }

$("loginForm").addEventListener("submit", function (e) {
  e.preventDefault(); $("loginErr").textContent = "";
  api("teacherLogin", { username: $("username").value.trim(), password: $("password").value }).then(function (data) {
    if (!data.ok) { $("loginErr").textContent = data.error || "തെറ്റാണ്. വീണ്ടും ശ്രമിക്കൂ."; return; }
    token = data.token;
    sessionStorage.setItem("madrassaTeacherToken", token);
    loadDash();
  }).catch(function (err) { $("loginErr").textContent = err.message; });
});

function loadDash() {
  api("teacherData", { token: token }).then(function (data) {
    if (!data.ok) { $("loginErr").textContent = data.error || "വീണ്ടും ലോഗിൻ ചെയ്യൂ."; return; }
    $("loginView").classList.add("hide"); $("dashView").classList.remove("hide");
    $("dashSub").textContent = data.dateText + " · ദിവസം " + data.day + " / 10 · " + data.students.length + " കുട്ടികൾ";
    $("studentList").innerHTML = data.students.length
      ? "<table><tr><th>കുട്ടി</th><th>ചോദ്യം</th><th>യാസീൻ</th><th>ഹദ്ദാദ്</th><th>ഖുർആൻ</th><th>മാർക്ക്</th></tr>" +
        data.students.map(function (s) {
          return "<tr><td><b>" + esc(s.name) + "</b><br><span class='small'>റോൾ " + esc(s.roll) +
            (s.repeats.length ? "<br>വീണ്ടും: ആയത്ത് " + s.repeats.join(", ") : "") + "</span></td>" +
            "<td>" + tick(s.today.quiz) + "</td><td>" + tick(s.today.yaseen) + "</td><td>" + tick(s.today.haddad) +
            "</td><td>" + tick(s.today.quran) + "</td><td>" + esc(s.recentMarks) + "</td></tr>";
        }).join("") + "</table>"
      : '<p class="small">ഇപ്പോൾ കുട്ടികൾ ഇല്ല.</p>';
    $("voiceList").innerHTML = (data.voices && data.voices.length)
      ? data.voices.map(function (v) {
          return "<p><b>" + esc(v.name) + "</b> · " + esc(v.date) + " · " + esc(v.portion) +
            "<br>AI മാർക്ക്: <b>" + esc(v.mark) + " / 10</b> · " + esc(v.feedback) +
            '<br><a href="' + esc(v.fileUrl) + '" target="_blank">▶ വോയ്സ് കേൾക്കൂ</a></p>';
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
$("refreshBtn").addEventListener("click", loadDash);
$("logoutBtn").addEventListener("click", function () {
  token = ""; sessionStorage.removeItem("madrassaTeacherToken");
  $("dashView").classList.add("hide"); $("loginView").classList.remove("hide");
});

if (token) loadDash();
