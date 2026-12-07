// YUGMIND AI voice + shell — YugLife OS v2 app.js. All data local only.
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
let health = LS.get("yuglife_health", []);
let learn = LS.get("yuglife_learn", []);
let home = LS.get("yuglife_home", []);
let family = LS.get("yuglife_family", []);
let chat = LS.get("yuglife_chat", []);
let goal = LS.get("yuglife_goal", 100000);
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
function vendoredFinance(){ try { const raw = localStorage.getItem("yug_finance_v2_data") || localStorage.getItem("ultimateManagerData"); const base = C.adaptFinanceDb(raw ? JSON.parse(raw) : null); base.txs = base.txs.concat(fmCachedTxs); return base; } catch(e){ return {txs:fmCachedTxs.slice(),goals:[],budgets:[],accounts:[]}; } }
function vendoredDuty(){ try { const raw = localStorage.getItem("wtp_single_user_data"); return C.adaptWorktimeDb(raw ? JSON.parse(raw) : null); } catch(e){ return {entries:[],profile:null}; } }
function allFinanceTx(){ return finance.concat(vendoredFinance().txs); }
function allDuty(){ return duty.concat(vendoredDuty().entries.filter(e=>e.computable)); }
function saveAll(){
  LS.set("yuglife_finance", finance); LS.set("yuglife_duty", duty); LS.set("yuglife_notes", notes);
  LS.set("yuglife_calendar", cals); LS.set("yuglife_contacts", contacts); LS.set("yuglife_tasks", tasks);
  LS.set("yuglife_budgets", budgets); LS.set("yuglife_goals", goals); LS.set("yuglife_health", health);
  LS.set("yuglife_learn", learn); LS.set("yuglife_home", home); LS.set("yuglife_family", family);
  LS.set("yuglife_chat", chat.slice(-200)); LS.set("yuglife_goal", goal);
  LS.set("yuglife_currency", currency); LS.set("yuglife_theme", theme);
  updateStorageInfo();
}
function updateStorageInfo(){
  try{ let size = 0; for(let i=0;i<localStorage.length;i++){ const k=localStorage.key(i); size += (k||"").length + (localStorage.getItem(k)||"").length; }
    const txt = t("Local storage: {kb} KB (on this device only)",{kb:Math.round(size/1024)}); setText("storageInfo", txt); setText("storageInfo2", txt); }catch(e){}
}
function setSidebar(on){ const sb=document.getElementById("sidebar"); if(!sb) return; const was=sb.classList.contains("open"); sb.classList.toggle("open", !!on); document.body.classList.toggle("menu-open", !!on); const ov=document.getElementById("menuOverlay"); if(ov) ov.classList.toggle("show", !!on); if(on && !was){ try{ history.pushState({menu:1},""); }catch(e){} } else if(!on && was){ try{ if(history.state && history.state.menu) history.back(); }catch(e){} } }
function toggleSidebar(){ setSidebar(!document.getElementById("sidebar").classList.contains("open")); }
window.addEventListener("popstate", function(){ const sb=document.getElementById("sidebar"); if(sb && sb.classList.contains("open")){ sb.classList.remove("open"); document.body.classList.remove("menu-open"); const ov=document.getElementById("menuOverlay"); if(ov) ov.classList.remove("show"); } });
document.addEventListener("keydown", function(e){ if(e.key==="Escape") setSidebar(false); });
function setLang(v){ if(v!=="hi") v="en"; I18N.set(v); ["langSel","setLang"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=v; }); rerenderAll(); }
function rerenderAll(){ try{ renderDashboard(); renderFinance(); renderDuty(); renderNotes(); renderCalendar(); renderTasks(); renderContacts(); renderHealth(); renderLearn(); renderHome(); renderFamily(); renderDocs(); renderNotifs(); renderSearchEmpty(); refreshVoiceNote(); refreshGemStatus(); updateStorageInfo(); setVoiceStatus(t("Tap the mic to talk. Typed messages get text replies.")); const dk=document.getElementById("aiPanel"); openDock(!!(dk&&dk.classList.contains("open"))); }catch(e){} }
function openSubApp(path){ window.location.href = (location.protocol==="file:" && /\/$/.test(path)) ? path+"index.html" : path; }
function showView(id){
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const el = document.getElementById("view-" + id); if(el) el.classList.add("active");
  setSidebar(false); window.scrollTo(0,0); document.body.classList.toggle("on-assistant", id==="assistant");
  if(id==="dashboard") renderDashboard(); if(id==="finance") renderFinance(); if(id==="duty") renderDuty();
  if(id==="notes") renderNotes(); if(id==="calendar") renderCalendar(); if(id==="contacts") renderContacts();
  if(id==="tasks") renderTasks(); if(id==="assistant") renderChat(); if(id==="health") renderHealth();
  if(id==="learn") renderLearn(); if(id==="home") renderHome(); if(id==="family") renderFamily();
  if(id==="docs") renderDocs(); if(id==="notifications") renderNotifs(); if(id==="search") renderSearchEmpty();
  if(id==="settings"){ const g=document.getElementById("goalInput"); if(g) g.value=goal; const cu=document.getElementById("setCurrency"); if(cu) cu.value=currency; }
}
// Dashboard live stats
function renderDashboard(){
  const m = monthNow();
  const f = C.financeTotals(allFinanceTx(), m);
  const d = C.dutySummary(allDuty(), m);
  const tasksPending = tasks.filter(t=>!t.done).length;
  const evs = C.upcomingEvents(cals, todayISO());
  setText("statIncome", money(f.income)); setText("statExpense", money(f.expense));
  setText("statTasks", String(tasksPending)); setText("statEvents", String(evs.count));
  setText("statDuty", d.totalHours + "h"); setText("bellCount", String(evs.count));
  setText("dashFinance", t("{e} spending / {i} income",{e:money(f.expense),i:money(f.income)}));
  setText("dashDuty", t("{h}h duty / {o}h overtime",{h:d.totalHours,o:d.totalOvertime}));
  const gp = C.goalProgress(allFinanceTx(), goal);
  setText("goalPct", gp.percent + "%"); setText("goalText", money(gp.saved) + " / " + money(gp.goal));
  const ring = document.getElementById("goalRing"); if(ring) ring.style.setProperty("--p", gp.percent + "%");
  setText("goalMsg", gp.percent > 0 ? t("You are on track! 🎉") : t("Add data to see your progress."));
  const todayCals = cals.filter(c=>c.date===todayISO());
  let html = "";
  todayCals.slice(0,3).forEach(c=>{ html += "<div class='row'><span>📅 "+esc(c.date)+"</span><span>"+esc(c.text)+"</span></div>"; });
  tasks.filter(t=>!t.done).slice(0,3).forEach(t=>{ html += "<div class='row'><span>✅ "+esc(t.due||"")+"</span><span>"+esc(t.text)+"</span></div>"; });
  if(!html) html = "<p class='muted'>"+esc(t("Nothing planned for today. Add items in Calendar or Tasks."))+"</p>";
  const ov = document.getElementById("todayOverview"); if(ov) ov.innerHTML = html;
  renderNotifs();
}
// Finance
function renderFinance(){
  const m = (document.getElementById("finMonth") && document.getElementById("finMonth").value) || monthNow();
  const list = allFinanceTx().filter(t=>C.monthKey(t.date)===m);
  const f = C.financeTotals(allFinanceTx(), m);
  setText("finSummary", t("Income {i} • Expenses {e} • Net {n} ({m})",{i:money(f.income),e:money(f.expense),n:money(f.net),m:m}));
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
  setText("dutySummary", t("Total {h}h • Overtime {o}h • Days {d} • Normal {n}h ({m})",{h:d.totalHours,o:d.totalOvertime,d:d.days,n:d.normalHours,m:m}));
  const list = allDuty().filter(x=>C.monthKey(x.date)===m).slice().reverse().slice(0,50);
  const dl = document.getElementById("dutyList");
  if(dl) dl.innerHTML = list.map(x=>"<div class='row'><span>"+esc(x.date)+"</span><span>"+esc(x.note||"")+"</span><b>"+Number(x.hours)+"h / OT "+Number(x.ot||0)+"h</b></div>").join("") || "<p class='muted'>"+esc(t("No duty entries this month."))+"</p>";
}
function addDuty(){
  try{ const d = C.validateDuty({ date: document.getElementById("dutyDate").value || todayISO(), hours: Number(document.getElementById("dutyHours").value), note: document.getElementById("dutyNote").value }); d.id = uid(); duty.push(d); saveAll(); renderDuty(); renderDashboard(); }
  catch(e){ alert(t(e.message)); }
}
// Notes / Calendar / Tasks / Contacts
function renderNotes(){ const el=document.getElementById("notesList"); if(el) el.innerHTML = notes.slice().reverse().map(n=>"<div class='row'><span>"+esc(n.text)+"</span><span class='tagchip'>"+esc((n.tags||[]).join(", "))+"</span></div>").join("") || "<p class='muted'>"+esc(t("No notes yet."))+"</p>"; }
function addNote(){ try{ const n=C.validateNote({id:uid(),text:document.getElementById("noteText").value,tags:String(document.getElementById("noteTags").value||"").split(",").map(s=>s.trim()).filter(Boolean)}); notes.push(n); saveAll(); renderNotes(); }catch(e){ alert(t(e.message)); } }
function renderCalendar(){ const el=document.getElementById("calList"); if(el) el.innerHTML = cals.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(c=>"<div class='row'><span>"+esc(c.date)+"</span><span>"+esc(c.text)+"</span></div>").join("") || "<p class='muted'>"+esc(t("No events yet."))+"</p>"; }
function addCal(){ try{ const c=C.validateEvent({id:uid(),date:document.getElementById("calDate").value,text:document.getElementById("calText").value}); cals.push(c); saveAll(); renderCalendar(); renderDashboard(); }catch(e){ alert(t(e.message)); } }
function renderTasks(){ const el=document.getElementById("tasksList"); if(el) el.innerHTML = tasks.slice().reverse().map(t=>"<div class='row'><input type='checkbox' "+(t.done?"checked":"")+" onchange='toggleTask(\""+t.id+"\")'><span>"+esc(t.text)+"</span><span class='tagchip'>"+esc(t.priority)+"</span><span class='muted'>"+esc(t.due||"")+"</span></div>").join("") || "<p class='muted'>"+esc(t("No tasks yet."))+"</p>"; }
function toggleTask(id){ tasks = tasks.map(t=>t.id===id?Object.assign({},t,{done:!t.done}):t); saveAll(); renderTasks(); renderDashboard(); }
function addTask(){ try{ const nt=C.validateTask({id:uid(),text:document.getElementById("taskText").value,due:document.getElementById("taskDue").value||"",priority:document.getElementById("taskPri").value}); tasks.push(nt); saveAll(); renderTasks(); renderDashboard(); }catch(e){ alert(t(e.message)); } }
function renderContacts(){ const el=document.getElementById("contactsList"); if(el) el.innerHTML = contacts.slice().reverse().map(c=>"<div class='row'><span>"+esc(c.name)+"</span><span>"+esc(c.phone||"")+"</span></div>").join("") || "<p class='muted'>"+esc(t("No contacts yet."))+"</p>"; }
function addContact(){ try{ const c=C.validateContact({id:uid(),name:document.getElementById("contactName").value,phone:document.getElementById("contactPhone").value}); contacts.push(c); saveAll(); renderContacts(); }catch(e){ alert(t(e.message)); } }
function exportContacts(){ download("yuglife-contacts.json", JSON.stringify(contacts,null,2)); }
function importContacts(ev){ readJsonFile(ev, d=>{ if(Array.isArray(d)){ contacts=d; saveAll(); renderContacts(); alert(t("Contacts imported.")); } }); }
// Health / Learn / Home / Family
function calcBmi(){ try{ const r=C.bmiCalc(document.getElementById("hCm").value, document.getElementById("hKg").value); setText("bmiOut",t("BMI {b} ({c}). This is not a medical diagnosis.",{b:r.bmi,c:t(r.category)})); }catch(e){ alert(t(e.message)); } }
function saveHealth(){ health.push({id:uid(),date:todayISO(),water:Number(document.getElementById("waterGlass").value)||0,sleep:Number(document.getElementById("sleepH").value)||0,med:document.getElementById("medName").value}); saveAll(); renderHealth(); }
function renderHealth(){ const el=document.getElementById("healthList"); if(el) el.innerHTML = health.slice().reverse().slice(0,20).map(h=>"<div class='row'><span>"+esc(h.date)+"</span><span>"+esc(t("Water {n} glasses",{n:h.water}))+"</span><span>"+esc(t("Sleep {n}h",{n:h.sleep}))+"</span><span>"+esc(h.med||"")+"</span></div>").join("") || "<p class='muted'>"+esc(t("No health entries yet."))+"</p>"; }
function renderLearn(){ const el=document.getElementById("learnList"); if(el) el.innerHTML = learn.slice().reverse().map(l=>"<div class='row'><span>"+esc(l.text)+"</span><b>"+esc(l.pct||"0")+"%</b></div>").join("") || "<p class='muted'>"+esc(t("No goals yet."))+"</p>"; }
function addLearn(){ learn.push({id:uid(),text:document.getElementById("learnText").value,pct:Number(document.getElementById("learnPct").value)||0}); saveAll(); renderLearn(); }
function renderHome(){ const el=document.getElementById("homeList"); if(el) el.innerHTML = home.slice().reverse().map(h=>"<div class='row'><span>"+esc(h.text)+"</span><span>"+(h.done?t("Done"):t("Pending"))+"</span></div>").join("") || "<p class='muted'>"+esc(t("No items yet."))+"</p>"; }
function addHome(){ home.push({id:uid(),text:document.getElementById("homeText").value,done:!!document.getElementById("homeDone").checked}); saveAll(); renderHome(); }
function renderFamily(){ const el=document.getElementById("famList"); if(el) el.innerHTML = family.slice().reverse().map(f=>"<div class='row'><span>"+esc(f.date||"")+"</span><span>"+esc(f.text)+"</span></div>").join("") || "<p class='muted'>"+esc(t("No events yet."))+"</p>"; }
function addFam(){ family.push({id:uid(),text:document.getElementById("famText").value,date:document.getElementById("famDate").value}); saveAll(); renderFamily(); }
// Docs / Hub
function renderDocs(){
  const tools = [
    ["../yug-finance-manager/","💰 Yug Finance Manager","Income/expense/budget/goals"],
    ["vault.html","🛡️ YugTools Vault","PIN + AES-256-GCM"],
    ["../worktime-pro/","⏰ WorkTime Pro","Duty/shift/OT"],
    ["../yugpdf/","📕 YugPDF","40+ PDF tools"],
    ["../roman-devanagari/","🌐 Roman-Devanagari","Roman ↔ Devanagari"],
    ["../qr-pro/","🔍 QR Pro","QR tools"]
  ];
  const el = document.getElementById("docsList");
  if(el) el.innerHTML = tools.map(x=>"<div class='row'><a href='"+x[0]+"'>"+x[1]+"</a><span class='muted'>"+esc(t(x[2]))+"</span></div>").join("");
}
// Search
function renderSearchEmpty(){ setText("searchOut",""); }
function runSearch(){
  const q = document.getElementById("searchQ").value;
  const out = C.universalSearch(q, { notes, tasks, events: cals, contacts, finance: allFinanceTx(), health, learn, home, family, vault: [], vaultUnlocked: false });
  const el = document.getElementById("searchOut");
  if(el) el.innerHTML = out.length ? out.map(r=>"<div class='row'><span class='tagchip'>"+esc(t(r.module))+"</span><span>"+esc(r.title)+"</span></div>").join("") : "<p class='muted'>"+esc(t("No results."))+"</p>";
}
// Notifications
function renderNotifs(){
  const list = C.buildNotifications({ tasks, events: cals, meds: health.map(h=>({name:h.med,reminderDay:h.date})) }, { today: todayISO(), t: t });
  const el = document.getElementById("notifList"); if(el) el.innerHTML = list.map(n=>"<div class='row'><span class='tagchip'>"+esc(t(n.type))+"</span><span>"+esc(n.text)+"</span><span class='muted'>"+esc(n.date)+"</span></div>").join("") || "<p class='muted'>"+esc(t("No notifications right now."))+"</p>";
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
    fmDEK = dek; fmPayload = p; return {ok:true};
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
  if(fmDEK && fmPayload){ try{ const data = await fmReadData(); fmCachedTxs = C.adaptFinanceDb(data).txs; }catch(e){} }
  else fmCachedTxs = [];
}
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
function showFmPinRow(){ ["fmPinRow","fmPinRowDock"].forEach(id=>{ const r=document.getElementById(id); if(r) r.style.display="flex"; }); openDock(true); const dock=document.getElementById("aiPanel"); const i = document.getElementById((dock && dock.offsetParent!==null && !document.getElementById("view-assistant").classList.contains("active")) ? "fmPinInDock" : "fmPinIn"); if(i) setTimeout(()=>i.focus(), 100); }
async function fmUnlock(){
  const el1 = document.getElementById("fmPinIn"), el2 = document.getElementById("fmPinInDock"); let pin = ""; if(el1&&el1.value){ pin = el1.value; } else if(el2&&el2.value){ pin = el2.value; } if(el1) el1.value=""; if(el2) el2.value="";
  if(!pin){ return; }
  setVoiceStatus(t("Opening Finance Manager..."));
  const res = await fmUnlockWithPin(pin);
  if(!res.ok){ chat.push({role:"ai",text:res.msg}); saveAll(); renderChat(); setVoiceStatus(res.msg); return; }
  await fmRefreshCache();
  ["fmPinRow","fmPinRowDock"].forEach(id=>{ const r=document.getElementById(id); if(r) r.style.display="none"; });
  let msg = t("Finance Manager is unlocked for this session only. The PIN is not saved anywhere.");
  if(pendingFmTx){
    const tx = pendingFmTx; pendingFmTx = null;
    const res2 = await addToFinanceManager(tx);
    if(res2.ok){ const mo = String(tx.date).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); msg = t("Added to Finance Manager: {type} {amount} - {cat} - {date}. {tot} Say 'undo last' if this was a mistake.",{type:tx.type==="income"?t("Income"):t("Expense"),amount:money(tx.amount),cat:tc(tx.category),date:tx.date,tot:(tx.type==="income"?t("Total income for {mo}: {v}.",{mo:mo,v:money(tt.income)}):t("Total spending for {mo}: {v}.",{mo:mo,v:money(tt.expense)}))}); }
    else if(res2.dup){ msg = t("This entry already exists in Finance Manager, so it was not added again."); }
    else { msg = t("The entry was not added. Please try again."); }
  }
  chat.push({role:"ai",text:msg}); saveAll(); renderChat(); renderDashboard(); renderFinance(); speak(msg);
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

// ---------- YUGMIND AI Voice (Master §9A) ----------
let voiceState = "idle"; let lastAnswer = ""; let handsFree = false; let userStopped = false;
let voiceRate = 1, voicePitch = 1, voiceLang = "hi";
function setVoiceStatus(txt){ document.body.classList.toggle("speaking", voiceState==="speaking"); if(/error|could not start|no voice output/i.test(String(txt))) txt="";  setText("voiceStatus", txt); setText("voiceStatusMini", txt); const d=document.getElementById("voiceDot"); if(d) d.className = "live-dot " + voiceState; }
function speakBrowser(text){
  if(!text) return;
  try{ if("speechSynthesis" in window) speechSynthesis.cancel(); }catch(e){}
  lastAnswer = text; userStopped = false;
  voiceState = "speaking"; setVoiceStatus(t("🔊 Speaking... (press ⏹ to stop)"));
  if(!("speechSynthesis" in window)){ setVoiceStatus(t("This browser has no voice output. Read the answer above.")); voiceState="idle"; return; }
  try{
    const u = new SpeechSynthesisUtterance(text); u.lang = C.voiceLocale(document.getElementById("langSel").value); u.rate = voiceRate; u.pitch = voicePitch;
    const v = pickVoice(); if(v) u.voice = v;
    u.onend = ()=>{ if(userStopped){ voiceState="idle"; return; } voiceState="idle"; setVoiceStatus(handsFree ? t("Hands-free: listening...") : t("Finished speaking. Tap the mic.")); if(handsFree && !userStopped) setTimeout(()=>startListenLoop(), 400); };
    u.onerror = ()=>{ voiceState="idle"; setVoiceStatus(""); };
    speechSynthesis.speak(u);
  }catch(e){ voiceState="idle"; setVoiceStatus(t("Voice output could not start. The answer is shown as text.")); }
}
const TTS_MODELS=["gemini-3.8-flash-tts","gemini-3.8-flash-lite-tts","gemini-2.5-flash-preview-tts"];
let ttsAudio=null, ttsFailUntil=0, gemUsedFlag=false, lastAnsGem=false;
function ttsOn(){ try{ return localStorage.getItem("yuglife_tts_off")!=="1"; }catch(e){ return true; } }
function setTtsOn(on){ try{ localStorage.setItem("yuglife_tts_off", on?"0":"1"); }catch(e){} }
function b64bytes(b){ const bin=atob(b); const a=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) a[i]=bin.charCodeAt(i); return a; }
function pcmToWav(pcm, rate){ const n=pcm.length, b=new ArrayBuffer(44+n), v=new DataView(b); const W=(o,x)=>{ for(let i=0;i<x.length;i++) v.setUint8(o+i,x.charCodeAt(i)); }; W(0,"RIFF"); v.setUint32(4,36+n,true); W(8,"WAVEfmt "); v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true); v.setUint32(24,rate,true); v.setUint32(28,rate*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true); W(36,"data"); v.setUint32(40,n,true); new Uint8Array(b,44).set(pcm); return new Uint8Array(b); }
async function gemSpeak(text){
  const key=gemKey(); if(!key) return null;
  const voice=(function(){ try{ return localStorage.getItem("yuglife_tts_voice")||"Kore"; }catch(e){ return "Kore"; } })();
  const body={contents:[{role:"user",parts:[{text:String(text).slice(0,1500)}]}], generationConfig:{responseModalities:["AUDIO"], speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName:voice}}}}};
  for(const m of TTS_MODELS){
    try{
      const r=await fetch(GEM_BASE+"models/"+m+":generateContent",{method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},body:JSON.stringify(body)});
      if(!r.ok) continue;
      const j=await r.json(); const part=j&&j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts&&j.candidates[0].content.parts.find(p=>p.inlineData&&p.inlineData.data); if(!part) continue;
      let bytes=b64bytes(part.inlineData.data); const mt=String(part.inlineData.mimeType||"");
      const isWav = bytes.length>12 && String.fromCharCode(bytes[0],bytes[1],bytes[2],bytes[3])==="RIFF";
      if(!isWav){ const mr=/rate=(\d+)/.exec(mt); bytes=pcmToWav(bytes, mr?Number(mr[1]):24000); }
      return URL.createObjectURL(new Blob([bytes],{type:"audio/wav"}));
    }catch(e){ return null; }
  }
  return null;
}
function speak(text){
  if(!text || !voiceTurn) return;
  lastAnswer=text; lastAnsGem=gemUsedFlag; userStopped=false;
  if(gemUsedFlag && gemKey() && ttsOn() && Date.now()>ttsFailUntil){
    try{ if("speechSynthesis" in window) speechSynthesis.cancel(); if(ttsAudio) ttsAudio.pause(); }catch(e){}
    voiceState="speaking"; setVoiceStatus(t("🔊 Speaking... (press ⏹ to stop)"));
    gemSpeak(text).then(url=>{
      if(userStopped) return;
      if(!url){ ttsFailUntil=Date.now()+60000; setVoiceStatus(t("Natural voice unavailable. Using the device voice.")); voiceState="idle"; speakBrowser(text); return; }
      const a=new Audio(url); ttsAudio=a; a.onended=()=>{ voiceState="idle"; setVoiceStatus(t("Tap the mic to talk.")); };
      a.onerror=()=>{ voiceState="idle"; speakBrowser(text); };
      a.play().catch(()=>{ voiceState="idle"; speakBrowser(text); });
    });
  } else speakBrowser(text);
}
function pickVoice(){ try{ const vs = speechSynthesis.getVoices(); const want = C.voiceLocale(document.getElementById("langSel").value); return vs.find(v=>v.lang && v.lang.toLowerCase().startsWith(want.slice(0,2))) || vs.find(v=>v.lang && v.lang.toLowerCase().startsWith("en")) || null; }catch(e){ return null; } }
function stopSpeaking(){ try{ if(ttsAudio) ttsAudio.pause(); }catch(e){} userStopped = true; handsFree = false; const cb=document.getElementById("handsFreeChk"); if(cb) cb.checked=false; try{ speechSynthesis.cancel(); }catch(e){} voiceState="idle"; setVoiceStatus(t("⏹ Stopped. Ask something else.")); }
function replayLastAnswer(){ if(lastAnswer){ voiceTurn=true; gemUsedFlag=lastAnsGem; speak(lastAnswer); voiceTurn=false; } else setVoiceStatus(t("There is no answer to replay yet.")); }
function setHandsFree(on){ handsFree = !!on; setVoiceStatus(handsFree ? t("Hands-free on. The mic is listening.") : t("Hands-free off.")); }
function setVoiceRate(v){ voiceRate = Math.min(1.5, Math.max(0.6, Number(v)||1)); }
function setVoicePitch(v){ voicePitch = Math.min(1.5, Math.max(0.5, Number(v)||1)); }

// Voice input. Where the browser supports on-device recognition we request it. Otherwise the browser's own speech service may receive the audio.
const VOICE_SRV_LS = "yugmind_voice_srv_ok";
function voiceSrvOk(){ try{ return localStorage.getItem(VOICE_SRV_LS)==="1"; }catch(e){ return false; } }
function setVoiceSrvOk(on){ try{ if(on) localStorage.setItem(VOICE_SRV_LS,"1"); else localStorage.removeItem(VOICE_SRV_LS); }catch(e){} refreshVoiceNote(); }
function voiceLocalSupported(){ const SR = window.SpeechRecognition || window.webkitSpeechRecognition; return !!(SR && "processLocally" in SR.prototype); }
function refreshVoiceNote(){
  const vn = voiceLocalSupported()
    ? t("Mic: this browser tries on-device recognition (if the language pack is available). If it is not available, the mic works only when 'browser speech service' is allowed in Settings.")
    : t("Mic: this browser has no on-device recognition, so the mic uses the browser's speech service. Audio may be sent to the browser vendor or Google. The private option is typing.");
  ["voiceNote","voiceNoteMini"].forEach(id=>{ const e=document.getElementById(id); if(e) e.textContent=vn; });
  const c=document.getElementById("voiceSrvChk"); if(c) c.checked = voiceSrvOk();
}
function makeRecognizer(lang, interim, continuous){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if(!SR) return null;
  const r = new SR(); r.lang = lang; r.interimResults = !!interim; r.continuous = !!continuous;
  if(voiceLocalSupported()){ try{ r.processLocally = true; }catch(e){} }
  return r;
}
function voiceErrMsg(ev){ const e = ev && ev.error; if(e==="language-not-supported") return t("The on-device language pack is not available. Type your question, or allow 'browser speech service' in Settings."); if(e==="not-allowed"||e==="service-not-allowed") return t("Microphone permission was not granted. Allow it in the browser, or type instead."); return t("The mic did not work ({e}). Please type your question.",{e:(e||"error")}); }
function startListenLoop(){
  if(userStopped) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const msgEl = document.getElementById("voiceMsg") || document.getElementById("voiceMsgMini");
  if(!SR){ setVoiceStatus(t("This browser does not support the mic (voice input). Please type your question.")); return; }
  const r = makeRecognizer(C.voiceLocale(document.getElementById("langSel").value), true, false);
  if(!voiceLocalSupported() && !voiceSrvOk()){ setVoiceStatus(t("This browser has no on-device mic. Allow 'browser speech service' in Settings to use the mic, or type instead.")); return; }
  voiceState = "listening"; setVoiceStatus(t("🎙 Listening... speak now."));
  r.onresult = e=>{ let interim="", final=""; for(let i=e.resultIndex;i<e.results.length;i++){ const tr=e.results[i][0].transcript; if(e.results[i].isFinal) final+=tr; else interim+=tr; }
    if(interim){ setVoiceStatus("🎙 " + interim); setText("vTranscript", interim); } if(final){ voiceState="processing"; setText("vTranscript", final); setText("vReply",""); setVoiceStatus(t("Thinking...")); askAI(final,false,true).then(function(){ const m=chat.filter(x=>x.role==="ai"&&!x.tmp).slice(-1)[0]; if(m) setText("vReply", m.text); }); } };
  r.onerror = (ev)=>{ voiceState="idle"; setVoiceStatus(voiceErrMsg(ev)); };
  r.onend = ()=>{ if(voiceState==="listening"){ voiceState="idle"; } };
  try{ r.start(); }catch(e){ voiceState="idle"; setVoiceStatus(t("The mic did not start. Check the browser permission.")); }
}

// Assistant (local rule-based)
function msgHtml(m){ return "<div class='msg "+(m.role==="user"?"user":"ai")+"'>"+esc(m.text)+(m.action==="addkey"?"<br><button class='primary keybtn' onclick='openKeyModal()'>"+esc(t("Add Gemini key"))+"</button>":"")+"</div>"; }
function renderChat(){
  const box = document.getElementById("chatBox"); if(!box) return;
  box.innerHTML = chat.map(msgHtml).join("");
  box.scrollTop = box.scrollHeight;
  const mini = document.getElementById("aiChatMini");
  if(mini) mini.innerHTML = chat.slice(-8).map(msgHtml).join(""); mini.scrollTop = mini.scrollHeight;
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
let voiceTurn=false;
async function askAI(text, again, viaVoice){ voiceTurn=!!viaVoice; try{ return await askAI0(text, again); } finally{ voiceTurn=false; } }
async function askAI0(text, again){ gemUsedFlag=false;
  const clean = String(text||"").trim(); if(!clean) return;
  if(!again) chat.push({role:"user",text:clean});
  const p = C.parseAssistant(clean); let ans;
  if(p.intent==="finance_add" && p.amount && (p.type==="expense"||p.type==="income")){
    const dISO = p.date || todayISO();
    const tx = { type:p.type, amount:p.amount, category:p.category, date:dISO, note:(p.note||clean).slice(0,80) };
    try{ C.validateTx({ type:tx.type, amount:tx.amount, category:tx.category, date:tx.date, note:tx.note }); }catch(e){ ans = t("The entry was not clear: {m}",{m:t(e.message)}); }
    if(!ans){
      const res = await addToFinanceManager(tx);
      if(res.needPin){ ans = t("Finance Manager is locked. Enter your Finance PIN below and I will add this entry right away ({amount}, {cat}, {date}). The PIN stays in this session's memory only and is not saved anywhere.",{amount:money(tx.amount),cat:tc(tx.category),date:dISO}); }
      else if(res.dup){ ans = t("This entry already exists in Finance Manager ({amount} - {cat} - {date}), so it was not added again. If it is a different expense, change the note slightly.",{amount:money(tx.amount),cat:tc(tx.category),date:dISO}); }
      else if(res.ok){ const mo = String(dISO).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); const moTxt = p.type==="income" ? t("Total income for {mo}: {v}.",{mo:mo,v:money(tt.income)}) : t("Total spending for {mo}: {v}.",{mo:mo,v:money(tt.expense)}); ans = t("Added to Finance Manager: {type} {amount} - {cat} - {date}. {tot} Say 'undo last' if this was a mistake and it will be removed right away.",{type:p.type==="income"?t("Income"):t("Expense"),amount:money(tx.amount),cat:tc(tx.category),date:dISO,tot:moTxt}); }
      else { ans = t("It could not be added to Finance Manager. Please try again."); }
    }
  }
  else if(p.intent==="finance_undo"){ ans = await undoLastFinance(); }
  else if(p.intent==="duty_add_times" && p.inTime && p.outTime){
    const dISO = p.date || todayISO();
    const res = addDutyToWorktime(dISO, p.inTime, p.outTime);
    if(res.ok && res.where==="wtp"){ ans = t("Duty added to WorkTime Pro: {a} to {b} ({date}) - {h} hours, OT {o}h. Open WorkTime Pro to see it in the calendar.",{a:p.inTime,b:p.outTime,date:dISO,h:res.hours,o:res.ot}); }
    else if(res.ok){ ans = t("Recorded {h} duty hours ({a} to {b}, OT {o}h). WorkTime Pro is not set up on this device yet, so it was saved in the YugLife duty list.",{h:res.hours,a:p.inTime,b:p.outTime,o:res.ot}); }
    else if(res.exists){ ans = t("Duty for {date} already exists in WorkTime Pro. To change it, open WorkTime Pro and edit it there.",{date:dISO}); }
    else { ans = res.msg ? t("Duty was not added: {m}",{m:t(res.msg)}) : t("Duty was not added."); }
  }
  else if(p.intent==="finance_ambiguous"){ ans = t("Is this an expense or income? For {amount}, say a line like '120 expense lunch' or '120 received' and I will add it to Finance.",{amount:money(p.amount||0)}); }
  else if(p.intent==="duty_add" && p.hours){ try{ const d=C.validateDuty({date:todayISO(),hours:p.hours}); d.id=uid(); duty.push(d); saveAll(); ans = t("Duty added: {h} hours (OT {o}h) for today.",{h:p.hours,o:d.ot}); }catch(e){ ans = t("Duty was not added: {m}",{m:t(e.message)}); } }
  else if(p.intent==="note_add"){ notes.push({id:uid(),text:p.note}); saveAll(); ans = t("Note saved."); }
  else if(gemRoutable(p, clean) && !gemSensitive(clean)){
    if(gemKey()){ ans = await gemChat(clean); }
    else { pendingChatText = clean; chat.push({role:"ai",text:t("I can chat about general topics once you add a free Gemini key. Your finance, duty, vault and notes commands always stay on this device. Tap the button below to add your key."),action:"addkey"}); saveAll(); renderChat(); return; }
  }
  else if(p.intent==="unknown" && gemSensitive(clean)){ ans = t("That looks like a private question, so it stays on this device and is not sent to Gemini. Try: 'spending this month' / 'duty total' / '500 tea expense' / 'pending tasks'."); }
  else { ans = C.answerFromData(p, allFinanceTx(), allDuty(), {tasks,notes,events:cals,budgets,goals,t:t}); if(fmLocked() && /^finance_/.test(p.intent)){ ans += " " + t("(Finance Manager is locked. Enter the PIN and I will include it in the totals.)"); showFmPinRow(); } }
  chat.push({role:"ai",text:ans}); saveAll(); renderChat(); renderDashboard(); speak(ans);
}
let pendingChatText = "";
let gemHist = [];
function gemRoutable(p, clean){ const i = p.intent; if(i==="unknown"||i==="help_tool"||i==="idea_help"||i==="pdf_help") return true; if(i==="note_add") return !/^\s*(note|add note|remember|नोट|याद|लिखो|yaad|likho)/i.test(clean); return false; }
async function gemChat(clean){
  if(!localStorage.getItem("yuglife_gem_notice")){ try{ localStorage.setItem("yuglife_gem_notice","1"); }catch(e){} chat.push({role:"ai",text:t("Note: general chat messages are sent to Google Gemini using your key. Finance, duty, vault and notes commands stay on this device.")}); renderChat(); }
  const tmp={role:"ai",text:t("Thinking..."),tmp:1}; chat.push(tmp); renderChat();
  const res = await gemCall([{text:clean}], false, gemHist.slice(-12));
  chat = chat.filter(x=>x!==tmp);
  gemUsedFlag = !!res.ok;
  if(res.ok){ gemHist.push({role:"user",parts:[{text:clean}]}); gemHist.push({role:"model",parts:[{text:res.text}]}); gemHist = gemHist.slice(-12); return res.text; }
  return res.msg;
}
function sendChat(){ const v=document.getElementById("chatIn").value; document.getElementById("chatIn").value=""; askAI(v); }
function sendChatMini(){ const v=document.getElementById("chatInMini").value; document.getElementById("chatInMini").value=""; askAI(v); }
function chipSend(t){ askAI(t); }
function startListen(cb, msgEl){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ if(msgEl) msgEl.textContent = t("This browser does not support voice input. Please type your question."); return; }
  if(!voiceLocalSupported() && !voiceSrvOk()){ if(msgEl) msgEl.textContent=t("This browser has no on-device mic. Allow 'browser speech service' in Settings to use the mic, or type instead."); return; }
  const r = makeRecognizer((document.getElementById("langSel").value==="hi") ? "hi-IN" : "en-IN", false, false);
  r.onresult = e=>{ cb(e.results[0][0].transcript); }; r.onerror = (ev)=>{ if(msgEl) msgEl.textContent = voiceErrMsg(ev); };
  try{ r.start(); }catch(e){ if(msgEl) msgEl.textContent=t("The mic did not start."); }
}
function tapToSpeak(){ startListen(t=>{ document.getElementById("chatIn").value = ""; askAI(t,false,true); }, document.getElementById("voiceMsg")); }
function tapToSpeakMini(){ startListen(t=>{ document.getElementById("chatInMini").value = ""; askAI(t,false,true); }, document.getElementById("voiceMsgMini")); }
// Settings / currency / theme
function setCurrencyUI(){ currency = document.getElementById("setCurrency").value; saveAll(); renderDashboard(); renderFinance(); }
function setThemeUI(){ theme = document.getElementById("setTheme").value; document.body.dataset.theme = theme; saveAll(); }
function saveGoalUI(){ goal = Number(document.getElementById("goalInput").value)||100000; saveAll(); renderDashboard(); alert(t("Settings saved.")); }
// Backup / wipe
function download(name, text){ const b = new Blob([text],{type:"application/json"}); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),2000); }
function backupAllUI(){ const data = { finance, duty, notes, cals, contacts, tasks, budgets, goals, health, learn, home, family, goal, currency }; download("yuglife-backup.json", C.backupAll(data)); alert(t("Backup downloaded. It is only a file on this device.")); }
function restoreAllUI(ev){ readJsonFile(ev, txt=>{ const d = C.restoreAll(txt); if(d.finance) finance=d.finance; if(d.duty) duty=d.duty; if(d.notes) notes=d.notes; if(d.cals) cals=d.cals; if(d.tasks) tasks=d.tasks; if(d.contacts) contacts=d.contacts; if(d.budgets) budgets=d.budgets; if(d.goals) goals=d.goals; if(d.health) health=d.health; if(d.goal!==undefined) goal=d.goal; saveAll(); renderDashboard(); alert(t("Backup restored.")); }); }
function readJsonFile(ev, cb){ const f = ev.target.files && ev.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = e=>{ try{ const t = e.target.result; const parsed = JSON.parse(t); cb(parsed && parsed.data ? t : parsed); }catch(err){ try{ cb(JSON.parse(e.target.result)); }catch(e2){ alert(t("This file is not valid JSON.")); } } }; r.readAsText(f); }
function wipeAll(){ if(confirm(t("All YugLife OS data will be deleted (not the data of the built-in apps). Are you sure?")) && confirm(t("Confirm again: delete everything?"))){ ["yuglife_finance","yuglife_duty","yuglife_notes","yuglife_calendar","yuglife_contacts","yuglife_tasks","yuglife_budgets","yuglife_goals","yuglife_health","yuglife_learn","yuglife_home","yuglife_family","yuglife_chat","yuglife_goal","yuglife_currency","yugmind_gemini_key","yugmind_gemini_model","yugmind_voice_srv_ok"].forEach(k=>localStorage.removeItem(k)); try{ sessionStorage.removeItem("yugmind_gemini_key"); }catch(e){} location.reload(); } }
// init
document.body.dataset.theme = theme;
I18N.init(); (function(){ const v=I18N.get(); ["langSel","setLang"].forEach(id=>{ const e=document.getElementById(id); if(e) e.value=v; }); try{ if(!LS.get("yuglife_i18n_v",0)){ chat=[]; LS.set("yuglife_chat",[]); LS.set("yuglife_i18n_v",1); } }catch(e){} })();
renderDashboard(); updateStorageInfo();
const APP_VER="2.5.1";
function showUpd(){ const b=document.getElementById("updBar"); if(b){ b.textContent=t("New version available. Tap to reload."); b.style.display="block"; } }
function openVoiceScreen(){ showView("assistant"); setMode("voice"); }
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
  let m = ""; try{ m = localStorage.getItem(GEM_MODEL_LS)||""; }catch(e){}
  if(m) return {list:[m], auto:false};
  let avail = null;
  try{ const r = await fetch(GEM_BASE+"models?pageSize=200", {headers:{"x-goog-api-key":key}}); if(r.ok){ const j = await r.json(); avail = (j.models||[]).filter(x=>(x.supportedGenerationMethods||[]).includes("generateContent")).map(x=>String(x.name||"").replace(/^models\//,"")); } }catch(e){}
  let list = avail ? GEM_AUTO.filter(x=>avail.includes(x)) : GEM_AUTO.slice();
  if(!list.length) list = GEM_AUTO.slice(0,2);
  return {list:list.slice(0,4), auto:true};
}
async function gemModel(key){ const c = await gemCandidates(key); return c.list[0]; }
async function gemCall(parts, useSearch, history){
  const key = gemKey(); if(!key) return {ok:false, msg:t("No Gemini key is set. Add your free key in Settings.")};
  const body = { contents:(history||[]).concat([{role:"user", parts}]), systemInstruction:{parts:[{text:(I18N.get()==="hi" ? "You are YUGMIND AI, a professional assistant. The user has selected Hindi. ALWAYS reply in Hindi written in Devanagari script, even if the user writes in romanized Hindi (Hinglish) or English. Never write Hindi in Latin letters. Keep technical terms and names as they are. Reply briefly and clearly." : "You are YUGMIND AI, a professional assistant. The user has selected English. ALWAYS reply in English, even if the user writes in Hindi, Devanagari or romanized Hindi (Hinglish). Never write Hindi in Latin letters. Reply briefly and clearly.")}]} };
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
  const hint = last.status===429 ? t("This may be a rate limit or no free quota for this model. Try again in a minute, or pick another model in Settings.") : (last.status===404 ? t("Pick another model in Settings.") : ((last.status===400||last.status===401||last.status===403) ? t("Check that the key is correct and enabled.") : ""));
  return {ok:false, msg:t("Gemini error {s} {c}: {m} (model: {model}).",{s:last.status,c:last.code,m:last.m,model:last.model})+(hint?" "+hint:"")};
}
async function gemGeneral(clean){
  const res = await gemCall([{text:clean}], false);
  return res.ok ? res.text : res.msg;
}
function saveGemSettings(){
  const k = (document.getElementById("gemKeyIn").value||"").trim(), m = (document.getElementById("gemModelIn").value||"").trim();
  const st = document.getElementById("gemStatus");
  try{ if(k){ const ses=document.getElementById("gemSessChk").checked; localStorage.removeItem(GEM_KEY_LS); sessionStorage.removeItem(GEM_KEY_LS); (ses?sessionStorage:localStorage).setItem(GEM_KEY_LS,k); } if(m) localStorage.setItem(GEM_MODEL_LS,m); else localStorage.removeItem(GEM_MODEL_LS); }catch(e){ st.textContent=t("Could not save: {m}",{m:e.message}); return; }
  document.getElementById("gemKeyIn").value=""; refreshGemStatus(k?t("Key saved in this browser."):t("Model saved."));
}
function openKeyModal(){ const m=document.getElementById("keyModal"); if(m){ m.style.display="flex"; const i=document.getElementById("gemKeyIn2"); if(i) setTimeout(()=>i.focus(),50); } }
function closeKeyModal(){ const m=document.getElementById("keyModal"); if(m) m.style.display="none"; setText("keyModalMsg",""); }
async function saveKeyModal(){
  const k=(document.getElementById("gemKeyIn2").value||"").trim(); if(!k){ setText("keyModalMsg", t("Paste your key first.")); return; }
  try{ const ses=document.getElementById("gemSessChk2").checked; localStorage.removeItem(GEM_KEY_LS); sessionStorage.removeItem(GEM_KEY_LS); (ses?sessionStorage:localStorage).setItem(GEM_KEY_LS,k); }catch(e){ setText("keyModalMsg", t("Could not save: {m}",{m:e.message})); return; }
  document.getElementById("gemKeyIn2").value=""; closeKeyModal(); refreshGemStatus(); chat.push({role:"ai",text:t("Gemini key saved. You can now ask general questions.")}); const p=pendingChatText; pendingChatText=""; saveAll(); renderChat(); if(p) askAI(p, true);
}
function removeGemKey(){ try{ sessionStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_MODEL_LS); }catch(e){} refreshGemStatus(t("Key removed.")); }
async function testGem(){ const st=document.getElementById("gemStatus"); st.textContent=t("Testing..."); const r = await gemCall([{text:"Reply with one word only: yes"}], false); st.textContent = r.ok ? t("Working (model: {m})",{m:r.model}) : r.msg; }
function refreshGemStatus(extra){ const st=document.getElementById("gemStatus"); if(!st) return; try{ const sm=localStorage.getItem(GEM_MODEL_LS)||""; const sel=document.getElementById("gemModelSel"), inp=document.getElementById("gemModelIn"); if(inp) inp.value=sm; if(sel) sel.value=[...sel.options].some(x=>x.value===sm)?sm:(sm?"auto":"auto"); }catch(e){} st.textContent = (extra?extra+" ":"") + (gemKey() ? t("Gemini ON ({where}).",{where:(sessionStorage.getItem(GEM_KEY_LS)?t("key kept for this tab only"):t("key saved in this browser"))}) : t("Gemini OFF - no key.")); const mi=document.getElementById("gemModelIn"); if(mi){ try{ mi.value = localStorage.getItem(GEM_MODEL_LS)||""; }catch(e){} } }
// Document / photo analysis: only after explicit consent for that file.
async function analyzeDocPick(){
  const f = document.getElementById("docFile").files[0]; const out = document.getElementById("docOut"); if(!f) return;
  if(!gemKey()){ out.textContent=t("First add your Gemini key in Settings."); return; }
  if(f.size>GEM_MAX_BYTES){ out.textContent=t("The file is larger than 15 MB. Choose a smaller file."); return; }
  const okType = /^(application\/pdf|image\/(png|jpeg|webp|heic|heif)|text\/plain)$/.test(f.type); if(!okType){ out.textContent=t("Only PDF, photo (png/jpg/webp) or txt files are supported."); return; }
  if(!confirm(t("\"{name}\" ({kb} KB) will be sent to Google Gemini (using your own key) so it can read it. Google will process it. Send it? If you press Cancel, nothing is sent.",{name:f.name,kb:Math.round(f.size/1024)}))){ out.textContent=t("Cancelled. The file was not sent anywhere."); document.getElementById("docFile").value=""; return; }
  const q = (document.getElementById("docQ").value||"").trim() || (I18N.get()==="hi" ? "Explain this document clearly and briefly in Hindi (Devanagari script only): what it is, the key points, and any amounts or dates." : "Explain this document clearly and briefly: what it is, the key points, and any amounts or dates.");
  out.textContent=t("Reading...");
  try{
    const buf = new Uint8Array(await f.arrayBuffer()); let s=""; for(let i=0;i<buf.length;i+=32768) s+=String.fromCharCode.apply(null, buf.subarray(i,i+32768));
    const r = await gemCall([{inlineData:{mimeType:f.type, data:btoa(s)}},{text:q}], false);
    out.textContent = r.ok ? r.text : r.msg;
  }catch(e){ out.textContent=t("Problem reading the file: {m}",{m:e.message}); }
  document.getElementById("docFile").value="";
}
setTimeout(function(){ refreshGemStatus(); refreshVoiceNote(); setVoiceStatus(t("Tap the mic to talk. Typed messages get text replies.")); }, 0);

// ---------- Docked chat bar ----------
function openDock(on){ const p=document.getElementById("aiPanel"); if(!p) return; p.classList.toggle("open", !!on); document.body.classList.toggle("dock-open", !!on); const b=document.getElementById("dockToggle"); if(b) b.textContent = on ? t("▼ Collapse") : t("▲ Expand"); try{ sessionStorage.setItem("yugmind_dock_open", on?"1":"0"); }catch(e){} if(on){ const m=document.getElementById("aiChatMini"); if(m) m.scrollTop=m.scrollHeight; } }
function toggleDock(){ const p=document.getElementById("aiPanel"); openDock(!(p&&p.classList.contains("open"))); }
function dockSend(){ const i=document.getElementById("chatInMini"); const v=i.value; if(!String(v).trim()) return; i.value=""; openDock(true); askAI(v); }
function dockChip(t){ openDock(true); askAI(t); }
setTimeout(function(){ let o="0"; try{ o=sessionStorage.getItem("yugmind_dock_open")||"0"; }catch(e){} openDock(o==="1"); }, 0);

function pickGemModel(v){ const i=document.getElementById("gemModelIn"); if(i) i.value = v==="auto" ? "" : v; }

function setMode(m){ const v = m==="voice"; ["chatMode"].forEach(id=>{ const e=document.getElementById(id); if(e) e.style.display=v?"none":""; }); const e=document.getElementById("voiceMode"); if(e) e.style.display=v?"":"none"; document.getElementById("modeChat").classList.toggle("active",!v); document.getElementById("modeVoice").classList.toggle("active",v); if(!v) stopSpeaking(); const c=document.getElementById("ttsChk"); if(c) c.checked=ttsOn(); }
function voiceTap(){ userStopped=false; try{ if(ttsAudio) ttsAudio.pause(); speechSynthesis.cancel(); }catch(e){} startListenLoop(); }
