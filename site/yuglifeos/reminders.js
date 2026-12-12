/* YugLife OS reminders engine (v2.10).
   The page owns the data and the wording; the Android wrapper only fires what it is given.
   Records: {id, at (epoch ms), title, body, repeat:{kind:"none"|"daily"|"monthly", until}, titleAfter, bodyAfter}
   titleAfter/bodyAfter are used from the second fire of a repeating record onwards (overdue wording). */
(function(){
"use strict";
var CFG_KEY = "yuglife_reminders_cfg", STORE_KEY = "yuglife_reminders_v1";
var DEFAULT_LEAD = 30, CAP = 80, MIN_AHEAD = 30000;
var lastJson = "", syncTimer = null;

function nativ(){ try { return window.YugNative || null; } catch(e){ return null; } }
function hasNative(){ return !!nativ(); }
function pad(n){ return (n < 10 ? "0" : "") + n; }

function cfg(){
  var d = { enabled: true, lead: DEFAULT_LEAD };
  try {
    var raw = localStorage.getItem(CFG_KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === "object") {
        if (typeof o.enabled === "boolean") d.enabled = o.enabled;
        var l = Number(o.lead);
        if (l >= 5 && l <= 240) d.lead = l;
      }
    }
  } catch(e){}
  return d;
}
function saveCfg(c){ try { localStorage.setItem(CFG_KEY, JSON.stringify(c)); } catch(e){} }

function loadStore(){
  try { var raw = localStorage.getItem(STORE_KEY); var a = raw ? JSON.parse(raw) : []; return Array.isArray(a) ? a : []; } catch(e){ return []; }
}
function saveStore(a){ try { localStorage.setItem(STORE_KEY, JSON.stringify(a)); } catch(e){} }

function parseAt(dateISO, hhmm){
  var p = String(hhmm || "09:00").split(":");
  var h = Number(p[0]) || 0, m = Number(p[1]) || 0;
  var d = new Date(Number(String(dateISO).slice(0,4)), Number(String(dateISO).slice(5,7)) - 1, Number(String(dateISO).slice(8,10)), h, m, 0, 0);
  return d.getTime();
}
function isDate(s){ return /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")); }
function timeLabel(hhmm){
  var p = String(hhmm || "").split(":");
  if (p.length < 2 || p[0] === "") return "";
  var h = Number(p[0]) || 0, m = Number(p[1]) || 0;
  var ap = h >= 12 ? "PM" : "AM", h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ":" + pad(m) + " " + ap;
}
function dateLabel(iso){
  if (!isDate(iso)) return String(iso || "");
  var mo = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var name = (typeof t === "function") ? t(mo[Number(iso.slice(5,7)) - 1]) : mo[Number(iso.slice(5,7)) - 1];
  return Number(iso.slice(8,10)) + " " + name + " " + iso.slice(0,4);
}
function amt(n){
  var v = Math.round(Number(n) || 0);
  var txt;
  try { txt = (typeof money === "function") ? String(money(v)) : ("₹" + v); } catch(e){ txt = "₹" + v; }
  return txt.replace(/\.00$/, "");
}
function nextClock(hhmm, fromMs){
  var p = String(hhmm || "09:00").split(":");
  var h = Number(p[0]) || 0, m = Number(p[1]) || 0;
  var d = new Date(fromMs);
  var cand = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0);
  while (cand.getTime() <= fromMs) cand = new Date(cand.getFullYear(), cand.getMonth(), cand.getDate() + 1, h, m, 0, 0);
  return cand.getTime();
}
function emiAmount(principal, annualRate, months){
  var p = Number(principal) || 0, n = Number(months) || 0, r = (Number(annualRate) || 0) / 1200;
  if (p <= 0 || n <= 0) return 0;
  if (r <= 0) return Math.round(p / n);
  var f = Math.pow(1 + r, n);
  return Math.round(p * r * f / (f - 1));
}

/* ---------- data sources ---------- */
function financePayload(){
  try {
    if (window.__yremFinData) return window.__yremFinData;
    if (typeof fmLocked === "function" && fmLocked()) return null;
    var raw = localStorage.getItem("yug_finance_v2_data") || localStorage.getItem("ultimateManagerData");
    if (raw) { var o = JSON.parse(raw); if (o && typeof o === "object") return o; }
  } catch(e){}
  return null;
}

/* ---------- record building ---------- */
function build(){
  var c = cfg(), now = Date.now(), out = [], list;
  if (!c.enabled) return out;

  /* 1. calendar / schedule */
  list = (typeof cals !== "undefined" && Array.isArray(cals)) ? cals : [];
  list.forEach(function(ev){
    if (!ev || !isDate(ev.date) || !ev.text) return;
    var hasTime = !!ev.time;
    var at = parseAt(ev.date, hasTime ? ev.time : "09:00");
    if (hasTime) {
      {
        var ready = at - 30 * 60000;
        if (ready > now + MIN_AHEAD) {
          out.push({
            id: "cal:" + ev.id + ":ready", at: ready,
            title: ev.out ? t("Get ready to go out") : t("Reminder"),
            body: ev.out ? t("{what} at {time}. You have to leave soon.", { what: ev.text, time: timeLabel(ev.time) })
                         : t("{what} at {time}.", { what: ev.text, time: timeLabel(ev.time) }),
            repeat: { kind: "none" }
          });
        }
      }
      if (at > now + MIN_AHEAD) {
        out.push({
          id: "cal:" + ev.id + ":at", at: at,
          title: ev.out ? t("Time to go") : t("Reminder"),
          body: t("{what} at {time}.", { what: ev.text, time: timeLabel(ev.time) }),
          repeat: { kind: "none" }
        });
      }
    } else if (at > now + MIN_AHEAD) {
      out.push({ id: "cal:" + ev.id + ":at", at: at, title: t("Today"), body: String(ev.text), repeat: { kind: "none" } });
    }
  });

  /* 2. tasks with a due date */
  list = (typeof tasks !== "undefined" && Array.isArray(tasks)) ? tasks : [];
  list.forEach(function(tk){
    if (!tk || tk.done || !isDate(tk.due) || !tk.text) return;
    var at = parseAt(tk.due, "09:00");
    if (at <= now + MIN_AHEAD) return;
    out.push({ id: "task:" + tk.id, at: at, title: t("Task due today"), body: String(tk.text), repeat: { kind: "none" } });
  });

  /* 3. money: lent out, borrowed, EMI */
  var fin = financePayload();
  if (fin) {
    var reps = {}, adds = {}, breps = {};
    (fin.repayments || []).forEach(function(r){ var k = String(r.loanId || ""); reps[k] = (reps[k] || 0) + (Number(r.amount) || 0); });
    (fin.lendAdditions || []).forEach(function(r){ var k = String(r.loanId || ""); adds[k] = (adds[k] || 0) + (Number(r.amount) || 0); });
    (fin.borrowRepayments || []).forEach(function(r){ var k = String(r.borrowId || r.loanId || ""); breps[k] = (breps[k] || 0) + (Number(r.amount) || 0); });

    (fin.lendTransactions || []).forEach(function(l){
      if (!l || String(l.status || "pending") === "completed") return;
      var id = String(l.id || "");
      if (!id) return;
      var left = (Number(l.amount) || 0) + (adds[id] || 0) - (reps[id] || 0);
      if (left <= 0) return;
      var who = String(l.name || t("someone"));
      var due = String(l.returnDate || "");
      if (!isDate(due)) return;
      var term = Number(l.emiTerm) || 0;
      if (term > 0) {
        var emi = emiAmount(left, l.interest, term);
        if (emi > 0) {
          var firstEmi = nextClock("09:00", now + MIN_AHEAD);
          out.push({
            id: "lend:" + id + ":emi", at: firstEmi,
            title: t("EMI due today"),
            body: t("EMI {amount} from {name} is due today.", { amount: amt(emi), name: who }),
            repeat: { kind: "monthly", until: parseAt(due, "23:59") }
          });
        }
      } else {
        var dueAt = parseAt(due, "09:00");
        var overdueBody = t("{name} still has to return {amount} (due {date}).", { name: who, amount: amt(left), date: dateLabel(due) });
        if (dueAt > now + MIN_AHEAD) {
          out.push({
            id: "lend:" + id, at: dueAt,
            title: t("Money due back today"),
            body: t("{name} has to return {amount} today.", { name: who, amount: amt(left) }),
            repeat: { kind: "daily", until: 0 },
            titleAfter: t("Money overdue"), bodyAfter: overdueBody
          });
        } else {
          out.push({
            id: "lend:" + id, at: nextClock("09:00", now + MIN_AHEAD),
            title: t("Money overdue"), body: overdueBody,
            repeat: { kind: "daily", until: 0 }
          });
        }
      }
    });

    (fin.borrowTransactions || []).forEach(function(b){
      if (!b || String(b.status || "active") === "repaid") return;
      var id = String(b.id || "");
      if (!id) return;
      var left = (Number(b.amount) || 0) - (Number(b.paidAmount) || 0) - (breps[id] || 0);
      if (left <= 0) return;
      var who = String(b.person || t("someone"));
      var due = String(b.dueDate || "");
      if (!isDate(due)) return;
      var dueAt = parseAt(due, "09:00");
      var overdueBody = t("You still have to repay {name} {amount} (due {date}).", { name: who, amount: amt(left), date: dateLabel(due) });
      if (dueAt > now + MIN_AHEAD) {
        out.push({
          id: "borrow:" + id, at: dueAt,
          title: t("Repay today"),
          body: t("You have to repay {name} {amount} today.", { name: who, amount: amt(left) }),
          repeat: { kind: "daily", until: 0 },
          titleAfter: t("Repayment overdue"), bodyAfter: overdueBody
        });
      } else {
        out.push({
          id: "borrow:" + id, at: nextClock("09:00", now + MIN_AHEAD),
          title: t("Repayment overdue"), body: overdueBody,
          repeat: { kind: "daily", until: 0 }
        });
      }
    });
  } else {
    /* Finance data is locked right now: keep the money reminders already scheduled. */
    loadStore().forEach(function(r){
      if (r && /^(lend|borrow):/.test(String(r.id || ""))) out.push(r);
    });
  }

  /* 4. the app's own daily greetings and festival greetings */
  function nextAt(hh, mm){
    var d = new Date();
    d.setHours(hh, mm, 0, 0);
    if (d.getTime() <= now + MIN_AHEAD) d.setDate(d.getDate() + 1);
    return d.getTime();
  }
  out.push({ id: "daily:morning", at: nextAt(6, 0), title: t("Good Morning"),
             body: t("A new day. Open YugLife OS to see what is ahead."), repeat: { kind: "daily" } });
  out.push({ id: "daily:night", at: nextAt(21, 0), title: t("Good Night"),
             body: t("Sleep well. Your reminders will still arrive."), repeat: { kind: "daily" } });
  try {
    var pan = (window.YPANCHANG && window.YPANCHANG.days) ? window.YPANCHANG.days : null;
    if (pan) {
      var horizon = now + 180 * 86400000;
      Object.keys(pan).forEach(function(iso){
        var at = parseAt(iso, "07:00");
        if (at <= now + MIN_AHEAD || at > horizon) return;
        var days = (pan[iso] || []).filter(function(e){ return e && (e.kind === "festival" || e.kind === "observance"); });
        if (!days.length) return;
        var hi = typeof I18N !== "undefined" && I18N.get && I18N.get() === "hi";
        var nm = days.map(function(e){ return hi ? e.hi : e.en; }).join(", ");
        var title = days.length === 1 && days[0].greeting ? t(days[0].greeting) : t("Happy {f}", { f: nm });
        out.push({ id: "fest:" + iso, at: at, title: title,
                   body: t("Today is {f}. Best wishes from YugLife OS.", { f: nm }), repeat: { kind: "none" } });
      });
    }
  } catch(e) {}

  var seen = {}, merged = [];
  out.forEach(function(r){ if (r && r.id && Number(r.at) > 0) { seen[r.id] = merged.length; merged[seen[r.id]] = r; } });
  merged = merged.filter(function(r){ return !!r; });
  merged.sort(function(a, b){ return a.at - b.at; });
  return merged.slice(0, CAP);
}

function wire(list){
  return list.map(function(r){
    return {
      id: String(r.id), at: Number(r.at),
      title: String(r.title || "YugLife OS"), body: String(r.body || ""),
      repeat: (r.repeat && r.repeat.kind ? r.repeat : { kind: "none" }),
      titleAfter: String(r.titleAfter || ""), bodyAfter: String(r.bodyAfter || "")
    };
  });
}

/* ---------- public API ---------- */
function sync(force){
  var list = build();
  saveStore(list);
  var json = JSON.stringify(wire(list));
  var n = nativ();
  if (n && (force || json !== lastJson)) {
    try { n.sync(json); lastJson = json; } catch(e){}
  }
  render();
  return list;
}
function syncSoon(){
  if (syncTimer) return;
  syncTimer = setTimeout(function(){ syncTimer = null; try { sync(); } catch(e){} }, 500);
}

function test(seconds){
  var secs = Number(seconds) || 10;
  var rec = {
    id: "test:" + Date.now(), at: Date.now() + secs * 1000,
    title: t("YugLife OS test"), body: t("Notifications are working. This is a test reminder."),
    repeat: { kind: "none" }
  };
  var list = loadStore().filter(function(r){ return r && String(r.id).indexOf("test:") !== 0; });
  list.push(rec);
  list.sort(function(a, b){ return a.at - b.at; });
  saveStore(list);
  var n = nativ();
  if (n) { try { n.sync(JSON.stringify(wire(list))); lastJson = ""; } catch(e){} }
  render();
  return rec;
}

function status(){
  var n = nativ(), st = { native: !!n, notif: false, exact: false, sdk: 0 };
  if (n) { try { var o = JSON.parse(n.status()); if (o) { st.notif = !!o.notif; st.exact = !!o.exact; st.sdk = Number(o.sdk) || 0; } } catch(e){} }
  return st;
}
function requestPerms(){
  var n = nativ();
  if (n) { try { n.requestPermissions(); } catch(e){} }
  setTimeout(function(){ render(); }, 1200);
}
function setLead(v){
  var c = cfg(); var n = Number(v);
  c.lead = (n >= 5 && n <= 240) ? Math.round(n) : DEFAULT_LEAD;
  saveCfg(c); sync(true); return c.lead;
}
function setEnabled(on){ var c = cfg(); c.enabled = !!on; saveCfg(c); sync(true); }
function upcoming(limit){
  var list = loadStore().slice(0, limit || 12);
  return list;
}
function fmtWhen(ms){
  var d = new Date(Number(ms) || 0), now = new Date();
  var sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  var tm = pad(d.getHours()) + ":" + pad(d.getMinutes());
  if (sameDay) return t("Today") + " " + tm;
  var tmr = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (d.getFullYear() === tmr.getFullYear() && d.getMonth() === tmr.getMonth() && d.getDate() === tmr.getDate()) return t("Tomorrow") + " " + tm;
  return dateLabel(d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate())) + " " + tm;
}

function render(){
  var st = status(), c = cfg();
  var el = document.getElementById("remStatus");
  if (el) {
    var rows = [];
    if (!st.native) {
      rows.push("<div class='tstat'>ℹ️ " + esc(t("Reminders in the phone app need the Android app. In a browser they are listed here only.")) + "</div>");
    } else {
      rows.push(st.notif
        ? "<div class='tstat ok'>✅ " + esc(t("Notifications are allowed.")) + "</div>"
        : "<div class='tstat warn'>🔔 " + esc(t("Notifications are blocked. Tap Allow notifications.")) + "</div>");
      rows.push(st.exact
        ? "<div class='tstat ok'>✅ " + esc(t("Exact alarms are allowed.")) + "</div>"
        : "<div class='tstat warn'>⏰ " + esc(t("Exact alarms need permission. Tap Allow notifications.")) + "</div>");
    }
    if (!c.enabled) rows.push("<div class='tstat warn'>⏸️ " + esc(t("Reminders are off.")) + "</div>");
    el.innerHTML = rows.join("");
  }
  var leadEl = document.getElementById("remLead");
  if (leadEl && !leadEl.__touched) leadEl.value = String(c.lead);
  var enEl = document.getElementById("remEnabled");
  if (enEl) enEl.checked = !!c.enabled;
  var nx = document.getElementById("remNext");
  if (nx) {
    var list = upcoming(5), now = Date.now();
    var live = list.filter(function(r){ return Number(r.at) > now - 60000; });
    nx.innerHTML = live.length
      ? "<b>" + esc(t("Next reminders")) + "</b><br>" + live.map(function(r){
          return esc(fmtWhen(r.at)) + " — " + esc(r.title || "");
        }).join("<br>")
      : esc(t("No reminders scheduled."));
  }
  var up = document.getElementById("remUpcoming");
  if (up) {
    var all = upcoming(40), nw = Date.now();
    var live2 = all.filter(function(r){ return Number(r.at) > nw - 60000; });
    up.innerHTML = live2.length
      ? live2.map(function(r){
          return "<div class='row'><span class='tagchip'>" + esc(fmtWhen(r.at)) + "</span><span>" + esc(r.title || "") + "<br><span class='muted'>" + esc(r.body || "") + "</span></span></div>";
        }).join("")
      : "<p class='muted'>" + esc(t("No reminders scheduled.")) + "</p>";
  }
}

function init(){
  try { sync(true); } catch(e){}
  try {
    document.addEventListener("visibilitychange", function(){ if (document.visibilityState === "visible") syncSoon(); });
    window.addEventListener("focus", syncSoon);
  } catch(e){}
}

window.YRem = {
  init: init, sync: sync, syncSoon: syncSoon, test: test, status: status,
  requestPerms: requestPerms, setLead: setLead, setEnabled: setEnabled,
  cfg: cfg, upcoming: upcoming, render: render, fmtWhen: fmtWhen, build: build
};
})();
