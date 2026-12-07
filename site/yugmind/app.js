// YUGMIND AI voice + shell — YugLife OS v2 app.js. All data local only.
const C = window.YugLifeCore;
const LS = {
  get(k, fb) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch(e){ return fb; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch(e){ alert("Storage full - backup karke kuch delete karo."); return false; } }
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
    const txt = "Local storage: " + Math.round(size/1024) + " KB (sirf is device me)"; setText("storageInfo", txt); setText("storageInfo2", txt); }catch(e){}
}
function toggleSidebar(){ document.getElementById("sidebar").classList.toggle("open"); }
function setLang(){ const v=document.getElementById("langSel").value; setText("voiceMsg", v==="hi" ? "Bolkar poochho (Hindi)" : "Bolkar poochho"); }
function openSubApp(path){ window.location.href = path; }
function showView(id){
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  const el = document.getElementById("view-" + id); if(el) el.classList.add("active");
  document.getElementById("sidebar").classList.remove("open"); window.scrollTo(0,0);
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
  setText("dashFinance", money(f.expense) + " kharcha / " + money(f.income) + " income");
  setText("dashDuty", d.totalHours + "h duty / " + d.totalOvertime + "h overtime");
  const gp = C.goalProgress(allFinanceTx(), goal);
  setText("goalPct", gp.percent + "%"); setText("goalText", money(gp.saved) + " / " + money(gp.goal));
  const ring = document.getElementById("goalRing"); if(ring) ring.style.setProperty("--p", gp.percent + "%");
  setText("goalMsg", gp.percent > 0 ? "You are on track! 🎉" : "Data add karo to progress dikhega.");
  const todayCals = cals.filter(c=>c.date===todayISO());
  let html = "";
  todayCals.slice(0,3).forEach(c=>{ html += "<div class='row'><span>📅 "+esc(c.date)+"</span><span>"+esc(c.text)+"</span></div>"; });
  tasks.filter(t=>!t.done).slice(0,3).forEach(t=>{ html += "<div class='row'><span>✅ "+esc(t.due||"")+"</span><span>"+esc(t.text)+"</span></div>"; });
  if(!html) html = "<p class='muted'>Abhi aaj ka koi plan nahi hai. Calendar ya Tasks me add karo.</p>";
  const ov = document.getElementById("todayOverview"); if(ov) ov.innerHTML = html;
  renderNotifs();
}
// Finance
function renderFinance(){
  const m = (document.getElementById("finMonth") && document.getElementById("finMonth").value) || monthNow();
  const list = allFinanceTx().filter(t=>C.monthKey(t.date)===m);
  const f = C.financeTotals(allFinanceTx(), m);
  setText("finSummary", "Income " + money(f.income) + " • Kharcha " + money(f.expense) + " • Net " + money(f.net) + " (" + m + ")");
  const cats = C.categorySummary(list, m);
  const ce = document.getElementById("finCats"); if(ce) ce.innerHTML = cats.map(c=>"<div class='row'><span>"+esc(c.category)+"</span><span>"+esc(c.type)+"</span><b>"+money(c.total)+"</b></div>").join("");
  const bs = C.budgetStatus(allFinanceTx(), budgets, m);
  const bl = document.getElementById("budList"); if(bl) bl.innerHTML = bs.map(b=>"<div class='row'><span>"+esc(b.category)+"</span><span>"+money(b.spent)+" / "+money(b.limit)+"</span><b>"+(b.overspent?"Over! ":"Bacha "+money(b.remaining))+"</b></div>").join("");
  const gp = C.goalProgressList(allFinanceTx(), goals);
  const gl = document.getElementById("goalList"); if(gl) gl.innerHTML = gp.map(g=>"<div class='row'><span>"+esc(g.name)+"</span><span>"+money(g.current)+" / "+money(g.target)+"</span><b>"+g.pct+"%</b></div>").join("");
  const fl = document.getElementById("finList");
  if(fl) fl.innerHTML = list.slice().reverse().slice(0,50).map(t=>"<div class='row'><span>"+esc(t.date)+"</span><span>"+esc(t.category)+"</span><span>"+esc(t.description||t.note||"")+"</span><b>"+(t.type==="income"?"+":"-")+money(t.amount)+"</b></div>").join("") || "<p class='muted'>Is mahine koi transaction nahi.</p>";
}
function addFinance(){
  try{
    const t = C.validateTx({ type: document.getElementById("finType").value, amount: Number(document.getElementById("finAmount").value), category: document.getElementById("finCat").value, date: document.getElementById("finDate").value || todayISO(), note: document.getElementById("finNote").value, description: document.getElementById("finNote").value });
    t.id = uid(); finance.push(t); saveAll(); renderFinance(); renderDashboard();setText("quickMsg","Saved.");
  }catch(e){ alert(e.message); }
}
function addBudget(){ const b={id:uid(),category:document.getElementById("budCat").value||"other",limit:Number(document.getElementById("budLimit").value)||0,month:monthNow()}; budgets.push(b); saveAll(); renderFinance(); }
function addGoal(){ const g={id:uid(),name:document.getElementById("goalName").value||"Goal",target:Number(document.getElementById("goalTarget").value)||0,current:Number(document.getElementById("goalCurrent").value)||0}; goals.push(g); saveAll(); renderFinance(); }
function exportFinance(){ download("yuglife-finance.json", JSON.stringify(finance,null,2)); }
function importFinance(ev){ readJsonFile(ev, d=>{ if(Array.isArray(d)){ finance=d; saveAll(); renderFinance(); renderDashboard(); alert("Finance import ho gaya."); } }); }
// Duty
function renderDuty(){
  const m = (document.getElementById("dutyMonth") && document.getElementById("dutyMonth").value) || monthNow();
  const d = C.dutySummary(allDuty(), m);
  setText("dutySummary", "Total " + d.totalHours + "h • Overtime " + d.totalOvertime + "h • Days " + d.days + " • Normal " + d.normalHours + "h (" + m + ")");
  const list = allDuty().filter(x=>C.monthKey(x.date)===m).slice().reverse().slice(0,50);
  const dl = document.getElementById("dutyList");
  if(dl) dl.innerHTML = list.map(x=>"<div class='row'><span>"+esc(x.date)+"</span><span>"+esc(x.note||"")+"</span><b>"+Number(x.hours)+"h / OT "+Number(x.ot||0)+"h</b></div>").join("") || "<p class='muted'>Is mahine koi duty nahi.</p>";
}
function addDuty(){
  try{ const d = C.validateDuty({ date: document.getElementById("dutyDate").value || todayISO(), hours: Number(document.getElementById("dutyHours").value), note: document.getElementById("dutyNote").value }); d.id = uid(); duty.push(d); saveAll(); renderDuty(); renderDashboard(); }
  catch(e){ alert(e.message); }
}
// Notes / Calendar / Tasks / Contacts
function renderNotes(){ const el=document.getElementById("notesList"); if(el) el.innerHTML = notes.slice().reverse().map(n=>"<div class='row'><span>"+esc(n.text)+"</span><span class='tagchip'>"+esc((n.tags||[]).join(", "))+"</span></div>").join("") || "<p class='muted'>Koi note nahi.</p>"; }
function addNote(){ try{ const n=C.validateNote({id:uid(),text:document.getElementById("noteText").value,tags:String(document.getElementById("noteTags").value||"").split(",").map(s=>s.trim()).filter(Boolean)}); notes.push(n); saveAll(); renderNotes(); }catch(e){ alert(e.message); } }
function renderCalendar(){ const el=document.getElementById("calList"); if(el) el.innerHTML = cals.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(c=>"<div class='row'><span>"+esc(c.date)+"</span><span>"+esc(c.text)+"</span></div>").join("") || "<p class='muted'>Koi event nahi.</p>"; }
function addCal(){ try{ const c=C.validateEvent({id:uid(),date:document.getElementById("calDate").value,text:document.getElementById("calText").value}); cals.push(c); saveAll(); renderCalendar(); renderDashboard(); }catch(e){ alert(e.message); } }
function renderTasks(){ const el=document.getElementById("tasksList"); if(el) el.innerHTML = tasks.slice().reverse().map(t=>"<div class='row'><input type='checkbox' "+(t.done?"checked":"")+" onchange='toggleTask(\""+t.id+"\")'><span>"+esc(t.text)+"</span><span class='tagchip'>"+esc(t.priority)+"</span><span class='muted'>"+esc(t.due||"")+"</span></div>").join("") || "<p class='muted'>Koi task nahi.</p>"; }
function toggleTask(id){ tasks = tasks.map(t=>t.id===id?Object.assign({},t,{done:!t.done}):t); saveAll(); renderTasks(); renderDashboard(); }
function addTask(){ try{ const t=C.validateTask({id:uid(),text:document.getElementById("taskText").value,due:document.getElementById("taskDue").value||"",priority:document.getElementById("taskPri").value}); tasks.push(t); saveAll(); renderTasks(); renderDashboard(); }catch(e){ alert(e.message); } }
function renderContacts(){ const el=document.getElementById("contactsList"); if(el) el.innerHTML = contacts.slice().reverse().map(c=>"<div class='row'><span>"+esc(c.name)+"</span><span>"+esc(c.phone||"")+"</span></div>").join("") || "<p class='muted'>Koi contact nahi.</p>"; }
function addContact(){ try{ const c=C.validateContact({id:uid(),name:document.getElementById("contactName").value,phone:document.getElementById("contactPhone").value}); contacts.push(c); saveAll(); renderContacts(); }catch(e){ alert(e.message); } }
function exportContacts(){ download("yuglife-contacts.json", JSON.stringify(contacts,null,2)); }
function importContacts(ev){ readJsonFile(ev, d=>{ if(Array.isArray(d)){ contacts=d; saveAll(); renderContacts(); alert("Contacts import ho gaya."); } }); }
// Health / Learn / Home / Family
function calcBmi(){ try{ const r=C.bmiCalc(document.getElementById("hCm").value, document.getElementById("hKg").value); setText("bmiOut","BMI " + r.bmi + " (" + r.category + "). Ye medical diagnosis nahi hai."); }catch(e){ alert(e.message); } }
function saveHealth(){ health.push({id:uid(),date:todayISO(),water:Number(document.getElementById("waterGlass").value)||0,sleep:Number(document.getElementById("sleepH").value)||0,med:document.getElementById("medName").value}); saveAll(); renderHealth(); }
function renderHealth(){ const el=document.getElementById("healthList"); if(el) el.innerHTML = health.slice().reverse().slice(0,20).map(h=>"<div class='row'><span>"+esc(h.date)+"</span><span>Pani "+esc(h.water)+" glass</span><span>Sleep "+esc(h.sleep)+"h</span><span>"+esc(h.med||"")+"</span></div>").join("") || "<p class='muted'>Abhi koi health entry nahi.</p>"; }
function renderLearn(){ const el=document.getElementById("learnList"); if(el) el.innerHTML = learn.slice().reverse().map(l=>"<div class='row'><span>"+esc(l.text)+"</span><b>"+esc(l.pct||"0")+"%</b></div>").join("") || "<p class='muted'>Koi goal nahi.</p>"; }
function addLearn(){ learn.push({id:uid(),text:document.getElementById("learnText").value,pct:Number(document.getElementById("learnPct").value)||0}); saveAll(); renderLearn(); }
function renderHome(){ const el=document.getElementById("homeList"); if(el) el.innerHTML = home.slice().reverse().map(h=>"<div class='row'><span>"+esc(h.text)+"</span><span>"+(h.done?"Done":"Pending")+"</span></div>").join("") || "<p class='muted'>Koi item nahi.</p>"; }
function addHome(){ home.push({id:uid(),text:document.getElementById("homeText").value,done:!!document.getElementById("homeDone").checked}); saveAll(); renderHome(); }
function renderFamily(){ const el=document.getElementById("famList"); if(el) el.innerHTML = family.slice().reverse().map(f=>"<div class='row'><span>"+esc(f.date||"")+"</span><span>"+esc(f.text)+"</span></div>").join("") || "<p class='muted'>Koi event nahi.</p>"; }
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
  if(el) el.innerHTML = tools.map(t=>"<div class='row'><a href='"+t[0]+"'>"+t[1]+"</a><span class='muted'>"+t[2]+"</span></div>").join("");
}
// Search
function renderSearchEmpty(){ setText("searchOut",""); }
function runSearch(){
  const q = document.getElementById("searchQ").value;
  const out = C.universalSearch(q, { notes, tasks, events: cals, contacts, finance: allFinanceTx(), health, learn, home, family, vault: [], vaultUnlocked: false });
  const el = document.getElementById("searchOut");
  if(el) el.innerHTML = out.length ? out.map(r=>"<div class='row'><span class='tagchip'>"+esc(r.module)+"</span><span>"+esc(r.title)+"</span></div>").join("") : "<p class='muted'>Koi result nahi.</p>";
}
// Notifications
function renderNotifs(){
  const list = C.buildNotifications({ tasks, events: cals, meds: health.map(h=>({name:h.med,reminderDay:h.date})) }, { today: todayISO() });
  const el = document.getElementById("notifList"); if(el) el.innerHTML = list.map(n=>"<div class='row'><span class='tagchip'>"+esc(n.type)+"</span><span>"+esc(n.text)+"</span><span class='muted'>"+esc(n.date)+"</span></div>").join("") || "<p class='muted'>Abhi koi notification nahi.</p>";
}
// Scan
async function scanQR(){
  const out = document.getElementById("scanOut"), status = document.getElementById("scanStatus");
  if(!("BarcodeDetector" in window)){ if(status) status.textContent = "Is browser me camera scan support nahi hai. QR Pro kholo — wahan generate/scan options hain."; return; }
  try{
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
    const v = document.getElementById("scanVideo"); v.style.display="block"; v.srcObject = stream; await v.play();
    const det = new BarcodeDetector({ formats: ["qr_code"] });
    const t0 = Date.now();
    (function loop(){ if(Date.now()-t0>15000){ stream.getTracks().forEach(t=>t.stop()); v.style.display="none"; if(out) out.textContent="Timeout — dobara try karo."; return; }
      det.detect(v).then(r=>{ if(r.length){ stream.getTracks().forEach(t=>t.stop()); v.style.display="none"; if(out) out.textContent = "QR: " + r.map(x=>x.rawValue).join(", "); } else requestAnimationFrame(loop); }).catch(()=>requestAnimationFrame(loop)); })();
  }catch(e){ if(status) status.textContent = "Camera permission nahi mili. QR Pro kholo."; }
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
  if(!raw) return {ok:false,msg:"Finance Manager ka encrypted data is device par nahi mila."};
  let p; try{ p = JSON.parse(raw); }catch(e){ return {ok:false,msg:"Finance data padhne me dikkat."}; }
  if(!p || p.format!=="yug_finance_encrypted_backup" || !p.pinWrappedDek) return {ok:false,msg:"Finance format samajh nahi aaya."};
  try{
    const kek = await fmKek(pin, p.pinSalt, p.kdfIterations);
    const dek = await crypto.subtle.unwrapKey("raw", fmUnb64(p.pinWrappedDek), kek, {name:"AES-GCM",iv:fmUnb64(p.pinWrapIv)}, "AES-GCM", true, ["encrypt","decrypt"]);
    fmDEK = dek; fmPayload = p; return {ok:true};
  }catch(e){ return {ok:false,msg:"Galat PIN. Dobara try karo."}; }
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
  setVoiceStatus("Finance Manager khol raha hoon...");
  const res = await fmUnlockWithPin(pin);
  if(!res.ok){ chat.push({role:"ai",text:res.msg}); saveAll(); renderChat(); setVoiceStatus(res.msg); return; }
  await fmRefreshCache();
  ["fmPinRow","fmPinRowDock"].forEach(id=>{ const r=document.getElementById(id); if(r) r.style.display="none"; });
  let msg = "Finance Manager unlock ho gaya (sirf is session ke liye, PIN kahin save nahi hota).";
  if(pendingFmTx){
    const tx = pendingFmTx; pendingFmTx = null;
    const res2 = await addToFinanceManager(tx);
    if(res2.ok){ const mo = String(tx.date).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); msg = "Finance Manager me add kar diya: " + (tx.type==="income"?"Income":"Kharcha") + " " + money(tx.amount) + " - " + tx.category + " - " + tx.date + ". Is mahine (" + mo + ") total " + (tx.type==="income"?("income "+money(tt.income)):("kharcha "+money(tt.expense))) + ". Galti lagi to 'undo last' bolo."; }
    else if(res2.dup){ msg = "Ye entry Finance Manager me pehle se maujood hai - dobara add nahi ki."; }
    else { msg = "Entry add nahi hui. Dobara bolo."; }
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
function setVoiceStatus(txt){ setText("voiceStatus", txt); setText("voiceStatusMini", txt); const d=document.getElementById("voiceDot"); if(d) d.className = "live-dot " + voiceState; }
function speak(text){
  if(!text) return;
  try{ if("speechSynthesis" in window) speechSynthesis.cancel(); }catch(e){}
  lastAnswer = text; userStopped = false;
  voiceState = "speaking"; setVoiceStatus("🔊 Bol raha hoon... (stop ke liye ⏹)");
  if(!("speechSynthesis" in window)){ setVoiceStatus("Is browser me voice output nahi hai — jawab upar text me padho."); voiceState="idle"; return; }
  try{
    const u = new SpeechSynthesisUtterance(text); u.lang = C.voiceLocale(document.getElementById("langSel").value); u.rate = voiceRate; u.pitch = voicePitch;
    const v = pickVoice(); if(v) u.voice = v;
    u.onend = ()=>{ if(userStopped){ voiceState="idle"; return; } voiceState="idle"; setVoiceStatus(handsFree ? "Hands-free: sun raha hoon..." : "Bolna band. Mic dabao."); if(handsFree && !userStopped) setTimeout(()=>startListenLoop(), 400); };
    u.onerror = ()=>{ voiceState="idle"; setVoiceStatus("Voice output error — jawab text me hai."); };
    speechSynthesis.speak(u);
  }catch(e){ voiceState="idle"; setVoiceStatus("Voice output nahi khula — jawab text me hai."); }
}
function pickVoice(){ try{ const vs = speechSynthesis.getVoices(); const want = C.voiceLocale(document.getElementById("langSel").value); return vs.find(v=>v.lang && v.lang.toLowerCase().startsWith(want.slice(0,2))) || vs.find(v=>v.lang && v.lang.toLowerCase().startsWith("en")) || null; }catch(e){ return null; } }
function stopSpeaking(){ userStopped = true; handsFree = false; const cb=document.getElementById("handsFreeChk"); if(cb) cb.checked=false; try{ speechSynthesis.cancel(); }catch(e){} voiceState="idle"; setVoiceStatus("⏹ Roka. Kuch aur poochho."); }
function replayLastAnswer(){ if(lastAnswer) speak(lastAnswer); else setVoiceStatus("Abhi bolne ke liye koi jawab nahi hai."); }
function setHandsFree(on){ handsFree = !!on; setVoiceStatus(handsFree ? "Hands-free on — mic sun raha hai." : "Hands-free off."); }
function setVoiceRate(v){ voiceRate = Math.min(1.5, Math.max(0.6, Number(v)||1)); }
function setVoicePitch(v){ voicePitch = Math.min(1.5, Math.max(0.5, Number(v)||1)); }

// Voice input. Where the browser supports on-device recognition we request it. Otherwise the browser's own speech service may receive the audio.
const VOICE_SRV_LS = "yugmind_voice_srv_ok";
function voiceSrvOk(){ try{ return localStorage.getItem(VOICE_SRV_LS)==="1"; }catch(e){ return false; } }
function setVoiceSrvOk(on){ try{ if(on) localStorage.setItem(VOICE_SRV_LS,"1"); else localStorage.removeItem(VOICE_SRV_LS); }catch(e){} refreshVoiceNote(); }
function voiceLocalSupported(){ const SR = window.SpeechRecognition || window.webkitSpeechRecognition; return !!(SR && "processLocally" in SR.prototype); }
function refreshVoiceNote(){
  const t = voiceLocalSupported()
    ? "Mic: ye browser on-device recognition maangta hai (agar bhasha pack mila). Na mila to tabhi chalega jab neeche 'browser speech service' allow ho."
    : "Mic: is browser me on-device recognition nahi hai, isliye mic browser ki speech service use karta hai - audio browser/Google ke server ko ja sakta hai. Private raasta: type karo.";
  ["voiceNote","voiceNoteMini"].forEach(id=>{ const e=document.getElementById(id); if(e) e.textContent=t; });
  const c=document.getElementById("voiceSrvChk"); if(c) c.checked = voiceSrvOk();
}
function makeRecognizer(lang, interim, continuous){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if(!SR) return null;
  const r = new SR(); r.lang = lang; r.interimResults = !!interim; r.continuous = !!continuous;
  if(voiceLocalSupported()){ try{ r.processLocally = true; }catch(e){} }
  return r;
}
function voiceErrMsg(ev){ const e = ev && ev.error; if(e==="language-not-supported") return "Is bhasha ka on-device pack nahi mila. Type karke poochho, ya Settings me 'browser speech service' allow karo."; if(e==="not-allowed"||e==="service-not-allowed") return "Mic permission nahi mili - browser me allow karo, ya type karo."; return "Mic nahi chala (" + (e||"error") + ") - type karke poochho."; }
function startListenLoop(){
  if(userStopped) return;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const msgEl = document.getElementById("voiceMsg") || document.getElementById("voiceMsgMini");
  if(!SR){ setVoiceStatus("Is browser me mic (voice input) support nahi hai — type karke poochho."); return; }
  const r = makeRecognizer(C.voiceLocale(document.getElementById("langSel").value), true, false);
  if(!voiceLocalSupported() && !voiceSrvOk()){ setVoiceStatus("Is browser me on-device mic nahi hai. Mic ke liye Settings me 'browser speech service' allow karo, ya type karo."); return; }
  voiceState = "listening"; setVoiceStatus("🎙 Suna raha hoon... bolo.");
  r.onresult = e=>{ let interim="", final=""; for(let i=e.resultIndex;i<e.results.length;i++){ const tr=e.results[i][0].transcript; if(e.results[i].isFinal) final+=tr; else interim+=tr; }
    if(interim) setVoiceStatus("🎙 " + interim); if(final){ voiceState="processing"; const box=document.getElementById("chatIn"); if(box) box.value=final; askAI(final); } };
  r.onerror = (ev)=>{ voiceState="idle"; setVoiceStatus(voiceErrMsg(ev)); };
  r.onend = ()=>{ if(voiceState==="listening"){ voiceState="idle"; } };
  try{ r.start(); }catch(e){ voiceState="idle"; setVoiceStatus("Mic start nahi hua — browser permission check karo."); }
}

// Assistant (local rule-based)
function renderChat(){
  const box = document.getElementById("chatBox"); if(!box) return;
  box.innerHTML = chat.map(m=>"<div class='msg "+(m.role==="user"?"user":"ai")+"'>"+esc(m.text)+"</div>").join("");
  box.scrollTop = box.scrollHeight;
  const mini = document.getElementById("aiChatMini");
  if(mini) mini.innerHTML = chat.slice(-8).map(m=>"<div class='msg "+(m.role==="user"?"user":"ai")+"'>"+esc(m.text)+"</div>").join(""); mini.scrollTop = mini.scrollHeight;
}
async function undoLastFinance(){
  if(!lastAddedFinanceId) return "Abhi undo karne layak koi nayi entry nahi hai.";
  if(lastAddedStore === "fm"){
    try{
      if(fmHasEncrypted()){
        if(!fmDEK) return "Finance Manager locked hai - pehle PIN do, phir undo kar dunga.";
        const data = (await fmReadData()) || {};
        const list = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
        const kept = list.filter(x=>x.id!==lastAddedFinanceId);
        if(kept.length === list.length){ lastAddedFinanceId = null; return "Wo entry Finance Manager me nahi mili (shayad pehle hi hat chuki hai)."; }
        data.mm_transactions = kept; await fmWriteEncrypted(data); await fmRefreshCache();
      } else {
        const key = FM_LEGACY_KEYS.find(k=>{ try{return !!localStorage.getItem(k);}catch(e){return false;} }) || "yug_finance_v2_data";
        let data = null; try{ data = JSON.parse(localStorage.getItem(key)); }catch(e){}
        if(!data || typeof data!=="object"){ lastAddedFinanceId = null; return "Finance data nahi mila."; }
        const list = Array.isArray(data.mm_transactions) ? data.mm_transactions : [];
        const kept = list.filter(x=>x.id!==lastAddedFinanceId);
        if(kept.length === list.length){ lastAddedFinanceId = null; return "Wo entry Finance Manager me nahi mili."; }
        data.mm_transactions = kept; localStorage.setItem(key, JSON.stringify(data));
      }
      lastAddedFinanceId = null; renderDashboard(); renderFinance();
      return "Hata diya. Finance Manager se last wali entry delete ho gayi. Dashboard update ho gaya.";
    }catch(e){ return "Undo nahi hua: " + e.message; }
  }
  const before = finance.length; finance = finance.filter(x=>x.id!==lastAddedFinanceId); const removed = lastAddedFinanceId && finance.length < before; lastAddedFinanceId = null; if(removed){ saveAll(); renderDashboard(); renderFinance(); return "Hata diya. Last wali entry delete ho gayi. Dashboard update ho gaya."; } return "Abhi undo karne layak koi nayi entry nahi hai.";
}
async function askAI(text){
  const clean = String(text||"").trim(); if(!clean) return;
  chat.push({role:"user",text:clean});
  const p = C.parseAssistant(clean); let ans;
  if(p.intent==="finance_add" && p.amount && (p.type==="expense"||p.type==="income")){
    const dISO = p.date || todayISO();
    const tx = { type:p.type, amount:p.amount, category:p.category, date:dISO, note:(p.note||clean).slice(0,80) };
    try{ C.validateTx({ type:tx.type, amount:tx.amount, category:tx.category, date:tx.date, note:tx.note }); }catch(e){ ans = "Entry saaf nahi bani: " + e.message; }
    if(!ans){
      const res = await addToFinanceManager(tx);
      if(res.needPin){ ans = "Finance Manager locked hai. Neeche apna Finance PIN daalo - ye entry (" + money(tx.amount) + ", " + tx.category + ", " + dISO + ") main turant add kar dunga. PIN sirf is session ki memory me rahega, kahin save nahi hoga."; }
      else if(res.dup){ ans = "Ye entry Finance Manager me pehle se hai (" + money(tx.amount) + " - " + tx.category + " - " + dISO + ") - dobara add nahi ki. Dusra kharcha hai to note thoda alag bolo."; }
      else if(res.ok){ const mo = String(dISO).slice(0,7); const tt = C.financeTotals(allFinanceTx(), mo); const moTxt = p.type==="income" ? ("Is mahine (" + mo + ") total income " + money(tt.income)) : ("Is mahine (" + mo + ") total kharcha " + money(tt.expense)); ans = "Finance Manager me add kar diya: " + (p.type==="income"?"Income":"Kharcha") + " " + money(tx.amount) + " - " + tx.category + " - " + dISO + ". " + moTxt + ". Galti lagi to \u0027undo last\u0027 bolo, wo entry turant hat jayegi."; }
      else { ans = "Finance Manager me add nahi hua. Dobara try karo."; }
    }
  }
  else if(p.intent==="finance_undo"){ ans = await undoLastFinance(); }
  else if(p.intent==="duty_add_times" && p.inTime && p.outTime){
    const dISO = p.date || todayISO();
    const res = addDutyToWorktime(dISO, p.inTime, p.outTime);
    if(res.ok && res.where==="wtp"){ ans = "WorkTime Pro me duty add kar di: " + p.inTime + " se " + p.outTime + " (" + dISO + ") - " + res.hours + " ghante, OT " + res.ot + "h. WorkTime Pro kholo to calendar me dikhega."; }
    else if(res.ok){ ans = "Duty " + res.hours + " ghante (" + p.inTime + " se " + p.outTime + ", OT " + res.ot + "h) note kar li. WorkTime Pro abhi is device par setup nahi hai, isliye YugLife duty list me daala."; }
    else if(res.exists){ ans = dISO + " ki duty WorkTime Pro me pehle se hai. Badalni hai to WorkTime Pro kholkar wahan edit karo."; }
    else { ans = "Duty add nahi hui" + (res.msg ? (": " + res.msg) : "."); }
  }
  else if(p.intent==="finance_ambiguous"){ ans = "Ye kharch hai ya income? " + money(p.amount||0) + " ke liye ek line bolo jaise \u0027120 ka kharcha lunch\u0027 ya \u0027120 aaya\u0027 — tabhi Finance me add karunga."; }
  else if(p.intent==="duty_add" && p.hours){ try{ const d=C.validateDuty({date:todayISO(),hours:p.hours}); d.id=uid(); duty.push(d); saveAll(); ans = "Duty add kar diya: " + p.hours + " ghante (OT " + d.ot + "h) aaj ke liye."; }catch(e){ ans = "Duty add nahi hua: " + e.message; } }
  else if(p.intent==="note_add"){ notes.push({id:uid(),text:p.note}); saveAll(); ans = "Note save kar diya."; }
  else if(p.intent==="unknown" && gemKey() && !gemSensitive(clean)){ ans = await gemGeneral(clean); }
  else { ans = C.answerFromData(p, allFinanceTx(), allDuty(), {tasks,notes,events:cals,budgets,goals}); if(fmLocked() && /^finance_/.test(p.intent)){ ans += " (Finance Manager abhi locked hai - PIN daal doge to uska hisaab bhi jod dunga.)"; showFmPinRow(); } }
  chat.push({role:"ai",text:ans}); saveAll(); renderChat(); renderDashboard(); speak(ans);
}
function sendChat(){ const v=document.getElementById("chatIn").value; document.getElementById("chatIn").value=""; askAI(v); }
function sendChatMini(){ const v=document.getElementById("chatInMini").value; document.getElementById("chatInMini").value=""; askAI(v); }
function chipSend(t){ askAI(t); }
function startListen(cb, msgEl){
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SR){ if(msgEl) msgEl.textContent = "Is browser me voice input support nahi hai — type karke poochho."; return; }
  if(!voiceLocalSupported() && !voiceSrvOk()){ if(msgEl) msgEl.textContent="Is browser me on-device mic nahi hai. Mic ke liye Settings me 'browser speech service' allow karo, ya type karo."; return; }
  const r = makeRecognizer((document.getElementById("langSel").value==="hi") ? "hi-IN" : "en-IN", false, false);
  r.onresult = e=>{ cb(e.results[0][0].transcript); }; r.onerror = (ev)=>{ if(msgEl) msgEl.textContent = voiceErrMsg(ev); };
  try{ r.start(); }catch(e){ if(msgEl) msgEl.textContent="Mic start nahi hua."; }
}
function tapToSpeak(){ startListen(t=>{ document.getElementById("chatIn").value = t; sendChat(); }, document.getElementById("voiceMsg")); }
function tapToSpeakMini(){ startListen(t=>{ document.getElementById("chatInMini").value = t; sendChatMini(); }, document.getElementById("voiceMsgMini")); }
// Settings / currency / theme
function setCurrencyUI(){ currency = document.getElementById("setCurrency").value; saveAll(); renderDashboard(); renderFinance(); }
function setThemeUI(){ theme = document.getElementById("setTheme").value; document.body.dataset.theme = theme; saveAll(); }
function saveGoalUI(){ goal = Number(document.getElementById("goalInput").value)||100000; saveAll(); renderDashboard(); alert("Settings save ho gaya."); }
// Backup / wipe
function download(name, text){ const b = new Blob([text],{type:"application/json"}); const u = URL.createObjectURL(b); const a = document.createElement("a"); a.href=u; a.download=name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),2000); }
function backupAllUI(){ const data = { finance, duty, notes, cals, contacts, tasks, budgets, goals, health, learn, home, family, goal, currency }; download("yuglife-backup.json", C.backupAll(data)); alert("Backup download ho gaya (sirf is device ki file hai)."); }
function restoreAllUI(ev){ readJsonFile(ev, t=>{ const d = C.restoreAll(t); if(d.finance) finance=d.finance; if(d.duty) duty=d.duty; if(d.notes) notes=d.notes; if(d.cals) cals=d.cals; if(d.tasks) tasks=d.tasks; if(d.contacts) contacts=d.contacts; if(d.budgets) budgets=d.budgets; if(d.goals) goals=d.goals; if(d.health) health=d.health; if(d.goal!==undefined) goal=d.goal; saveAll(); renderDashboard(); alert("Backup restore ho gaya."); }); }
function readJsonFile(ev, cb){ const f = ev.target.files && ev.target.files[0]; if(!f) return; const r = new FileReader(); r.onload = e=>{ try{ const t = e.target.result; const parsed = JSON.parse(t); cb(parsed && parsed.data ? t : parsed); }catch(err){ try{ cb(JSON.parse(e.target.result)); }catch(e2){ alert("File JSON nahi hai."); } } }; r.readAsText(f); }
function wipeAll(){ if(confirm("Sab YugLife OS data delete ho jayega (vendored apps ka data nahi). Pakka?") && confirm("Doosri baar confirm: sab delete?")){ ["yuglife_finance","yuglife_duty","yuglife_notes","yuglife_calendar","yuglife_contacts","yuglife_tasks","yuglife_budgets","yuglife_goals","yuglife_health","yuglife_learn","yuglife_home","yuglife_family","yuglife_chat","yuglife_goal","yuglife_currency","yugmind_gemini_key","yugmind_gemini_model","yugmind_voice_srv_ok"].forEach(k=>localStorage.removeItem(k)); try{ sessionStorage.removeItem("yugmind_gemini_key"); }catch(e){} location.reload(); } }
// init
document.body.dataset.theme = theme;
renderDashboard(); updateStorageInfo();
if("serviceWorker" in navigator){ try{ navigator.serviceWorker.register("sw.js").catch(()=>{}); }catch(e){} }

// ---------- Gemini (optional, user's own key) ----------
// Key lives only in this browser's localStorage. Finance, duty, vault and note commands never reach this code.
const GEM_KEY_LS = "yugmind_gemini_key", GEM_MODEL_LS = "yugmind_gemini_model";
const GEM_BASE = "https://generativelanguage.googleapis.com/v1beta/";
const GEM_PREFER = ["gemini-3.8-flash","gemini-3.6-flash","gemini-3.5-flash-lite","gemini-2.5-flash-lite","gemini-2.5-flash"];
const GEM_MAX_BYTES = 15*1024*1024;
function gemKey(){ try{ return sessionStorage.getItem(GEM_KEY_LS)||localStorage.getItem(GEM_KEY_LS)||""; }catch(e){ return ""; } }
function gemSensitive(t){ return /(kharch|kharcha|खर्च|खर्चा|expense|income|salary|सैलरी|तनख्वाह|paisa|paise|पैसे|रुपय|rupay|rupee|₹|duty|ड्यूटी|overtime|\bOT\b|vault|password|पासवर्ड|\bpin\b|पिन|account|बैंक|bank|udhar|उधार|emi\b|budget|बजट|undo)/i.test(String(t||"")); }
async function gemModel(key){
  let m = ""; try{ m = localStorage.getItem(GEM_MODEL_LS)||""; }catch(e){}
  if(m) return m;
  try{
    const r = await fetch(GEM_BASE+"models?pageSize=200", {headers:{"x-goog-api-key":key}});
    if(r.ok){ const j = await r.json(); const ok = (j.models||[]).filter(x=>(x.supportedGenerationMethods||[]).includes("generateContent")).map(x=>String(x.name||"").replace(/^models\//,""));
      for(const p of GEM_PREFER){ if(ok.includes(p)) return p; }
      const fl = ok.filter(x=>/flash/.test(x) && !/(tts|image|live|audio|preview|embedding|thinking)/.test(x)); if(fl.length) return fl[0]; }
  }catch(e){}
  return "gemini-2.5-flash";
}
async function gemCall(parts, useSearch){
  const key = gemKey(); if(!key) return {ok:false, msg:"Gemini key set nahi hai. Settings me apni free key daalo."};
  const model = await gemModel(key);
  const body = { contents:[{role:"user", parts}], systemInstruction:{parts:[{text:"Tum YUGMIND AI ho, Hindi/Hinglish me chhota, saaf jawab do. User jis bhasha me likhe usi me jawab do."}]} };
  if(useSearch) body.tools = [{google_search:{}}];
  let r; try{ r = await fetch(GEM_BASE+"models/"+encodeURIComponent(model)+":generateContent", {method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key}, body:JSON.stringify(body)}); }catch(e){ return {ok:false, msg:"Internet/Gemini tak pahunch nahi paya."}; }
  let j = null; try{ j = await r.json(); }catch(e){}
  if(!r.ok){ const m = (j&&j.error&&j.error.message)||("HTTP "+r.status); if(r.status===429) return {ok:false,msg:"Gemini free limit khatam ho gayi (thodi der baad try karo)."}; if(r.status===400||r.status===403) return {ok:false,msg:"Gemini ne mana kiya (key galat/band ho sakti hai): "+String(m).slice(0,140)}; return {ok:false,msg:"Gemini error: "+String(m).slice(0,140)}; }
  const cand = j&&j.candidates&&j.candidates[0]; const txt = cand&&cand.content&&cand.content.parts ? cand.content.parts.map(p=>p.text||"").join("").trim() : "";
  if(!txt) return {ok:false,msg:"Gemini se jawab nahi aaya."};
  let src = ""; const gm = cand.groundingMetadata; if(gm&&gm.groundingChunks){ const u = gm.groundingChunks.map(c=>c.web&&c.web.uri?(c.web.title||c.web.uri):"").filter(Boolean).slice(0,3); if(u.length) src = "\n(Sources: "+u.join("; ")+")"; }
  return {ok:true, text:txt+src, model, searched: !!(gm&&gm.webSearchQueries&&gm.webSearchQueries.length)};
}
async function gemGeneral(clean){
  const res = await gemCall([{text:clean}], true);
  return res.ok ? res.text : res.msg;
}
function saveGemSettings(){
  const k = (document.getElementById("gemKeyIn").value||"").trim(), m = (document.getElementById("gemModelIn").value||"").trim();
  const st = document.getElementById("gemStatus");
  try{ if(k){ const ses=document.getElementById("gemSessChk").checked; localStorage.removeItem(GEM_KEY_LS); sessionStorage.removeItem(GEM_KEY_LS); (ses?sessionStorage:localStorage).setItem(GEM_KEY_LS,k); } if(m) localStorage.setItem(GEM_MODEL_LS,m); else localStorage.removeItem(GEM_MODEL_LS); }catch(e){ st.textContent="Save nahi hua: "+e.message; return; }
  document.getElementById("gemKeyIn").value=""; refreshGemStatus(k?"Key is browser me save ho gayi.":"Model save hua.");
}
function removeGemKey(){ try{ sessionStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_KEY_LS); localStorage.removeItem(GEM_MODEL_LS); }catch(e){} refreshGemStatus("Key hata di gayi."); }
async function testGem(){ const st=document.getElementById("gemStatus"); st.textContent="Test chal raha hai..."; const r = await gemCall([{text:"Sirf ek shabd me jawab do: haan"}], false); st.textContent = r.ok ? ("Chal raha hai (model: "+r.model+")") : r.msg; }
function refreshGemStatus(extra){ const st=document.getElementById("gemStatus"); if(!st) return; st.textContent = (extra?extra+" ":"") + (gemKey() ? ("Gemini ON ("+(sessionStorage.getItem(GEM_KEY_LS)?"key sirf is tab ke session me":"key is browser me saved")+").") : "Gemini OFF - key nahi hai."); const mi=document.getElementById("gemModelIn"); if(mi){ try{ mi.value = localStorage.getItem(GEM_MODEL_LS)||""; }catch(e){} } }
// Document / photo analysis: only after explicit consent for that file.
async function analyzeDocPick(){
  const f = document.getElementById("docFile").files[0]; const out = document.getElementById("docOut"); if(!f) return;
  if(!gemKey()){ out.textContent="Pehle Settings me Gemini key daalo."; return; }
  if(f.size>GEM_MAX_BYTES){ out.textContent="File 15 MB se badi hai, chhoti file chuno."; return; }
  const okType = /^(application\/pdf|image\/(png|jpeg|webp|heic|heif)|text\/plain)$/.test(f.type); if(!okType){ out.textContent="Sirf PDF, photo (png/jpg/webp) ya txt chalegi."; return; }
  if(!confirm("\""+f.name+"\" ("+Math.round(f.size/1024)+" KB) Google Gemini ko bheji jayegi (aapki apni key se) taaki wo padh sake. Google isse process karega. Bheju? Cancel dabaoge to kuch nahi jayega.")){ out.textContent="Cancel - file kahin nahi bheji gayi."; document.getElementById("docFile").value=""; return; }
  const q = (document.getElementById("docQ").value||"").trim() || "Is document ko Hindi me saaf aur chhote me samjhao: kya hai, zaroori baatein, amounts/dates agar hain.";
  out.textContent="Padh raha hoon...";
  try{
    const buf = new Uint8Array(await f.arrayBuffer()); let s=""; for(let i=0;i<buf.length;i+=32768) s+=String.fromCharCode.apply(null, buf.subarray(i,i+32768));
    const r = await gemCall([{inlineData:{mimeType:f.type, data:btoa(s)}},{text:q}], false);
    out.textContent = r.ok ? r.text : r.msg;
  }catch(e){ out.textContent="File padhne me dikkat: "+e.message; }
  document.getElementById("docFile").value="";
}
setTimeout(function(){ refreshGemStatus(); refreshVoiceNote(); }, 0);

// ---------- Docked chat bar ----------
function openDock(on){ const p=document.getElementById("aiPanel"); if(!p) return; p.classList.toggle("open", !!on); document.body.classList.toggle("dock-open", !!on); const b=document.getElementById("dockToggle"); if(b) b.textContent = on ? "▼ Chhota karo" : "▲ Bada karo"; try{ sessionStorage.setItem("yugmind_dock_open", on?"1":"0"); }catch(e){} if(on){ const m=document.getElementById("aiChatMini"); if(m) m.scrollTop=m.scrollHeight; } }
function toggleDock(){ const p=document.getElementById("aiPanel"); openDock(!(p&&p.classList.contains("open"))); }
function dockSend(){ const i=document.getElementById("chatInMini"); const v=i.value; if(!String(v).trim()) return; i.value=""; openDock(true); askAI(v); }
function dockChip(t){ openDock(true); askAI(t); }
setTimeout(function(){ let o="0"; try{ o=sessionStorage.getItem("yugmind_dock_open")||"0"; }catch(e){} openDock(o==="1"); }, 0);
