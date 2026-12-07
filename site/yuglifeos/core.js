// YugLife OS v2 core - dual browser + node. All data local only. No network, no paid APIs.
function monthKey(d){return (d||"").slice(0,7);}
function localISODate(d){return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");}
function todayStr(){return localISODate(new Date());}
function uid(p){return (p||"id")+"_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,9);}
function isISODate(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||"");}
// ---------- Finance ----------
function isDuplicateTx(list,tx){if(!tx||!tx.type||!Number(tx.amount))return false;const note=String(tx.note||"").toLowerCase().trim();return (list||[]).some(x=>x.type===tx.type&&Number(x.amount)===Number(tx.amount)&&String(x.date||"")===String(tx.date||"")&&String((x.note||x.description||"")).toLowerCase().trim()===note);}
function financeTotals(list,month){let income=0,expense=0;for(const t of list||[]){if(month&&monthKey(t.date)!==month)continue;if(t.type==="income")income+=Number(t.amount)||0;else if(t.type==="expense")expense+=Number(t.amount)||0;}return{income,expense,net:income-expense};}
function categorySummary(list,month){const map={};for(const t of list||[]){if(month&&monthKey(t.date)!==month)continue;const k=(t.category||"other")+"|"+t.type;if(!map[k])map[k]={category:t.category||"other",type:t.type,total:0,count:0};map[k].total+=Number(t.amount)||0;map[k].count++;}return Object.values(map).sort((a,b)=>b.total-a.total);}
function validateTx(t){if(!t||!Number(t.amount)||Number(t.amount)<=0)throw new Error("Invalid amount");if(t.type!=="income"&&t.type!=="expense")throw new Error("Invalid type");if(!isISODate(t.date))throw new Error("Invalid date");t.amount=Number(t.amount);if(!t.category)t.category="other";if(!t.note)t.note="";return t;}
function budgetStatus(txs,budgets,month){if(!Array.isArray(budgets))budgets=[];return budgets.filter(b=>!month||b.month===month).map(b=>{const limit=Number(b.limit!=null?b.limit:b.amount)||0;const spent=(txs||[]).filter(t=>t.type==="expense"&&(!month||monthKey(t.date)===month)&&(b.category==="*"?true:(t.category||"other")===b.category)).reduce((s,t)=>s+(Number(t.amount)||0),0);return{category:b.category||"other",month:b.month||month||"",limit,spent,remaining:limit-spent,overspent:spent>limit,pct:limit?Math.min(999,Math.round(spent/limit*100)):0};});}
function goalProgressList(txs,goals){return (goals||[]).map(g=>{const target=Number(g.targetAmount!=null?g.targetAmount:g.target)||0;const cur=Number(g.currentAmount!=null?g.currentAmount:g.current)||0;const pct=target?Math.min(100,Math.round(cur/target*100)):0;return{id:g.id||"",name:g.name||g.title||"Goal",target,current:cur,remaining:Math.max(0,target-cur),pct,targetDate:g.targetDate||""};});}
function emiCalc(principal,annualRate,months){const P=Number(principal)||0,r=(Number(annualRate)||0)/1200,n=Math.max(1,Math.round(Number(months)||1));if(r===0)return P/n;return P*r*Math.pow(1+r,n)/(Math.pow(1+r,n)-1);}
// ---------- Duty (8h+30m lunch=8.5 normal, OT 0.5 steps) ----------
function overtimeFor(hours){const h=Number(hours)||0,ex=h-8.5;return ex<=0?0:Math.ceil(ex*2)/2;}
function dutySummary(list,month){let totalHours=0,totalOvertime=0,days=0;for(const d of list||[]){if(month&&monthKey(d.date)!==month)continue;const h=Number(d.hours)||0;totalHours+=h;totalOvertime+=Number(d.ot!=null?d.ot:overtimeFor(h));days++;}return{totalHours,totalOvertime,days,normalHours:days*8.5};}
function validateDuty(d){if(!d||!isISODate(d.date))throw new Error("Invalid date");if(!Number(d.hours)||Number(d.hours)<=0||Number(d.hours)>24)throw new Error("Invalid hours");d.hours=Number(d.hours);d.ot=overtimeFor(d.hours);return d;}
function parseHM(s){if(!s||!/^\d{1,2}:\d{2}/.test(String(s)))return null;const p=String(s).split(":");return Number(p[0])*60+Number(p[1]);}
function worktimeEntryHours(e,lunchDurHours){if(!e||typeof e!=="object")return null;if(Number(e.hours)>0)return Number(e.hours);const segs=[[e.in1,e.out1],[e.in2,e.out2]];let mins=0,found=false;for(const seg of segs){const a=parseHM(seg[0]),b=parseHM(seg[1]);if(a!=null&&b!=null){mins+=b-a;found=true;}}if(!found)return null;let lunchHrs=0;if(e.lunch===true)lunchHrs=(lunchDurHours!=null?Number(lunchDurHours):0.5);else if(Number(e.lunch)>0)lunchHrs=Number(e.lunch);const lunchMin=Math.round(lunchHrs*60);return Math.max(0,(mins-lunchMin)/60);}
// ---------- Adapters for vendored tools ----------
function adaptFinanceDb(db){if(!db||typeof db!=="object")return{txs:[],goals:[],budgets:[],accounts:[]};const raw=Array.isArray(db.mm_transactions)?db.mm_transactions:[];const txs=raw.map(t=>({id:t.id||"",type:(t.type==="income"?"income":"expense"),amount:Math.abs(Number(t.amount)||0),description:t.description||t.desc||t.title||"",date:isISODate(t.date)?t.date:(t.date?String(t.date).slice(0,10):""),category:t.category||"other",paymentMethod:t.paymentMethod||t.account||"Cash",note:t.note||""}));return{txs,goals:Array.isArray(db.goals)?db.goals:[],budgets:Array.isArray(db.budgets)?db.budgets:[],accounts:Array.isArray(db.bankAccounts)?db.bankAccounts:[]};}
function adaptWorktimeDb(db){if(!db||typeof db!=="object")return{entries:[],profile:null};const prof=db.profile||null;const att=db.attendance||{};const lunchDur=(prof&&prof.lunchDur!=null)?Number(prof.lunchDur):0.5;const entries=Object.keys(att).map(k=>{const e=att[k]||{};const h=worktimeEntryHours(e,lunchDur);return{date:k,hours:h!=null?h:0,ot:Number(e.ot)||0,status:e.status||"",computable:h!=null};}).filter(x=>x.date);return{entries,profile:prof};}
// ---------- Vault AES-256-GCM ----------
let _nodeCrypto=null;try{_nodeCrypto=require("crypto");}catch(e){_nodeCrypto=null;}
function b64FromBuf(buf){if(typeof Buffer!=="undefined")return Buffer.from(buf).toString("base64");let s="";for(const b of buf)s+=String.fromCharCode(b);return btoa(s);}
function bufFromB64(b64){if(typeof Buffer!=="undefined")return new Uint8Array(Buffer.from(b64,"base64"));const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
async function deriveKey(pw){const enc=new TextEncoder();const mat=await crypto.subtle.importKey("raw",enc.encode(pw),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt:enc.encode("yuglife-vault-salt-v2"),iterations:100000,hash:"SHA-256"},mat,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);}
async function vaultEncrypt(pw,pt){if(typeof crypto!=="undefined"&&crypto.subtle){const key=await deriveKey(pw);const iv=crypto.getRandomValues(new Uint8Array(12));const data=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(pt));return"webcrypto:"+b64FromBuf(iv)+":"+b64FromBuf(new Uint8Array(data));}return"fallback:"+Buffer.from(String(pt),"utf8").toString("base64");}
async function vaultDecrypt(pw,cipher){if(String(cipher).startsWith("webcrypto:")){const pp=String(cipher).split(":");const key=await deriveKey(pw);const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:bufFromB64(pp[1])},key,bufFromB64(pp[2]));return new TextDecoder().decode(plain);}if(String(cipher).startsWith("fallback:"))return Buffer.from(String(cipher).slice(9),"base64").toString("utf8");throw new Error("Unknown vault cipher");}
function nodeVaultEncrypt(pw,pt){if(!_nodeCrypto)throw new Error("node crypto unavailable");const salt=_nodeCrypto.randomBytes(16);const key=_nodeCrypto.pbkdf2Sync(pw,salt,100000,32,"sha256");const iv=_nodeCrypto.randomBytes(12);const c=_nodeCrypto.createCipheriv("aes-256-gcm",key,iv);let enc=c.update(String(pt),"utf8","base64");enc+=c.final("base64");return[salt.toString("base64"),iv.toString("base64"),c.getAuthTag().toString("base64"),enc].join(":");}
function nodeVaultDecrypt(pw,packed){if(!_nodeCrypto)throw new Error("node crypto unavailable");const p=String(packed).split(":");if(p.length!==4)throw new Error("bad packed vault");const key=_nodeCrypto.pbkdf2Sync(pw,Buffer.from(p[0],"base64"),100000,32,"sha256");const d=_nodeCrypto.createDecipheriv("aes-256-gcm",key,Buffer.from(p[1],"base64"));d.setAuthTag(Buffer.from(p[2],"base64"));let dec=d.update(p[3],"base64","utf8");dec+=d.final("utf8");return dec;}
function vaultSearchAllowed(unlocked){return unlocked===true;}
function pinVerifier(pin,iters){if(!_nodeCrypto)throw new Error("node crypto unavailable");const salt=_nodeCrypto.randomBytes(16);const hash=_nodeCrypto.pbkdf2Sync(String(pin),salt,iters||100000,32,"sha256");return{salt:salt.toString("base64"),hash:hash.toString("base64"),iters:iters||100000};}
function verifyPin(pin,ver){if(!_nodeCrypto||!ver||!ver.salt||!ver.hash)throw new Error("bad verifier");const hash=_nodeCrypto.pbkdf2Sync(String(pin),Buffer.from(ver.salt,"base64"),ver.iters||100000,32,"sha256");return hash.toString("base64")===ver.hash;}
// ---------- Generic module CRUD (pure) ----------
function crudAdd(list,item){if(!item)throw new Error("Empty item");const it=Object.assign({},item);if(!it.id)it.id=uid("it");if(!Array.isArray(list))list=[];return list.concat([it]);}
function crudUpdate(list,id,patch){return (list||[]).map(x=>x.id===id?Object.assign({},x,patch||{},{id}):x);}
function crudDelete(list,id){return (list||[]).filter(x=>x.id!==id);}
function validateTask(t){if(!t||!String(t.text||"").trim())throw new Error("Task text required");if(t.due&&!isISODate(t.due))throw new Error("Invalid due date");if(t.priority&&!["low","medium","high"].includes(t.priority))throw new Error("Invalid priority");t.text=String(t.text).trim();t.done=!!t.done;t.priority=t.priority||"medium";return t;}
function validateEvent(e){if(!e||!String(e.text||"").trim())throw new Error("Event text required");if(!isISODate(e.date))throw new Error("Invalid event date");return e;}
function validateContact(c){if(!c||!String(c.name||"").trim())throw new Error("Contact name required");if(c.phone&&!/^[+\d][\d\s-]{6,20}$/.test(String(c.phone)))throw new Error("Invalid phone");return c;}
function validateNote(n){if(!n||!String(n.text||"").trim())throw new Error("Note text required");n.pinned=!!n.pinned;n.archived=!!n.archived;n.tags=Array.isArray(n.tags)?n.tags:[];return n;}
function bmiCalc(hCm,wKg){const h=Number(hCm)/100,w=Number(wKg);if(!h||!w||h<=0||w<=0)throw new Error("Invalid height/weight");const bmi=w/(h*h);let cat="Normal";if(bmi<18.5)cat="Underweight";else if(bmi<25)cat="Normal";else if(bmi<30)cat="Overweight";else cat="Obese";return{bmi:Math.round(bmi*10)/10,category:cat};}
// ---------- Assistant (local rule-based, permission-aware) ----------
function devDigits(s){const d="\u0966\u0967\u0968\u0969\u096a\u096b\u096c\u096d\u096e\u096f";return String(s==null?"":s).replace(/[\u0966-\u096f]/g,function(c){return String(d.indexOf(c));});}
function parseTimeList(t){
  const found=[];let m;
  const re1=/(\d{1,2})(?:[:.](\d{2}))?\s*(?:baje|\u092c\u091c\u0947)/gi;
  while((m=re1.exec(t)))found.push({h:Number(m[1]),min:Number(m[2]||0),pos:m.index,len:m[0].length});
  const re2=/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/gi;
  while((m=re2.exec(t)))found.push({h:Number(m[1]),min:Number(m[2]||0),pos:m.index,len:m[0].length,mer:String(m[3]).toLowerCase()});
  found.sort((a,b)=>a.pos-b.pos);
  const ctx=String(t||"").toLowerCase();
  return found.map(function(x){
    const around=ctx.slice(Math.max(0,x.pos-14),x.pos);
    let h=x.h;
    if(x.mer==="pm"&&h<12)h+=12;
    if(x.mer==="am"&&h===12)h=0;
    if(/(sham|shaam|\u0936\u093e\u092e)/.test(around)){if(h<12)h+=12;}
    else if(/(dopahar|\u0926\u094b\u092a\u0939\u0930)/.test(around)){if(h<12)h+=12;}
    else if(/(raat|\u0930\u093e\u0924)/.test(around)){if(h===12)h=0;else if(h<12)h+=12;}
    else if(/(subah|saver|\u0938\u0941\u092c\u0939)/.test(around)){if(h===12)h=0;}
    if(h>23)h=h%24;
    return String(h).padStart(2,"0")+":"+String(x.min).padStart(2,"0");
  });
}
function timeToMin(t){const p=String(t).split(":");return Number(p[0])*60+Number(p[1]);}
function addHoursToTime(t,h){const m=timeToMin(t)+h*60;return String(Math.floor(m/60)%24).padStart(2,"0")+":"+String(m%60).padStart(2,"0");}
function parseAssistant(text){const raw=devDigits(text);const t=raw.toLowerCase().trim();const r={intent:"unknown",amount:null,note:"",type:null,category:"other",hours:null,month:null,date:null,inTime:null,outTime:null,raw:text};if(!t)return r;const mm=t.match(/(\d{4})-(\d{2})/);if(mm)r.month=mm[1]+"-"+mm[2];else if(/(is mahine|this month|\u0907\u0938 \u092e\u0939\u0940\u0928\u0947|\u0907\u0938 \u092e\u093e\u0939)/.test(t))r.month=new Date().toISOString().slice(0,7);
if(/(undo|undo last|last wala|last entry|\u092a\u093f\u091b\u0932\u0940 \u090f\u0902\u091f\u094d\u0930\u0940 \u0939\u091f\u093e)/.test(t)){r.intent="finance_undo";return r;}
const iso=t.match(/(\d{4}-\d{2}-\d{2})/);if(iso)r.date=iso[1];else if(/(kal ka|kal ke|kal ki|tomorrow|\u0906\u0928\u0947 \u0935\u093e\u0932\u093e \u0915\u0932)/.test(t))r.date=shiftISO(1);else if(/(kal|yesterday|\u0915\u0932)/.test(t))r.date=shiftISO(-1);else if(/(aaj|today|\u0906\u091c)/.test(t))r.date=todayStr();else r.date=todayStr();
const amt=t.match(/(\d+(?:\.\d+)?)/);if(amt)r.amount=Number(amt[1]);
const expense=/(\u0916\u0930\u094d\u091a|\u0916\u0930\u0940\u0926|kharcha|kharch|expense|kharid|kharach|paid|spent|spend|spending|bought|purchase)/.test(t);
const income=/(\u0915\u092e\u093e\u0908|\u0906\u092e\u0926\u0928\u0940|\u0938\u0948\u0932\u0930\u0940|\u0924\u0928\u0916\u094d\u0935\u093e\u0939|\u092e\u093f\u0932\u093e|\u092e\u093f\u0932\u0940|\u0906\u092f\u093e|\u0906\u0908|income|kamai|salary|aaya|aayi|aaye|tankhwah|mila|mili|earned|received|credited)/.test(t);
const query=/(\u0915\u093f\u0924\u0928\u093e|\u0915\u0941\u0932|\u0939\u093f\u0938\u093e\u092c|\u0907\u0938 \u092e\u0939\u0940\u0928\u0947|\u0907\u0938 \u092e\u093e\u0939|kitna|total|hisab|is mahine|this month|kya raha|how much)/.test(t);
if(/(pending tasks|tasks kya|task list|\bpending\b|\u091f\u093e\u0938\u094d\u0915|\u0915\u093e\u0930\u094d\u092f \u092c\u093e\u0915\u0940|\u092c\u093e\u0915\u0940 \u0915\u093e\u092e)/.test(t)){r.intent="pending_tasks";return r;}
if(/(appointments|upcoming|kal ke|\u0906\u0928\u0947 \u0935\u093e\u0932\u0947)/.test(t)){r.intent="upcoming";return r;}
if(/(budget|\u092c\u091c\u091f)/.test(t)){r.intent="budget_left";return r;}
if(/(savings goal|goal progress|bachat|\u092c\u091a\u0924|\u0932\u0915\u094d\u0937\u094d\u092f|\u0917\u094b\u0932)/.test(t)){r.intent="savings_progress";return r;}
if(/(pdf se date|pdf.*date nikal|pdf date|\u092a\u0940\u0921\u0940\u090f\u092b)/.test(t)){r.intent="pdf_help";return r;}
if(/(koi idea do|idea do|give me (an )?idea|any ideas?|\u0906\u0907\u0921\u093f\u092f\u093e \u0926\u094b)/.test(t)){r.intent="idea_help";return r;}
const dutyWord=/(\u0921\u094d\u092f\u0942\u091f\u0940|\u0913\u0935\u0930\u091f\u093e\u0907\u092e|duty|overtime|ghanta|hour|kaam time|worktime)/.test(t);
if(dutyWord||/(\u091b\u0941\u091f\u094d\u091f\u0940|chhutti|chhuti|nikala|\u0928\u093f\u0915\u0932\u093e)/.test(t)){
  const times=parseTimeList(t);
  if(times.length>=2){
    let inT=times[0],outT=times[1];
    if(timeToMin(outT)<=timeToMin(inT))outT=addHoursToTime(outT,12);
    r.intent="duty_add_times";r.inTime=inT;r.outTime=outT;return r;
  }
  if(dutyWord){
    if(/(\u0915\u093f\u0924\u0928\u093e|\u0915\u0941\u0932|\u0939\u093f\u0938\u093e\u092c|kitna|total|how much|hisab)/.test(t))r.intent="duty_total";
    else if(amt){r.intent="duty_add";r.hours=Number(amt[1]);}
    else r.intent="duty_total";
    return r;
  }
}
if(amt&&!query){if(expense&&!income){r.intent="finance_add";r.type="expense";}else if(income&&!expense){r.intent="finance_add";r.type="income";}else if(expense&&income){r.intent="finance_ambiguous";}else{r.intent="finance_ambiguous";}}
else if(expense||income||/(\u0916\u0930\u094d\u091a|\u0915\u092e\u093e\u0908|\u0939\u093f\u0938\u093e\u092c|\u0915\u093f\u0924\u0928\u093e|kharcha|expense|income|kamai|hisab|total|kitna)/.test(t)){if(income&&!expense)r.intent="finance_income";else if(expense&&!income)r.intent="finance_expense";else if(income&&expense)r.intent="finance_net";else r.intent="finance_net";}
if(r.intent==="finance_add"||r.intent==="finance_ambiguous"){
if(/(salary|tankhwah|\u0938\u0948\u0932\u0930\u0940|\u0924\u0928\u0916\u094d\u0935\u093e\u0939)/.test(t))r.category="salary";
else if(/(chai|khana|lunch|food|nashta|breakfast|dinner|\u091a\u093e\u092f|\u0916\u093e\u0928\u093e|\u0928\u093e\u0936\u094d\u0924\u093e|\u0932\u0902\u091a|\u092d\u094b\u091c\u0928)/.test(t))r.category="food";
else if(/(bijli|electric|bill|\u092c\u093f\u091c\u0932\u0940|\u092c\u093f\u0932)/.test(t))r.category="bill";
else if(/(petrol|diesel|travel|yatra|\u092a\u0947\u091f\u094d\u0930\u094b\u0932|\u0921\u0940\u091c\u0932|\u092f\u093e\u0924\u094d\u0930\u093e)/.test(t))r.category="travel";
else if(/(recharge|mobile|\u0930\u093f\u091a\u093e\u0930\u094d\u091c|\u092e\u094b\u092c\u093e\u0907\u0932)/.test(t))r.category="recharge";
r.note=raw.replace(/(\d+(?:\.\d+)?)/,"").replace(/(aaj|kal|today|yesterday|\u0906\u091c|\u0915\u0932)/gi,"").trim();return r;}
if(/(note|likho|yaad karo|\u0928\u094b\u091f|\u0932\u093f\u0916\u094b|\u092f\u093e\u0926 \u0915\u0930\u094b)/.test(t)){r.intent="note_add";r.note=text;return r;}
if(/(tools|\bhelp\b|finance|worktime|vault|pdf|\u091f\u0942\u0932)/.test(t)){r.intent="help_tool";return r;}
return r;}
function shiftISO(days){const d=new Date(Date.now()+days*864e5);return localISODate(d);}
function answerFromData(p,financeList,dutyList,extra){const month=p.month||new Date().toISOString().slice(0,7);const ex=extra||{};const T=ex.t||function(s,q){return String(s).replace(/\{(\w+)\}/g,function(m,k){return q&&q[k]!=null?q[k]:m;});};
if(p.intent==="finance_net"||p.intent==="finance_expense"||p.intent==="finance_income"){const f=financeTotals(financeList,month);if(p.intent==="finance_income")return T("Total income for this month ({month}) is {v}.",{month:month,v:f.income});if(p.intent==="finance_expense")return T("Total spending for this month ({month}) is {v}.",{month:month,v:f.expense});return T("This month ({month}): Income {i}, Expenses {e}, Net balance {n}.",{month:month,i:f.income,e:f.expense,n:f.net});}
if(p.intent==="duty_total"){const d=dutySummary(dutyList,month);return T("This month ({month}): Total duty {h} hours, Overtime {ot} hours, Days {d}. (Normal day 8.5h = 8h + 30min lunch)",{month:month,h:d.totalHours,ot:d.totalOvertime,d:d.days});}
if(p.intent==="pending_tasks"){const n=(ex.tasks||ex.notes||[]).filter(x=>!x.done);return T("Pending tasks: {n}. First task: {first}.",{n:n.length,first:n.length?String(n[0].text||n[0].note||"").slice(0,60):T("none")});}
if(p.intent==="upcoming"){const u=upcomingEvents(ex.events||[],todayStr());return T("Upcoming events: {n}. First: {first}.",{n:u.count,first:u.count?String(u.items[0].text||"").slice(0,60):T("none")});}
if(p.intent==="budget_left"){const bs=budgetStatus(financeList,ex.budgets||[],month);if(!bs.length)return T("No budget is set for this month.");return bs.map(b=>T("{cat}: {rem} left of {lim}",{cat:b.category,rem:b.remaining,lim:b.limit})).join("; ")+".";}
if(p.intent==="savings_progress"){const gp=goalProgressList(financeList,ex.goals||[]);if(!gp.length)return T("No savings goal is set. Create a goal in the Finance section.");return gp.map(g=>g.name+": "+g.current+" / "+g.target+" ("+g.pct+"%)").join("; ")+".";}
if(p.intent==="finance_add")return T("Add: {type} {amount} ({cat}, {date})",{type:p.type==="income"?T("Income"):T("Expense"),amount:p.amount,cat:p.category,date:p.date||todayStr()});
if(p.intent==="finance_ambiguous")return T("I could not tell if this is an expense or income. Say something like '120 expense lunch' or '120 received' and I will add it.");
if(p.intent==="finance_undo")return T("To undo, say 'undo last'. The last entry will be removed.");
if(p.intent==="duty_add")return T("Add: Duty {h} hours",{h:p.hours});
if(p.intent==="duty_add_times")return T("Duty: {a} to {b} ({date})",{a:p.inTime,b:p.outTime,date:p.date||todayStr()});
if(p.intent==="pdf_help")return T("To work with PDFs, open YugPDF. Merge, split, compress and rotate all work. Beyond name, size and date, OCR and full conversion are limited.");
if(p.intent==="idea_help")return T("Local tip: review your spending by category, set a budget, and count overtime in half-hour steps. This comes from your local data, not from a paid AI.");
if(p.intent==="help_tool")return T("Tools: Finance, WorkTime Pro, Vault, YugPDF (built-in apps), plus Notes, Calendar, Tasks, Contacts, Health, Learn, Home, Family, Scan, Translate, Docs, Search, Notifications, Settings. Vault data never appears in my ordinary search or answers.");
return T("I did not understand that. Try: 'spending this month' / 'duty total' / '500 tea expense' / 'pending tasks'.");}
function pendingTasks(notesList){if(!Array.isArray(notesList))return{count:0,items:[]};const items=notesList.filter(n=>!n.done);return{count:items.length,items};}
function upcomingEvents(cals,today){if(!Array.isArray(cals))return{count:0,items:[]};const td=today||todayStr();const items=cals.filter(c=>String(c.date||"")>=td).slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));return{count:items.length,items};}
function goalProgress(financeList,goal){const g=Number(goal)||100000;const f=financeTotals(financeList,null);const saved=f.net;const percent=saved<=0?0:Math.min(100,Math.round(saved/g*100));return{saved,goal:g,percent,onTrack:percent>0};}
// ---------- Universal search (Vault never unless unlocked) ----------
function universalSearch(q,cols){const query=String(q||"").toLowerCase().trim();if(!query)return[];const c=cols||{};const out=[];const push=(mod,list,field)=>{(list||[]).forEach(it=>{const s=String((it[field]||it.text||it.name||it.title||it.description||it.note||"")).toLowerCase();if(s.includes(query))out.push({module:mod,id:it.id||"",title:String(it[field]||it.text||it.name||it.title||"").slice(0,80)});});};push("notes",c.notes,"text");push("tasks",c.tasks,"text");push("calendar",c.events,"text");push("contacts",c.contacts,"name");push("finance",c.finance,"description");push("health",c.health,"note");push("learn",c.learn,"text");push("home",c.home,"text");push("family",c.family,"text");if(vaultSearchAllowed(c.vaultUnlocked)&&c.vault)push("vault",c.vault,"label");return out;}
// ---------- Notifications ----------
function buildNotifications(input,opts){const today=(opts&&opts.today)||todayStr();const Tn=(opts&&opts.t)||function(s,q){return String(s).replace(/\{(\w+)\}/g,function(m,k){return q&&q[k]!=null?q[k]:m;});};const out=[];(input.tasks||[]).filter(t=>!t.done&&t.due&&t.due<=today).forEach(t=>out.push({type:"task",text:Tn("Task pending: {x}",{x:String(t.text).slice(0,50)}),date:t.due}));(input.events||[]).filter(e=>e.date>=today).slice(0,5).forEach(e=>out.push({type:"event",text:Tn("Event: {x}",{x:String(e.text).slice(0,50)}),date:e.date}));(input.meds||[]).filter(m=>m.reminderDay===today).forEach(m=>out.push({type:"med",text:Tn("Medicine: {x}",{x:String(m.name||"").slice(0,40)}),date:today}));return out.sort((a,b)=>String(a.date).localeCompare(String(b.date)));}
function checksumStr(s){let h=0;for(let i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))>>>0;}return h.toString(36);}
// ---------- Backup ----------
function backupAll(data){const payload=JSON.stringify(data||{});return JSON.stringify({app:"YugLifeOS",version:2,at:new Date().toISOString(),checksum:checksumStr(payload),data:data||{}});}
function restoreAll(jsonStr){const o=JSON.parse(jsonStr);if(o.app!=="YugLifeOS")throw new Error("Not YugLifeOS backup");if(!o.data||typeof o.data!=="object")throw new Error("Invalid backup");const chk=checksumStr(JSON.stringify(o.data));if(o.checksum&&o.checksum!==chk)throw new Error("Backup checksum mismatch");return o.data;}
function safeParse(s,fb){try{return JSON.parse(s);}catch(e){return fb;}}
function formatMoney(amount,currency){const amt=Number(amount)||0;try{return new Intl.NumberFormat(undefined,{style:"currency",currency:currency||"INR",maximumFractionDigits:2}).format(amt);}catch(e){return (currency||"INR")+" "+amt;}}

// ---------- Voice state machine (Master §9A, testable in Node) ----------
const VOICE_STATES = ["idle","listening","processing","speaking"];
function voiceLocale(lang){ return (String(lang||"").toLowerCase().startsWith("hi")) ? "hi-IN" : "en-IN"; }
function voiceReducer(state, event){
  const st = VOICE_STATES.includes(state) ? state : "idle";
  const ev = event && event.type;
  if(ev==="start-listening") return { next:"listening", action:"start-recognition" };
  if(ev==="interim-result") return { next:"listening", action:"show-interim", interim:String((event&&event.text)||"") };
  if(ev==="final-result") return { next:"processing", action:"compute-answer" };
  if(ev==="answer-ready") return { next:"speaking", action:"speak" };
  if(ev==="speak-end") return { next:"idle", action:"hands-free" };
  if(ev==="stop") return { next:"idle", action:"cancel-all" };
  if(ev==="error") return { next:"idle", action:"show-fallback" };
  if(ev==="tick"){ return { next: st==="listening" ? "processing" : st, action:"none" }; }
  return { next: st, action:"none" };
}

const EXPORTS={monthKey,todayStr,uid,isISODate,financeTotals,categorySummary,validateTx,budgetStatus,goalProgressList,emiCalc,overtimeFor,dutySummary,validateDuty,parseHM,worktimeEntryHours,adaptFinanceDb,adaptWorktimeDb,vaultEncrypt,vaultDecrypt,nodeVaultEncrypt,nodeVaultDecrypt,vaultSearchAllowed,pinVerifier,verifyPin,crudAdd,crudUpdate,crudDelete,validateTask,validateEvent,validateContact,validateNote,bmiCalc,parseAssistant,answerFromData,isDuplicateTx,shiftISO,pendingTasks,upcomingEvents,goalProgress,universalSearch,buildNotifications,checksumStr,backupAll,restoreAll,safeParse,formatMoney,voiceLocale,voiceReducer,VOICE_STATES,devDigits,parseTimeList,timeToMin,addHoursToTime,localISODate};
if(typeof module!=="undefined"&&module.exports){module.exports=EXPORTS;}
if(typeof window!=="undefined"){window.YugLifeCore=EXPORTS;}
