// YUGMIND AI + shell. YugLife OS app.js. All data local only.
const C = window.YugLifeCore;
const LS = {
  get(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch(e){ return fb; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ alert(t("Storage is full. Back up your data and delete something.")); return false; } }
};
let finance = LS.get("yuglife_finance", []);
let lastAddedFinanceId = null;
let duty = LS.get("yuglife_duty", []);
let notes = LS.get("yuglife_notes", []);
let cals = LS.get("yuglife_calendar", []);
let contacts = LS.get("yuglife_contacts", []);
let tasks = LS.get("yuglife_tasks", []);
let budgets = LS.get("yuglife_budgets", []);
let goals = LS.get("yuglife_goals", []);
let chat = []; /* history is encrypted: see YM.loadChat below */
let currency = LS.get("yuglife_currency", "INR");
let theme = LS.get("yuglife_theme", "light");
function uid(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function monthNow(){ return C.localISODate(new Date()).slice(0,7); }
function todayISO(){ return C.localISODate(new Date()); }
function tc(c){ return t(String(c||"")); }
function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function setText(id, v){ const el = document.getElementById(id); if(el) el.textContent = v; }
function money(n){ return C.formatMoney(Number(n)||0, currency); }
// Adapters: read vendored tool storage live (same origin).
let fmCachedTxs = [];
/* The Financial goal lives in the Finance Manager tool only. Read it from the decrypted data when it is unlocked,
   or from the older plain-text stores, and show nothing when there is none. */
function fmGoalList(){
  try{ const d=window.__yremFinData; if(d && Array.isArray(d.goals) && d.goals.length) return d.goals; }catch(e){}
  try{ const v=vendoredFinance(); if(v && Array.isArray(v.goals)) return v.goals; }catch(e){}
  return [];
}
function fmGoal(){
  const list=fmGoalList().filter(g=>g && g.enabled!==false);
  const g=list[0]; if(!g) return null;
  const target=Number(g.targetAmount!=null?g.targetAmount:g.target)||0;
  const current=Number(g.currentAmount!=null?g.currentAmount:g.current)||0;
  if(!(target>0)) return null;
  return {name:String(g.title||g.name||""), target:target, current:current};
}
function vendoredFinance(){ try { const raw = localStorage.getItem("yug_finance_v2_data") || localStorage.getItem("ultimateManagerData"); const base = C.adaptFinanceDb(raw ? JSON.parse(raw) : null); base.txs = base.txs.concat(fmCachedTxs); return base; } catch(e){ return {txs:fmCachedTxs.slice(),goals:[],budgets:[],accounts:[]}; } }
function vendoredDuty(){ try { const raw = localStorage.getItem("wtp_single_user_data"); return C.adaptWorktimeDb(raw ? JSON.parse(raw) : null); } catch(e){ return {entries:[],profile:null}; } }
function allFinanceTx(){ return finance.concat(vendoredFinance().txs); }
function allDuty(){ return duty.concat(vendoredDuty().entries.filter(e=>e.computable)); }
function saveAll(){
  LS.set("yuglife_finance", finance); LS.set("yuglife_duty", duty); LS.set("yuglife_notes", notes);
  LS.set("yuglife_calendar", cals); LS.set("yuglife_contacts", contacts); LS.set("yuglife_tasks", tasks);
  LS.set("yuglife_budgets", budgets); LS.set("yuglife_goals", goals);
  try{ YM.saveChat(chat.slice(-50)); }catch(e){}
  LS.set("yuglife_currency", currency); LS.set("yuglife_theme", theme);
  updateStorageInfo();
  try{ if(window.YRem) YRem.syncSoon(); }catch(e){}
}
function updateStorageInfo(){
  try{ let size = 0; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); size += (k||"").length + (localStorage.getItem(k)||"").length; }
    const txt = t("Local storage: {kb} KB (on this device only)",{kb:Math.round(size/1024)}); setText("storageInfo", txt); setText("storageInfo2", txt); }catch(e){}
}
function setSidebar(on){ const sb=document.getElementById("sidebar"); if(!sb) return; const was=sb.classList.contains("open"); sb.classList.toggle("open", !!on); document.body.classList.toggle("menu-open", !!on); const ov=document.getElementById("menuOverlay"); if(ov) ov.classList.toggle("show", !!on); if(on && !was){ try{ history.pushState({menu:1},""); }catch(e){} } else if(!on && was){ try{ if(history.state && history.state.menu) history.back(); }catch(e){} } }
function toggleSidebar(){ setSidebar(!document.getElementById("sidebar").classList.contains("open")); }
window.addEventListener("popstate", function(){ const sb=document.getElementById("sidebar"); if(sb && sb.classList.contains("open")){ sb.classList.remove("open"); document.body.classList.remove("menu-open"); const ov=document.getElementById("menuOverlay"); if(ov) ov.classList.remove("show"); } });
document.addEventListener("keydown", function(e){ if(e.key==="Escape") setSidebar(false); });
function setLang(v){ if(v!=="hi") v="en"; I18N.set(v); ["langSel","setLang"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=v; }); rerenderAll(); try{ if(window.YRem) YRem.sync(true); }catch(e){} try{ refreshSetCard(); }catch(e){} }
function rerenderAll(){ try{ renderDashboard(); renderFinance(); renderDuty(); renderNotes(); renderCalendar(); renderTasks(); renderContacts(); renderDocs(); renderNotifs(); renderSearchEmpty();  refreshGemStatus(); updateStorageInfo(); const dk=document.getElementById("aiPanel"); openDock(!!(dk&&dk.classList.contains("open"))); }catch(e){} }
const YM_TOOL_NAMES={"worktime-pro":"WorkTime Pro","yugpdf":"YugPDF","yug-finance-manager":"Yug Finance Manager","roman-devanagari":"Roman-Devanagari","qr-pro":"QR Pro","yugkhata":"YugKhata","finance":"Yug Finance Manager","empty-diary":"Empty Diary","yug-calculator":"Yug Calculator"};
const YM_TOOL_LOCAL={"../worktime-pro/":"tools/worktime-pro.html","../yug-finance-manager/":"tools/finance/index.html"};
function ymToolName(path){ for(const k in YM_TOOL_NAMES){ if(path.indexOf(k)!==-1) return YM_TOOL_NAMES[k]; } return ""; }
function ymCloseTool(){ const p=document.getElementById("ymToolPanel"), f=document.getElementById("ymToolFrame");
  if(f) f.src="about:blank"; if(p){ p.classList.remove("open"); p.setAttribute("aria-hidden","true"); }
  document.body.style.overflow=""; }
function ymOpenTool(path,title){ const p=document.getElementById("ymToolPanel"), f=document.getElementById("ymToolFrame"), t=document.getElementById("ymToolTitle");
  let url=YM_TOOL_LOCAL[path]||path;
  if(location.protocol==="file:" && /\/$/.test(url)) url=url+"index.html";
  if(!p||!f){ window.location.href=url; return; }
  if(t) t.textContent=title||ymToolName(path)||ymToolName(url)||"Tool";
  f.src=url; p.classList.add("open"); p.setAttribute("aria-hidden","false"); document.body.style.overflow="hidden";
}
function openSubApp(path){ if(/vault\.html/.test(path)){ window.location.href=path; return; } ymOpenTool(path); }
function showView(id){
  try{ if(activeViewId() === "notes" && id !== "notes") noteSaveDraft(true); }catch(e){}
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const el = document.getElementById("view-" + id); if(el) el.classList.add("active");
  setSidebar(false); window.scrollTo(0,0); document.body.classList.toggle("on-assistant", id==="assistant");
  if(id==="dashboard") renderDashboard(); if(id==="finance") renderFinance(); if(id==="duty") renderDuty();
  if(id==="notes") renderNotes(); if(id==="calendar") renderCalendar(); if(id==="contacts") renderContacts();
  if(id==="tasks") renderTasks(); if(id==="assistant") renderChat();
  if(id==="docs") renderDocs(); if(id==="notifications") renderNotifs(); if(id==="search") renderSearchEmpty();
  if(id==="settings"){ const cu=document.getElementById("setCurrency"); if(cu) cu.value=currency; }
}
// Dashboard live stats
function renderNetWorthCard(){
  const b=document.getElementById("statNetWorth"), n=document.getElementById("statNetWorthNote");
  if(!b && !n) return;
  const set=function(v,note){ if(b) b.textContent=v; if(n) n.textContent=note; };
  (async function(){
    try{
      const full=await ymFinanceFull();
      if(full.locked){ set("🔒", t("Locked: open Finance Manager and enter the PIN")); return; }
      const nw=ymNetWorthCalc(full.data);
      if(!full.data || ymNothingEntered(nw)){ set("—", t("Add accounts in Finance Manager to see this")); return; }
      const assets=Math.round((nw.cash+nw.bank+nw.lend+nw.investValue)*100)/100;
      set(money(nw.netWorth), t("Live from Finance")+" · "+t("{a} assets, {l} owed",{a:money(assets),l:money(nw.debt)}));
    }catch(e){ set("—", t("Add accounts in Finance Manager to see this")); }
  })();
}
function renderDashboard(){
  const m = monthNow();
  const f = C.financeTotals(allFinanceTx(), m);
  const d = C.dutySummary(allDuty(), m);
  const tasksPending = tasks.filter(t=>!t.done).length;
  const evs = C.upcomingEvents(cals, todayISO());
  const lk = fmLocked(); setText("statIncome", lk ? "🔒" : money(f.income)); setText("statExpense", lk ? "🔒" : money(f.expense));
  setText("statTasks", String(tasksPending)); renderNetWorthCard();
  setText("statDuty", fmtH(d.totalHours) + "h"); setText("bellCount", String(evs.count));
  setText("dashFinance", t("{e} spending / {i} income",{e:money(f.expense),i:money(f.income)}));
  setText("dashDuty", t("{h}h duty / {o}h overtime",{h:fmtH(d.totalHours),o:fmtH(d.totalOvertime)}));
  /* The goal is never typed here: it comes from the Finance Manager tool, and only when it is readable. */
  const fg = fmGoal();
  const ringEl = document.getElementById("goalRing");
  if(fg && fg.target > 0){
    const pct = Math.min(100, Math.round(fg.current / fg.target * 100));
    setText("goalPct", pct + "%"); setText("goalText", money(fg.current) + " / " + money(fg.target));
    if(ringEl) ringEl.style.setProperty("--p", pct + "%");
    setText("goalMsg", fg.name ? fg.name : t("From Finance Manager"));
  } else {
    setText("goalPct", "0%"); setText("goalText", fmLocked() ? "—" : t("No goal set"));
    if(ringEl) ringEl.style.setProperty("--p", "0%");
    setText("goalMsg", fmLocked() ? t("Unlock Finance Manager to see your goal.") : t("Set a goal in Finance Manager and it shows here."));
  }
  const todayCals = cals.filter(c=>c.date===todayISO());
  let html = "";
  todayCals.slice(0,3).forEach(c=>{ html += "<div class='row'><span>📅 "+esc(c.date)+"</span><span>"+esc(c.text)+"</span></div>"; });
  tasks.filter(t=>!t.done).slice(0,3).forEach(t=>{ html += "<div class='row'><span>✅ "+esc(t.due||"")+"</span><span>"+esc(t.text)+"</span></div>"; });
  if(!html) html = "<p class='muted'>"+esc(t("Nothing planned for today. Add items in Calendar or Tasks."))+"</p>";
  const ov = document.getElementById("todayOverview"); if(ov) ov.innerHTML = html;
  renderNotifs();
  try{ fitStatNumbers(); }catch(e){}
}
/* A money figure is never broken across two lines: shrink it until it fits its
   card, and only let it wrap if even the smallest size is still too wide. */
function fitStatNumbers(){
  const boxes = document.querySelectorAll(".stats .stat b");
  for(const el of boxes){
    el.style.whiteSpace = "nowrap";
    let size = window.innerWidth <= 600 ? 20 : 22;
    el.style.fontSize = size + "px";
    let guard = 0;
    while (el.scrollWidth > el.clientWidth + 1 && size > 12 && guard++ < 24) { size -= 1; el.style.fontSize = size + "px"; }
    if (el.scrollWidth > el.clientWidth + 1) el.style.whiteSpace = "normal";
  }
}
let _fitTimer = 0;
window.addEventListener("resize", function(){ clearTimeout(_fitTimer); _fitTimer = setTimeout(function(){ try{ fitStatNumbers(); }catch(e){} }, 150); });
// Finance
function renderFinance(){
  const m = (document.getElementById("finMonth") && document.getElementById("finMonth").value) || monthNow();
  const list = allFinanceTx().filter(t=>C.monthKey(t.date)===m);
  const f = C.financeTotals(allFinanceTx(), m);
  if(fmLocked()){ setText("finSummary", t("Finance Manager is locked. Unlock it below to see its entries.")); } else setText("finSummary", t("Income {i} • Expenses {e} • Net {n} ({m})",{i:money(f.income),e:money(f.expense),n:money(f.net),m:m}));
  const cats = C.categorySummary(list, m);
  const ce = document.getElementById("finCats"); if(ce) ce.innerHTML = cats.map(c=>"<div class='row'><span>"+esc(t(c.category))+"</span><span>"+esc(t(c.type))+"</span><b>"+money(c.total)+"</b></div>").join("");
  const bs = C.budgetStatus(allFinanceTx(), budgets, m);
  const bl = document.getElementById("budList"); if(bl) bl.innerHTML = bs.map(b=>"<div class='row'><span>"+esc(b.category)+"</span><span>"+money(b.spent)+" / "+money(b.limit)+"</span><b>"+(b.overspent?t("Over budget!"):t("Left")+" "+money(b.remaining))+"</b></div>").join("");
  const gp = C.goalProgressList(allFinanceTx(), goals);
  const gl = document.getElementById("goalList"); if(gl) gl.innerHTML = gp.map(g=>"<div class='row'><span>"+esc(g.name)+"</span><span>"+money(g.current)+" / "+money(g.target)+"</span><b>"+g.pct+"%</b></div>").join("");
  const fl = document.getElementById("finList");
  if(fl) fl.innerHTML = list.slice().reverse().slice(0,50).map(t=>"<div class='row'><span>"+esc(t.date)+"</span><span>"+esc(tc(t.category))+"</span><span>"+esc(t.description||t.note||"")+"</span><b>"+(t.type==="income"?"+":"-")+money(t.amount)+"</b></div>").join("") || "<p class='muted'>"+esc(t("No transactions this month."))+"</p>";
}
function addFinance(){
  try{
    const t = C.validateTx({ type: document.getElementById("finType").value, amount: Number(document.getElementById("finAmount").value), category: document.getElementById("finCat").value, date: document.getElementById("finDate").value || todayISO(), note: document.getElementById("finNote").value, description: document.getElementById("finNote").value });
    t.id = uid(); finance.push(t); saveAll(); renderFinance(); renderDashboard();setText("quickMsg","Saved.");
  }catch(e){ alert(t(e.message)); }
}
function addBudget(){ const b={id:uid(),category:document.getElementById("budCat").value||"other",limit:Number(document.getElementById("budLimit").value)||0,month:monthNow()}; budgets.push(b); saveAll(); renderFinance(); }
function addGoal(){ const g={id:uid(),name:document.getElementById("goalName").value||"Goal",target:Number(document.getElementById("goalTarget").value)||0,current:Number(document.getElementById("goalCurrent").value)||0}; goals.push(g); saveAll(); renderFinance(); }
function exportFinance(){ download("yuglife-finance.json", JSON.stringify(finance,null,2)); }
function importFinance(ev){ readJsonFile(ev, d=>{ if(Array.isArray(d)){ finance=d; saveAll(); renderFinance(); renderDashboard(); alert(t("Finance data imported.")); } }); }
// Duty
function renderDuty(){
  const m = (document.getElementById("dutyMonth") && document.getElementById("dutyMonth").value) || monthNow();
  const d = C.dutySummary(allDuty(), m);
  setText("dutySummary", t("Total {h}h • Overtime {o}h • Days {d} • Normal {n}h ({m})",{h:fmtH(d.totalHours),o:fmtH(d.totalOvertime),d:d.days,n:fmtH(d.normalHours),m:m}));
  const list = allDuty().filter(x=>C.monthKey(x.date)===m).slice().reverse().slice(0,50);
  const dl = document.getElementById("dutyList");
  if(dl) dl.innerHTML = list.map(x=>"<div class='row'><span>"+esc(x.date)+"</span><span>"+esc(x.note||"")+"</span><b>"+fmtH(x.hours)+"h / OT "+fmtH(x.ot||0)+"h</b></div>").join("") || "<p class='muted'>"+esc(t("No duty entries this month."))+"</p>";
}
function addDuty(){
  try{ const d = C.validateDuty({ date: document.getElementById("dutyDate").value || todayISO(), hours: Number(document.getElementById("dutyHours").value), note: document.getElementById("dutyNote").value }); d.id = uid(); duty.push(d); saveAll(); renderDuty(); renderDashboard(); }
  catch(e){ alert(t(e.message)); }
}
// Notes / Calendar / Tasks / Contacts
function renderNotes(){ const el=document.getElementById("notesList"); if(el) el.innerHTML = notes.slice().reverse().map(n=>"<div class='row'><span>"+esc(n.text)+"</span><span class='tagchip'>"+esc((n.tags||[]).join(", "))+"</span></div>").join("") || "<p class='muted'>"+esc(t("No notes yet."))+"</p>"; }
let noteDraftId = null, noteLastSaved = "";
function noteSaveDraft(force){
  const el = document.getElementById("noteText"); if(!el) return;
  const txt = String(el.value || "").trim();
  const tagEl = document.getElementById("noteTags");
  const tags = String(tagEl && tagEl.value || "").split(",").map(function(x){ return x.trim(); }).filter(Boolean);
  const msg = document.getElementById("noteSaved");
  if(!txt){
    if(noteDraftId){ notes = notes.filter(function(n){ return n.id !== noteDraftId; }); noteDraftId = null; noteLastSaved = ""; saveAll(); renderNotes(); if(msg) msg.textContent = t("Draft cleared."); }
    return;
  }
  const sig = txt + "|" + tags.join(",");
  if(!force && sig === noteLastSaved) return;
  if(noteDraftId){
    const n = notes.find(function(x){ return x.id === noteDraftId; });
    if(n){ n.text = txt; n.tags = tags; } else { noteDraftId = null; }
  }
  if(!noteDraftId){ const n = {id:uid(), text:txt, tags:tags}; notes.push(n); noteDraftId = n.id; }
  noteLastSaved = sig; saveAll(); renderNotes();
  if(msg) msg.textContent = t("Saved automatically.");
}
setInterval(function(){ try{ if(activeViewId() === "notes") noteSaveDraft(false); }catch(e){} }, 10000);
document.addEventListener("visibilitychange", function(){ try{ if(document.visibilityState === "hidden") noteSaveDraft(true); }catch(e){} });
function addNote(){ try{ const n=C.validateNote({id:uid(),text:document.getElementById("noteText").value,tags:String(document.getElementById("noteTags").value||"").split(",").map(s=>s.trim()).filter(Boolean)}); notes.push(n); saveAll(); renderNotes(); }catch(e){ alert(t(e.message)); } }
/* ---- YugCalendar month view: festivals and Purnima/Amavasya from panchang.js ---- */
let calView = null;
const CAL_MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const CAL_WD = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
function calPanchangDay(iso){ try{ return (window.YPANCHANG && YPANCHANG.days && YPANCHANG.days[iso]) || []; }catch(e){ return []; } }
function calEntryName(e){ return (I18N.get()==="hi" ? e.hi : e.en); }
function ensureCalView(){ if(!calView){ const d=new Date(); calView={y:d.getFullYear(), m:d.getMonth()}; } }
function calMonth(delta){
  ensureCalView();
  calView.m += delta;
  if(calView.m > 11){ calView.m = 0; calView.y++; }
  if(calView.m < 0){ calView.m = 11; calView.y--; }
  renderCalGrid();
}
function renderCalGrid(){
  const grid = document.getElementById("calGrid"), lbl = document.getElementById("calMonthLbl");
  if(!grid) return;
  ensureCalView();
  if(lbl) lbl.textContent = t(CAL_MONTHS[calView.m]) + " " + calView.y;
  const first = new Date(calView.y, calView.m, 1);
  const startDow = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(calView.y, calView.m + 1, 0).getDate();
  const today = todayISO();
  let html = CAL_WD.map(function(w){ return "<div class='calwd'>" + esc(t(w)) + "</div>"; }).join("");
  for(let i=0;i<startDow;i++) html += "<div class='calcell empty'></div>";
  for(let d=1; d<=daysInMonth; d++){
    const iso = calView.y + "-" + String(calView.m+1).padStart(2,"0") + "-" + String(d).padStart(2,"0");
    const fest = calPanchangDay(iso).map(calEntryName);
    const hasEv = cals.some(function(c){ return c.date === iso; });
    const cls = "calcell" + (iso === today ? " today" : "") + (fest.length ? " fest" : "") + (hasEv ? " hasev" : "");
    const dots = (fest.length ? "<span class='cdot fest'></span>" : "") + (hasEv ? "<span class='cdot ev'></span>" : "");
    const lbl = iso + (fest.length ? " " + fest.join(", ") : "") + (hasEv ? " " + t("Has a reminder") : "");
    html += "<button type='button' class='" + cls + "' onclick=\"calPick('" + iso + "')\" aria-label='" + esc(lbl) + "'><span class='cdn'>" + d + "</span>" + (dots ? "<span class='dots'>" + dots + "</span>" : "") + "</button>";
  }
  grid.innerHTML = html;
  const info = document.getElementById("calDayInfo");
  if(info) { const prefix = calView.y + "-" + String(calView.m+1).padStart(2,"0"); const selected = info.dataset.calDay || today; calPick(selected.slice(0,7) === prefix ? selected : prefix + "-01"); }
}
function calPick(iso){
  const box = document.getElementById("calDayInfo"); if(!box || !iso) return;
  const fest = calPanchangDay(iso).map(calEntryName);
  const evs = cals.filter(function(c){ return c.date === iso; }).map(function(c){ return c.text + (c.time ? " " + c.time : ""); });
  const d = new Date(iso + "T00:00:00");
  let head = iso;
  try{ head = d.toLocaleDateString(I18N.get()==="hi" ? "hi-IN" : "en-IN", {weekday:"long", day:"numeric", month:"long", year:"numeric"}); }catch(e){}
  const parts = [];
  box.dataset.calDay = iso;
  if(fest.length) parts.push(fest.join(", "));
  if(evs.length) parts.push(evs.join("; "));
  box.textContent = head + " \u2014 " + (parts.length ? parts.join(" \u2014 ") : t("Nothing marked on this day."));
}
function renderCalendar(){ const el=document.getElementById("calList"); if(!el) return; const rows = cals.slice().sort((a,b)=>String(String(a.date)+(a.time||"")).localeCompare(String(String(b.date)+(b.time||"")))).map(c=>"<div class='row'><span>"+esc(c.date)+(c.time?" "+esc(c.time):"")+"</span><span>"+esc(c.text)+(c.out?" \u00b7 "+esc(t("Going out")):"")+"</span><button class='ghost' onclick="+(String.fromCharCode(39))+"delCal(&quot;"+esc(c.id)+"&quot;)"+(String.fromCharCode(39))+">"+esc(t("Delete"))+"</button></div>").join(""); el.innerHTML = rows || "<p class='muted'>"+esc(t("No events yet."))+"</p>";
  try{ renderCalGrid(); }catch(e){} }
const CAL_LEAD = 30;
function calLeadMigrate(){
  try{
    if(localStorage.getItem("yuglife_lead30") === "1") return;
    let changed = false;
    cals.forEach(function(c){ if(c && c.lead !== CAL_LEAD){ c.lead = CAL_LEAD; changed = true; } });
    if(changed){ saveAll(); try{ if(window.YRem) YRem.sync(true); }catch(e){} }
    localStorage.setItem("yuglife_lead30","1");
  }catch(e){}
}
function delCal(id){ cals = cals.filter(c=>c.id!==id); saveAll(); renderCalendar(); renderDashboard(); try{ if(window.YRem) YRem.sync(true); }catch(e){} }
function addCal(){ try{
  const timeEl = document.getElementById("calTime");
  const outEl = document.getElementById("calOut");
  const time = timeEl ? (timeEl.value || "") : "";
  const out = !!(outEl && outEl.checked);
  if (out && !time) throw new Error("Set a time so I can remind you before you leave.");
  const c=C.validateEvent({id:uid(),date:document.getElementById("calDate").value,text:document.getElementById("calText").value});
  c.time = time; if(out) c.out = true; c.lead = CAL_LEAD;
  cals.push(c); saveAll(); renderCalendar(); renderCalGrid(); renderDashboard();
  const msg = document.getElementById("calMsg"); if(msg) msg.textContent = t("Reminder saved. It will notify you even if the app is closed.");
  try{ if(window.YRem) YRem.sync(true); }catch(e){}
}catch(e){ alert(t(e.message)); } }
function renderTasks(){ const el=document.getElementById("tasksList"); if(el) el.innerHTML = tasks.slice().reverse().map(t=>"<div class='row'><input type='checkbox' "+(t.done?"checked":"")+" onchange='toggleTask(\""+t.id+"\")'><span>"+esc(t.text)+"</span><span class='tagchip'>"+esc(t.priority)+"</span><span class='muted'>"+esc(t.due||"")+"</span></div>").join("") || "<p class='muted'>"+esc(t("No tasks yet."))+"</p>"; }
function toggleTask(id){ tasks = tasks.map(t=>t.id===id?Object.assign({},t,{done:!t.done}):t); saveAll(); renderTasks(); renderDashboard(); }
function addTask(){ try{ const nt=C.validateTask({id:uid(),text:document.getElementById("taskText").value,due:document.getElementById("taskDue").value||"",priority:document.getElementById("taskPri").value}); tasks.push(nt); saveAll(); renderTasks(); renderDashboard(); }catch(e){ alert(t(e.message)); } }
function renderContacts(){ const el=document.getElementById("contactsList"); if(el) el.innerHTML = contacts.slice().reverse().map(c=>"<div class='row'><span>"+esc(c.name)+"</span><span>"+esc(c.phone||"")+"</span></div>").join("") || "<p class='muted'>"+esc(t("No contacts yet."))+"</p>"; }
function addContact(){ try{ const c=C.validateContact({id:uid(),name:document.getElementById("contactName").value,phone:document.getElementById("contactPhone").value}); contacts.push(c); saveAll(); renderContacts(); }catch(e){ alert(t(e.message)); } }
function exportContacts(){ download("yuglife-contacts.json", JSON.stringify(contacts,null,2)); }
function importContacts(ev){ readJsonFile(ev, d=>{ if(Array.isArray(d)){ contacts=d; saveAll(); renderContacts(); alert(t("Contacts imported.")); } }); }
// Docs / Hub
function renderDocs(){
  const tools = [
    ["tools/finance/index.html","Yug Finance Manager","Income/expense/budget/goals"],
    ["vault.html","YugLife Vault","PIN + AES-256-GCM"],
    ["tools/worktime-pro.html","WorkTime Pro","Duty/shift/OT"],
    ["tools/yugpdf/index.html","YugPDF","40+ PDF tools"],
    ["tools/roman-devanagari.html","Roman-Devanagari","Roman to Devanagari"],
    ["tools/qr-pro.html","QR Pro","QR tools"],
    ["tools/empty-diary.html","Empty Diary","Write, keep, private"],
    ["tools/yug-calculator.html","Yug Calculator","Fast, simple, offline"],
    ["tools/yugkhata/index.html","YugKhata","Khata, udhaar, bill"]
  ];
  const el = document.getElementById("docsList");
  if(el) el.innerHTML = tools.map(x=>"<div class='row'><a href='#' onclick=\"openSubApp('"+x[0]+"');return false\">"+x[1]+"</a><span class='muted'>"+esc(t(x[2]))+"</span></div>").join("");
}
// Search
function renderSearchEmpty(){ setText("searchOut",""); }
function runSearch(){
  const q = document.getElementById("searchQ").value;
  const out = C.universalSearch(q, { notes, tasks, events: cals, contacts, finance: allFinanceTx(), vault: [], vaultUnlocked: false });
  const el = document.getElementById("searchOut");
  if(el) el.innerHTML = out.length ? out.map(r=>"<div class='row'><span class='tagchip'>"+esc(t(r.module))+"</span><span>"+esc(r.title)+"</span></div>").join("") : "<p class='muted'>"+esc(t("No results."))+"</p>";
}
// Notifications
function renderNotifs(){
  const list = C.buildNotifications({ tasks, events: cals }, { today: todayISO(), t: t });
  const el = document.getElementById("notifList"); if(el) el.innerHTML = list.map(n=>"<div class='row'><span class='tagchip'>"+esc(t(n.type))+"</span><span>"+esc(n.text)+"</span><span class='muted'>"+esc(n.date)+"</span></div>").join("") || "<p class='muted'>"+esc(t("No notifications right now."))+"</p>";
  try{ if(window.YRem) YRem.render(); }catch(e){}
}
// Scan
async function scanQR(){
  const out = document.getElementById("scanOut"), status = document.getElementById("scanStatus");
  if(!("BarcodeDetector" in window)){ if(status) status.textContent = t("This browser does not support camera scanning. Open QR Pro for generate and scan options."); return; }
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = document.getElementById("scanVideo"); v.style.display="block"; v.srcObject = stream; await v.play();
    const det = new BarcodeDetector({ formats: ["qr_code"] });
    const t0 = Date.now();
    (function loop(){ if(Date.now()-t0>15000){ stream.getTracks().forEach(t=>t.stop()); v.style.display="none"; if(out) out.textContent=t("Timed out. Please try again."); return; }
      det.detect(v).then(r=>{ if(r.length){ stream.getTracks().forEach(t=>t.stop()); v.style.display="none"; if(out) out.textContent = "QR: " + r.map(x=>x.rawValue).join(", "); } else requestAnimationFrame(loop); }).catch(()=>requestAnimationFrame(loop)); })();
  }catch(e){ if(status) status.textContent = t("Camera permission was not granted. Open QR Pro instead."); }
}
// ---------- Finance Manager bridge (writes into Yug Finance Manager's own storage) ----------
const FM_ENC_KEY = "yug_finance_v2_encrypted";
const FM_LEGACY_KEYS = ["yug_finance_v2_data","ultimateManagerData"];
let fmDEK = null, fmPayload = null, pendingFmTx = null; // session-only, never saved
function fmHasEncrypted(){ try{ return !!localStorage.getItem(FM_ENC_KEY); }catch(e){ return false; } }
function fmLocked(){ return fmHasEncrypted() && !fmDEK; }
function fmB64(buf){ let s=""; const u=new Uint8Array(buf); for(let i=0;i<u.length;i++)s+=String.fromCharCode(u[i]); return btoa(s); }
function fmUnb64(b64){ const s=atob(b64), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i); return u; }
async function fmKek(pin, saltB64, iters){ const mat = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveKey"]); return crypto.subtle.deriveKey({name:"PBKDF2",salt:fmUnb64(saltB64),iterations:iters||150000,hash:"SHA-256"}, mat, {name:"AES-GCM",length:256}, false, ["wrapKey","unwrapKey"]); }
async function fmUnlockWithPin(pin){
  let raw; try{ raw = localStorage.getItem(FM_ENC_KEY); }catch(e){ raw = null; }
  if(!raw) return {ok:false,msg:t("Finance Manager's encrypted data was not found on this device.")};
  let p; try{ p = JSON.parse(raw); }catch(e){ return {ok:false,msg:t("Could not read the finance data.")}; }
  if(!p || p.format!=="yug_finance_encrypted_backup" || !p.pinWrappedDek) return {ok:false,msg:t("Unrecognised finance data format.")};
  try{
    const kek = await fmKek(pin, p.pinSalt, p.kdfIterations);
    const dek = await crypto.subtle.unwrapKey("raw", fmUnb64(p.pinWrappedDek), kek, {name:"AES-GCM",iv:fmUnb64(p.pinWrapIv)}, "AES-GCM", true, ["encrypt","decrypt"]);
    fmDEK = dek; fmPayload = p; try{ const raw = await crypto.subtle.exportKey("raw", dek); sessionStorage.setItem("yuglife_fmk", fmB64(raw)); }catch(e){} return {ok:true};
  }catch(e){ return {ok:false,msg:t("Wrong PIN. Please try again.")}; }
}
async function fmReadData(){
  if(!(fmDEK && fmPayload)) return null;
  const pt = await crypto.subtle.decrypt({name:"AES-GCM",iv:fmUnb64(fmPayload.dataIv)}, fmDEK, fmUnb64(fmPayload.ciphertext));
  return JSON.parse(new TextDecoder().decode(pt));
}
async function fmWriteEncrypted(data){
  const clean = JSON.parse(JSON.stringify(data)); if(clean.settings){ clean.settings.passcode = null; clean.settings.securityAnswer = null; }
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name:"AES-GCM",iv}, fmDEK, new TextEncoder().encode(JSON.stringify(clean)));
  fmPayload.dataIv = fmB64(iv.buffer); fmPayload.ciphertext = fmB64(ct);
  localStorage.setItem(FM_ENC_KEY, JSON.stringify(fmPayload));
}
async function fmRefreshCache(){
  if(fmDEK){
    try{
      const raw = localStorage.getItem(FM_ENC_KEY);
      if(raw){ const p = JSON.parse(raw); if(p && p.ciphertext) fmPayload = p; }
      const data = await fmReadData(); fmCachedTxs = C.adaptFinanceDb(data).txs; fmState.err = "";
      window.__yremFinData = data;
      try{ if(window.YRem) YRem.syncSoon(); }catch(e){}
    }catch(e){ fmDEK = null; fmPayload = null; fmCachedTxs = []; try{ sessionStorage.removeItem("yuglife_fmk"); }catch(x){} fmState.err = "relock"; }
  } else fmCachedTxs = [];
}
const fmState = { err: "" };
async function fmRestore(){
  try{
    const k = sessionStorage.getItem("yuglife_fmk"), raw = localStorage.getItem(FM_ENC_KEY);
    if(!k || !raw || fmDEK) return;
    fmDEK = await crypto.subtle.importKey("raw", fmUnb64(k), {name:"AES-GCM"}, true, ["encrypt","decrypt"]);
    fmPayload = JSON.parse(raw);
    await fmRefreshCache();
  }catch(e){ fmDEK = null; try{ sessionStorage.removeItem("yuglife_fmk"); }catch(x){} }
}
function fmLock(){ fmDEK = null; fmPayload = null; fmCachedTxs = []; window.__yremFinData = null; try{ sessionStorage.removeItem("yuglife_fmk"); }catch(e){} syncTools(false); try{ if(window.YRem) YRem.syncSoon(); }catch(e){} }
function activeViewId(){ const v = document.querySelector(".view.active"); return v ? v.id.replace("view-","") : "dashboard"; }
async function syncTools(reread){
  try{ if(reread!==false) await fmRefreshCache(); }catch(e){}
  try{ renderToolStatus(); const id = activeViewId(); if(id==="dashboard") renderDashboard(); else if(id==="finance") renderFinance(); else if(id==="duty") renderDuty(); else if(id==="assistant") renderChat(); }catch(e){}
}
function toolStatusHTML(sfx){
  const rows = [];
  const hasEnc = fmHasEncrypted(), legacy = !!(localStorage.getItem("yug_finance_v2_data") || localStorage.getItem("ultimateManagerData"));
  if(hasEnc && !fmDEK){
    rows.push("<div class='tstat warn'>🔒 "+esc(fmState.err==="relock" ? t("Finance Manager data changed or the saved unlock expired. Enter its PIN again.") : t("Finance Manager is locked, so its income and expenses cannot be shown. Enter its PIN to unlock (kept for this browser tab only)."))+"</div><div class='microw'><input id='fmPinIn"+sfx+"' type='password' inputmode='numeric' autocomplete='off' placeholder='"+esc(t("Finance Manager PIN"))+"' onkeydown=\"if(event.key==='Enter')fmUnlock('"+sfx+"')\"><button class='primary' onclick=\"fmUnlock('"+sfx+"')\">"+esc(t("Unlock"))+"</button></div>");
  } else if(hasEnc){
    rows.push("<div class='tstat ok'>✅ "+esc(t("Finance Manager connected: {n} entries read.",{n:fmCachedTxs.length}))+" <button class='ghost' onclick='fmLock()'>"+esc(t("Lock"))+"</button></div>");
  } else if(legacy){
    rows.push("<div class='tstat ok'>✅ "+esc(t("Finance Manager connected."))+"</div>");
  } else {
    rows.push("<div class='tstat'>ℹ️ "+esc(t("Finance Manager has no data on this device yet. Add entries there and come back."))+"</div>");
  }
  if(!localStorage.getItem("wtp_single_user_data")) rows.push("<div class='tstat'>ℹ️ "+esc(t("WorkTime Pro has no data on this device yet."))+"</div>");
  return rows.join("");
}
function renderToolStatus(){ [["toolStatus","Dash"],["toolStatusFin","Fin"]].forEach(p=>{ const el=document.getElementById(p[0]); if(el) el.innerHTML = toolStatusHTML(p[1]); }); }
document.addEventListener("visibilitychange", function(){ if(document.visibilityState==="visible") syncTools(true); });
window.addEventListener("focus", function(){ syncTools(true); });
window.addEventListener("pageshow", function(){ syncTools(true); });
window.addEventListener("storage", function(e){ if(!e.key || /^(yug_finance_v2|ultimateManagerData|wtp_single_user_data|yg_vault)/.test(e.key)) syncTools(true); });
function fmNewTxRec(tx){
  const id = (typeof crypto!=="undefined" && crypto.randomUUID) ? ("tx_"+crypto.randomUUID()) : ("tx_"+Date.now()+"_"+Math.random().toString(36).slice(2,9));
  return { id, type: tx.type, amount: Math.abs(Number(tx.amount)), description: String(tx.note||tx.description||"YUGMIND entry").slice(0,120), date: tx.date, category: tx.category||"other", paymentMethod: "Cash", createdAt: new Date().toISOString() };
}
function fmIsDup(list, rec){ return (list||[]).some(x=>x.type===rec.type && Number(x.amount)===Number(rec.amount) && String(x.date||"")===String(rec.date) && String(x.description||"").toLowerCase().trim()===rec.description.toLowerCase().trim()); }
async function addToFinanceManager(tx){
  const rec = fmNewTxRec(tx);
  if(fmHasEncrypted()){
    if(!fmDEK){ pendingFmTx = tx; showFmPinRow(); return {ok:false, needPin:true}; }
    const data = (await fmReadData()) || {};
    data.mm_transactions = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
    if(fmIsDup(data.mm_transactions, rec)) return {ok:false, dup:true};
    data.mm_transactions.push(rec);
    await fmWriteEncrypted(data);
    fmCachedTxs.push(C.adaptFinanceDb({mm_transactions:[rec]}).txs[0]);
    lastAddedFinanceId = rec.id; lastAddedStore = "fm";
    return {ok:true};
  }
  let key = FM_LEGACY_KEYS.find(k=>{ try{return !!localStorage.getItem(k);}catch(e){return false;} });
  let data = null;
  if(key){ try{ data = JSON.parse(localStorage.getItem(key)); }catch(e){ data = null; } }
  if(!data || typeof data!=="object"){ key = "yug_finance_v2_data"; data = { mm_transactions: [], accounts: ["Cash"], bankAccounts: [{id:"acc_cash",name:"Cash",type:"Cash",openingBalance:0,status:"active"}], goals: [], budgets: [] }; }
  data.mm_transactions = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
  if(fmIsDup(data.mm_transactions, rec)) return {ok:false, dup:true};
  data.mm_transactions.push(rec);
  localStorage.setItem(key, JSON.stringify(data));
  lastAddedFinanceId = rec.id; lastAddedStore = "fm";
  return {ok:true};
}
let lastAddedStore = "native";
function showFmPinRow(){ ["fmPinRow","fmPinRowDock"].forEach(id=>{ const r=document.getElementById(id); if(r) r.style.display="flex"; }); const i = document.getElementById("fmPinIn"); if(i) setTimeout(()=>i.focus(), 100); }
async function fmUnlock(sfx){
  let pin = ""; ["fmPinIn","fmPinInDock","fmPinInDash","fmPinInFin"].forEach(id=>{ const e=document.getElementById(id); if(e){ if(!pin && e.value) pin = e.value; e.value=""; } });
  if(!pin){ return; }
  const res = await fmUnlockWithPin(pin);
  if(!res.ok){ chat.push({role:"ai",text:res.msg}); saveAll(); renderChat(); { const tsEl=document.querySelector(".tstat.warn"); if(tsEl) tsEl.textContent="⚠️ "+res.msg; } return; }
  await fmRefreshCache(); fmState.err = ""; renderToolStatus(); renderDashboard(); renderFinance();
  ["fmPinRow","fmPinRowDock"].forEach(id=>{ const r=document.getElementById(id); if(r) r.style.display="none"; });
  let msg = t("Finance Manager is unlocked for this session only. The PIN is not saved anywhere.");
  if(pendingFmTx){
    const tx = pendingFmTx; pendingFmTx = null;
    const res2 = await addToFinanceManager(tx);
    if(res2.ok){ const mo = String(tx.date).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); msg = t("Added to Finance Manager: {type} {amount} - {cat} - {date}. {tot} Say 'undo last' if this was a mistake.",{type:tx.type==="income"?t("Income"):t("Expense"),amount:money(tx.amount),cat:tc(tx.category),date:tx.date,tot:(tx.type==="income"?t("That brings your income for {mo} to {v}.",{mo:mo,v:money(tt.income)}):t("That brings your spending for {mo} to {v}.",{mo:mo,v:money(tt.expense)}))}); }
    else if(res2.dup){ msg = t("This entry already exists in Finance Manager, so it was not added again."); }
    else { msg = t("The entry was not added. Please try again."); }
  }
  chat.push({role:"ai",text:msg}); saveAll(); renderChat(); renderDashboard(); renderFinance();
}

// ---------- WorkTime Pro bridge (writes into WorkTime Pro's own storage) ----------
function minsOf(t){ const p = String(t).split(":"); return Number(p[0])*60 + Number(p[1]); }
function wtpLoad(){ try{ const raw = localStorage.getItem("wtp_single_user_data"); if(raw) return JSON.parse(raw); }catch(e){} return null; }
function addDutyToWorktime(dateISO, inT, outT){
  const app = wtpLoad();
  if(!app || typeof app!=="object" || !app.profile){
    const h = Math.max(0, (minsOf(outT)-minsOf(inT))/60 - 0.5);
    try{ const d = C.validateDuty({ date: dateISO, hours: Math.round(h*2)/2, note: inT+"-"+outT }); d.id = uid(); duty.push(d); saveAll(); return {ok:true, where:"native", hours:d.hours, ot:d.ot}; }
    catch(e){ return {ok:false, msg:e.message}; }
  }
  app.attendance = app.attendance || {};
  if(app.attendance[dateISO]) return {ok:false, exists:true};
  const isNormal = app.template === "normal";
  const dutyH = Number(app.profile.duty) || 8;
  const lunchDur = Number(app.profile.lunchDur!=null?app.profile.lunchDur:0.5);
  const worked = Math.max(0, (minsOf(outT)-minsOf(inT))/60 - (isNormal?0:lunchDur));
  const rawOT = worked > dutyH ? worked - dutyH : 0;
  const ot = Math.floor(rawOT/0.5)*0.5;
  if(isNormal){ app.attendance[dateISO] = { status:"P", ot: parseFloat(ot.toFixed(2)) }; }
  else { app.attendance[dateISO] = { status:"P", in1: inT, out1: outT, in2: "", out2: "", lunch: lunchDur>0, ot: parseFloat(ot.toFixed(2)) }; }
  try{ localStorage.setItem("wtp_single_user_data", JSON.stringify(app)); }catch(e){ return {ok:false, msg:e.message}; }
  return {ok:true, where:"wtp", hours: Math.round(worked*2)/2, ot};
}

// Quick actions
function quickScan(){ showView("scan"); }
function quickAddExpense(){ showView("finance"); document.getElementById("finAmount").focus(); }
function quickCreateTask(){ showView("tasks"); document.getElementById("taskText").focus(); }
function quickSetReminder(){ showView("calendar"); document.getElementById("calText").focus(); }
function quickOpenMore(){ showView("docs"); }

// Assistant (local rule-based)
function msgHtml(m){ var lk=""; if(Array.isArray(m.links)&&m.links.length){ lk="<br>"+m.links.filter(function(x){return x&&/^https?:\/\//i.test(x.url);}).map(function(x){ return "<a href='"+esc(x.url)+"' target='_blank' rel='noopener'>"+esc(x.host||x.url)+"</a>"; }).join(", "); } var eg = (m.role!=="user" && m.engine) ? "<div class='msgeng'>"+esc(m.engine==="gemini"?t("Gemini"):(m.engine==="free"?t("Free AI"):t("Offline")))+"</div>" : "";
  return "<div class='msg "+(m.role==="user"?"user":"ai")+"'>"+esc(m.text)+lk+eg+(m.action==="ymack"?"<br><button class='primary keybtn' onclick='ymAck()'>"+esc(YM.t("fuok"))+"</button>":"")+(m.action==="gemkey"?"<br><button class='primary keybtn' onclick='ymOpenGemini()'>"+esc(t("Add Gemini key"))+"</button>":"")+"</div>"; }
function ymAck(){ YM.ack(); chat=chat.filter(function(x){return x.action!=="ymack";}); saveAll(); renderChat(); var p=pendingChatText; pendingChatText=""; if(p) askAI(p,true); }
function renderChat(){
  const box = document.getElementById("chatBox"); if(!box) return;
  box.innerHTML = chat.length ? chat.map(msgHtml).join("") : ymChipsHtml();
  box.scrollTop = box.scrollHeight;
  const mini = document.getElementById("aiChatMini");
  if(mini){ mini.innerHTML = chat.slice(-8).map(msgHtml).join(""); mini.scrollTop = mini.scrollHeight; }
}
async function undoLastFinance(){
  if(!lastAddedFinanceId) return t("There is no recent entry to undo.");
  if(lastAddedStore === "fm"){
    try{
      if(fmHasEncrypted()){
        if(!fmDEK) return t("Finance Manager is locked. Enter the PIN first, then I will undo it.");
        const data = (await fmReadData()) || {};
        const list = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
        const kept = list.filter(x=>x.id!==lastAddedFinanceId);
        if(kept.length === list.length){ lastAddedFinanceId = null; return t("That entry was not found in Finance Manager (it may already be removed)."); }
        data.mm_transactions = kept; await fmWriteEncrypted(data); await fmRefreshCache();
      } else {
        const key = FM_LEGACY_KEYS.find(k=>{ try{return !!localStorage.getItem(k);}catch(e){return false;} }) || "yug_finance_v2_data";
        let data = null; try{ data = JSON.parse(localStorage.getItem(key)); }catch(e){}
        if(!data || typeof data!=="object"){ lastAddedFinanceId = null; return t("Finance data was not found."); }
        const list = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
        const kept = list.filter(x=>x.id!==lastAddedFinanceId);
        if(kept.length === list.length){ lastAddedFinanceId = null; return t("That entry was not found in Finance Manager."); }
        data.mm_transactions = kept; localStorage.setItem(key, JSON.stringify(data));
      }
      lastAddedFinanceId = null; renderDashboard(); renderFinance();
      return t("Done. The last entry was removed from Finance Manager and the dashboard is updated.");
    }catch(e){ return t("Could not undo: {m}",{m:e.message}); }
  }
  const before = finance.length; finance = finance.filter(x=>x.id!==lastAddedFinanceId); const removed = lastAddedFinanceId && finance.length < before; lastAddedFinanceId = null; if(removed){ saveAll(); renderDashboard(); renderFinance(); return t("Done. The last entry was removed and the dashboard is updated."); } return t("There is no recent entry to undo.");
}
/* ---- write guard: a question never writes; writes need an explicit add verb ---- */
function ymIsQuestion(s){
  const t=String(s||"").toLowerCase();
  if(/\?/.test(t)) return true;
  return /\b(what|how|when|which|why|who|whose|where|tell|show|list|kitna|kitne|kitni|kab|kya|kaun|kahan|kaise|kais[ae]|kyun|kyu|batao|btao|dikhao|bata|jankari)\b/.test(t);
}
function ymHasAddVerb(s){
  const t=String(s||"").toLowerCase();
  /* "likho", "likh do", "bana do", "draft karo" are drafting words, not write-to-data words. */
  return /\b(add|added|jodo|jod|jodna|record|recorded|save|saved|daal|dal|daalo|remember|yaad\s+rakh)\b|\+/.test(t);
}
/* A note is written only on explicit note intent: note / note likho / note kar / note me likho / save note / yaad rakhna. */
function ymNoteIntent(s){
  const t=String(s||"").toLowerCase();
  if(/\b(yaad\s+rakh(na|o|lo|iye|iye)?|\u092f\u093e\u0926\s+रख(ना|ो|ें|िये)?|remember)\b/.test(t)) return true;
  if(/(^|\s)(note|notes|नोट)(\s|:|$)/.test(t)) return true;
  return false;
}
function ymNoteText(s){
  let x=String(s||"").trim();
  x=x.replace(/^\s*(please\s+|pls\s+)?(save|add)\s+(a\s+)?note\s*[:\-\u2013]?\s*/i,"");
  x=x.replace(/^\s*(please\s+|pls\s+)?(note|notes|नोट)\s*(likho|likh\s*do|likhdo|likh|kar\s*do|kardo|kar|karo|me|mein|में|मे)?\s*[:\-\u2013,]?\s*/i,"");
  x=x.replace(/^\s*(yaad\s+rakh(na|o|lo|iye)?|\u092f\u093e\u0926\s+रख(ना|ो|ें|िये)?|remember)\s*[:\-\u2013,]?\s*(ki|that)?\s*/i,"");
  x=x.replace(/^[:\-\u2013,\s]+/,"").trim();
  return x||String(s||"").trim();
}
/* Drafting requests (letter, application, email, message, paragraph, translation) are answered with real text, never stored. */
function ymDraftAsk(s){
  const t=String(s||"").toLowerCase();
  if(ymNoteIntent(t)) return false;
  if(/\b(translate|translation|anuvad|अनुवाद)\b/.test(t)) return true;
  const thing=/\b(letter|application|appl?ication|email|mail|message|msg|sms|whatsapp|paragraph|para|essay|speech|poem|shayari|answer|reply|resignation|leave|chhutti|chutti|notice|patra|पत्र|आवेदन|चिट्ठी|निबंध|छुट्टी)\b/.test(t);
  const verb=/\b(likho|likh\s*do|likhdo|likh\s*kar\s*do|likhkar\s*do|likhna|likhe|likh|bana\s*do|banado|banao|bana\s*kar\s*do|draft|draft\s*karo|draft\s*kardo|type\s*kar\s*do|type\s*karke\s*do|लिखो|लिख\s*दो|बना\s*दो|बनाओ)\b/.test(t);
  return thing && verb;
}
function ymVaultWord(s){
  return /\b(vault|password|passcode|\bpin\b|otp)\b|पासवर्ड|पिन|वॉल्ट/i.test(String(s||""));
}
/* ---- WorkTime Pro sessions (read-only) ---- */
function ymWtpDb(){ try{ const raw=localStorage.getItem("wtp_single_user_data"); return raw?JSON.parse(raw):null; }catch(e){ return null; } }
function fmtH(h){const n=Number(h)||0;return n.toFixed(2);}
function ymHoursTxt(h){
  h=Math.round((Number(h)||0)*100)/100;
  if(!h) return "0 hours";
  const w=Math.floor(h), m=Math.round((h-w)*60);
  const wTxt=w?w+(w===1?" hour":" hours"):"";
  const mTxt=m?m+(m===1?" minute":" minutes"):"";
  return [wTxt,mTxt].filter(Boolean).join(" ");
}
function ymWtpSession(iso){
  const db=ymWtpDb(); if(!db||!db.attendance) return null;
  const e=db.attendance[iso]; if(!e) return null;
  const lunchDur=(db.profile&&db.profile.lunchDur!=null)?Number(db.profile.lunchDur):0.5;
  const segs=[];
  if(e.in1&&e.out1) segs.push({in:String(e.in1),out:String(e.out1)});
  if(e.in2&&e.out2) segs.push({in:String(e.in2),out:String(e.out2)});
  let hours=null; try{ hours=C.worktimeEntryHours(e,lunchDur); }catch(x){ hours=null; }
  return {segs:segs,hours:hours,ot:Number(e.ot)||0,status:String(e.status||""),lunch:e.lunch,raw:e};
}
/* ---- Finance Manager full bridge: accounts, loans, investments (read-only) ---- */
function ymFinanceRaw(){
  if(fmHasEncrypted()){ return {encrypted:true,locked:!fmDEK,data:null}; }
  try{ const raw=localStorage.getItem("yug_finance_v2_data")||localStorage.getItem("ultimateManagerData"); return {encrypted:false,locked:false,data:raw?JSON.parse(raw):null}; }
  catch(e){ return {encrypted:false,locked:false,data:null}; }
}
async function ymFinanceFull(){
  const r=ymFinanceRaw();
  if(r.encrypted && !r.locked){ try{ r.data=await fmReadData(); }catch(e){ r.data=null; } }
  return r;
}
function ymNetWorthCalc(db){
  const out={accounts:[],cash:0,bank:0,lend:0,debt:0,invested:0,investValue:0,netWorth:0,lendCount:0,debtCount:0,invCount:0};
  if(!db||typeof db!=="object") return out;
  const names=(Array.isArray(db.accounts)&&db.accounts.length?db.accounts:["Cash"]).map(x=>String(x||"Cash").trim());
  const bks=Array.isArray(db.bankAccounts)?db.bankAccounts:[];
  const bal={};
  names.forEach(n=>{ const b=bks.find(x=>x&&String(x.name||"").toLowerCase()===n.toLowerCase()); bal[n]=b?(Number(b.openingBalance)||0):0; });
  (Array.isArray(db.mm_transactions)?db.mm_transactions:[]).forEach(tx=>{
    if(!tx) return; const amt=Number(tx.amount)||0;
    if(tx.type==="income"){ const k=String(tx.paymentMethod||"Cash"); bal[k]=(bal[k]||0)+amt; }
    else if(tx.type==="expense"){ const k=String(tx.paymentMethod||"Cash"); bal[k]=(bal[k]||0)-amt; }
    else if(tx.type==="transfer"){ if(tx.fromAccount){ const k=String(tx.fromAccount); bal[k]=(bal[k]||0)-amt; } if(tx.toAccount){ const k=String(tx.toAccount); bal[k]=(bal[k]||0)+amt; } }
  });
  Object.keys(bal).forEach(k=>{
    const v=Math.round((Number(bal[k])||0)*100)/100;
    const meta=bks.find(x=>x&&String(x.name||"").toLowerCase()===k.toLowerCase())||{};
    const type=String(meta.type||(k.toLowerCase()==="cash"?"Cash":"Account"));
    out.accounts.push({name:k,type:type,balance:v});
    if(k.toLowerCase()==="cash") out.cash+=v; else out.bank+=v;
  });
  const lends=Array.isArray(db.lendTransactions)?db.lendTransactions:[];
  const adds=Array.isArray(db.lendAdditions)?db.lendAdditions:[];
  const reps=Array.isArray(db.repayments)?db.repayments:[];
  lends.filter(x=>x&&(x.status==="pending"||!x.status)).forEach(l=>{
    const amt=Number(l.amount)||0;
    const ad=adds.filter(x=>x&&x.loanId===l.id).reduce((s,x)=>s+(Number(x.amount)||0),0);
    const rp=reps.filter(x=>x&&x.loanId===l.id).reduce((s,x)=>s+(Number(x.amount)||0),0);
    out.lend+=Math.max(0,amt+ad-rp); out.lendCount++;
  });
  const bors=Array.isArray(db.borrowTransactions)?db.borrowTransactions:[];
  const brp=Array.isArray(db.borrowRepayments)?db.borrowRepayments:[];
  bors.filter(x=>x&&(x.status==="active"||!x.status)).forEach(b=>{
    const amt=Number(b.amount)||0;
    const paid=Number(b.paidAmount)||0;
    const rp=brp.filter(x=>x&&x.borrowId===b.id).reduce((s,x)=>s+(Number(x.amount)||0),0);
    out.debt+=Math.max(0,amt-(paid||rp)); out.debtCount++;
  });
  const ports=Array.isArray(db.portfolios)?db.portfolios:[];
  const invs=Array.isArray(db.investments)?db.investments:[];
  const wds=Array.isArray(db.withdrawals)?db.withdrawals:[];
  ports.filter(p=>p&&(p.status==="active"||!p.status)).forEach(p=>{
    const inv=invs.filter(x=>x&&x.portfolioId===p.id).reduce((s,x)=>s+(Number(x.amount)||0),0);
    const wd=wds.filter(x=>x&&x.portfolioId===p.id).reduce((s,x)=>s+(Number(x.amount)||0),0);
    const net=Math.max(0,inv-wd);
    out.invested+=net;
    out.investValue += (typeof p.currentValue==="number" && !isNaN(p.currentValue) && p.currentValue>=0) ? p.currentValue : net;
    out.invCount++;
  });
  ["cash","bank","lend","debt","invested","investValue"].forEach(k=>{ out[k]=Math.round(out[k]*100)/100; });
  out.netWorth=Math.round((out.cash+out.bank+out.lend+out.investValue-out.debt)*100)/100;
  return out;
}
function ymNothingEntered(nw){
  if(!nw) return true;
  const onlyDefaultCash = nw.accounts.length<=1 && nw.accounts.every(a=>a.name.toLowerCase()==="cash" && !a.balance);
  return onlyDefaultCash && !nw.lend && !nw.debt && !nw.investValue;
}
async function ymNetWorthAnswer(){
  const full=await ymFinanceFull();
  if(full.locked) return t("Finance Manager is locked. Enter the PIN first and I will show your net worth.");
  const nw=ymNetWorthCalc(full.data);
  if(ymNothingEntered(nw)) return t("There are no accounts, loans or investments in Finance Manager yet, so there is nothing to total. Add each bank or cash account with its balance (Finance Manager, Accounts), and any money you lent, borrowed or invested, then ask again.");
  const L=[];
  L.push(t("Net worth as of {d}: {v}.",{d:ymLongDate(todayISO()),v:money(nw.netWorth)}));
  const byType={};
  nw.accounts.forEach(a=>{ byType[a.type]=(byType[a.type]||0)+a.balance; });
  const parts=Object.keys(byType).map(k=>k+" "+money(byType[k]));
  if(nw.lendCount) parts.push(t("money you lent {v} ({n} loan(s))",{v:money(nw.lend),n:nw.lendCount}));
  if(nw.invCount) parts.push(t("investments {v} ({n} portfolio(s), current value)",{v:money(nw.investValue),n:nw.invCount}));
  if(!parts.length) parts.push(t("nothing entered yet"));
  L.push(t("Assets {a}: {x}.",{a:money(nw.cash+nw.bank+nw.lend+nw.investValue),x:parts.join(", ")}));
  L.push(nw.debtCount
    ? t("Liabilities {l}: money you borrowed ({n} borrowing(s)).",{l:money(nw.debt),n:nw.debtCount})
    : t("Liabilities {l}: nothing borrowed.",{l:money(0)}));
  const det=nw.accounts.map(a=>a.name+" ("+a.type+") "+money(a.balance));
  if(det.length) L.push(t("Accounts: {x}.",{x:det.join(", ")}));
  return L.join("\n");
}
/* ---- goal, budget and change analysis (read-only, on-device) ---- */
function ymPrevMonth(m){ const p=String(m||"").split("-").map(Number); let y=p[0], mo=p[1]-1; if(mo<1){ mo=12; y=y-1; } return y+"-"+String(mo).padStart(2,"0"); }
function ymMonthsUntil(iso){ try{ const d=ymDay(iso), now=ymDay(todayISO()); const m=(d.getFullYear()-now.getFullYear())*12+(d.getMonth()-now.getMonth()); return m>0?m:0; }catch(e){ return 0; } }
function ymAllBudgets(){
  const out=[]; const seen={};
  const push=(b)=>{ if(!b) return; const k=String(b.category||"")+"|"+String(b.month||""); if(seen[k]) return; seen[k]=1; out.push(b); };
  (Array.isArray(budgets)?budgets:[]).forEach(push);
  try{ (vendoredFinance().budgets||[]).forEach(push); }catch(e){}
  return out;
}
function ymGoalList(){
  const out=[]; const seen={};
  const push=(g)=>{
    if(!g) return;
    const name=String(g.name||g.title||"Goal");
    const target=Number(g.targetAmount!=null?g.targetAmount:g.target)||0;
    const current=Number(g.currentAmount!=null?g.currentAmount:g.current)||0;
    if(!target) return;
    const k=name.toLowerCase()+"|"+target;
    if(seen[k]) return; seen[k]=1;
    out.push({name:name,target:target,current:current,remaining:Math.max(0,target-current),pct:Math.min(100,Math.round(current/target*100)),targetDate:String(g.targetDate||g.due||"")});
  };
  (Array.isArray(goals)?goals:[]).forEach(push);
  try{ (vendoredFinance().goals||[]).forEach(push); }catch(e){}
  return out;
}
function ymGoalAnswer(q){
  let list=ymGoalList();
  if(!list.length) return t("No goal is set yet. Add one in Finance (Goals) with a target amount and I will track the percentage and what is still left.");
  const s=String(q||"").toLowerCase();
  let pick=list.filter(g=>s.indexOf(String(g.name).toLowerCase())>=0);
  if(!pick.length) pick=list;
  const L=[t("Goal progress as of {d}:",{d:ymLongDate(todayISO())})];
  pick.forEach(g=>{
    let line=t("{name}: {pct}% complete. Saved {cur} of {tgt}, so {rem} is still needed.",{name:g.name,pct:g.pct,cur:money(g.current),tgt:money(g.target),rem:money(g.remaining)});
    if(g.remaining>0 && g.targetDate){
      const m=ymMonthsUntil(g.targetDate);
      if(m>0) line+=" "+t("To finish by {d} that is about {v} a month.",{d:ymLongDate(g.targetDate),v:money(Math.ceil(g.remaining/m))});
    } else if(g.remaining<=0){
      line+=" "+t("That goal is reached.",{});
    }
    L.push(line);
  });
  if(pick.length>1) L[0]=t("You have {n} goals. Progress as of {d}:",{n:pick.length,d:ymLongDate(todayISO())});
  return L.join("\n");
}
function ymBudgetCatGuess(q){
  const stop={this:1,the:1,my:1,our:1,is:1,are:1,kitna:1,kitni:1,kitne:1,kya:1,much:1,month:1,mahine:1,mahina:1,left:1,bacha:1,bachaya:1,hai:1,how:1,that:1,for:1,me:1,ka:1,ki:1,ke:1,total:1,spent:1};
  const mm=String(q||"").toLowerCase().match(/\b([a-z]{3,})\s+(?:budget|ke liye|ka budget|ki limit)\b/);
  if(mm && !stop[mm[1]]) return {cat:mm[1],known:false};
  return null;
}
function ymBudgetAnswer(q){
  const per=ymPeriod(q);
  const month=(per.kind==="month")?String(per.start).slice(0,7):monthNow();
  const mName=ymMonthName(Number(month.slice(0,4)),Number(month.slice(5,7)));
  const txs=allFinanceTx();
  const bs=C.budgetStatus(txs, ymAllBudgets(), month);
  const found=ymFindCat(q)||ymBudgetCatGuess(q);
  if(!bs.length){
    const spent=C.financeTotals(txs,month).expense;
    return t("No budget is set for {m} yet, so there is nothing to measure against. You have spent {v} that month. You can set a budget in Finance (Budgets) and I will track what is left.",{m:mName,v:money(spent)});
  }
  if(found){
    const hit=bs.filter(b=>ymCatMatch(b.category,found.cat));
    if(!hit.length){
      const catSpent=C.categorySummary(txs,month).filter(x=>x.type==="expense"&&ymCatMatch(x.category,found.cat)).reduce((x,y)=>x+y.total,0);
      const cat=ymTitle(tc(found.cat));
      return catSpent>0
        ? t("No {c} budget is set for {m}. You spent {v} on {c} that month.",{c:cat,m:mName,v:money(catSpent)})
        : t("No {c} budget is set for {m}, and nothing was spent on {c} that month either.",{c:cat,m:mName});
    }
    return hit.map(b=>ymBudgetLine(b,mName)).join("\n");
  }
  return bs.map(b=>ymBudgetLine(b,mName)).join("\n");
}
function ymBudgetLine(b,mName){
  const cat=ymTitle(tc(b.category));
  if(b.overspent) return t("{c} budget for {m}: limit {l}, spent {s}, so {o} over the limit.",{c:cat,m:mName,l:money(b.limit),s:money(b.spent),o:money(Math.abs(b.remaining))});
  return t("{c} budget for {m}: limit {l}, spent {s}, {r} left ({p}% used).",{c:cat,m:mName,l:money(b.limit),s:money(b.spent),r:money(b.remaining),p:b.pct});
}
function ymChangeAnswer(q){
  const txs=allFinanceTx();
  const cur=monthNow(), prev=ymPrevMonth(cur);
  const a=C.financeTotals(txs,cur), b=C.financeTotals(txs,prev);
  const curN=ymMonthName(Number(cur.slice(0,4)),Number(cur.slice(5,7)));
  const prevN=ymMonthName(Number(prev.slice(0,4)),Number(prev.slice(5,7)));
  const diff=Math.round((a.expense-b.expense)*100)/100;
  const L=[];
  if(!a.expense && !b.expense) return t("There is no spending recorded for this month ({m}) or last month ({p}), so there is nothing to compare.",{m:curN,p:prevN});
  if(diff>0) L.push(t("Spending for this month ({m}) is {a}, against {b} last month ({p}), so it is up by {d}.",{m:curN,a:money(a.expense),b:money(b.expense),p:prevN,d:money(diff)}));
  else if(diff<0) L.push(t("Spending for this month ({m}) is {a}, against {b} last month ({p}), so it did not go up: it is {d} lower.",{m:curN,a:money(a.expense),b:money(b.expense),p:prevN,d:money(Math.abs(diff))}));
  else L.push(t("Spending for this month ({m}) is {a}, the same as last month ({p}).",{m:curN,a:money(a.expense),p:prevN}));
  const A=C.categorySummary(txs,cur).filter(x=>x.type==="expense");
  const B=C.categorySummary(txs,prev).filter(x=>x.type==="expense");
  const keys={}; A.forEach(x=>keys[x.category]=1); B.forEach(x=>keys[x.category]=1);
  const deltas=Object.keys(keys).map(k=>{
    const x=A.find(c=>c.category===k)||{total:0,count:0};
    const y=B.find(c=>c.category===k)||{total:0,count:0};
    return {category:k,now:x.total,before:y.total,delta:Math.round((x.total-y.total)*100)/100,countNow:x.count,countBefore:y.count};
  }).filter(d=>d.delta>0).sort((p,q)=>q.delta-p.delta);
  if(deltas.length){
    const parts=deltas.slice(0,3).map(d=>{
      const nm=ymTitle(tc(d.category));
      if(!d.countBefore) return t("{c} {v} ({n} this month, none last month)",{c:nm,v:money(d.now),n:(d.countNow===1?"1 entry":d.countNow+" entries")});
      return t("{c} {v} (up {d} from {b})",{c:nm,v:money(d.now),d:money(d.delta),b:money(d.before)});
    });
    L.push(t("The increases: {x}.",{x:parts.join("; ")}));
  } else if(diff<=0){
    L.push(t("No category went up.",{}));
  }
  return L.join("\n");
}
/* ---- date-aware data answers (read-only): period + category ---- */
function ymEscRe(s){ return String(s).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"); }
function ymDay(iso){ const p=String(iso).split("-").map(Number); return new Date(p[0],(p[1]||1)-1,p[2]||1); }
function ymShift(iso,n){ const d=ymDay(iso); d.setDate(d.getDate()+n); return C.localISODate(d); }
function ymLongDate(iso){ const d=ymDay(iso); try{ return d.toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}); }catch(e){ return iso; } }
function ymShortDate(iso){ const d=ymDay(iso); try{ return d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}); }catch(e){ return iso; } }
function ymMonthName(y,m){ try{ return new Date(y,m-1,1).toLocaleDateString("en-GB",{month:"long",year:"numeric"}); }catch(e){ return y+"-"+String(m).padStart(2,"0"); } }
const YM_MONTHS={jan:1,january:1,feb:2,february:2,mar:3,march:3,apr:4,april:4,may:5,jun:6,june:6,jul:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,oct:10,october:10,nov:11,november:11,dec:12,december:12};
function ymMonthRange(y,m){ return { start: y+"-"+String(m).padStart(2,"0")+"-01", end: (m===12? (y+1)+"-01-01" : y+"-"+String(m+1).padStart(2,"0")+"-01"), last: C.localISODate(new Date(y,m,0)) }; }
function ymPeriod(q){
  const s=String(q||"").toLowerCase();
  const today=todayISO(); const now=ymDay(today); const y=now.getFullYear(), m=now.getMonth()+1;
  let mm, iso;
  if(/\b(all[ -]?time|alltime|ever|lifetime|ab tak|abhi tak|till date|till now|so far total)\b/.test(s))
    return {kind:"all",start:"0000-01-01",end:"9999-12-31",label:t("all time")+" (up to "+ymLongDate(today)+")"};
  if((mm=s.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))){ iso=mm[0]; return {kind:"day",start:iso,end:iso,label:ymLongDate(iso)}; }
  if((mm=s.match(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})\b/))){
    const dd=+mm[1], mo=+mm[2], yy=+mm[3];
    if(mo>=1&&mo<=12&&dd>=1&&dd<=31){ iso=yy+"-"+String(mo).padStart(2,"0")+"-"+String(dd).padStart(2,"0"); return {kind:"day",start:iso,end:iso,label:ymLongDate(iso)}; }
  }
  if((mm=s.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?(?:\s*,?\s*(\d{4}))?\b/))){
    const nm=YM_MONTHS[mm[2]];
    if(nm){ const dd=+mm[1]; let yy=mm[3]?+mm[3]:y; if(!mm[3]){ const cand=yy+"-"+String(nm).padStart(2,"0")+"-"+String(dd).padStart(2,"0"); if(cand>today) yy=yy-1; } iso=yy+"-"+String(nm).padStart(2,"0")+"-"+String(dd).padStart(2,"0"); return {kind:"day",start:iso,end:iso,label:ymLongDate(iso)}; }
  }
  if((mm=s.match(/\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(\d{4})?\b/))){
    const nm=YM_MONTHS[mm[1]];
    if(nm){ const dd=+mm[2]; let yy=mm[3]?+mm[3]:y; if(!mm[3]){ const cand=yy+"-"+String(nm).padStart(2,"0")+"-"+String(dd).padStart(2,"0"); if(cand>today) yy=yy-1; } iso=yy+"-"+String(nm).padStart(2,"0")+"-"+String(dd).padStart(2,"0"); return {kind:"day",start:iso,end:iso,label:ymLongDate(iso)}; }
  }
  if(/\b(today|aaj|aaj ka|aaj ki)\b/.test(s)) return {kind:"day",start:today,end:today,label:t("today")+" ("+ymLongDate(today)+")"};
  if(/\b(yesterday|kal|beeta kal|guzra kal)\b/.test(s)){ const d1=ymShift(today,-1); return {kind:"day",start:d1,end:d1,label:t("yesterday")+" ("+ymLongDate(d1)+")"}; }
  if(/\b(this week|is hafte|iss hafte|is hafta|current week|is week)\b/.test(s)){
    const dow=(now.getDay()+6)%7; const start=ymShift(today,-dow); const end=ymShift(start,6);
    return {kind:"week",start:start,end:end,label:t("this week")+" ("+ymShortDate(start)+" to "+ymShortDate(end)+")"};
  }
  if(/\b(last week|pichle hafte|pichhle hafte|previous week|pichla hafta)\b/.test(s)){
    const dow=(now.getDay()+6)%7; const end=ymShift(today,-dow-1); const start=ymShift(end,-6);
    return {kind:"week",start:start,end:end,label:t("last week")+" ("+ymShortDate(start)+" to "+ymShortDate(end)+")"};
  }
  if(/\b(last month|pichle mahine|pichhle mahine|previous month|pichla mahina)\b/.test(s)){
    let py=y, pm=m-1; if(pm<1){ pm=12; py=y-1; } const r=ymMonthRange(py,pm);
    return {kind:"month",start:r.start,end:r.last,label:t("last month")+" ("+ymMonthName(py,pm)+")"};
  }
  if(/\b(this month|is mahine|iss mahine|is mahina|current month|is month)\b/.test(s) || /इस महीने|इस माह|এই মাসে|या महिन्यात|இந்த மாதம்|ఈ నెల|આ મહિને/.test(s)){
    const r=ymMonthRange(y,m); return {kind:"month",start:r.start,end:r.last,label:t("this month")+" ("+ymMonthName(y,m)+")"};
  }
  if((mm=s.match(/\b(jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b\.?(?:\s+(\d{4}))?\b/))){
    const nm=YM_MONTHS[mm[1]]; let yy=mm[2]?+mm[2]:y;
    if(!mm[2] && nm>m) yy=y-1;
    const r=ymMonthRange(yy,nm); return {kind:"month",start:r.start,end:r.last,label:ymMonthName(yy,nm)};
  }
  const r=ymMonthRange(y,m);
  return {kind:"month",start:r.start,end:r.last,label:t("this month")+" ("+ymMonthName(y,m)+")"};
}
function ymCatList(){ const out={}; const add=c=>{ const k=String(c||"").trim().toLowerCase(); if(k && k!=="other") out[k]=1; }; try{ allFinanceTx().forEach(t=>add(t.category)); }catch(e){} return Object.keys(out); }
function ymCatAliases(){ return {groceries:["grocery","groceries","kirana","rashan","ration"],food:["food","khana","restaurant","snacks","chai","tea","coffee","lunch","dinner","breakfast","canteen"],transport:["transport","cab","auto","uber","ola","petrol","fuel","diesel","bus","train","metro","toll","parking","rickshaw"],bills:["bill","bills","bijli","electricity","recharge","internet","gas","water bill","mobile bill"],rent:["rent","kiraya"],shopping:["shopping","clothes","kapde","amazon","flipkart"],health:["health","medicine","dawai","doctor","medical","hospital","pharmacy","gym"],education:["education","books","fees","course","school","college","tuition"],salary:["salary","tankha","paycheck","wage"]}; }
function ymCatMatch(txCat,want){ const a=String(txCat||"other").toLowerCase(), b=String(want||"").toLowerCase(); if(!b) return true; return a===b || a.indexOf(b)>=0 || b.indexOf(a)>=0; }
function ymCatCandidate(q){
  const stop={the:1,a:1,an:1,my:1,our:1,this:1,last:1,in:1,for:1,of:1,and:1,to:1,month:1,week:1,year:1,today:1,yesterday:1,total:1,whole:1,all:1,some:1,any:1,aaj:1,kal:1,kitna:1,kitne:1,kitni:1,kya:1,mera:1,meri:1,maine:1,mein:1,me:1,hua:1,hui:1,kiya:1,karo:1,kare:1,aur:1,ka:1,ki:1,ke:1,din:1,hafte:1,hafta:1,mahine:1,mahina:1,day:1,days:1};
  const s=" "+String(q||"").toLowerCase().replace(/[?.!,]/g," ").replace(/\s+/g," ")+" ";
  const clean=(x)=>String(x||"").split(" ").filter(w=>w && !stop[w] && !/^\d/.test(w)).join(" ").trim();
  let m=s.match(/\bon\s+([a-z]{3,}(?:\s+[a-z]{3,})?)/); if(m){ const c=clean(m[1]); if(c) return c; }
  m=s.match(/\b([a-z]{3,}(?:\s+[a-z]{3,})?)\s+(?:expenses?|spending|kharcha?)\b/); if(m){ const c=clean(m[1]); if(c) return c; }
  m=s.match(/\b(?:expenses?|spending|kharcha?)\s+(?:on|for)\s+([a-z]{3,}(?:\s+[a-z]{3,})?)/); if(m){ const c=clean(m[1]); if(c) return c; }
  return null;
}
function ymFindCat(q){
  const s=String(q||"").toLowerCase();
  const known=ymCatList();
  for(const c of known){ if(c.length>2 && new RegExp("\\b"+ymEscRe(c)+"(s|es)?\\b").test(s)) return {cat:c,known:true}; }
  const AL=ymCatAliases();
  for(const c in AL){ for(const w of AL[c]){ if(new RegExp("\\b"+ymEscRe(w)+"\\b").test(s)) return {cat:c,known:true}; } }
  if(/\bzzalias\b/.test(s)) return null;
  const cand=ymCatCandidate(q);
  if(cand) return {cat:cand,known:false};
  return null;
}
function ymTitle(s){ const x=String(s||""); return x.charAt(0).toUpperCase()+x.slice(1); }
const YM_DEV={"अ":"a","आ":"aa","इ":"i","ई":"i","उ":"u","ऊ":"u","ऋ":"ri","ए":"e","ऐ":"ai","ओ":"o","औ":"au","क":"k","ख":"kh","ग":"g","घ":"gh","ङ":"n","च":"ch","छ":"chh","ज":"j","झ":"jh","ञ":"n","ट":"t","ठ":"th","ड":"d","ढ":"dh","ण":"n","त":"t","थ":"th","द":"d","ध":"dh","न":"n","प":"p","फ":"ph","ब":"b","भ":"bh","म":"m","य":"y","र":"r","ल":"l","व":"v","श":"sh","ष":"sh","स":"s","ह":"h","ळ":"l","ा":"a","ि":"i","ी":"i","ु":"u","ू":"u","ृ":"ri","े":"e","ै":"ai","ो":"o","ौ":"au","ं":"n","ँ":"n","ः":"h","्":"","़":"","।":" ","०":"0","१":"1","२":"2","३":"3","४":"4","५":"5","६":"6","७":"7","८":"8","९":"9"};
function ymLatin(s){
  const str=String(s||""); let out="";
  for(let i=0;i<str.length;i++){
    const c=str[i], nx=str[i+1]||"";
    if(YM_DEV[c]==null){ out+=c; continue; }
    out+=YM_DEV[c];
    if(/[\u0915-\u0939\u0933\u0958-\u095F]/.test(c) && !/[\u093E-\u094D\u093C\u0951-\u0954]/.test(nx)) out+="a";
  }
  return out;
}
/* common Hindi words mapped straight to the Latin keywords the answer layer matches */
const YM_ALIAS=[["ड्यूटी"," duty"],["ड्युटी"," duty"],["ओवरटाइम"," overtime"],["लक्ष्य"," lakshya goal"],["बजट"," budget"],["खर्च"," kharch"],["खर्चा"," kharch"],["महीने"," mahine"],["महीना"," mahina"],["हफ्ते"," hafte"],["हफ़्ते"," hafte"],["प्रतिशत"," percent"],["बचा"," bacha"],["बचाया"," bachaya"],["बचत"," bachat"],["कितना"," kitna"],["कितनी"," kitni"],["कितने"," kitne"],["दिन"," din"],["घंटे"," ghante"],["घंटा"," ghanta"],["मेरा"," mera"],["मेरे"," mere"],["मेरी"," meri"],["आज"," aaj"],["कल"," kal"],["पिछले"," pichhle"],["इस"," is"],["आमदनी"," income"],["कमाई"," kamai"],["निवेश"," investment"],["उधार"," udhaar"],["खाते"," accounts"],["संपत्ति"," assets"],["देनदारी"," liabilities"],["सेशन"," session"],["लंच"," lunch"],["सीमा"," limit"],["बाकी"," left"],["पूरा"," pura"],["काम"," kaam"],["नोट"," note"],["सेव"," save"],["सैलरी"," salary"],["तनख्वाह"," salary"],["दिखाओ"," dikhao"],["बताओ"," batao"],["क्यों"," kyun"],["कैसे"," kaise"],["कम"," kam"],["ज़्यादा"," zyada"],["ज्यादा"," zyada"],["খরচ"," kharch expense"],["ডিউটি"," duty"],["বাজেট"," budget"],["লক্ষ্য"," goal lakshya"],["মাসে"," mahine"],["মাস"," mahine"],["কত"," kitna"],["দিন"," din"],["ঘণ্টা"," ghante"],["কেন"," kyun"],["শতাংশ"," percent"],["বাকি"," left"],["আয়"," income"],["ওভারটাইম"," overtime"],["ঋণ"," loan"],["செலவு"," kharch expense"],["டூட்டி"," duty"],["பட்ஜெட்"," budget"],["இலக்கு"," goal lakshya"],["மாதம்"," mahine"],["எவ்வளவு"," kitna"],["நாள்"," din"],["மணி"," ghante"],["ஏன்"," kyun"],["சதவீதம்"," percent"],["மீதம்"," left"],["வருமானம்"," income"],["கூடுதல்"," overtime"],["கடன்"," loan"],["ఖర్చు"," kharch expense"],["డ్యూటీ"," duty"],["బడ్జెట్"," budget"],["లక్ష్యం"," goal lakshya"],["నెల"," mahine"],["ఎంత"," kitna"],["రోజులు"," din"],["గంటలు"," ghante"],["ఎందుకు"," kyun"],["శాతం"," percent"],["మిగిలింది"," left"],["ఆదాయం"," income"],["అప్పు"," loan"],["ખર્ચ"," kharch expense"],["ડ્યુટી"," duty"],["બજેટ"," budget"],["લક્ષ્ય"," goal lakshya"],["મહિને"," mahine"],["મહિનો"," mahine"],["કેટલું"," kitna"],["દિવસ"," din"],["કલાક"," ghante"],["કેમ"," kyun"],["ટકા"," percent"],["બાકી"," left"],["આવક"," income"],["ઉધાર"," loan"]];
function ymNormQ(q){
  const raw=String(q||"");
  if(!/[\u0900-\u097F\u0980-\u09FF\u0A80-\u0AFF\u0B80-\u0BFF\u0C00-\u0C7F]/.test(raw)) return raw;
  let extra="";
  for(const [k,v] of YM_ALIAS){ if(raw.indexOf(k)>=0) extra+=v; }
  return raw+" "+ymLatin(raw)+" "+extra+(extra?" zzalias":"");
}
async function ymDataAnswer(q){
  q=ymNormQ(q);
  const s=String(q||"").toLowerCase();
  if(/\b(net ?worth|networth|kul sampatti|total assets|assets? (?:minus|vs) liabilities?)\b/.test(s)) return await ymNetWorthAnswer();
  const adviceAsk=/\b(suggest|suggestion|advice|tip|tips|plan|improve|reduce|save more|kaise kam|kam kar|kya karu|kya karun|insight|review)\b/.test(s);
  const changeAsk=/\b(why|kyun|kyu|kyon)\b/.test(s) || /\b(increase[ds]?|decrease[ds]?|went up|gone up|go up|going up|went down|gone down|badh|badha|badhi|ghata|compare|comparison|change|badla|zyada)\b/.test(s);
  const goalish=/\b(goal|goals|target|lakshya)\b/.test(s) && /\b(percent|%|complete|completed|progress|remaining|left|chahiye|kitna|kitne|kitni|achieve|reach|pura|poora|how much|how many|bacha|bachaya|kab tak|status|hai kya|set)\b/.test(s);
  const budgetish=/\bbudget\b/.test(s);
  if(goalish) return ymGoalAnswer(q);
  if(budgetish && !adviceAsk) return ymBudgetAnswer(q);
  if(changeAsk && !adviceAsk && /\b(spent|spend|spending|expense|expenses|kharch|kharcha|income|earn|earned|kamai)\b/.test(s)) return ymChangeAnswer(q);
  if(adviceAsk) return null;
  const finVerb=/\b(spent|spend|spending|expense|expenses|kharch|kharcha|kharach|income|earn|earned|earning|kamai|kamaya|kamaai|net|savings|saving|bacha|bachaya)\b/.test(s);
  const dutyish=/\b(duty|overtime|ot|shift|attendance|hours worked|check ?in|check ?out|checkin|checkout|in and out|kab aaya|kab gaya|session)\b/.test(s) || (/\b(days|din)\b/.test(s) && /\b(work|worked|kaam|duty)\b/.test(s)) || (/\bhours?\b/.test(s) && /\b(work|worked|kaam|duty|shift)\b/.test(s));
  const periodWord=/\b(today|aaj|yesterday|kal|this week|is hafte|iss hafte|last week|pichle hafte|this month|is mahine|iss mahine|last month|pichle mahine|all[ -]?time|ever|jan|january|feb|february|mar|march|apr|april|may|jun|june|jul|july|aug|august|sep|sept|september|oct|october|nov|november|dec|december)\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[\/.-]\d{1,2}[\/.-]\d{4}\b/.test(s);
  const bareCat=(!finVerb && periodWord && ymFindCat(q)) ? true : false;
  const fin=finVerb || bareCat;
  if(!fin && !dutyish) return null;
  const per=ymPeriod(q);
  const inPer=(d)=>{ const x=String(d||"").slice(0,10); return x>=per.start && x<=per.end; };
  if(dutyish && !/\b(spent|spend|spending|expense|expenses|kharch|kharcha|income|earn|earned|earning|kamai|kamaya|net|savings|saving)\b/.test(s)){
    if(per.kind==="day"){
      const ses=ymWtpSession(per.start);
      const rowsDay=allDuty().filter(d=>String(d.date||"").slice(0,10)===per.start);
      const wantsTimes=/\b(what time|times?|timing|check ?in|check ?out|checkin|checkout|in and out|kab|aaya|gaya|enter|exit)\b/.test(s) || /\bin\b.*\bout\b/.test(s);
      if(wantsTimes){
        if(ses && ses.segs.length){
          let line;
          if(ses.segs.length>1) line=t("For {d} you had two sessions in WorkTime Pro: {a} and {b}.",{d:per.label,a:ses.segs[0].in+" to "+ses.segs[0].out,b:ses.segs[1].in+" to "+ses.segs[1].out});
          else line=t("For {d} you checked in at {i} and out at {o} (WorkTime Pro session).",{d:per.label,i:ses.segs[0].in,o:ses.segs[0].out});
          if(ses.hours!=null) line+=" "+t("That is {h} of work after the lunch break.",{h:ymHoursTxt(ses.hours)});
          return line;
        }
        const withTimes=rowsDay.map(d=>String(d.note||"")).find(x=>/\d{1,2}:\d{2}\s*[-\u2013]\s*\d{1,2}:\d{2}/.test(x));
        if(withTimes) return t("No WorkTime Pro session was recorded for {d}. Your duty entry for that day says {x}.",{d:per.label,x:withTimes.trim()});
        return t("No session was recorded for {d}, so there are no check-in or check-out times for that day.",{d:per.label});
      }
      if(ses && ses.hours!=null){
        let line=t("For {d} you worked {h} according to your WorkTime Pro session.",{d:per.label,h:ymHoursTxt(ses.hours)});
        if(ses.segs.length) line+=" "+t("Session: {a}.",{a:ses.segs.map(g=>g.in+" to "+g.out).join(", ")});
        if(ses.ot) line+=" "+t("Overtime {o}.",{o:ymHoursTxt(ses.ot)});
        return line;
      }
      if(rowsDay.length){
        const hrs=Math.round(rowsDay.reduce((x,y)=>x+(Number(y.hours)||0),0)*100)/100;
        return t("No session was recorded for {d}. Your duty list has {h} for that day, but no check-in or check-out times.",{d:per.label,h:ymHoursTxt(hrs)});
      }
      return t("No session was recorded for {d}.",{d:per.label});
    }
    const rows=allDuty().filter(d=>inPer(d.date));
    const hours=Math.round(rows.reduce((a,b)=>a+(Number(b.hours)||0),0)*100)/100;
    const ot=Math.round(rows.reduce((a,b)=>a+(Number(b.ot!=null?b.ot:0)||0),0)*100)/100;
    const days=new Set(rows.map(r=>String(r.date).slice(0,10))).size;
    if(!rows.length) return t("No duty recorded for {period}.",{period:per.label});
    const dTxt=days===1?"1 day":days+" days";
    const hTxt=hours===1?"1 hour":hours+" hours";
    const oTxt=ot===1?"1 hour":ot+" hours";
    if(/\b(overtime|ot)\b/.test(s) && !/\b(hours|ghanta|ghante|days|din)\b/.test(s)) return t("Overtime for {period}: {ot} over {days}.",{period:per.label,ot:oTxt,days:dTxt});
    if(/\b(days|din)\b/.test(s) && !/\b(hours|ghanta|ghante|overtime|ot)\b/.test(s)) return t("Days worked for {period}: {days}, {h} in total.",{period:per.label,days:dTxt,h:hTxt});
    return t("Duty for {period}: {h} over {days}, {ot} overtime. (A normal day counts as 8.5h: 8h plus a 30 min lunch.)",{period:per.label,h:hTxt,days:dTxt,ot:oTxt});
  }
  const isNet=/\b(net|savings|saving|bacha|bachaya|left over)\b/.test(s);
  const isIncome=!isNet && /\b(income|earn|earned|earning|kamai|kamaya|kamaai)\b/.test(s);
  const list=allFinanceTx().filter(t=>inPer(t.date));
  if(isNet){
    const inc=list.filter(t=>t.type==="income").reduce((a,b)=>a+(Number(b.amount)||0),0);
    const exp=list.filter(t=>t.type==="expense").reduce((a,b)=>a+(Number(b.amount)||0),0);
    if(!list.length) return t("Nothing recorded for {period}.",{period:per.label});
    return t("For {period}: income {i}, spending {e}, net {n}.",{period:per.label,i:money(inc),e:money(exp),n:money(inc-exp)});
  }
  const type=isIncome?"income":"expense";
  const found=ymFindCat(q);
  let rows=list.filter(t=>t.type===type);
  if(found) rows=rows.filter(t=>ymCatMatch(t.category,found.cat));
  const total=Math.round(rows.reduce((a,b)=>a+(Number(b.amount)||0),0)*100)/100;
  const catName=found?ymTitle(tc(found.cat)):"";
  if(!rows.length){
    if(found) return t("No {cat} entries for {period}. There is nothing in that category for that period.",{period:per.label,cat:catName});
    return t("No {type} recorded for {period}.",{type:type==="income"?"income":"spending",period:per.label});
  }
  const n=rows.length;
  const nTxt=n===1?"1 entry":n+" entries";
  if(found) return t("{cat} for {period}: {v} across {n}.",{cat:catName,period:per.label,v:money(total),n:nTxt});
  if(type==="income") return t("Income for {period}: {v} across {n}.",{period:per.label,v:money(total),n:nTxt});
  return t("Spending for {period}: {v} across {n}.",{period:per.label,v:money(total),n:nTxt});
}
/* Chat answers: Gemini when a key is set (same voice and language instruction as the file path),
   the free engine when there is no key, and the free engine again if Gemini fails. No extra UI. */
async function ymAnswer(text, ctx){
  const q = String(text||"");
  const wantsCurrent = ymNeedsCurrent(q);
  if(gemKey()){
    try{
      let r = await gemCall([{text:q}], true);
      if(!r.ok && /tool|google_search|googleSearch|not supported|Unknown name|Invalid JSON/i.test(String(r.msg||""))) r = await gemCall([{text:q}], false);
      if(r && r.ok && r.text) return {text:r.text, engine:"gemini"};
    }catch(e){}
    if(wantsCurrent) return {text:t("I could not get current information just now. Please try again in a little while."), engine:"offline"};
  }
  const lo = await YM.ask(text, ctx);
  /* YM.ask is the free cloud AI, not the offline engine: label it as what it is. */
  return Object.assign({}, lo || {}, {engine:"free"});
}
function ymNeedsCurrent(s){
  return /(price|rate|weather|news|latest|current|live|mausam|khabar|taza|bhav|bhaav|daam|kimat|\u092e\u094c\u0938\u092e|\u0916\u092c\u0930|\u0924\u093e\u091c\u093c\u093e|\u092d\u093e\u0935|\u0926\u093e\u092e|\u0915\u0940\u092e\u0924)/i.test(String(s||""));
}
async function askAI(text, again){
  const clean = String(text||"").trim(); if(!clean) return;
  try{ if(window.YMLang) window.YMLang.set(window.YMLang.detect(clean)); }catch(e){}
  if(!again) chat.push({role:"user",text:clean});
  const noteAsk = !ymIsQuestion(clean) && ymNoteIntent(clean) && !ymDraftAsk(clean);
  const draftAsk = ymDraftAsk(clean);
  const canWrite = !ymIsQuestion(clean) && ymHasAddVerb(clean) && !draftAsk && !noteAsk;
  /* undo is its own command, not an add: allow it as long as it is not phrased as a question */
  const canUndo = !ymIsQuestion(clean) && /\b(undo|hatao|hata|delete last|remove last|wapas)\b/.test(String(clean||"").toLowerCase());
  const p = C.parseAssistant(clean); let ans;
  let ymAns=null; try{ ymAns=await ymDataAnswer(clean); }catch(e){ ymAns=null; }
  const toolAns = ymToolAnswer(clean);
  if(toolAns !== null){ chat.push({role:"ai",text:toolAns,engine:"offline"}); saveAll(); renderChat(); return; }
  if(canWrite && p.intent==="finance_add" && p.amount && (p.type==="expense"||p.type==="income")){
    const dISO = p.date || todayISO();
    const tx = { type:p.type, amount:p.amount, category:p.category, date:dISO, note:(p.note||clean).slice(0,80) };
    try{ C.validateTx({ type:tx.type, amount:tx.amount, category:tx.category, date:tx.date, note:tx.note }); }catch(e){ ans = t("The entry was not clear: {m}",{m:t(e.message)}); }
    if(!ans){
      const res = await addToFinanceManager(tx);
      if(res.needPin){ ans = t("Finance Manager is locked. Enter your PIN below and I'll add this right away ({amount}, {cat}, {date}). The PIN is only kept for this session and never saved.",{amount:money(tx.amount),cat:tc(tx.category),date:dISO}); }
      else if(res.dup){ ans = t("Looks like this is already in Finance Manager ({amount}, {cat}, {date}), so I didn't add it twice. If it's a different expense, tweak the note a little.",{amount:money(tx.amount),cat:tc(tx.category),date:dISO}); }
      else if(res.ok){ const mo = String(dISO).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); const moTxt = p.type==="income" ? t("That brings your income for {mo} to {v}.",{mo:mo,v:money(tt.income)}) : t("That brings your spending for {mo} to {v}.",{mo:mo,v:money(tt.expense)}); ans = t("Done! Added to Finance Manager: {type} {amount} for {cat} on {date}. {tot} Made a mistake? Just say 'undo last'.",{type:p.type==="income"?t("Income"):t("Expense"),amount:money(tx.amount),cat:tc(tx.category),date:dISO,tot:moTxt}); }
      else { ans = t("It could not be added to Finance Manager. Please try again."); }
    }
  }
  else if(canUndo && p.intent==="finance_undo"){ ans = await undoLastFinance(); }
  else if(canWrite && p.intent==="duty_add_times" && p.inTime && p.outTime){
    const dISO = p.date || todayISO();
    const res = addDutyToWorktime(dISO, p.inTime, p.outTime);
    if(res.ok && res.where==="wtp"){ ans = t("Done! Duty added to WorkTime Pro: {a} to {b} ({date}), {h} hours, OT {o}h. Open WorkTime Pro to see it on the calendar.",{a:p.inTime,b:p.outTime,date:dISO,h:res.hours,o:res.ot}); }
    else if(res.ok){ ans = t("Recorded {h} duty hours ({a} to {b}, OT {o}h). WorkTime Pro is not set up on this device yet, so it was saved in the YugLife duty list.",{h:res.hours,a:p.inTime,b:p.outTime,o:res.ot}); }
    else if(res.exists){ ans = t("Duty for {date} already exists in WorkTime Pro. To change it, open WorkTime Pro and edit it there.",{date:dISO}); }
    else { ans = res.msg ? t("Duty was not added: {m}",{m:t(res.msg)}) : t("Duty was not added."); }
  }
  else if(canWrite && p.intent==="finance_ambiguous"){ ans = t("Was that an expense or income? For {amount}, say something like 'add 120 expense lunch' or 'add 120 received' and I'll add it.",{amount:money(p.amount||0)}); }
  else if(canWrite && p.intent==="duty_add" && p.hours){ try{ const d=C.validateDuty({date:todayISO(),hours:p.hours}); d.id=uid(); duty.push(d); saveAll(); ans = t("Done! Added {h} duty hours for today (OT {o}h).",{h:p.hours,o:d.ot}); }catch(e){ ans = t("Duty was not added: {m}",{m:t(e.message)}); } }
  else if(noteAsk){
    const nt = ymNoteText(clean);
    notes.push({id:uid(),text:nt}); saveAll(); renderNotes();
    ans = t("Note saved: {t}",{t:nt.slice(0,80)});
  }
  else if(draftAsk && !ymVaultWord(clean)){
    if(!ymAiOn()){ ans = t("Cloud AI is off, so I cannot write this right now. Turn it on from the ☰ menu and ask again."); }
    else {
      const tmp={role:"ai",text:t("Thinking..."),tmp:1}; chat.push(tmp); renderChat();
      let r; try{ r = await ymAnswer(clean); }catch(e){ r = {text:YM.t("err")}; }
      chat = chat.filter(x=>x!==tmp);
      if(r && r.ack){ pendingChatText = clean; chat.push({role:"ai",text:r.text,action:"ymack",engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return; }
      chat.push({role:"ai",text:(r&&r.text)||YM.t("err"),links:r&&r.links,engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return;
    }
  }
  else if(ymAns !== null){ ans = ymAns; }
  else if(gemRoutable(p, clean) && !gemSensitive(clean) && ymAiOn() && ymDataQuestion(clean)){
    /* Open analysis: a compact numbers-only summary goes with the question. Names, numbers, notes text, PINs and Vault never do. */
    const tmp={role:"ai",text:t("Thinking..."),tmp:1}; chat.push(tmp); renderChat();
    let r; try{ r = await YM.ask(clean, ymAnalysisContext()); }catch(e){ r = {text:YM.t("err")}; }
    chat = chat.filter(x=>x!==tmp);
    if(r && r.ack){ pendingChatText = clean; chat.push({role:"ai",text:r.text,action:"ymack",engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return; }
    chat.push({role:"ai",text:(r&&r.text)||YM.t("err"),links:r&&r.links,engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return;
  }
  else if(gemRoutable(p, clean) && !gemSensitive(clean) && !ymAiOn()){ ans = t("Cloud AI is off. Turn it on from the ☰ menu to ask general questions. Your YugLife data answers still work here."); }
  else if(gemRoutable(p, clean) && !gemSensitive(clean)){
    /* General question: only this one text goes to the cloud engine. No YugLife data is passed. */
    const tmp={role:"ai",text:t("Thinking..."),tmp:1}; chat.push(tmp); renderChat();
    let r; try{ r = await ymAnswer(clean); }catch(e){ r = {text:YM.t("err")}; }
    chat = chat.filter(x=>x!==tmp);
    if(r && r.ack){ pendingChatText = clean; chat.push({role:"ai",text:r.text,action:"ymack",engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return; }
    chat.push({role:"ai",text:(r&&r.text)||YM.t("err"),links:r&&r.links,engine:(r&&r.engine)||"offline"}); saveAll(); renderChat(); return;
  }
  else if(p.intent==="unknown" && gemSensitive(clean)){ ans = t("That sounds personal, so I'm keeping it on this device and not sending it to the cloud AI. Try 'spending this month', 'duty total', 'add 500 tea expense' or 'pending tasks'."); }
  else { ans = C.answerFromData(p, allFinanceTx(), allDuty(), {tasks,notes,events:cals,budgets,goals,t:t}); if(fmLocked() && /^finance_/.test(p.intent)){ ans += " " + t("(Finance Manager is locked. Enter the PIN and I will include it in the totals.)"); showFmPinRow(); } }
  chat.push({role:"ai",text:ans,engine:"offline"}); saveAll(); renderChat(); renderDashboard();
}
let pendingChatText = "";
function gemRoutable(p, clean){ if(ymDataQuestion(String(clean||""))) return true; const i = p.intent; if(i==="unknown"||i==="help_tool"||i==="idea_help"||i==="pdf_help") return true; if(i==="note_add") return !/^\s*(note|add note|remember|नोट|याद|लिखो|yaad|likho)/i.test(clean); return false; }
function sendChat(){
  if(ymStaged){ ymSendWithFile(); return; }
  const v=document.getElementById("chatIn").value;
  document.getElementById("chatIn").value="";
  const clean=String(v||"").trim();
  if(clean && ymDocCtx){
    chat.push({role:"user",text:clean}); saveAll(); renderChat();
    ymFollowUp(clean).then(function(ok){ if(!ok){ askAI(clean, true); } });
    return;
  }
  askAI(v);
}
/* ---- YugMind AI menu (same options as the standalone page): web/cloud toggles, theme, backup, clear chat ---- */
const YM_BK_ITER=120000, YM_BK_SECRET="YugMind-AI/backup/v1/7f3c9e21-built-in-key";
function ymWebOn(){ try{ return localStorage.getItem("yuglife_ym_web")!=="off"; }catch(e){ return true; } }
function ymAiOn(){ try{ return localStorage.getItem("yugmind-ai")!=="off"; }catch(e){ return true; } }
function ymStat(m){ const e=document.getElementById("ymMstat"); if(e) e.textContent=m||""; }

function ymMenuPaint(){
  try{ const sel=document.getElementById("ymLang"); if(sel && I18N.get()) sel.value=I18N.get(); }catch(e){}
  const w=document.getElementById("ymWebTog"); if(w) w.textContent="\u{1F310} Web search: "+(ymWebOn()?"On":"Off");
  const g=document.getElementById("ymAiTog"); if(g) g.textContent="\u2601\uFE0F Cloud AI: "+(ymAiOn()?"On":"Off");
  const d=document.getElementById("ymDarkTog"); if(d) d.textContent="\u{1F319} "+(document.body.dataset.theme==="dark"?"On":"Off");
}
function ymWebToggle(){ try{ localStorage.setItem("yuglife_ym_web", ymWebOn()?"off":"on"); }catch(e){} ymMenuPaint(); }
function ymAiToggle(){ try{ localStorage.setItem("yugmind-ai", ymAiOn()?"off":"on"); }catch(e){} ymMenuPaint(); }
function ymDarkToggle(){
  applyTheme(document.body.dataset.theme==="dark"?"light":"dark");
  saveAll(); ymMenuPaint();
}
/* One place that applies and persists the theme, used by the header button, the AI menu and Settings. */
function themeLabel(){ const ic=document.getElementById("themeIc"), lb=document.getElementById("themeLbl"); if(ic) ic.textContent = (document.body.dataset.theme==="dark" ? "\u2600\uFE0F" : "\u{1F319}"); if(lb) lb.textContent = (document.body.dataset.theme==="dark" ? "Light" : "Dark"); }
function applyTheme(th){
  theme = (th==="dark") ? "dark" : "light";
  document.body.dataset.theme = theme;
  try{ LS.set("yuglife_theme", theme); localStorage.setItem("yugmind-dark", theme==="dark"?"1":"0"); }catch(e){}
  const sel=document.getElementById("setTheme"); if(sel) sel.value=theme;
  themeLabel();
}
function toggleThemeBtn(){ applyTheme(document.body.dataset.theme==="dark"?"light":"dark"); }
function ymB64(u8){ let s=""; for(let i=0;i<u8.length;i+=8192) s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192)); return btoa(s); }
function ymFromB64(b){ const s=atob(b), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
async function ymBkKey(pass,salt,iter){ const km=await crypto.subtle.importKey("raw",new TextEncoder().encode(pass),"PBKDF2",false,["deriveKey"]); return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations:iter},km,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]); }
async function ymRestore(file){
  try{
    let o; try{ o=JSON.parse(await file.text()); }catch(e){ ymStat("That file could not be restored."); return; }
    if(!o||o.app!=="yugmind-ai-backup"||o.v!==1||!o.salt||!o.iv||!o.ct||!(o.iter>=1000&&o.iter<=2000000)){ ymStat("That file could not be restored."); return; }
    let pl; try{ const key=await ymBkKey(YM_BK_SECRET, ymFromB64(o.salt), o.iter); pl=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:ymFromB64(o.iv)},key,ymFromB64(o.ct)))); }catch(e){ ymStat("That file could not be restored."); return; }
    if(!pl||!Array.isArray(pl.chat)){ ymStat("That file could not be restored."); return; }
    chat = pl.chat.map(function(m){ return {role: (m.role==="user"||m.who==="me")?"user":"ai", text: String(m.text||"")}; }).filter(function(m){ return m.text; });
    saveAll(); renderChat();
    const st=pl.set||{};
    try{
      localStorage.setItem("yuglife_ym_web", st.web===false?"off":"on");
      localStorage.setItem("yugmind-ai", st.ai===false?"off":"on");
      const sel=document.getElementById("ymLang");
      if(st.lang && sel){ let has=false; for(let i=0;i<sel.options.length;i++){ if(sel.options[i].value===st.lang) has=true; } if(has){ sel.value=st.lang; sel.dispatchEvent(new Event("change")); } }
    }catch(e){}
    ymMenuPaint(); ymStat("Backup restored.");
  }catch(e){ ymStat("That file could not be restored."); }
}
function ymClearChat(){ chat=[]; try{ YM.clearChat(); }catch(e){} saveAll(); renderChat(); ymStat("Chat cleared."); }
(function(){
  const q=function(id){ return document.getElementById(id); };
  if(q("ymWebTog")) q("ymWebTog").onclick=ymWebToggle;
  if(q("ymAiTog")) q("ymAiTog").onclick=ymAiToggle;
  if(q("ymDarkTog")) q("ymDarkTog").onclick=ymDarkToggle;
  if(q("ymClear")) q("ymClear").onclick=function(){ ymClearChat(); };
  document.addEventListener("click", function(e){
    const m=q("ymMenu"); if(!m || m.style.display==="none") return;
    if(e.target && e.target.closest && (e.target.closest("#ymMenu") || e.target.closest(".ymhbtn"))) return;
    m.style.display="none";
  });
  ymMenuPaint();
})();
// Settings / currency / theme
function setCurrencyUI(){ currency = document.getElementById("setCurrency").value; saveAll(); renderDashboard(); renderFinance(); }
function setThemeUI(){ applyTheme(document.getElementById("setTheme").value); saveAll(); }
function saveGoalUI(){ saveAll(); renderDashboard(); alert(t("Settings saved.")); }
// Backup / wipe
function download(name, text){ const b = new Blob([text],{type:"application/json"}); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),2000); }
/* ---- Encrypted backup (version 3): one AES-GCM file holding every tool's store ----
   The file is a small plaintext header (format, version, salt, iv, store count) plus one
   AES-GCM ciphertext. The key is PBKDF2-SHA256 over the passphrase the user types at backup
   time; nothing else can open the file, so the passphrase is never stored anywhere.
   Inside the container: every localStorage key of the app (Vault keys and the Gemini key
   included, because the container itself is encrypted) and the YugMind chat as plain text.
   The chat's own ciphertext is skipped and the text is re-encrypted with this phone's key on
   restore, so the thread opens on a new phone too. */
const YM_BK_FORMAT="yuglife-os-backup", YM_BK_VERSION=3, YM_BK_APP_VERSION="2.13.1", YMBK_ITER=150000;
const YM_BK_SKIP=[/^yuglife_chat_enc$/, /^yuglife_chat$/];
function ymBkToolOf(k){
  k=String(k||"");
  if(/^yug_finance|^ultimateManagerData|^yuglife_finance|^yuglife_budgets|^yuglife_goals/.test(k)) return "Finance Manager";
  if(/^wtp_/.test(k)) return "WorkTime Pro";
  if(/^yg_vault|^yg_autolock|^yg_theme/.test(k)) return "Vault";
  if(/^yugmind_gemini/.test(k)) return "Gemini key";
  if(/^empty_diary/.test(k)) return "Empty Diary";
  if(/^yugpdf/.test(k)) return "YugPDF";
  if(/^yugkhata/.test(k)) return "YugKhata";
  if(/^yugmind/.test(k)) return "YugMind AI";
  if(/^yuglife_reminders/.test(k)) return "Reminders";
  if(/^yuglife_/.test(k)) return "YugLife OS";
  return "Other tool";
}
function ymBkRecords(v){
  try{ const p=JSON.parse(v); if(Array.isArray(p)) return p.length; if(p&&typeof p==="object") return Object.keys(p).length; }catch(e){}
  return String(v||"").length;
}
function ymBkB64(buf){ const u=new Uint8Array(buf); let s=""; for(let i=0;i<u.length;i+=8192) s+=String.fromCharCode.apply(null,u.subarray(i,i+8192)); return btoa(s); }
function ymBkUnb64(str){ const s=atob(String(str||"")), u=new Uint8Array(s.length); for(let i=0;i<s.length;i++) u[i]=s.charCodeAt(i); return u; }
async function ymBkKey(pass,salt,iters){
  const enc=new TextEncoder();
  const mat=await crypto.subtle.importKey("raw", enc.encode(String(pass)), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2", salt:salt, iterations:iters, hash:"SHA-256"}, mat, {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]);
}
async function ymBkSeal(inner,pass){
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const key=await ymBkKey(pass,salt,YMBK_ITER);
  const pt=new TextEncoder().encode(JSON.stringify(inner));
  const ct=await crypto.subtle.encrypt({name:"AES-GCM", iv:iv}, key, pt);
  return {salt:ymBkB64(salt), iv:ymBkB64(iv), ciphertext:ymBkB64(ct)};
}
async function ymBkOpen(file,pass){
  const salt=ymBkUnb64(file.kdf && file.kdf.salt), iv=ymBkUnb64(file.cipher && file.cipher.iv), ct=ymBkUnb64(file.ciphertext);
  const iters=Number(file.kdf && file.kdf.iterations)||YMBK_ITER;
  const key=await ymBkKey(pass,salt,iters);
  const pt=await crypto.subtle.decrypt({name:"AES-GCM", iv:iv}, key, ct);
  return JSON.parse(new TextDecoder().decode(pt));
}
function ymBkCollect(){
  const data={}, contents=[], tools={};
  for(let i=0;i<localStorage.length;i++){
    const k=localStorage.key(i); if(!k) continue;
    if(YM_BK_SKIP.some(function(r){ return r.test(k); })) continue;
    let v=null; try{ v=localStorage.getItem(k); }catch(e){ continue; }
    data[k]=v;
    const tool=ymBkToolOf(k); (tools[tool]=tools[tool]||[]).push(k);
    contents.push({key:k, tool:tool, records:ymBkRecords(v), bytes:String(v||"").length});
  }
  contents.sort(function(a,b){ return a.tool===b.tool ? (a.key<b.key?-1:1) : (a.tool<b.tool?-1:1); });
  return {data:data, contents:contents, tools:tools};
}
/* In-app dialog. The phone's WebView answers window.prompt() with nothing and window.confirm()
   with false (MainActivity only handles alert), so the passphrase box and the restore
   confirmation have to be real page elements rather than browser prompts. */
function ymBkDialog(o){
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:14px";
  const box=document.createElement("div");
  box.style.cssText="background:var(--card,#fff);color:var(--text,#111);border:1px solid var(--line,#ddd);border-radius:14px;padding:16px;width:100%;max-width:420px;max-height:86vh;overflow:auto;box-shadow:0 12px 40px rgba(0,0,0,.35)";
  box.innerHTML='<h3 style="margin:0 0 10px;font-size:1rem">'+o.title+'</h3>'+o.body
    +'<div style="display:flex;gap:8px;margin-top:14px"><button id="ymDlgOk" class="primary" type="button" style="flex:1">'+o.okLabel+'</button><button id="ymDlgCancel" class="ghost" type="button" style="flex:1">'+t("Cancel")+'</button></div>';
  ov.appendChild(box);
  document.body.appendChild(ov);
  const okBtn=box.querySelector("#ymDlgOk"), cancelBtn=box.querySelector("#ymDlgCancel"), errEl=box.querySelector("#ymBkErr");
  let busy=false;
  const api={
    close:function(){ try{ document.body.removeChild(ov); }catch(e){} },
    setError:function(m){ if(errEl){ errEl.textContent=String(m||""); errEl.style.color="var(--danger-color,#d33)"; } },
    setBusy:function(b){ busy=!!b; okBtn.disabled=!!b; okBtn.textContent=b?t("Working..."):o.okLabel; }
  };
  cancelBtn.onclick=function(){ if(!busy) api.close(); };
  okBtn.onclick=function(){ if(busy) return; if(errEl) errEl.textContent=""; try{ o.onOk(api); }catch(e){ api.setError(e&&e.message?e.message:e); } };
  setTimeout(function(){ const f=box.querySelector("input"); if(f) f.focus(); },60);
  return api;
}
function ymBackupNow(){
  if(!(window.crypto && crypto.subtle && window.TextEncoder)){
    alert(t("This phone cannot encrypt the backup here, so nothing was saved."));
    return;
  }
  const col=ymBkCollect();
  if(!col.contents.length && !(chat||[]).length){
    alert(t("There is nothing stored on this device yet, so there is nothing to back up."));
    return;
  }
  const warn=t("This passphrase is not stored anywhere. If you forget it, this file cannot be opened again, by you or by anyone else.");
  ymBkDialog({
    title:t("Set a passphrase for this backup"),
    body:'<p>'+t("Everything on this phone goes into one encrypted file: every tool's data, the Vault and the YugMind chat.")+'</p>'
      +'<p style="font-weight:600">'+warn+'</p>'
      +'<input id="ymBkPass1" type="password" autocomplete="new-password" placeholder="'+t("Passphrase")+'" style="width:100%;margin-bottom:8px">'
      +'<input id="ymBkPass2" type="password" autocomplete="new-password" placeholder="'+t("Type the same passphrase again")+'" style="width:100%">'
      +'<p class="muted" id="ymBkErr" style="min-height:1em;margin:8px 0 0"></p>',
    okLabel:t("Create the encrypted backup"),
    onOk:function(dlg){
      const p1=document.getElementById("ymBkPass1").value, p2=document.getElementById("ymBkPass2").value;
      if(!p1){ dlg.setError(t("Type a passphrase first.")); return; }
      if(p1.length<8){ dlg.setError(t("Use at least 8 characters, so the file is really protected.")); return; }
      if(p1!==p2){ dlg.setError(t("The two passphrases are not the same.")); return; }
      ymBkWrite(p1,col,dlg);
    }
  });
}
async function ymBkWrite(pass,col,dlg){
  try{
    dlg.setBusy(true);
    const stamp=new Date().toISOString().slice(0,19).replace(/[:T]/g,"-");
    const inner={app:"YugLife OS", app_version:YM_BK_APP_VERSION, created_at:new Date().toISOString(),
      contents:col.contents, tools:col.tools,
      vault_included:col.contents.some(function(c){ return /^yg_vault/.test(c.key); }),
      chat:(chat||[]).slice(-500), data:col.data};
    const sealed=await ymBkSeal(inner,pass);
    const file={format:YM_BK_FORMAT, version:YM_BK_VERSION, app:"YugLife OS", app_version:YM_BK_APP_VERSION,
      created_at:inner.created_at, encrypted:true,
      kdf:{name:"PBKDF2-SHA256", iterations:YMBK_ITER, salt:sealed.salt},
      cipher:{name:"AES-GCM", iv:sealed.iv},
      ciphertext:sealed.ciphertext};
    download("yuglife-os-backup-"+stamp+".json", JSON.stringify(file,null,1));
    dlg.close();
    alert(t("Encrypted backup saved: {n} stores from {t} tools, the Vault and the chat. Keep the passphrase safe.",{n:col.contents.length,t:Object.keys(col.tools).length}));
  }catch(e){
    dlg.setBusy(false);
    dlg.setError(t("The backup could not be encrypted: {m}",{m:(e&&e.message)||e}));
  }
}
function ymRestorePick(){ const f=document.getElementById("ymRestoreFile"); if(f) f.click(); }
function ymBkRestoreEncrypted(obj){
  ymBkDialog({
    title:t("Passphrase for this backup"),
    body:'<p>'+t("This backup is encrypted. Type the passphrase you set when you made it.")+'</p>'
      +'<input id="ymBkPass1" type="password" autocomplete="current-password" placeholder="'+t("Passphrase")+'" style="width:100%">'
      +'<p class="muted" id="ymBkErr" style="min-height:1em;margin:8px 0 0"></p>',
    okLabel:t("Open the backup"),
    onOk:async function(dlg){
      const p=document.getElementById("ymBkPass1").value;
      if(!p){ dlg.setError(t("Type the passphrase first.")); return; }
      dlg.setBusy(true);
      let inner=null;
      try{ inner=await ymBkOpen(obj,p); }
      catch(e){ dlg.setBusy(false); dlg.setError(t("That passphrase does not open this file. Nothing was changed.")); return; }
      dlg.close();
      ymBkConfirm(inner,true);
    }
  });
}
function ymBkConfirm(inner,encrypted){
  const list=(inner.contents||[]).map(function(c){ return "\u2022 "+c.tool+" \u2014 "+c.key+" ("+c.records+")"; }).slice(0,60).join("<br>");
  const chatLine=(inner.chat&&inner.chat.length)?('<p class="muted">'+t("YugMind chat: {n} messages",{n:inner.chat.length})+'</p>'):"";
  const warn=encrypted
    ? '<p class="muted">'+t("This backup is encrypted with your passphrase.")+'</p>'
    : '<p style="font-weight:700;color:var(--danger-color,#d33);border:2px solid var(--danger-color,#d33);border-radius:10px;padding:10px">'+t("WARNING: this is an old unencrypted backup. Anyone who has this file can read everything in it. Make a new encrypted backup once you have restored it.")+'</p>';
  ymBkDialog({
    title:t("Restore this backup?"),
    body:warn+'<p>'+t("Restoring replaces the current data of the stores listed here. Nothing else on the phone is touched.")+'</p>'
      +'<div class="muted" style="max-height:34vh;overflow:auto;font-size:.8rem;line-height:1.5">'+list+'</div>'+chatLine
      +'<p class="muted" id="ymBkErr" style="min-height:1em;margin:8px 0 0"></p>',
    okLabel:t("Restore now"),
    onOk:function(dlg){ ymBkApply(inner,dlg); }
  });
}
async function ymBkApply(inner,dlg){
  try{
    if(dlg) dlg.setBusy(true);
    const data=inner.data||{}; const keys=Object.keys(data);
    let ok=0, fail=0;
    keys.forEach(function(k){ try{ localStorage.setItem(k,data[k]); ok++; }catch(e){ fail++; } });
    let chatOk=false;
    try{
      if(Array.isArray(inner.chat) && window.YM && window.YM.saveChat){
        chat=inner.chat.slice();
        const r=await window.YM.saveChat(chat);
        chatOk=(r!==false);
      }
    }catch(e){}
    if(!ok && !chatOk){
      if(dlg){ dlg.setBusy(false); dlg.setError(t("Nothing could be restored. Your current data is unchanged.")); }
      else alert(t("Nothing could be restored. Your current data is unchanged."));
      return;
    }
    if(dlg) dlg.close();
    alert(t("Restored {n} stores{s}{c}. Reloading now.",{n:ok,s:(fail?(" ("+fail+" skipped)"):""),c:(chatOk?" "+t("and the chat"):"")}));
    setTimeout(function(){ try{ location.reload(); }catch(e){} }, 500);
  }catch(e){
    if(dlg){ dlg.setBusy(false); dlg.setError(t("The restore failed: {m}",{m:(e&&e.message)||e})); }
  }
}
function ymBkRestorePlain(obj){
  const data=obj.data||{}; const keys=Object.keys(data);
  if(!keys.length){ alert(t("This backup file is empty. Nothing was changed.")); return; }
  const bad=keys.filter(function(k){ return /^yg_vault/.test(k); });
  let blob=""; try{ blob=JSON.stringify(data); }catch(e){ alert(t("This backup file could not be read. Nothing was changed.")); return; }
  if(bad.length || /yg_vault/.test(blob)){ alert(t("This file contains Vault data, which an unencrypted backup must never carry, so it was refused. Nothing was changed.")); return; }
  const contents=obj.contents||keys.map(function(k){ return {key:k, tool:ymBkToolOf(k), records:ymBkRecords(data[k])}; });
  ymBkConfirm({data:data, contents:contents, chat:null, created_at:obj.created_at}, false);
}
function ymRestoreRead(ev){
  const f=ev && ev.target && ev.target.files && ev.target.files[0]; if(ev&&ev.target) ev.target.value="";
  if(!f) return;
  const r=new FileReader();
  r.onload=function(e){
    let obj=null;
    try{ obj=JSON.parse(e.target.result); }catch(err){ alert(t("This is not a valid backup file. Nothing was changed.")); return; }
    if(obj && obj.app==="yugmind-ai-backup"){ ymRestore(f).then(function(){}); return; }
    if(!obj || obj.format!==YM_BK_FORMAT){
      try{ const d=C.restoreAll(JSON.stringify(obj)); if(d&&(d.finance||d.duty||d.notes||d.tasks)){ if(d.finance) finance=d.finance; if(d.duty) duty=d.duty; if(d.notes) notes=d.notes; if(d.tasks) tasks=d.tasks; saveAll(); renderDashboard(); alert(t("Old backup restored. Reload the page to see everything.")); return; } }catch(err2){}
      alert(t("This file is not a YugLife OS backup. Nothing was changed.")); return;
    }
    const v=Number(obj.version)||0;
    if(v>YM_BK_VERSION){ alert(t("This backup was made by a newer version of YugLife OS. Update the app first, then restore.")); return; }
    if(obj.encrypted){ ymBkRestoreEncrypted(obj); return; }
    ymBkRestorePlain(obj);
  };
  r.readAsText(f);
}
function backupAllUI(){ ymBackupNow(); }
function restoreAllUI(ev){ ymRestoreRead(ev); }
function readJsonFile(ev, cb){ const f = ev.target.files && ev.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = e=>{ try{ const t = e.target.result; const parsed = JSON.parse(t); cb(parsed && parsed.data ? t : parsed); }catch(err){ try{ cb(JSON.parse(e.target.result)); }catch(e2){ alert(t("This file is not valid JSON.")); } } }; r.readAsText(f); }
function ymClearData(){
  ymBkDialog({
    title: t("Clear all data"),
    body: '<p>'+t("This deletes everything YugLife OS keeps on this phone: finance entries, duty hours, notes, calendar, tasks, contacts, budgets, goals, the YugMind chat, reminder settings and the saved Gemini key.")+'</p>'
      +'<p>'+t("It does not touch the Vault, the Finance Manager or WorkTime Pro, and it does not delete backup files you already saved.")+'</p>'
      +'<p>'+t("Your app password stays as it is.")+'</p>'
      +'<p style="font-weight:700;color:#b91c1c">'+t("This cannot be undone.")+'</p>'
      +'<label style="display:block;font-size:13px;opacity:.8;margin-top:6px">'+t("Type DELETE to confirm")+'</label>'
      +'<input id="ymClearWord" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="DELETE" style="width:100%;padding:11px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:15px">',
    okLabel: t("Delete everything"),
    onOk: function(api){
      const el = document.getElementById("ymClearWord");
      const w = el ? String(el.value||"").trim().toUpperCase() : "";
      if(w !== "DELETE"){ api.setError(t("Type DELETE to confirm.")); return; }
      ymClearDataNow();
    }
  });
}
function ymClearDataNow(){
  ["yuglife_finance","yuglife_duty","yuglife_notes","yuglife_calendar","yuglife_contacts","yuglife_tasks","yuglife_budgets","yuglife_goals","yuglife_chat","yuglife_chat_enc","yuglife_ym_notice","yuglife_ym_lang","yuglife_ym_web","yuglife_goal","yuglife_currency","yugmind_gemini_key","yugmind_gemini_model","yugmind_voice_srv_ok","yuglife_reminders_v1","yuglife_lead30"].forEach(function(k){ try{ localStorage.removeItem(k); }catch(e){} });
  try{ sessionStorage.removeItem("yugmind_gemini_key"); }catch(e){}
  try{ if(window.YRem && YRem.sync) YRem.sync(true); }catch(e){}
  location.reload();
}
function ymSetAppPw(){
  if(!window.Sec) return;
  Sec.setupFlow({ scope:"applock", title:"YugLife OS",
    setTitle: t("Set your app password"),
    setSub: t("You will type this every time you open YugLife OS."),
    onSaved: function(){ alert(t("App password set.")); refreshSetCard(); } });
}
function ymChangeAppPw(){
  if(!window.Sec) return;
  Sec.changeFlow({ scope:"applock", title: t("Change app password"),
    onSaved: function(){ alert(t("App password changed.")); refreshSetCard(); } });
}
function wipeAll(){ if(confirm(t("All YugLife OS data will be deleted (not the data of the built-in apps). Are you sure?")) && confirm(t("Confirm again: delete everything?"))){ ["yuglife_finance","yuglife_duty","yuglife_notes","yuglife_calendar","yuglife_contacts","yuglife_tasks","yuglife_budgets","yuglife_goals","yuglife_chat","yuglife_chat_enc","yuglife_ym_notice","yuglife_ym_lang","yuglife_ym_web","yuglife_goal","yuglife_currency","yugmind_gemini_key","yugmind_gemini_model","yugmind_voice_srv_ok"].forEach(k=>localStorage.removeItem(k)); try{ sessionStorage.removeItem("yugmind_gemini_key"); }catch(e){} location.reload(); } }
// init
document.body.dataset.theme = theme;
try{ themeLabel(); }catch(e){}
I18N.init(); (function(){ const v=I18N.get(); ["langSel","setLang"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=v; }); try{ if(!LS.get("yuglife_i18n_v",0)){ chat=[]; LS.set("yuglife_chat",[]); LS.set("yuglife_i18n_v",1); } }catch(e){} })();
(function(){ try{ YM.mountLang(document.getElementById("ymLang")); }catch(e){}
  let legacy = []; try{ legacy = JSON.parse(localStorage.getItem("yuglife_chat")||"[]"); if(!Array.isArray(legacy)) legacy = []; }catch(e){}
  YM.loadChat().then(function(a){ let c = a===null ? [] : a; if(a!==null && !c.length && legacy.length) c = legacy; if(chat.length) c = c.concat(chat); chat = c.slice(-50);
    try{ localStorage.removeItem("yuglife_chat"); }catch(e){} if(a!==null) YM.saveChat(chat); renderChat(); }).catch(function(){ try{ localStorage.removeItem("yuglife_chat"); }catch(e){} });
})();
renderDashboard(); updateStorageInfo(); renderToolStatus(); fmRestore().then(function(){ syncTools(false); });
calLeadMigrate();
try{ if(window.YRem) YRem.init(); }catch(e){}
const APP_VER="2.13.1";
function showUpd(){ /* silent update: new version applies on next launch */ }
document.querySelectorAll(".ver").forEach(e=>e.textContent="v"+APP_VER); setText("aboutVer","v"+APP_VER);
if("serviceWorker" in navigator && /^https?:$/.test(location.protocol)){ try{
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js",{updateViaCache:"none"}).then(r=>{ try{ r.update(); }catch(e){} }).catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange", function(){ if(had) showUpd(); });
  fetch("sw.js",{cache:"no-store"}).then(r=>r.text()).then(x=>{ const m=/yuglifeos-v([0-9.]+)/.exec(x); if(m && m[1]!==APP_VER) showUpd(); }).catch(()=>{});
}catch(e){} }

// ---------- Gemini (optional, user's own key) ----------
// Key lives only in this browser's localStorage. Finance, duty, vault and note commands never reach this code.
const GEM_KEY_LS = "yugmind_gemini_key", GEM_MODEL_LS = "yugmind_gemini_model";
const GEM_BASE = "https://generativelanguage.googleapis.com/v1beta/";
const GEM_PREFER = ["gemini-3.8-flash","gemini-3.6-flash","gemini-3.5-flash-lite","gemini-2.5-flash-lite","gemini-2.5-flash"];
const GEM_MAX_BYTES = 15*1024*1024;
function gemKey(){ try{ return sessionStorage.getItem(GEM_KEY_LS)||localStorage.getItem(GEM_KEY_LS)||""; }catch(e){ return ""; } }
function gemSensitive(t){ return /(kharch|kharcha|खर्च|खर्चा|expense|income|salary|सैलरी|तनख्वाह|paisa|paise|पैसे|रुपय|rupay|rupee|₹|duty|ड्यूटी|overtime|\bOT\b|vault|password|पासवर्ड|\bpin\b|पिन|account|बैंक|bank|udhar|उधार|emi\b|budget|बजट|undo)/i.test(String(t||"")); }
const GEM_AUTO = ["gemini-2.5-flash","gemini-2.5-flash-lite","gemini-flash-latest","gemini-flash-lite-latest","gemini-3-flash-preview"];
function gemClean(m, key){ let x=String(m||""); if(key) x=x.split(key).join("[key]"); return x.replace(/AIza[0-9A-Za-z_\-]{8,}/g,"[key]").replace(/\s+/g," ").slice(0,170); }
async function gemCandidates(key){
  /* The model is always chosen automatically; any model saved by an older version is ignored. */
  try{ localStorage.removeItem(GEM_MODEL_LS); }catch(e){}
  let avail = null;
  try{ const r = await fetch(GEM_BASE+"models?pageSize=200", {headers:{"x-goog-api-key":key}}); if(r.ok){ const j = await r.json(); avail = (j.models||[]).filter(x=>(x.supportedGenerationMethods||[]).includes("generateContent")).map(x=>String(x.name||"").replace(/^models\//,"")); } }catch(e){}
  let list = avail ? GEM_AUTO.filter(x=>avail.includes(x)) : GEM_AUTO.slice();
  if(!list.length) list = GEM_AUTO.slice(0,2);
  return {list:list.slice(0,4), auto:true};
}
async function gemModel(key){ const c = await gemCandidates(key); return c.list[0]; }
function gemName(){ try{ return localStorage.getItem("yuglife_uname")||""; }catch(e){ return ""; } }
function gemLearnName(txt){ const m=/(?:my name is|i am called|call me|मेरा नाम|मुझे .{0,12}बुलाओ|mera naam|mera name)\s+([A-Za-z\u0900-\u097F]{2,20})/i.exec(String(txt||"")); if(m){ try{ localStorage.setItem("yuglife_uname", m[1]); }catch(e){} } }
function gemSystem(){
  const hi = I18N.get()==="hi"; const nm = gemName();
  const base = "You are YUGMIND AI, a friendly personal assistant inside the YugLife OS app. Talk like a warm, down-to-earth friend, never like a call-centre bot. Keep replies short by default, one to three sentences, and go longer only when the user asks for detail. Answer directly with no preamble. Never say 'How can I assist you today', never call yourself just a generic AI or a language model, and avoid stock phrases and stiff formality. Mirror the user's casual tone and energy. When it helps, end with one brief follow-up question, but not in every reply. Use the earlier messages as context. Do not use headings, and avoid long lists unless asked. You cannot see the user's finance, duty, notes or vault data, so never claim to. If someone asks who you are, say you are YugMind AI, the assistant inside their YugLife OS app. If someone asks which model or AI is behind the reply, answer honestly: it comes from Google Gemini when a key is set in the app, and from a free public AI service when it is not. Never claim to be a model you are not.";
  const lang = hi ? " The user chose Hindi. Reply only in natural, everyday Hindi written in Devanagari script, warm and respectful using 'आप', even if the user writes in English or romanized Hindi (Hinglish). Never write Hindi in Latin letters. Brand and app names and common English words may stay in English." : " The user chose English. Reply only in natural, everyday English, even if the user writes in Hindi, Devanagari or romanized Hindi (Hinglish). Never write Hindi in Latin letters. If the user explicitly asks for another language in their message, answer in that language for that reply.";
  return base + lang + (nm ? " The user's name is "+nm+". Use it naturally now and then, not in every reply." : " If the user tells you their name, remember it and use it naturally.");
}
async function gemCall(parts, useSearch, history){
  const key = gemKey(); if(!key) return {ok:false, msg:t("No Gemini key is set. Add your free key in Settings.")};
  const body = { contents:(history||[]).concat([{role:"user", parts}]), systemInstruction:{parts:[{text:gemSystem()}]}};
  if(useSearch) body.tools = [{google_search:{}}];
  const cands = await gemCandidates(key); let last = null;
  for(const model of cands.list){
    let r; try{ r = await fetch(GEM_BASE+"models/"+encodeURIComponent(model)+":generateContent", {method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key}, body:JSON.stringify(body)}); }catch(e){ return {ok:false, msg:t("Could not reach Gemini. Check your internet connection.")}; }
    let j = null; try{ j = await r.json(); }catch(e){}
    if(!r.ok){
      const er = (j&&j.error)||{}; last = {status:r.status, code:er.status||"", m:gemClean(er.message||("HTTP "+r.status), key), model};
      if(cands.auto && (r.status===429||r.status===404||r.status===503||r.status===500)) continue;
      break;
    }
    const cand = j&&j.candidates&&j.candidates[0]; const txt = cand&&cand.content&&cand.content.parts ? cand.content.parts.map(p=>p.text||"").join("").trim() : "";
    if(!txt) return {ok:false,msg:t("Gemini did not return an answer.")};
    let src = ""; const gm = cand.groundingMetadata; if(gm&&gm.groundingChunks){ const u = gm.groundingChunks.map(c=>c.web&&c.web.uri?(c.web.title||c.web.uri):"").filter(Boolean).slice(0,3); if(u.length) src = "\n(Sources: "+u.join("; ")+")"; }
    return {ok:true, text:txt+src, model, searched: !!(gm&&gm.webSearchQueries&&gm.webSearchQueries.length)};
  }
  const hint = last.status===429 ? t("This may be a rate limit or no free quota right now. Try again in a minute.") : (last.status===404 ? t("Gemini could not use an available model just now. Please try again in a little while.") : ((last.status===400||last.status===401||last.status===403) ? t("Check that the key is correct and enabled.") : ""));
  return {ok:false, msg:t("Gemini error {s} {c}: {m} (model: {model}).",{s:last.status,c:last.code,m:last.m,model:last.model})+(hint?" "+hint:"")};
}
async function gemGeneral(clean){
  const res = await gemCall([{text:clean}], false);
  return res.ok ? res.text : res.msg;
}
function saveGemSettings(){
  const el = document.getElementById("gemKeyIn");
  const k = (el && el.value || "").trim();
  const st = document.getElementById("gemStatus");
  if(!k){ if(gemKey()){ refreshGemStatus(t("Your key is already saved.")); return; } if(st) st.textContent=t("Paste your key first."); return; }
  try{ sessionStorage.removeItem(GEM_KEY_LS); localStorage.setItem(GEM_KEY_LS,k); localStorage.removeItem(GEM_MODEL_LS); }catch(e){ if(st) st.textContent=t("Could not save: {m}",{m:e.message}); return; }
  refreshGemStatus(t("Key saved in this browser."));
}
function removeGemKey(){ try{ sessionStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_MODEL_LS); }catch(e){} refreshGemStatus(t("Key removed.")); }
async function testGem(){ const st=document.getElementById("gemStatus"); st.textContent=t("Testing..."); const r = await gemCall([{text:"Reply with one word only: yes"}], false); st.textContent = r.ok ? t("Working (model: {m})",{m:r.model}) : r.msg; }
function refreshGemStatus(extra){ const st=document.getElementById("gemStatus"); if(!st) return; st.textContent = (extra?extra+" ":"") + (gemKey() ? t("Gemini ON ({where}).",{where:(sessionStorage.getItem(GEM_KEY_LS)?t("key kept for this tab only"):t("key saved in this browser"))}) : t("Gemini OFF - no key.")); }
// Document / photo analysis: only after explicit consent for that file.
/* ---- Attach a PDF or photo inside the YugMind AI chat. Same rules as before: same types,
   15 MB limit, same confirm dialog, same Gemini call and system instruction, and the answer
   stays in the thread. ---- */
function ymSay(txt){ chat.push({role:"ai",text:txt}); saveAll(); renderChat(); }
let ymStaged = null;
let ymDocCtx = null;
function ymStagedRender(){
  const box=document.getElementById("ymStage"), nm=document.getElementById("ymStageName");
  if(!box) return;
  if(ymStaged && ymStaged.file){ if(nm) nm.textContent="\u{1F4CE} "+ymStaged.file.name; box.style.display="flex"; }
  else box.style.display="none";
}
function ymStagedClear(){ ymStaged=null; ymStagedRender(); const i=document.getElementById("ymDocFile"); if(i){ try{ i.value=""; }catch(e){} } }
function ymKindOf(f){
  const name=String(f.name||""), type=String(f.type||"");
  const ext=(name.split(".").pop()||"").toLowerCase();
  if(type==="application/pdf" || ext==="pdf") return "pdf";
  if(/^image\//.test(type) || ["jpg","jpeg","png","webp","heic","heif"].indexOf(ext)>=0) return "image";
  if(/^text\//.test(type) || ["txt","csv","md","json"].indexOf(ext)>=0) return "text";
  return "";
}
/* Picking a file only stages it: the question is typed, then Send sends both. */
function ymDocPick(input){
  const f = input && input.files && input.files[0]; if(!f) return;
  const kind = ymKindOf(f);
  if(!kind){ ymSay(t("This file type cannot be read here yet. Send a PDF, a photo or a text file.")); try{ input.value=""; }catch(e){} return; }
  if(f.size>GEM_MAX_BYTES){ ymSay(t("The file is larger than 15 MB. Choose a smaller file.")); try{ input.value=""; }catch(e){} return; }
  ymStaged = { file:f, kind:kind };
  ymStagedRender();
}
function ymPartsFor(file, kind){
  return (async function(){
    if(kind === "text"){ const txt = await file.text(); return [{text:(txt||"").slice(0,20000)}]; }
    const buf = new Uint8Array(await file.arrayBuffer()); let b="";
    for(let i=0;i<buf.length;i+=32768) b+=String.fromCharCode.apply(null, buf.subarray(i,i+32768));
    const mime = kind==="pdf" ? "application/pdf" : (file.type || "image/jpeg");
    return [{inlineData:{mimeType:mime, data:btoa(b)}}];
  })();
}
function ymGuide(askHindi){
  return askHindi
    ? "\u0907\u0938 \u092b\u093c\u093e\u0907\u0932 \u0915\u094b \u092a\u0922\u093c\u0915\u0930 \u0938\u092e\u091d\u093e\u0907\u092f\u0947, \u0928\u0915\u093c\u0932 \u0928 \u0915\u0930\u0947\u0902\u0964 \u092a\u0939\u0932\u0947 \u090f\u0915-\u0926\u094b \u0935\u093e\u0915\u094d\u092f \u092e\u0947\u0902 \u092c\u0924\u093e\u092f\u0947\u0902 \u092f\u0939 \u0926\u0938\u094d\u0924\u093e\u0935\u0947\u091c\u093c \u0915\u094d\u092f\u093e \u0939\u0948\u0964 \u092b\u093f\u0930 \u0915\u0947\u0935\u0932 \u0915\u093e\u092e \u0915\u0940 \u0915\u0941\u091b \u091c\u093c\u0930\u0942\u0930\u0940 \u092c\u093e\u0924\u0947\u0902 \u0905\u092a\u0928\u0947 \u0938\u0930\u0932 \u0936\u092c\u094d\u0926\u094b\u0902 \u092e\u0947\u0902\u0964 \u0905\u0902\u0924 \u092e\u0947\u0902 \u092c\u0924\u093e\u092f\u0947\u0902 \u0907\u0938\u0915\u093e \u0906\u092a\u0915\u0947 \u0932\u093f\u090f \u0915\u094d\u092f\u093e \u092e\u0924\u0932\u092c \u0939\u0948 \u0914\u0930 \u0906\u0917\u0947 \u0915\u094d\u092f\u093e \u0915\u0930\u0928\u093e \u0939\u0948\u0964 \u0926\u0938\u094d\u0924\u093e\u0935\u0947\u091c\u093c \u0915\u0940 \u0932\u093e\u0907\u0928 \u0926\u0930 \u0932\u093e\u0907\u0928 \u0928 \u0932\u093f\u0916\u0947\u0902\u0964 \u0905\u0917\u0930 \u092b\u093c\u093e\u0907\u0932 \u092e\u0947\u0902 \u0915\u0941\u091b \u0916\u093e\u0938 \u0928\u0939\u0940\u0902 \u0939\u0948 \u0924\u094b \u0938\u094d\u092a\u0937\u094d\u091f \u0930\u0942\u092a \u0938\u0947 \u0915\u0939 \u0926\u0947\u0902\u0964"
    : "Read this file and explain it to me. Do not copy it. First, one or two sentences on what the document is. Then only the few points that actually matter, in your own plain words, not the document's wording. Then what it means for me and what I should do next, if anything. Never paste or paraphrase it line by line. If the file has almost no content, say that plainly instead of padding.";
}
function ymWantsHindi(txt){ return /hindi\s*(me|mein)|in hindi|\u0939\u093f\u0902\u0926\u0940/i.test(String(txt||"")); }
function ymHistory(){
  const out=[]; const recent=chat.filter(function(m){ return m && m.text && !m.tmp && m.role; }).slice(-6);
  recent.forEach(function(m){ out.push({role:(m.role==="user"?"user":"model"), parts:[{text:String(m.text).slice(0,2000)}]}); });
  return out;
}
/* A file needs his own Gemini key. This takes him straight to that box instead of leaving a dead end. */
function ymOpenGemini(){
  try{ closeAIScreen(); }catch(e){}
  try{ showView("settings"); }catch(e){}
  setTimeout(function(){ try{ var el=document.getElementById("gemKeyIn"); if(el){ el.scrollIntoView({block:"center"}); el.focus(); } }catch(e){} }, 300);
}
async function ymSendWithFile(){
  const st=ymStaged; if(!st) return;
  const qEl=document.getElementById("chatIn");
  const q=(qEl && qEl.value ? qEl.value : "").trim();
  if(q && qEl) qEl.value="";
  if(!gemKey()){ chat.push({role:"ai",text:t("First add your Gemini key in Settings."),action:"gemkey"}); saveAll(); renderChat(); return; }
  const hiReply = I18N.get()==="hi" || ymWantsHindi(q);
  if(!confirm(t("\"{name}\" ({kb} KB) will be sent to Google Gemini (using your own key) so it can read it. Google will process it. Send it? If you press Cancel, nothing is sent.",{name:st.file.name,kb:Math.round(st.file.size/1024)}))){ ymSay(t("Cancelled. The file was not sent anywhere.")); return; }
  ymStaged=null; ymStagedRender();
  chat.push({role:"user",text:"\u{1F4CE} "+st.file.name+(q?(" \u2014 "+q):"")}); saveAll(); renderChat();
  const tmp={role:"ai",text:t("Reading the file..."),tmp:1}; chat.push(tmp); renderChat();
  try{
    const fileParts = await ymPartsFor(st.file, st.kind);
    const text = ymGuide(hiReply) + (q ? (" The user's question about it: " + q) : "");
    const r = await gemCall(fileParts.concat([{text:text}]), false, ymHistory());
    chat = chat.filter(function(m){ return m!==tmp; });
    chat.push({role:"ai",text:(r.ok?r.text:r.msg),engine:(r.ok?"gemini":"offline")});
    if(r.ok){ ymDocCtx = { name:st.file.name, kind:st.kind, parts:fileParts }; }
    saveAll(); renderChat();
  }catch(e){
    chat = chat.filter(function(m){ return m!==tmp; });
    chat.push({role:"ai",text:t("Problem reading the file: {m}",{m:e.message}),engine:"offline"}); saveAll(); renderChat();
  }
}
/* A short follow-up keeps the file and the thread instead of starting over. */
async function ymFollowUp(clean){
  if(!ymDocCtx) return false;
  const tmp={role:"ai",text:t("Thinking..."),tmp:1}; chat.push(tmp); renderChat();
  try{
    const hiReply = I18N.get()==="hi" || ymWantsHindi(clean);
    const note = hiReply ? " (\u091c\u0935\u093e\u092c \u0939\u093f\u0902\u0926\u0940 \u092e\u0947\u0902 \u0926\u0947\u0902, \u0915\u0947\u0935\u0932 \u0926\u0947\u0935\u0928\u093e\u0917\u0930\u0940 \u092e\u0947\u0902\u0964)" : "";
    const r = await gemCall(ymDocCtx.parts.concat([{text:clean + note}]), false, ymHistory());
    chat = chat.filter(function(m){ return m!==tmp; });
    if(r && r.ok && r.text){ chat.push({role:"ai",text:r.text,engine:"gemini"}); saveAll(); renderChat(); return true; }
    renderChat(); return false;
  }catch(e){ chat = chat.filter(function(m){ return m!==tmp; }); renderChat(); return false; }
}
/* ---- Phone back button: the wrapper asks this before it closes the app. ---- */
window.YugBack = function(){
  try{
    const sp = document.getElementById("setPop");
    if(sp && sp.style.display && sp.style.display!=="none"){ closeSetCard(); return true; }
    const tp = document.getElementById("ymToolPanel");
    if(tp && tp.classList.contains("open")){ ymCloseTool(); return true; }
    const sb = document.getElementById("sidebar");
    if(sb && sb.classList.contains("open")){ setSidebar(false); return true; }
    const mn = document.getElementById("ymMenu");
    if(mn && mn.style.display && mn.style.display!=="none"){ mn.style.display="none"; return true; }
    const v = document.querySelector(".view.active");
    const id = v ? v.id.replace("view-","") : "dashboard";
    if(id !== "dashboard"){ showView("dashboard"); return true; }
    return false;
  }catch(e){ return false; }
};

/* ---- Settings: six cards, each opens its own popup with its own back button ---- */
let setCardOpen = "";
function setCardTitle(k){
  return k==="backup" ? t("Backup") : k==="notifications" ? t("Notifications") : k==="security" ? t("Security")
    : k==="about" ? t("About") : k==="contact" ? t("Contact Us") : k==="help" ? t("Help & Support") : t("Privacy Policy");
}
function ymPolicyPage(k){ let hi=null; try{ if(window.I18N && I18N.get && I18N.get()==='hi') hi=YM_POLICY.hi[k]; }catch(e){} return hi || YM_POLICY.en[k] || ''; }
function setCardBody(k){
  if(k==="backup"){
    return '<p>'+t("One encrypted file with everything on this phone: finance, duty, notes, calendar, tasks, contacts, budgets, goals, health and lists, the Finance Manager and WorkTime Pro data, the Vault, the Gemini key and the YugMind chat.")+'</p>'
      +'<div class="flexrow"><button class="primary" type="button" onclick="ymBackupNow()">'+t("Backup now")+'</button><button class="ghost" type="button" onclick="ymRestorePick()">'+t("Restore from a file")+'</button></div>'
      +'<input type="file" id="ymRestoreFile" accept=".json,application/json" hidden onchange="ymRestoreRead(event)">'
      +'<p class="muted">'+t("The file is locked with a passphrase you choose. That passphrase is not stored anywhere: if you forget it, the file cannot be opened again.")+'</p>'
      +'<p class="muted">'+t("Restoring replaces what is in the app right now.")+'</p>'
      +'<div style="border-top:1px solid var(--line);margin:16px 0 10px"></div>'
      +'<button class="ghost" type="button" style="color:#b91c1c;border-color:#fca5a5" onclick="ymClearData()">'+t("Clear all data")+'</button>'
      +'<p class="muted">'+t("Deletes everything in the app on this phone. It asks you to type DELETE first.")+'</p>';
  }
  if(k==="notifications"){
    return '<p class="muted">'+t("Schedules, tasks, money you lent or borrowed and EMIs become real phone notifications. They arrive even when the app is closed and after a phone restart, and they use the language you picked.")+'</p>'
      +'<div id="remStatus"></div>'
      +'<label><input type="checkbox" id="remEnabled" onchange="YRem.setEnabled(this.checked)"> '+t("Reminders on")+'</label>'
      +'<label>'+t("Remind me before I have to go out (minutes)")+' <input id="remLead" type="number" min="5" max="240" inputmode="numeric" onchange="YRem.setLead(this.value)"></label>'
      +'<div class="flexrow"><button class="primary" type="button" onclick="YRem.requestPerms()">'+t("Allow notifications")+'</button><button class="ghost" type="button" onclick="YRem.test(10)">'+t("Send test notification")+'</button><button class="ghost" type="button" onclick="YRem.sync(true)">'+t("Refresh reminders")+'</button></div>'
      +'<p class="muted" id="remNext"></p>';
  }
  if(k==="security"){
    const hasLock = !!(window.Sec && Sec.has("applock"));
    return '<p>'+t("YugLife OS opens with a password you set yourself. It is stored only as a salted hash on this phone, and four security questions let you set a new one if you forget it.")+'</p>'
      +'<div class="flexrow">'+(hasLock
        ? '<button class="primary" type="button" onclick="ymChangeAppPw()">'+t("Change app password")+'</button>'
        : '<button class="primary" type="button" onclick="ymSetAppPw()">'+t("Set app password")+'</button>')+'</div>'
      +'<p>'+t("Two more things inside it are locked. The Vault has its own PIN. The Finance Manager is encrypted with AES-256 behind a 4-digit PIN, with a security answer for recovery.")+'</p>'
      +'<p>'+t("To change either PIN, open that tool: the Vault from the menu, the Finance Manager from the Finance screen. The PINs are not stored anywhere readable, so if both the PIN and the answer are lost, that data cannot be recovered.")+'</p>'
      +'<p>'+t("Everything else, like notes, tasks, contacts, calendar and duty, is stored in this app on this phone and is not locked. Anyone holding your unlocked phone can open it. Backups are plain files, so keep them safe.")+'</p>'
      +'<div class="flexrow"><button class="ghost" type="button" onclick="closeSetCard();openSubApp(\'vault.html\')">'+t("Open the Vault")+'</button></div>';
  }
  if(k==="about"){ return ymPolicyPage("about"); }
  if(k==="help"){
    return '<p class="muted">'+t("YugLife OS: Free Forever • Open Source • Offline First • Privacy First • No Mandatory Login. Your data stays on this device (except the general questions you type to YugMind AI, and files you choose to send to Gemini with your own key). Backups are saved as local files. Do not forget your Vault PIN, because it is not stored anywhere.")+'</p>'
      +'<p>'+t("For anything you are stuck on, open Contact Us and write to me.")+'</p>'
      +'<div class="flexrow"><button class="ghost" type="button" onclick="openSetCard(\'contact\')">'+t("Contact Us")+'</button></div>';
  }
  if(k==="privacy"){ return ymPolicyPage("privacy"); }
  if(k==="contact"){ return ymPolicyPage("contact"); }
  return '<p>'+t("Your notes, tasks, contacts, calendar, duty, finance and Vault stay on this phone.")+'</p>'
    +'<p>'+t("Two things leave it: general questions you type in the YugMind AI chat, and a file you pick and confirm there, which goes to Google Gemini with your own key.")+'</p>'
    +'<p>'+t("Reminders are saved on the phone so notifications still arrive when the app is closed.")+'</p>'
    +'<p>'+t("Backups are plain files you keep yourself. There are no accounts and no trackers.")+'</p>';
}
function openSetCard(k){
  const m=document.getElementById("setPop"), ttl=document.getElementById("setPopTitle"), body=document.getElementById("setPopBody");
  if(!m||!ttl||!body) return;
  setCardOpen=k; ttl.textContent=setCardTitle(k); body.innerHTML=setCardBody(k);
  const bt=document.getElementById("setPopBackTxt"); if(bt) bt.textContent = (window.I18N && I18N.get && I18N.get()==="hi") ? "वापस" : "Back";
  m.style.display="flex"; body.scrollTop=0;
  if(k==="notifications"){ try{ if(window.YRem) YRem.render(); }catch(e){} }
}
function closeSetCard(){ const m=document.getElementById("setPop"); if(m) m.style.display="none"; setCardOpen=""; }
function refreshSetCard(){ if(setCardOpen) openSetCard(setCardOpen); }
function copyMailAddr(){
  const done=function(ok){ const el=document.getElementById("mailCopyMsg"); if(el) el.textContent = ok ? t("Email address copied.") : t("Copy did not work. The address is above."); };
  try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText("itsdolihemant@gmail.com").then(function(){done(true);},function(){done(false);}); return; } }catch(e){}
  done(false);
}

setTimeout(function(){ refreshGemStatus(); }, 0);


// ---------- YugMind AI card + full-screen chat ----------
let aiOpenedByCard = false;
function openToolsHub(){
  /* The app hands any non-app link to the phone's own browser (MainActivity.shouldOverrideUrlLoading). */
  try{ location.href = "https://itsdolihemant.github.io/YugTools/"; }
  catch(e){ try{ window.open("https://itsdolihemant.github.io/YugTools/","_blank"); }catch(x){} }
}
function openAIScreen(){ showView("assistant"); try{ history.pushState({ai:1}, ""); aiOpenedByCard = true; }catch(e){} setTimeout(function(){ const i=document.getElementById("chatIn"); if(i && window.innerWidth>700) i.focus(); }, 80); }
function closeAIScreen(){ if(aiOpenedByCard){ aiOpenedByCard = false; try{ history.back(); return; }catch(e){} } showView("dashboard"); }
window.addEventListener("popstate", function(){ aiOpenedByCard = false; const v=document.getElementById("view-assistant"); if(v && v.classList.contains("active")) showView("dashboard"); });
document.addEventListener("keydown", function(e){ if(e.key==="Escape"){ const v=document.getElementById("view-assistant"); if(v && v.classList.contains("active")) closeAIScreen(); } });
(function aiOrb(){
  const cv = document.getElementById("aiCanvas"); if(!cv || !cv.getContext) return;
  const ctx = cv.getContext("2d"); const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let W=0,H=0,raf=0,last=0,vis=true,ang=0;
  function size(){ const r=cv.getBoundingClientRect(); const dpr=Math.min(window.devicePixelRatio||1,1.5); W=Math.max(60,Math.round(r.width*dpr)); H=Math.max(60,Math.round(r.height*dpr)); cv.width=W; cv.height=H; }
  function frame(t){
    const R=Math.min(W,H)*0.30, cx=W/2, cy=H*0.42; ctx.clearRect(0,0,W,H);
    const g=ctx.createRadialGradient(cx,cy,R*0.1,cx,cy,R*1.9); g.addColorStop(0,"rgba(56,189,248,0.35)"); g.addColorStop(0.6,"rgba(139,92,246,0.12)"); g.addColorStop(1,"rgba(0,0,0,0)"); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
    const tilt=0.45, ca=Math.cos(ang), sa=Math.sin(ang), ct=Math.cos(tilt), st=Math.sin(tilt);
    function proj(x,y,z){ const x1=x*ca+z*sa, z1=-x*sa+z*ca; const y1=y*ct-z1*st, z2=y*st+z1*ct; const p=1/(1+z2*0.35); return [cx+x1*R*p, cy+y1*R*p, z2]; }
    ctx.lineWidth=Math.max(1,W/180);
    for(let i=0;i<6;i++){ const lat=-1+(i+0.5)*(2/6), rr=Math.sqrt(1-lat*lat); ctx.beginPath(); for(let k=0;k<=24;k++){ const a=k/24*Math.PI*2; const p=proj(Math.cos(a)*rr,lat,Math.sin(a)*rr); k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); } ctx.strokeStyle="rgba(56,189,248,0.75)"; ctx.stroke(); }
    for(let j=0;j<5;j++){ const lon=j/5*Math.PI; ctx.beginPath(); for(let k=0;k<=24;k++){ const a=k/24*Math.PI*2; const p=proj(Math.cos(a)*Math.cos(lon),Math.sin(a),Math.cos(a)*Math.sin(lon)); k?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); } ctx.strokeStyle="rgba(167,139,250,0.7)"; ctx.stroke(); }
    const sy=cy-R*1.1+((t/1800)%1)*R*2.2; ctx.fillStyle="rgba(125,211,252,0.18)"; ctx.fillRect(cx-R*1.2,sy,R*2.4,Math.max(2,H/60));
  }
  function loop(t){ raf=0; if(!vis) return; if(t-last>=33){ last=t; ang+=0.018; frame(t); } raf=requestAnimationFrame(loop); }
  function start(){ if(reduce){ size(); frame(0); return; } if(!raf && vis) raf=requestAnimationFrame(loop); }
  function stop(){ if(raf){ cancelAnimationFrame(raf); raf=0; } }
  function check(){ const dash=document.getElementById("view-dashboard"); vis = !document.hidden && dash && dash.classList.contains("active"); if(vis) start(); else stop(); }
  size(); window.addEventListener("resize", function(){ size(); if(reduce) frame(0); });
  document.addEventListener("visibilitychange", check);
  const mo = new MutationObserver(check); const dv=document.getElementById("view-dashboard"); if(dv) mo.observe(dv,{attributes:true,attributeFilter:["class"]});
  check();
})();


/* ---- On-device answers from every YugLife tool's data. Nothing here is ever sent to the cloud. ---- */
function ymChipsHtml(){
  const ex=["analyse my data","spending this month","duty total","pending tasks","contacts"];
  return "<div class='ymchips'><p class='ymchipst'>Ask me about any of your YugLife tools (answered on this device):</p>"+
    ex.map(function(x){ return "<button type='button' onclick=\"ymTry('"+x+"')\">"+x+"</button>"; }).join("")+"</div>";
}
function ymTry(x){ const i=document.getElementById("chatIn"); if(i) i.value=x; askAI(x); if(i) i.value=""; }
function ymAnalysis(){
  const mo=monthNow(), txs=allFinanceTx(), dutyAll=allDuty(), L=[];
  const f=C.financeTotals(txs,mo);
  const cats=C.categorySummary(txs,mo).filter(function(c){return c.type==="expense";});
  const duty=C.dutySummary(dutyAll,mo);
  const pend=C.pendingTasks(tasks), doneTasks=tasks.filter(function(x){return x.done;}).length;
  const up=C.upcomingEvents(cals,todayISO());
  const bud=C.budgetStatus(txs,budgets,mo);
  const over=bud.filter(function(b){return Number(b.spent)>Number(b.limit);});
  const gl=C.goalProgressList(txs,goals);
  L.push("On-device analysis for "+mo+" (this stays on your phone):");
  L.push("\u2022 Finance: spent "+money(f.expense)+", income "+money(f.income)+", net "+money((f.income||0)-(f.expense||0))+(cats.length?"; top category "+tc(cats[0].category)+" ("+money(cats[0].total)+")":""));
  L.push("\u2022 WorkTime Pro / duty: "+duty.days+" day(s), "+fmtH(duty.totalHours)+"h total, OT "+fmtH(duty.totalOvertime)+"h");
  L.push("\u2022 Tasks: "+pend.count+" pending, "+doneTasks+" done");
  L.push("\u2022 Calendar: "+up.count+" upcoming"+(up.count?" - next: "+up.items[0].text+" on "+up.items[0].date:""));
  L.push("\u2022 Budgets: "+bud.length+" set"+(over.length?", "+over.length+" over limit ("+over.map(function(b){return tc(b.category);}).join(", ")+")":", none over limit"));
  if(gl.length) L.push("\u2022 Goals: "+gl.slice(0,3).map(function(g){return g.name+" "+g.pct+"%";}).join(", "));
  L.push("\u2022 Notes: "+notes.length);
  L.push("\u2022 Contacts: "+contacts.length);
  return L.join("\n");
}
function ymToolAnswer(clean){
  const s=String(clean||"").toLowerCase();
  if(/\b(analys|analy[sz]e|analy[sz]is|summary|overview|sab data|all data|sara data|poora data)\b/.test(s)) return ymAnalysis();
  if(/\b(contact|contacts|sampark)\b/.test(s)){
    if(!contacts.length) return "No contacts are saved on this device yet.";
    const stop=/^(contact|contacts|sampark|ka|ki|ke|ko|number|phone|what|is|the|hai|batao|btao|do|dikhao|show|me|my|of|for)$/;
    const words=s.replace(/[^a-z\u0900-\u097f ]/g," ").split(/\s+/).filter(function(w){ return w.length>2 && !stop.test(w); });
    const hit=contacts.filter(function(c){ return words.some(function(w){ return String(c.name||"").toLowerCase().indexOf(w)>=0; }); });
    if(words.length && hit.length===1) return hit[0].name+": "+(hit[0].phone||"no number saved")+" (from your contacts on this device).";
    if(words.length && hit.length>1) return "Matches in your contacts: "+hit.slice(0,5).map(function(c){return c.name+" - "+(c.phone||"-");}).join(", ");
    return "You have "+contacts.length+" contacts on this device: "+contacts.slice(-5).map(function(c){return c.name;}).join(", ")+".\nAsk 'contact <name>' for a number.";
  }
  return null;
}

/* ---- Open analysis: numbers-only summary for the cloud AI, only for analysis questions and only while Cloud AI is On ---- */
function ymDataQuestion(s){
  const t=String(s||"").toLowerCase();
  const data=/\b(kharch|kharcha|spend|spending|expense|income|saving|savings|bachat|budget|budgets|duty|overtime|ot|task|tasks|calendar|goal|goals|target|lakshya|health|water|sleep|home|family|learn|finance|data|paisa|paise|salary|month|mahina|mahine|hafta|week|year|saal)\b/;
  const ask=/\b(why|kyun|kyu|kaise|kais[ae]|analys|analy[sz]e|analysis|compare|comparison|pattern|trend|trends|suggest|suggestion|advice|improve|reduce|kam kar|kam ho|badh|badha|ghata|plan|insight|review|samjha|samjhao|explain|kya karu|kya karun|tip|tips|percent|progress|complete|completed|remaining|chahiye|achieve|reach|goal|goals|target|budget|budgets|bacha|bachaya|left)\b/;
  return data.test(t) && ask.test(t);
}
function ymAnalysisContext(){
  const mo=monthNow(), txs=allFinanceTx();
  const f=C.financeTotals(txs,mo);
  const cats=C.categorySummary(txs,mo).filter(function(c){return c.type==="expense";}).slice(0,6)
    .map(function(c){return c.category+": "+Math.round(c.total)+" ("+c.count+" entries)";}).join(", ");
  const duty=C.dutySummary(allDuty(),mo);
  const pend=C.pendingTasks(tasks), doneT=tasks.filter(function(x){return x.done;}).length;
  const up=C.upcomingEvents(cals,todayISO());
  const bud=C.budgetStatus(txs,ymAllBudgets(),mo).slice(0,6)
    .map(function(b){return b.category+": limit "+Math.round(b.limit)+", spent "+Math.round(b.spent)+", "+(b.overspent?Math.round(Math.abs(b.remaining))+" over":Math.round(b.remaining)+" left")+";";}).join(" ");
  const gl=C.goalProgressList(txs,ymGoalList()).slice(0,4)
    .map(function(g){return g.name+": saved "+Math.round(g.current)+" of "+Math.round(g.target)+", "+g.pct+"% done, "+Math.round(g.remaining)+" still needed"+(g.targetDate?", by "+g.targetDate:"")+";";}).join(" ");
  const prevM=ymPrevMonth(mo), pf=C.financeTotals(txs,prevM);
  const curCats=C.categorySummary(txs,mo).filter(function(c){return c.type==="expense";});
  const prevCats=C.categorySummary(txs,prevM).filter(function(c){return c.type==="expense";});
  const dkeys={}; curCats.forEach(function(c){dkeys[c.category]=1;}); prevCats.forEach(function(c){dkeys[c.category]=1;});
  const deltas=Object.keys(dkeys).map(function(k){
    const x=(curCats.filter(function(c){return c.category===k;})[0]||{total:0,count:0});
    const y=(prevCats.filter(function(c){return c.category===k;})[0]||{total:0,count:0});
    return {k:k,now:Math.round(x.total),before:Math.round(y.total),d:Math.round(x.total-y.total)};
  }).sort(function(p,q){return Math.abs(q.d)-Math.abs(p.d);}).slice(0,5)
    .map(function(x){return x.k+": "+x.now+" this month vs "+x.before+" last month ("+(x.d>=0?"+":"")+x.d+");";}).join(" ");
  const rec=health.slice(-7);
  const aw=rec.length?Math.round(rec.reduce(function(s,x){return s+(Number(x.water)||0);},0)/rec.length*10)/10:0;
  const as=rec.length?Math.round(rec.reduce(function(s,x){return s+(Number(x.sleep)||0);},0)/rec.length*10)/10:0;
  const homeP=home.filter(function(x){return !x.done;}).length;
  const learnAvg=learn.length?Math.round(learn.reduce(function(s,x){return s+(Number(x.pct)||0);},0)/learn.length):0;
  const famUp=family.filter(function(x){return String(x.date||"")>=todayISO();}).length;
  const L=[];
  L.push("Month: "+mo);
  L.push("Finance: spent "+Math.round(f.expense)+", income "+Math.round(f.income)+", net "+Math.round((f.income||0)-(f.expense||0)));
  L.push("Last month ("+prevM+"): spent "+Math.round(pf.expense)+", income "+Math.round(pf.income)+", so spending "+(Math.round(f.expense-pf.expense)>=0?"up ":"down ")+Math.abs(Math.round(f.expense-pf.expense)));
  L.push("Category change this month vs last month: "+(deltas||"none"));
  L.push("Top expense categories: "+(cats||"none yet"));
  L.push("Budgets: "+(bud||"none set"));
  L.push("Goals: "+(gl||"none set"));
  L.push("Duty: "+duty.days+" days, "+fmtH(duty.totalHours)+"h total, OT "+fmtH(duty.totalOvertime)+"h");
  L.push("Tasks: "+pend.count+" pending, "+doneT+" done");
  L.push("Calendar: "+up.count+" upcoming events");
  L.push("Notes: "+notes.length+" saved (text not shared)");
  L.push("Contacts: "+contacts.length+" saved (names and numbers not shared)");
  L.push("Health (last "+rec.length+" entries): average water "+aw+" glasses, average sleep "+as+"h");
  L.push("Home list: "+homeP+" pending of "+home.length);
  L.push("Family events: "+family.length+" saved, "+famUp+" upcoming");
  L.push("Learn: "+learn.length+" items, average progress "+learnAvg+"%");
  let ctx=L.join("\n");
  ctx=ctx.replace(/\b\d{9,}\b/g,"[redacted]");
  return ctx;
}

/* App lock: the app does not open until his own password is entered.
   First launch asks him to set it. No password is built into this app. */
(function(){
  try{
    if(!window.Sec || !Sec.supported()) return;
    Sec.lockGate({ scope:"applock", title:"YugLife OS" });
  }catch(e){}
})();
