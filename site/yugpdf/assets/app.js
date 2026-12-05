/* YugPDF app — UI + workspace. All processing in-browser, no uploads. */
(function(){
"use strict";
/* Site-owner settings. */
const YUGPDF_CONFIG = { contactEmail: "itsdolihemant@gmail.com", githubUrl: "https://github.com/itsdolihemant/YugTools" };
const E = window.YugPDFEngine;
const $ = s=>document.querySelector(s);
const esc = s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function t(k){ return window.YugPDF_I18N.t(k); }
function fmtBytes(n){ if(n<1024) return n+" B"; if(n<1024*1024) return (n/1024).toFixed(1)+" KB"; return (n/1024/1024).toFixed(2)+" MB"; }
function saveBlob(blob, filename){ const a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download=filename; document.body.appendChild(a); a.click(); setTimeout(()=>{URL.revokeObjectURL(a.href); a.remove();},4000); return a.href; }
async function readFile(f){ return new Uint8Array(await f.arrayBuffer()); }
function fileInputs(acc, multiple){ return `<input type="file" accept="${acc}" ${multiple?"multiple":""}>`; }
let pendingHeroFiles=[];
let currentTool=null;
let cancelFlag=false;
let activeUrls=[];
let reorderOrder=null;
let reorderTotal=0;
let dragIndex=null;

function revokeUrls(){ activeUrls.forEach(u=>{try{URL.revokeObjectURL(u);}catch(e){}}); activeUrls=[]; }

function setupPdfjs(){
  if(window.pdfjsLib){
    try{ window.pdfjsLib.GlobalWorkerOptions.workerSrc = "assets/vendor/pdf.worker.min.js"; }catch(e){}
  }
}
async function getPdfJsDoc(buf){
  setupPdfjs();
  if(!window.pdfjsLib) throw new Error("PDF renderer library not loaded (pdf.min.js missing).");
  return window.pdfjsLib.getDocument({data: buf.slice(0)}).promise;
}

function recentList(){
  try{ return JSON.parse(localStorage.getItem("yugpdf_recent")||"[]"); }catch(e){ return []; }
}
function pushRecent(id){
  const r=[id,...recentList().filter(x=>x!==id)].slice(0,8);
  try{ localStorage.setItem("yugpdf_recent",JSON.stringify(r)); }catch(e){}
}
function getTheme(){ try{ return localStorage.getItem("yugpdf_theme")||"light"; }catch(e){ return "light"; } }
function setTheme(th){ try{ localStorage.setItem("yugpdf_theme",th); }catch(e){} document.documentElement.dataset.theme=th; $("#themeToggle").textContent=th==="dark"?"☀️":"🌙"; }

function render(){
  const app=$("#app");
  const view=render.view||"home";
  if(view==="home") app.innerHTML=viewHome();
  else if(view==="all") app.innerHTML=viewHome(true);
  else if(view==="about") app.innerHTML=viewInfo("about");
  else if(view==="privacy") app.innerHTML=viewInfo("privacy");
  else if(view==="contact") app.innerHTML=viewInfo("contact");
  else if(view==="opensource") app.innerHTML=viewInfo("opensource");
  else if(view==="settings") app.innerHTML=viewInfo("settings");
  else if(view==="tool") app.innerHTML=viewTool(currentTool);
  else app.innerHTML=viewHome();
  bindAfterRender();
  $("#year").textContent=new Date().getFullYear();
}

function toolCard(tool){
  return `<button class="card ${tool.status==="limited"?"limited":""}" data-tool="${esc(tool.id)}">
    <div class="cat">${esc(tool.cat)}</div><h3>${esc(tool.name)}</h3><p>${esc(tool.desc)}</p>
    ${tool.status==="limited"?`<span class="pill">${esc(t("limited"))}</span>`:`<span class="pill">In-browser · ready</span>`}
  </button>`;
}
function viewHome(allMode){
  const q=(render.q||"").toLowerCase();
  const tools=window.YugPDF_TOOLS.filter(x=>!q||x.name.toLowerCase().includes(q)||x.cat.toLowerCase().includes(q));
  const cats=[...new Set(tools.map(x=>x.cat))];
  const rec=recentList().map(id=>window.YugPDF_TOOLS.find(x=>x.id===id)).filter(Boolean);
  return `<section class="hero">
    <div class="pill" style="background:#ffffff22;color:#fff;border-color:#ffffff33">YugTools · ${esc(t("tagline"))}</div>
    <h1>${esc(t("heroTitle"))}</h1><p>${esc(t("heroSub"))}</p>
    <p class="small">${esc(t("offlineNote"))} ${allMode?"":"First load needs internet to fetch the static files. PWA cache code is included; offline behavior was not verified in a phone browser in this build."}</p>
    <div class="drop" id="heroDrop"><strong>${esc(t("dropHint"))}</strong><br>${fileInputs("application/pdf,.txt,.jpg,.jpeg,.png,image/*",true)}<p class="small">Pick a tool below to use these files.</p></div>
    ${pendingHeroFiles.length?`<p class="small">${pendingHeroFiles.length} file(s) ready: ${pendingHeroFiles.map(f=>esc(f.name)).join(", ")}</p>`:""}
  </section>
  ${rec.length?`<h2>${esc(t("recent"))}</h2><div class="grid">${rec.map(toolCard).join("")}</div>`:""}
  <h2>${allMode?esc(t("allTools")):esc(t("allTools"))}</h2>
  ${cats.map(c=>`<h3>${esc(c)}</h3><div class="grid">${tools.filter(x=>x.cat===c).map(toolCard).join("")}</div>`).join("")}
  ${!tools.length?`<p class="muted">No tools match.</p>`:""}`;
}
function viewInfo(kind){
  if(kind==="about") return `<h1>About YugPDF</h1><div class="panel">
    <p>YugPDF is a free and privacy-focused PDF productivity platform developed under YugTools.</p>
    <p>Our mission is to make powerful PDF tools accessible to everyone around the world without subscriptions, unnecessary restrictions or mandatory accounts.</p>
    <p>We believe essential digital tools should be accessible to everyone.</p>
    <p>YugPDF is designed with a focus on privacy, simplicity, accessibility and open-source development.</p>
    <dl class="kv"><dt>Developer</dt><dd>Hemant</dd><dt>Brand</dt><dd>YugTools</dd></dl></div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
  if(kind==="privacy") return `<h1>Privacy Policy</h1><div class="panel">
    <h2>Data collection</h2><p>YugPDF Stage 1-2 collects no account data. There are no logins, no analytics trackers and no advertising trackers in the bundled app.</p>
    <h2>Local file processing</h2><p>PDF processing runs entirely in your browser using bundled pdf-lib and PDF.js. Files are never uploaded to a server. We do not claim zero transmission for tools that would need a backend — those tools are marked "Not in Stage 1-2" and do nothing.</p>
    <h2>Temporary files</h2><p>Outputs are Blob/object URLs in memory. Use Settings → Cleanup to revoke them. Nothing is written to disk by the app; your browser cache may keep the app shell for offline use.</p>
    <h2>Network</h2><p>First load (hosting or WebViewer download) needs internet to fetch the static files. A PWA/service worker is included and is designed to serve the shell from cache after first load; offline behavior was not verified in a phone browser in this build. No PDF content is fetched by the app.</p>
    <h2>Third-party libraries</h2><p>pdf-lib (MIT), PDF.js (Apache 2.0), fflate (MIT), fontkit (MIT) and Noto Sans Devanagari (SIL OFL), all bundled locally. No CDN call for core tools.</p>
    <h2>Storage</h2><p>Only theme, language and recently-used tools are stored in localStorage.</p>
    <h2>Security limits</h2><p>Encryption/decryption, true redaction and DOCX roundtrip are NOT implemented offline. Do not rely on overlay edits to permanently erase content.</p>
    <h2>Contact</h2><p>Use the Contact Us page. Email is configurable by the site owner.</p></div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
  if(kind==="contact") {
    const email = (YUGPDF_CONFIG.contactEmail||"").trim();
    if(!email) return `<h1>Contact Us</h1><div class="panel">
    <p>General feedback, bug report, feature request, security issue or open-source contribution:</p>
    <p class="muted">Contact email has not been configured by the site owner yet. Set YUGPDF_CONFIG.contactEmail in assets/app.js before publishing to show a real email here. No server form is included in this package.</p></div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
    return `<h1>Contact Us</h1><div class="panel">
    <p>General feedback, bug report, feature request, security issue or open-source contribution:</p>
    <p><strong>Contact email:</strong> <span id="contactEmail">${esc(email)}</span></p>
    <p>No server form is included. Contact is mailto only.</p>
    <a class="btn" href="mailto:${esc(email)}">Email YugTools</a></div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
  }
  if(kind==="opensource") {
    const gh = (YUGPDF_CONFIG.githubUrl||"").trim();
    const ghLine = gh ? `<p><a href="${esc(gh)}" target="_blank" rel="noopener">${esc(gh)}</a></p>` : `<p class="muted">GitHub repository link is not configured yet. Set YUGPDF_CONFIG.githubUrl in assets/app.js before publishing.</p>`;
    return `<h1>Open Source</h1><div class="panel">
    <p>YugPDF is built with open-source libraries: pdf-lib (MIT) and PDF.js (Apache 2.0), bundled under assets/vendor/. Tool logic is plain HTML/CSS/JS, no build step required to run.</p>${ghLine}</div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
  }
  if(kind==="settings") return `<h1>Settings</h1><div class="panel">
    <label for="langSel">Language</label><select id="langSel"><option value="en">English</option><option value="hi">Hindi (partial: menus only)</option></select>
    <label>Theme</label><button id="setTheme" class="btn secondary">Toggle light/dark</button>
    <h3>Cleanup temporary files</h3><p class="small">Revokes in-memory download URLs. Files already downloaded stay on your device.</p><button id="cleanup" class="btn secondary">Cleanup now</button>
    <h3>Offline status</h3><p class="small" id="swStatus">Checking…</p></div><button class="btn secondary" data-nav="home">${esc(t("back"))}</button>`;
  return "";
}

function viewTool(id){
  const tool=window.YugPDF_TOOLS.find(x=>x.id===id);
  if(!tool) return `<p>Tool not found.</p>`;
  if(tool.status==="limited"){
    return `<button class="btn secondary" data-nav="all">${esc(t("back"))}</button>
    <h1>${esc(tool.name)}</h1><div class="panel">
    <p><span class="pill">${esc(t("limited"))}</span></p>
    <p>${esc(tool.desc)}</p><p class="muted">${esc(tool.limit||"")}</p>
    <p>No fake download is offered. Choose a <strong>ready</strong> tool instead (e.g. PDF to Text, Add Page Numbers, Overlay Edit).</p>
    </div>`;
  }
  return `<button class="btn secondary" data-nav="all">${esc(t("back"))}</button>
  <h1>${esc(tool.name)}</h1><p class="muted">${esc(tool.desc)} · ${esc(tool.cat)} · ${esc(t("offlineNote"))}</p>
  <div class="panel" id="ws">
    <div class="drop" id="drop">${fileInputs(toolAccept(id), true)}<p class="small" id="dropHint">${esc(t("dropHint"))}</p></div>
    <div class="filelist" id="filelist"></div>
    <div id="opts">${optsHtml(id)}</div>
    <div id="thumbs" class="thumbs"></div>
    <div id="annotateBox"></div>
    <div id="readerBox"></div>
    <div class="row"><button class="btn" id="runBtn">${esc(t("run"))}</button><button class="btn secondary" id="cancelBtn" disabled>${esc(t("cancel"))}</button></div>
    <div class="progress" aria-label="progress"><div id="prog"></div></div>
    <div id="msg"></div>
    <div id="out"></div>
    <div id="accessibilityNote" class="small muted"></div>
  </div>`;
}
function toolNeedsText(id){ return id==="text-to-pdf"; }
function toolAccept(id){
  if(id==="text-to-pdf") return ".txt,.md,text/plain";
  if(["jpg-to-pdf","png-to-pdf","images-to-pdf"].includes(id)) return "image/*";
  if(id==="word-to-pdf") return ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  if(id==="pptx-to-pdf") return ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation";
  if(id==="excel-to-pdf") return ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  if(id==="html-to-pdf") return ".html,.htm,text/html";
  return "application/pdf,application/x-pdf,.pdf";
}
function toolNeedsImages(id){ return ["jpg-to-pdf","png-to-pdf","images-to-pdf"].includes(id); }
function optsHtml(id){
  const R=(label,inner)=>`<label>${label}<br>${inner}</label>`;
  const B=`<label class="chk"><input type="checkbox" id="batchZip" checked> Download all outputs as one ZIP (recommended on phone)</label>`;
  switch(id){
    case "reorder":
      return `<p class="help">After choosing a PDF, drag thumbnails to reorder, or tap the arrow buttons on each thumbnail. The page order field updates automatically. If thumbnails are unavailable, type the full order manually, e.g. 3,1,2.</p>`+R("Page order (1-based)",`<input id="pages" type="text" placeholder="3,1,2">`);
    case "extract": case "delete-pages": case "duplicate": case "rotate":
      return R("Pages (e.g. 1,3,5-8)",`<input id="pages" type="text" placeholder="1,3,5-8" value="1">`);
    case "duplicate": return R("Repeat each selected page",`<input id="times" type="number" min="1" max="10" value="1">`);
    case "rotate": return R("Angle",`<select id="angle"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">270°</option></select>`);
    case "insert-blank": return R("Insert at position (1-based)",`<input id="at" type="number" min="1" value="1">`)+R("How many blank pages",`<input id="count" type="number" min="1" max="50" value="1">`);
    case "compress": return R("Mode",`<select id="cmode"><option value="strip">Strip metadata only (lossless)</option><option value="q85">Re-render JPEG 85 (lossy, smaller)</option><option value="q60">Re-render JPEG 60 (more lossy)</option><option value="q40">Re-render JPEG 40 (much smaller)</option></select>`)+`<p class="help">YugPDF downloads the smaller of the metadata-strip output and the re-render output. Re-rendering is lossy: text becomes an image and is no longer searchable.</p>`;
    case "add-page-numbers": return R("Format",`<input id="pnfmt" type="text" value="{p} / {t}">`)+R("Position",`<select id="pnpos"><option value="bottom">Bottom right</option><option value="center">Bottom center</option><option value="top">Top right</option></select>`);
    case "watermark": return R("Watermark text",`<input id="wmtext" type="text" value="YugPDF">`);
    case "search-text": return R("Search text",`<input id="q" type="text" placeholder="search word">`);
    case "split": return B+`<p class="help">One ZIP containing one PDF per page. Uncheck the box only if you want separate downloads.</p>`;
    case "pdf-to-jpg": case "pdf-to-png": case "extract-images":
      return B+R("Render scale",`<select id="scale"><option value="1.5">Standard</option><option value="2">High</option><option value="1">Small</option></select>`);
    case "grayscale": case "reader": case "annotate":
      return R("Render scale",`<select id="scale"><option value="1.5">Standard</option><option value="2">High</option><option value="1">Small</option></select>`);
    case "edit-metadata":
      return R("Title",`<input id="metaTitle" type="text">`)+R("Author",`<input id="metaAuthor" type="text">`)+R("Subject",`<input id="metaSubject" type="text">`)+R("Keywords (comma-separated)",`<input id="metaKeywords" type="text">`)+R("Creator",`<input id="metaCreator" type="text">`)+R("Producer",`<input id="metaProducer" type="text">`);
    case "pdf-to-word": case "pdf-to-html":
      return `<p class="help">Text-only export. Layout, images and fonts are not preserved. Scanned/image-only PDFs need OCR; this tool extracts embedded text only.</p>`;
    case "word-to-pdf": case "pptx-to-pdf": case "excel-to-pdf": case "html-to-pdf":
      return `<p class="help">Text-only conversion. Formatting, tables, images and layouts are not preserved. The PDF is built from extracted text (Hindi/Unicode is drawn as an image when needed, so it is not selectable).</p>`;
    case "pdf-to-excel":
      return `<p class="help">Text-only export. Each PDF page becomes one XLSX row (one cell with the page text). Table structure is not reconstructed.</p>`;
    case "pdf-compare":
      return `<p class="help">Choose 2 PDFs. Comparison shows page count, metadata and a text summary (word/char counts). No file is downloaded.</p>`;
    case "pdf-repair":
      return `<p class="help">Best-effort only (load + resave). If the PDF cannot be read, an error is shown — nothing fake is downloaded.</p>`;
    case "form-fill":
      return R("Field values (one per line: FieldName=Value)",`<textarea id="formValues" rows="4" placeholder="name=Hemant&#10;city=Delhi"></textarea>`)+`<p class="help">Use the exact form field names. Text fields take the value as text. Checkboxes: use true/false. Dropdowns: use one of the visible options.</p>`;
    case "form-flatten":
      return `<p class="help">Bakes form values into the page. Fields are no longer editable after flattening.</p>`;
    case "inspect-metadata": case "page-count": case "remove-metadata": case "print-pdf": case "reverse": case "merge": case "insert-from":
      return `<p class="small muted">No options needed.</p>`;
    default: return "";
  }
}
function bindAfterRender(){
  setTheme(getTheme());
  document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault(); nav(b.dataset.nav);}));
  document.querySelectorAll("[data-tool]").forEach(b=>b.addEventListener("click",()=>openTool(b.dataset.tool)));
  const s=$("#search"); if(s){ s.addEventListener("input",()=>{ render.q=s.value; render(); const ns=$("#search"); ns.focus(); ns.setSelectionRange(ns.value.length,ns.value.length); }); }
  if(render.view==="home"){ const hd=$("#heroDrop input[type=file]"); if(hd){ hd.addEventListener("change",()=>{ pendingHeroFiles=[...hd.files]; render(); }); } }
  if(render.view==="tool"){ bindWorkspace(currentTool); }
  if(render.view==="settings"){
    $("#langSel").value=window.YugPDF_I18N.active;
    $("#langSel").addEventListener("change",e=>{ window.YugPDF_I18N.active=e.target.value; render(); });
    $("#setTheme").addEventListener("click",()=>setTheme(getTheme()==="dark"?"light":"dark"));
    $("#cleanup").addEventListener("click",()=>{ revokeUrls(); $("#swStatus").textContent="Cleaned at "+new Date().toLocaleTimeString(); });
    $("#swStatus").textContent=("serviceWorker" in navigator)?"Service worker supported. PWA cache code is included; offline behavior was not verified in a phone browser in this build.":"Service worker not available in this viewer (file://). Open via a static https host to test PWA behavior; offline behavior was not verified in this build."; }
}
function nav(view){ render.view=view; render(); $("#app").scrollTop=0; window.scrollTo(0,0); }
function openTool(id){ currentTool=id; reorderOrder=null; reorderTotal=0; dragIndex=null; pushRecent(id); nav("tool"); }

async function listThumbnails(files){
  const box=$("#thumbs"); if(!box) return;
  box.innerHTML=""; reorderOrder=null; reorderTotal=0; dragIndex=null;
  const pdfFiles=files.filter(f=>f.type.includes("pdf")||f.name.toLowerCase().endsWith(".pdf"));
  if(!pdfFiles.length) return;
  const f=pdfFiles[0]; const buf=await readFile(f);
  try{
    const doc=await getPdfJsDoc(buf);
    reorderTotal=doc.numPages;
    const cap = currentTool==="reorder" ? Math.min(doc.numPages,50) : Math.min(doc.numPages,8);
    function syncReorderOrder(){
      reorderOrder = Array.from(box.querySelectorAll(".thumb[data-idx]")).map(el=>parseInt(el.dataset.idx,10));
      const inp=$("#pages"); if(inp) inp.value=reorderOrder.map(i=>i+1).join(",");
    }
    if(currentTool==="reorder"){
      const note=document.createElement("p"); note.className="muted small";
      note.textContent = doc.numPages>50
        ? "Showing first 50 thumbnails. For pages beyond 50, use the page-order field manually."
        : "Drag thumbnails to reorder. On phone, use the arrow buttons on each thumbnail.";
      box.appendChild(note);
    }
    for(let i=1;i<=cap;i++){
      const page=await doc.getPage(i);
      const vp=page.getViewport({scale:0.55});
      const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height;
      await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
      const div=document.createElement("div"); div.className="thumb"; div.dataset.idx=String(i-1);
      if(currentTool==="reorder"){
        div.draggable=true; div.tabIndex=0;
        div.setAttribute("aria-label", "Page "+i+" — drag to reorder");
      }
      div.innerHTML=`<canvas></canvas><span class="thumb-label">Page ${i}</span>` + (currentTool==="reorder"
        ? `<span class="thumb-controls"><button type="button" data-move="-1" aria-label="Move page ${i} earlier">←</button><button type="button" data-move="1" aria-label="Move page ${i} later">→</button></span>`
        : "");
      const can=div.querySelector("canvas"); can.width=c.width; can.height=c.height; can.getContext("2d").drawImage(c,0,0);
      if(currentTool==="reorder"){
        div.addEventListener("dragstart", e=>{
          dragIndex=parseInt(div.dataset.idx,10); div.classList.add("dragging");
          if(e.dataTransfer){ e.dataTransfer.effectAllowed="move"; try{ e.dataTransfer.setData("text/plain",String(dragIndex)); }catch(err){} }
        });
        div.addEventListener("dragend", ()=>{ div.classList.remove("dragging"); box.querySelectorAll(".thumb.drop-over").forEach(el=>el.classList.remove("drop-over")); });
        div.addEventListener("dragover", e=>{ e.preventDefault(); div.classList.add("drop-over"); });
        div.addEventListener("dragleave", ()=>div.classList.remove("drop-over"));
        div.addEventListener("drop", e=>{
          e.preventDefault();
          let src=dragIndex;
          if(src==null && e.dataTransfer) src=parseInt(e.dataTransfer.getData("text/plain"),10);
          const target=parseInt(div.dataset.idx,10);
          if(src==null || isNaN(src) || src===target) return;
          const srcEl=box.querySelector('.thumb[data-idx="'+src+'"]'); if(!srcEl) return;
          const rect=div.getBoundingClientRect();
          const after=(e.clientX-rect.left) > rect.width/2;
          box.insertBefore(srcEl, after ? div.nextSibling : div);
          dragIndex=null; syncReorderOrder();
        });
        div.querySelectorAll("[data-move]").forEach(btn=>btn.addEventListener("click", e=>{
          e.preventDefault();
          const d=parseInt(btn.dataset.move,10);
          const sib=d<0 ? div.previousElementSibling : div.nextElementSibling;
          if(sib && sib.classList && sib.classList.contains("thumb")){
            box.insertBefore(div, d<0 ? sib : sib.nextSibling);
            syncReorderOrder();
          }
        }));
      }
      box.appendChild(div);
    }
    if(currentTool==="reorder" && doc.numPages<=cap) syncReorderOrder();
  }catch(e){
    box.innerHTML=`<p class="muted small">Thumbnails unavailable: ${esc(e.message||e)}. You can still run the tool.</p>`;
  }
}
async function renderReader(buf){
  const box=$("#readerBox"); if(!box) return;
  box.innerHTML=`<div class="panel"><strong>Reader</strong> <span id="rInfo" class="muted small"></span>
    <div class="pager"><button id="rPrev" class="btn secondary">◀</button><input id="rPage" type="number" min="1" style="width:80px"> <span id="rTot"></span><button id="rNext" class="btn secondary">▶</button></div>
    <canvas id="rCanvas" class="page" style="width:100%;background:#fff"></canvas></div>`;
  const doc=await getPdfJsDoc(buf);
  let cur=1; const scale=parseFloat(($("#scale")||{}).value||"1.5");
  $("#rTot").textContent="/ "+doc.numPages; $("#rPage").max=doc.numPages;
  async function draw(){
    const page=await doc.getPage(cur);
    const vp=page.getViewport({scale});
    const c=$("#rCanvas"); c.width=vp.width; c.height=vp.height;
    $("#rPage").value=cur; $("#rInfo").textContent=cur+" / "+doc.numPages;
    await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
  }
  $("#rPrev").onclick=()=>{ if(cur>1){cur--; draw();} };
  $("#rNext").onclick=()=>{ if(cur<doc.numPages){cur++; draw();} };
  $("#rPage").onchange=e=>{ const n=parseInt(e.target.value,10); if(n>=1&&n<=doc.numPages){cur=n; draw();} };
  await draw();
}

async function renderAnnotate(buf){
  const box=$("#annotateBox"); if(!box) return;
  const doc=await getPdfJsDoc(buf);
  box.innerHTML=`<div class="panel"><h3>Edit PDF (Overlay)</h3>
    <p class="small muted">Add text / image / draw / highlight / shapes / signature on the PDF. This is NOT DOCX roundtrip and does not permanently erase content.</p>
    <div class="row">
      <label style="flex:1">Page <select id="annPage">${Array.from({length:doc.numPages},(_,i)=>`<option value="${i}">${i+1}</option>`).join("")}</select></label>
      <label style="flex:1">Tool <select id="annTool"><option value="text">Text</option><option value="image">Image</option><option value="draw">Draw</option><option value="highlight">Highlight</option><option value="line">Line</option><option value="rect">Rect</option></select></label>
      <label>Color <input id="annColor" type="color" value="#c62828"></label>
      <label>Size <input id="annSize" type="number" value="18" min="6" max="120" style="width:80px"></label>
    </div>
    <input id="annText" type="text" placeholder="Text to place (for Text tool)" style="margin:.4rem 0">
    <input id="annImg" type="file" accept="image/png,image/jpeg" aria-label="Image for overlay">
    <p class="small">Click/drag on the preview to place. Operations are listed below; then press Process to apply and download.</p>
    <canvas id="annCanvas" class="page" style="width:100%;background:#fff;touch-action:none"></canvas>
    <div id="annOps" class="small"></div>
    <div><canvas id="sigPad" width="320" height="120" style="border:1px solid var(--line);border-radius:10px;width:100%"></canvas>
    <button id="sigAdd" class="btn secondary">Add signature at page center</button> <button id="sigClear" class="btn secondary">Clear signature</button></div>
  </div>`;
  let pageIdx=0; const scale=parseFloat(($("#scale")||{}).value||"1.5");
  const ops=[];
  const canvas=$("#annCanvas"); const ctx=canvas.getContext("2d");
  let pdfW=0,pdfH=0, canvasScale=1;
  async function drawPreview(){
    const page=await doc.getPage(pageIdx+1);
    const vp=page.getViewport({scale});
    canvas.width=vp.width; canvas.height=vp.height;
    canvasScale=vp.width/ (page.view? (page.view[2]-page.view[0]) : vp.width/scale);
    pdfW=page.view? page.view[2]-page.view[0] : vp.width/scale;
    pdfH=page.view? page.view[3]-page.view[1] : vp.height/scale;
    await page.render({canvasContext:ctx,viewport:vp}).promise;
    drawOps();
  }
  function drawOps(){
    // base already rendered; overlay markers simplified
    $("#annOps").innerHTML=ops.length? ops.map((o,i)=>`<div class="filerow"><span>#${i+1} ${esc(o.kind)} on page ${o.page+1}</span><button data-op="${i}" class="btn secondary">Remove</button></div>`).join("") : "<span class='muted'>No operations yet.</span>";
    box.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>{ ops.splice(parseInt(b.dataset.op,10),1); drawOps(); });
  }
  function toPdf(x,y){ return {x: x/ canvas.width * pdfW, y: pdfH - y/ canvas.height * pdfH}; }
  let drawing=null;
  canvas.addEventListener("pointerdown",e=>{
    const r=canvas.getBoundingClientRect(); const x=(e.clientX-r.left)*canvas.width/r.width; const y=(e.clientY-r.top)*canvas.height/r.height;
    const tool=$("#annTool").value; const p=toPdf(x,y);
    if(tool==="text"){
      const txt=($("#annText").value||"Text").trim(); if(!txt) return;
      const col=hexToRgb($("#annColor").value);
      ops.push({kind:"text", page:pageIdx, x:Math.round(p.x), y:Math.round(p.y), text:txt, size:parseInt($("#annSize").value||"18",10), colour:col});
      drawPreview();
    } else if(tool==="image"){
      const f=$("#annImg").files[0]; if(!f){ alert("Choose an image first."); return; }
      f.arrayBuffer().then(async b=>{ const bytes=new Uint8Array(b); ops.push({kind:"image", page:pageIdx, x:p.x, y:p.y, bytes, mime:f.type, w:120,h:120}); drawPreview(); });
    } else {
      drawing={tool, startX:x,startY:y, curX:x,curY:y};
    }
  });
  canvas.addEventListener("pointermove",e=>{
    if(!drawing) return;
    const r=canvas.getBoundingClientRect(); drawing.curX=(e.clientX-r.left)*canvas.width/r.width; drawing.curY=(e.clientY-r.top)*canvas.height/r.height;
    // light preview: redraw handled by next drawPreview on release (avoid clearing pdf)
  });
  canvas.addEventListener("pointerup",async ()=>{
    if(!drawing) return;
    const {tool,startX,startY,curX,curY}=drawing; drawing=null;
    const x1=Math.min(startX,curX),y1=Math.min(startY,curY),wpx=Math.abs(curX-startX),hpx=Math.abs(curY-startY);
    if(wpx<3||hpx<3) return;
    const c=document.createElement("canvas"); c.width=wpx; c.height=hpx;
    const cc=c.getContext("2d"); cc.clearRect(0,0,wpx,hpx);
    if(tool==="highlight"){ cc.fillStyle=hexToRgba($("#annColor").value,0.35); cc.fillRect(0,0,wpx,hpx); }
    else if(tool==="line"){ cc.strokeStyle=$("#annColor").value; cc.lineWidth=3; cc.beginPath(); cc.moveTo(0,0); cc.lineTo(wpx,hpx); cc.stroke(); }
    else if(tool==="rect"){ cc.strokeStyle=$("#annColor").value; cc.lineWidth=2; cc.strokeRect(1,1,wpx-2,hpx-2); }
    else { // draw: simple free curve — store as filled rect fallback marker + note
      cc.strokeStyle=$("#annColor").value; cc.lineWidth=3; cc.beginPath(); cc.moveTo(0,hpx/2); cc.bezierCurveTo(wpx*0.3,0,wpx*0.7,hpx,wpx,hpx/2); cc.stroke();
    }
    const blob=await new Promise(res=>c.toBlob(res,"image/png"));
    const bytes=new Uint8Array(await blob.arrayBuffer());
    const pdfX=x1/canvas.width*pdfW; const pdfY=hpx/canvas.height*pdfH;
    ops.push({kind:tool, page:pageIdx, x:pdfX, y:pdfY, bytes, mime:"image/png", w:wpx/canvas.width*pdfW, h:pdfY});
    drawPreview();
  });
  $("#annPage").addEventListener("change",e=>{ pageIdx=parseInt(e.target.value,10); drawPreview(); });
  // signature
  const sig=$("#sigPad"); const sctx=sig.getContext("2d"); sctx.lineWidth=3; let sigDown=false;
  sig.addEventListener("pointerdown",e=>{ sigDown=true; const r=sig.getBoundingClientRect(); sctx.beginPath(); sctx.moveTo((e.clientX-r.left)*sig.width/r.width,(e.clientY-r.top)*sig.height/r.height); });
  sig.addEventListener("pointermove",e=>{ if(!sigDown) return; const r=sig.getBoundingClientRect(); sctx.lineTo((e.clientX-r.left)*sig.width/r.width,(e.clientY-r.top)*sig.height/r.height); sctx.stroke(); });
  sig.addEventListener("pointerup",()=>{ sigDown=false; });
  $("#sigClear").onclick=()=>sctx.clearRect(0,0,sig.width,sig.height);
  $("#sigAdd").onclick=async ()=>{
    const blob=await new Promise(res=>sig.toBlob(res,"image/png"));
    const bytes=new Uint8Array(await blob.arrayBuffer());
    ops.push({kind:"signature", page:pageIdx, x:pdfW/2-100, y:80, bytes, mime:"image/png", w:200,h:75});
    drawPreview();
  };
  window.__annOps=ops;
  await drawPreview();
}
function hexToRgb(h){ h=h.replace("#",""); return [parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255]; }
function hexToRgba(h,a){ h=h.replace("#",""); return `rgba(${parseInt(h.slice(0,2),16)},${parseInt(h.slice(2,4),16)},${parseInt(h.slice(4,6),16)},${a})`; }

function bindWorkspace(id){
  revokeUrls();
  let files=[];
  const inp=document.querySelector("#ws input[type=file]");
  const fl=$("#filelist");
  async function setFiles(list){ files=[...list]; reorderOrder=null; reorderTotal=0; dragIndex=null; fl.innerHTML=files.map(f=>`<div class="filerow"><strong>${esc(f.name)}</strong><span class="muted small">${fmtBytes(f.size)}</span></div>`).join(""); if(files.length && !toolNeedsText(id) && !toolNeedsImages(id)) await listThumbnails(files); if(id==="reader"&&files[0]){ await renderReader(await readFile(files[0])); } if(id==="annotate"&&files[0]){ $("#annotateBox").innerHTML=""; await renderAnnotate(await readFile(files[0])); } }
  if(pendingHeroFiles.length){ setFiles(pendingHeroFiles); pendingHeroFiles=[]; }
  if(inp) inp.addEventListener("change",()=>setFiles(inp.files));
  const drop=$("#drop");
  if(drop){ ["dragenter","dragover"].forEach(ev=>drop.addEventListener(ev,e=>{e.preventDefault(); drop.classList.add("drag");}));
    drop.addEventListener("dragleave",()=>drop.classList.remove("drag"));
    drop.addEventListener("drop",e=>{e.preventDefault(); drop.classList.remove("drag"); if(e.dataTransfer.files.length) setFiles(e.dataTransfer.files);}); }
  $("#cancelBtn").onclick=()=>{ cancelFlag=true; };
  $("#runBtn").onclick=()=>runTool(id, files);
}

function progress(p){ const el=$("#prog"); if(el) el.style.width=Math.min(100,Math.round(p))+"%"; }
function msg(html, kind){ const m=$("#msg"); if(m) m.innerHTML=`<div class="msg ${kind||""}">${html}</div>`; }
function showResult(html){ $("#out").innerHTML=html; }
function downloadLink(blob,name){ const url=saveBlob(blob,name); activeUrls.push(url); return url; }
function extOf(name){ const i=String(name).lastIndexOf("."); return i>=0? name.slice(i) : ".pdf"; }
function wantZip(){ const el=$("#batchZip"); return el ? el.checked : true; }
async function getPagesText(buf, onProgress){
  const doc=await getPdfJsDoc(buf); const pages=[];
  for(let i=1;i<=doc.numPages;i++){
    if(cancelFlag) throw new Error("cancelled");
    const page=await doc.getPage(i); const tc=await page.getTextContent();
    pages.push(tc.items.map(x=>x.str).join(" "));
    if(onProgress) onProgress(i/doc.numPages*100);
  }
  return pages;
}

let devFontCache=null;
let devFaceReady=null;
async function ensureDevFace(){
  if(devFaceReady) return devFaceReady;
  devFaceReady=(async()=>{
    const bytes=await fetchDevFont();
    const face=new FontFace("YugDev", bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    await face.load(); document.fonts.add(face);
  })();
  return devFaceReady;
}
const CANVAS_FONT=(px)=>px+'px YugDev, "Noto Sans", "Segoe UI", Roboto, Arial, sans-serif';
async function renderTextPng(text,px,rgb){
  await ensureDevFace();
  const c=document.createElement("canvas"); let ctx=c.getContext("2d"); ctx.font=CANVAS_FONT(px);
  const w=Math.ceil(ctx.measureText(text).width)+Math.ceil(px*0.4), h=Math.ceil(px*1.6);
  c.width=w; c.height=h; ctx=c.getContext("2d"); ctx.font=CANVAS_FONT(px); ctx.fillStyle="rgb("+rgb.join(",")+")"; ctx.textBaseline="alphabetic";
  ctx.fillText(text,Math.ceil(px*0.2),Math.ceil(px*1.15));
  const b=await new Promise(r=>c.toBlob(r,"image/png"));
  return {bytes:new Uint8Array(await b.arrayBuffer()),w,h};
}
async function textToPdfAuto(text){
  try{ return {bytes:await E.textToPdf(text,{}), raster:false}; }
  catch(e){
    if(!/WinAnsi|cannot encode/i.test(String(e&&e.message))) throw e;
  }
  await ensureDevFace();
  const S=3, PW=595, PH=842, M=42, LH=18, FS=12;
  const mk=()=>{ const c=document.createElement("canvas"); c.width=PW*S; c.height=PH*S; const x=c.getContext("2d"); x.fillStyle="#fff"; x.fillRect(0,0,c.width,c.height); x.fillStyle="#000"; x.font=CANVAS_FONT(FS*S); x.textBaseline="alphabetic"; return c; };
  const meas=mk().getContext("2d"); meas.font=CANVAS_FONT(FS*S);
  const maxW=(PW-2*M)*S; const lines=[];
  String(text).split(/\r?\n/).forEach(para=>{
    const words=para.split(/\s+/).filter(Boolean);
    if(!words.length){ lines.push(""); return; }
    let line="";
    for(const w of words){ const t=line?line+" "+w:w; if(meas.measureText(t).width>maxW && line){ lines.push(line); line=w; } else line=t; }
    if(line) lines.push(line);
  });
  const pages=[]; let c=mk(), x=c.getContext("2d"), y=M+FS;
  const flush=async()=>{ const b=await new Promise(r=>c.toBlob(r,"image/png")); pages.push(new Uint8Array(await b.arrayBuffer())); };
  for(const l of lines){
    if(y>PH-M){ await flush(); c=mk(); x=c.getContext("2d"); y=M+FS; }
    if(l) x.fillText(l,M*S,y*S);
    y+=LH;
  }
  await flush();
  return {bytes:await E.imagePagesToPdf(pages,PW,PH), raster:true};
}
async function fetchDevFont(){
  if(devFontCache) return devFontCache;
  try{
    const r=await fetch("assets/fonts/NotoSansDevanagari-Regular.ttf");
    if(!r.ok) throw new Error("HTTP "+r.status);
    devFontCache=new Uint8Array(await r.arrayBuffer());
    return devFontCache;
  }catch(e){
    throw new Error("Hindi font could not be loaded ("+(e.message||e)+"). Open YugPDF from the hosted (https) version for Hindi support; file:// blocks font loading. English tools still work.");
  }
}
async function runTool(id, files){
  cancelFlag=false; $("#runBtn").disabled=true; $("#cancelBtn").disabled=false; progress(0); msg(""); showResult("");
  try{ await runToolImpl(id, files); msg(esc(t("success")),"ok"); }
  catch(e){ if(cancelFlag||/cancel/i.test(String(e))) msg("Cancelled.","warn"); else msg(`${esc(t("error"))}: ${esc(e.message||e)}`,"err"); }
  finally{ $("#runBtn").disabled=false; $("#cancelBtn").disabled=true; }
}
async function ensurePdf(files, need){
  if(!files.length) throw new Error("Choose file(s) first.");
  if(need>1&&files.length<need) throw new Error("Need at least "+need+" files.");
}
async function runToolImpl(id, files){
  const pdfFiles=files.filter(f=>f.type.includes("pdf")||f.name.toLowerCase().endsWith(".pdf"));
  const imgFiles=files.filter(f=>f.type.startsWith("image/"));
  const txtFiles=files.filter(f=>f.type.startsWith("text/")||f.name.endsWith(".txt"));
  const needPdf=(arr)=>{ if(arr.length!==1) throw new Error(arr.length?"Expected exactly 1 PDF.":"Choose a PDF first."); };
  const needManyPdf=()=>{ if(pdfFiles.length<1) throw new Error("Choose PDF file(s) first."); };
  const readPdf=async (f)=>{ if(f.size>60*1024*1024) msg("Large file ("+fmtBytes(f.size)+"). Processing happens on your device and may be slow or run out of memory on a phone. Keep this tab open.","warn"); return readFile(f); };

  switch(id){
    case "merge": case "insert-from": {
      needManyPdf(); progress(20);
      const arrs=[]; for(const f of pdfFiles){ arrs.push(await readPdf(f)); if(cancelFlag) throw new Error("cancelled"); }
      const out=await E.mergePdfs(arrs); progress(80);
      const name="merged.pdf"; downloadLink(new Blob([out],{type:"application/pdf"}),name);
      showResult(`<p>Merged ${pdfFiles.length} PDF(s) → <strong>${name}</strong> (${fmtBytes(out.length)}). Download started.</p>`); progress(100); break;
    }
    case "split": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const parts=await E.splitPdfs(buf);
      const files=parts.map((p,i)=>({name:`page-${i+1}.pdf`, data:p}));
      if(wantZip()){
        const zip=E.zipStore(files); downloadLink(new Blob([zip],{type:"application/zip"}),"split-pages.zip");
        showResult(`<p>Downloaded one ZIP with ${parts.length} single-page PDFs. The ZIP is stored (not compressed) to stay dependency-free; the PDFs inside are unchanged.</p>`);
      } else {
        files.forEach((f,i)=>{ progress(i/files.length*100); downloadLink(new Blob([f.data],{type:"application/pdf"}),f.name); });
        showResult(`<p>Downloaded ${parts.length} single-page PDFs separately.</p>`);
      }
      progress(100); break;
    }
    case "extract": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const tmp=await E.loadPdf(buf); const idx=E.parsePageRange($("#pages").value, tmp.getPageCount());
      const out=await E.extractPages(buf,idx); downloadLink(new Blob([out],{type:"application/pdf"}),"extracted.pdf");
      showResult(`<p>Extracted ${idx.length} page(s).</p>`); progress(100); break;
    }
    case "delete-pages": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const tmp=await E.loadPdf(buf); const idx=E.parsePageRange($("#pages").value, tmp.getPageCount());
      const out=await E.deletePages(buf,idx); downloadLink(new Blob([out],{type:"application/pdf"}),"trimmed.pdf");
      showResult(`<p>Deleted ${idx.length} page(s).</p>`); progress(100); break;
    }
    case "rotate": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const tmp=await E.loadPdf(buf); const idx=E.parsePageRange($("#pages").value, tmp.getPageCount());
      const out=await E.rotatePages(buf,idx,parseInt($("#angle").value,10)); downloadLink(new Blob([out],{type:"application/pdf"}),"rotated.pdf");
      showResult(`<p>Rotated ${idx.length} page(s).</p>`); progress(100); break;
    }
    case "reorder": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const tmp=await E.loadPdf(buf);
      const spec=($("#pages").value||"").trim();
      let order;
      if(spec) order=E.parsePageRange(spec, tmp.getPageCount());
      else if(reorderOrder && reorderOrder.length===tmp.getPageCount()) order=reorderOrder.slice();
      else order=tmp.getPageIndices();
      const out=await E.reorderPages(buf,order); downloadLink(new Blob([out],{type:"application/pdf"}),"reordered.pdf");
      showResult(`<p>Reordered ${order.length} page(s) using the visible thumbnail order.</p>`); progress(100); break;
    }
    case "duplicate": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const tmp=await E.loadPdf(buf); const idx=E.parsePageRange($("#pages").value, tmp.getPageCount());
      const out=await E.duplicatePages(buf,idx,Math.min(10,Math.max(1,parseInt($("#times").value,10)||1))); downloadLink(new Blob([out],{type:"application/pdf"}),"duplicated.pdf");
      showResult(`<p>Duplicated selected page(s).</p>`); progress(100); break;
    }
    case "insert-blank": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const out=await E.insertBlank(buf, Math.max(0,parseInt($("#at").value,10)-1), Math.min(50,Math.max(1,parseInt($("#count").value,10)||1)),595,842);
      downloadLink(new Blob([out],{type:"application/pdf"}),"insert-blank.pdf");
      showResult(`<p>Inserted blank page(s).</p>`); progress(100); break;
    }
    case "reverse": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const out=await E.reversePages(buf);
      downloadLink(new Blob([out],{type:"application/pdf"}),"reversed.pdf"); progress(100); break;
    }
    case "page-count": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const meta=await E.metadataOf(buf);
      showResult(`<dl class="kv"><dt>File</dt><dd>${esc(pdfFiles[0].name)}</dd><dt>Size</dt><dd>${fmtBytes(pdfFiles[0].size)} (read ${fmtBytes(buf.length)})</dd><dt>Pages</dt><dd>${meta.pages}</dd><dt>Title</dt><dd>${esc(meta.title||"—")}</dd><dt>Author</dt><dd>${esc(meta.author||"—")}</dd><dt>Creator</dt><dd>${esc(meta.creator||"—")}</dd><dt>Producer</dt><dd>${esc(meta.producer||"—")}</dd></dl>`); progress(100); break;
    }
    case "inspect-metadata": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const meta=await E.metadataOf(buf);
      showResult(`<dl class="kv">${Object.entries(meta).map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v||"—")}</dd>`).join("")}</dl>`); progress(100); break;
    }
    case "remove-metadata": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const out=await E.stripMetadata(buf);
      downloadLink(new Blob([out],{type:"application/pdf"}),"no-metadata.pdf"); showResult(`<p>Metadata stripped. ${fmtBytes(buf.length)} → ${fmtBytes(out.length)}</p>`); progress(100); break;
    }
    case "edit-metadata": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const val=id=>{ const el=$("#"+id); return el ? el.value.trim() : ""; };
      const meta={title:val("metaTitle"),author:val("metaAuthor"),subject:val("metaSubject"),keywords:val("metaKeywords"),creator:val("metaCreator"),producer:val("metaProducer")};
      const out=await E.setMetadata(buf,meta);
      downloadLink(new Blob([out],{type:"application/pdf"}),"metadata.pdf");
      const shown=Object.entries(meta).filter(([,v])=>v).map(([k,v])=>`${k}: ${v}`).join("; ")||"no fields changed";
      showResult(`<p>Metadata updated (${esc(shown)}). ${fmtBytes(buf.length)} → ${fmtBytes(out.length)}</p>`); progress(100); break;
    }
    case "reader": {
      needPdf(pdfFiles); showResult(`<p>Use the Reader preview above. Press Print to print.</p>`); progress(100); break;
    }
    case "print-pdf": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const blob=new Blob([buf],{type:"application/pdf"});
      const url=URL.createObjectURL(blob); window.open(url,"_blank"); activeUrls.push(url);
      showResult(`<p>Opened in new tab for printing.</p>`); progress(100); break;
    }
    case "pdf-to-jpg": case "pdf-to-png": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const doc=await getPdfJsDoc(buf); const scale=parseFloat($("#scale").value);
      const kind=id==="pdf-to-jpg"?"jpeg":"png"; let n=0; const zipFiles=[];
      const zipMode=wantZip();
      for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled");
        progress(i/doc.numPages*100);
        const page=await doc.getPage(i); const vp=page.getViewport({scale});
        const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height;
        await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
        const blob=await new Promise(r=>c.toBlob(r,kind==="jpeg"?"image/jpeg":"image/png",0.9));
        const name=`page-${i}.${kind==="jpeg"?"jpg":"png"}`;
        if(zipMode) zipFiles.push({name, data:new Uint8Array(await blob.arrayBuffer())});
        else downloadLink(blob,name);
        n++;
      }
      if(zipMode && zipFiles.length){
        const zip=E.zipStore(zipFiles); downloadLink(new Blob([zip],{type:"application/zip"}),"pages.zip");
        showResult(`<p>Downloaded one ZIP containing ${n} page image(s). The ZIP is stored (not compressed) to avoid multiple-download blocks.</p>`);
      } else {
        showResult(`<p>Downloaded ${n} page image(s). If your browser blocks multiple downloads, allow popups.</p>`);
      }
      progress(100); break;
    }
    case "jpg-to-pdf": case "png-to-pdf": case "images-to-pdf": {
      if(!imgFiles.length) throw new Error("Choose image file(s) first.");
      const arrs=[], mimes=[];
      for(const f of imgFiles){ arrs.push(await readFile(f)); mimes.push(f.type); }
      const out=await E.imagesToPdf(arrs,mimes); downloadLink(new Blob([out],{type:"application/pdf"}),"images.pdf");
      showResult(`<p>Created PDF with ${arrs.length} image(s), each on its own page.</p>`); progress(100); break;
    }
    case "pdf-to-text": {
      needPdf(pdfFiles); let full="";
      for(const f of pdfFiles){ const buf=await readFile(f); const doc=await getPdfJsDoc(buf);
        for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled"); progress(i/doc.numPages*100);
          const page=await doc.getPage(i); const tc=await page.getTextContent(); full+=tc.items.map(s=>s.str).join(" ")+"\n";
        }
      }
      downloadLink(new Blob([full],{type:"text/plain;charset=utf-8"}),"extracted.txt");
      showResult(`<p class="muted">Extracted ${full.length} characters (layout not preserved). Download started.</p>`); progress(100); break;
    }
    case "pdf-to-word": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const pages=await getPagesText(buf, p=>progress(p));
      const out=E.textToDocx(pages);
      downloadLink(new Blob([out],{type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"}),"pdf-text.docx");
      showResult(`<p>DOCX created from extracted text only (${pages.length} page(s), ${fmtBytes(out.length)}). Layout, images and fonts are NOT preserved. This is not a faithful Word conversion or DOCX editor.</p>`); progress(100); break;
    }
    case "pdf-to-html": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const pages=await getPagesText(buf, p=>progress(p));
      const html=E.buildHtmlFromPages(pages);
      downloadLink(new Blob([html],{type:"text/html;charset=utf-8"}),"pdf-text.html");
      showResult(`<p>HTML created from extracted text only (${pages.length} page(s), ${fmtBytes(html.length)}). Layout and images are NOT preserved.</p>`); progress(100); break;
    }
    case "text-to-pdf": {
      let text="";
      if(txtFiles.length){ text=await txtFiles[0].text(); }
      else text=prompt("Paste text for PDF:","")||"";
      if(!text.trim()) throw new Error("No text provided.");
      const _r=await textToPdfAuto(text); const out=_r.bytes;
      if(_r.raster) msg("Hindi/Unicode text was drawn as an image so letters and matras join correctly. The text in this PDF is not selectable or searchable.","warn");
      downloadLink(new Blob([out],{type:"application/pdf"}),"text.pdf");
      showResult(`<p>Text → PDF (${fmtBytes(out.length)}). ${_r.raster?"Unicode text rendered as image (not selectable). ":""}</p>`); progress(100); break;
    }
    case "compress": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const mode=$("#cmode").value;
      const stripped=await E.stripMetadata(buf);
      let out=stripped; let chosen="metadata strip (lossless)";
      if(mode!=="strip"){
        const q=parseInt(mode.replace("q",""),10)/100;
        const doc=await getPdfJsDoc(buf); const imgs=[], mimes=[];
        for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled"); progress(i/doc.numPages*70);
          const page=await doc.getPage(i); const vp=page.getViewport({scale:1.5});
          const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height;
          await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
          const b=await new Promise(r=>c.toBlob(r,"image/jpeg",q)); imgs.push(new Uint8Array(await b.arrayBuffer())); mimes.push("image/jpeg");
        }
        const lossy=await E.imagesToPdf(imgs,mimes);
        if(lossy.length<out.length){ out=lossy; chosen="lossy re-render (text becomes image, not searchable)"; }
        else chosen="metadata strip — the lossy re-render was larger, so it was discarded";
      }
      downloadLink(new Blob([out],{type:"application/pdf"}),"compressed.pdf");
      const saved=buf.length-out.length;
      const pct=buf.length? Math.max(0,Math.round(saved/buf.length*100)):0;
      const sizeNote=saved>=0?`Saved ${fmtBytes(saved)} (${pct}%)`:`New file is larger than the original; downloaded the smaller available output.`;
      showResult(`<p>Original ${fmtBytes(buf.length)} → New ${fmtBytes(out.length)}. Chosen: ${esc(chosen)}. ${esc(sizeNote)}</p>`); progress(100); break;
    }
    case "grayscale": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const doc=await getPdfJsDoc(buf); const scale=parseFloat($("#scale").value);
      const imgs=[],mimes=[];
      for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled"); progress(i/doc.numPages*80);
        const page=await doc.getPage(i); const vp=page.getViewport({scale});
        const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height; const ctx=c.getContext("2d");
        await page.render({canvasContext:ctx,viewport:vp}).promise;
        ctx.filter="grayscale(100%)"; ctx.drawImage(c,0,0);
        const b=await new Promise(r=>c.toBlob(r,"image/jpeg",0.85)); imgs.push(new Uint8Array(await b.arrayBuffer())); mimes.push("image/jpeg");
      }
      const out=await E.imagesToPdf(imgs,mimes); downloadLink(new Blob([out],{type:"application/pdf"}),"grayscale.pdf"); progress(100); break;
    }
    case "add-page-numbers": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]); const pos=$("#pnpos").value;
      const out=await E.addTextPageNumbers(buf,{format:$("#pnfmt").value||"{p} / {t}", pos:pos==="center"?"center":"right", atBottom:pos!=="top", size:10, margin:28});
      downloadLink(new Blob([out],{type:"application/pdf"}),"page-numbers.pdf"); progress(100); break;
    }
    case "watermark": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const wmt=$("#wmtext").value||"YugPDF";
      const wopts={size:48,opacity:0.18,angle:30};
      let out;
      try{ out=await E.addWatermark(buf, wmt, wopts); }
      catch(e){
        if(!/WinAnsi|cannot encode/i.test(String(e&&e.message))) throw e;
        const img=await renderTextPng(wmt,48*3,[190,26,26]);
        out=await E.addImageWatermark(buf,img.bytes,img.w/3,img.h/3,{opacity:0.18,angle:30});
        msg("Unicode watermark was drawn as an image (not selectable text).","warn");
      } downloadLink(new Blob([out],{type:"application/pdf"}),"watermark.pdf"); progress(100); break;
    }
    case "extract-images": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const embedded=await E.extractEmbeddedImages(buf);
      const doc=await getPdfJsDoc(buf); const scale=parseFloat($("#scale").value);
      const zipFiles=[]; const zipMode=wantZip();
      for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled"); progress(i/doc.numPages*100);
        const page=await doc.getPage(i); const vp=page.getViewport({scale});
        const c=document.createElement("canvas"); c.width=vp.width; c.height=vp.height;
        await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
        const b=await new Promise(r=>c.toBlob(r,"image/png"));
        if(zipMode) zipFiles.push({name:`page-${i}.png`, data:new Uint8Array(await b.arrayBuffer())});
        else downloadLink(b,`page-${i}.png`);
      }
      if(zipMode && zipFiles.length){
        const zip=E.zipStore(zipFiles); downloadLink(new Blob([zip],{type:"application/zip"}),"page-images.zip");
        showResult(`<p>Embedded image objects found (best-effort count): ${embedded.length}. Downloaded one ZIP with ${doc.numPages} page image(s) — these are page renders, not raw embedded files.</p>`);
      } else {
        showResult(`<p>Embedded image objects found (best-effort count): ${embedded.length}. Downloaded ${doc.numPages} page image(s) as fallback — these are page renders, not raw embedded files.</p>`);
      }
      progress(100); break;
    }
    case "search-text": {
      needPdf(pdfFiles); const q=($("#q").value||"").trim().toLowerCase(); if(!q) throw new Error("Enter search text.");
      const buf=await readPdf(pdfFiles[0]); const doc=await getPdfJsDoc(buf); const hits=[];
      for(let i=1;i<=doc.numPages;i++){ if(cancelFlag) throw new Error("cancelled"); progress(i/doc.numPages*100);
        const page=await doc.getPage(i); const tc=await page.getTextContent(); const s=tc.items.map(x=>x.str).join(" ").toLowerCase();
        if(s.includes(q)) hits.push(i);
      }
      showResult(`<p>Found "${esc(q)}" on page(s): ${hits.length?hits.join(", "):"none"}</p>`); progress(100); break;
    }
    case "annotate": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const ops=(window.__annOps||[]).slice();
      if(!ops.length) throw new Error("Add at least one operation on the preview first.");
      // text ops via drawText, image ops via drawImage
      const doc=await E.loadPdf(buf);
      const {rgb,degrees}=PDFLib;
      for(const op of ops){
        const page=doc.getPage(op.page);
        if(op.kind==="text"){
          const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);
          page.drawText(op.text,{x:op.x,y:op.y,size:op.size||14,font,color:rgb(op.colour[0],op.colour[1],op.colour[2]),opacity:1});
        } else {
          const img= op.mime==="image/png"? await doc.embedPng(op.bytes): await doc.embedJpg(op.bytes);
          page.drawImage(img,{x:op.x,y:op.y,width:op.w,height:op.h});
        }
      }
      const out=await doc.save({useObjectStreams:true});
      downloadLink(new Blob([out],{type:"application/pdf"}),"edited.pdf");
      showResult(`<p>Applied ${ops.length} overlay operation(s). Original unchanged.</p>`); progress(100); break;
    }
    case "word-to-pdf": {
      const docxFiles=files.filter(f=>f.name.toLowerCase().endsWith(".docx"));
      const src=(docxFiles.length?docxFiles:files)[0];
      if(!src) throw new Error("Choose a .docx file first.");
      const buf=await readFile(src); progress(30);
      const paras=E.docxToParagraphs(buf);
      const text=paras.join("\n");
      const _r=await textToPdfAuto(text); const out=_r.bytes; const fb=_r.raster;
      downloadLink(new Blob([out],{type:"application/pdf"}),"docx-text.pdf");
      showResult(`<p>DOCX → PDF (text-only, ${paras.length} paragraph(s), ${fmtBytes(out.length)}). Formatting, tables and images are NOT preserved.${fb?" Hindi embedded.":""}</p>`); progress(100); break;
    }
    case "pptx-to-pdf": {
      const pptxFiles=files.filter(f=>f.name.toLowerCase().endsWith(".pptx"));
      const src=(pptxFiles.length?pptxFiles:files)[0];
      if(!src) throw new Error("Choose a .pptx file first.");
      const buf=await readFile(src); progress(30);
      const slides=E.pptxToSlidesText(buf);
      const text=slides.map((t,i)=>"Slide "+(i+1)+"\n"+t).join("\n\n");
      const _r=await textToPdfAuto(text); const out=_r.bytes; const fb=_r.raster;
      downloadLink(new Blob([out],{type:"application/pdf"}),"pptx-text.pdf");
      showResult(`<p>PPTX → PDF (text-only, ${slides.length} slide(s), ${fmtBytes(out.length)}). Slide design, images and layout are NOT preserved.</p>`); progress(100); break;
    }
    case "excel-to-pdf": {
      const xFiles=files.filter(f=>f.name.toLowerCase().endsWith(".xlsx"));
      const src=(xFiles.length?xFiles:files)[0];
      if(!src) throw new Error("Choose a .xlsx file first.");
      const buf=await readFile(src); progress(30);
      const rows=E.xlsxToRows(buf);
      const text=rows.map(r=>r.join(" | ")).join("\n");
      const _r=await textToPdfAuto(text); const out=_r.bytes; const fb=_r.raster;
      downloadLink(new Blob([out],{type:"application/pdf"}),"xlsx-text.pdf");
      showResult(`<p>XLSX → PDF (table-text limited, ${rows.length} row(s), ${fmtBytes(out.length)}). Grid lines, column widths and number formats are NOT preserved.${fb?" Hindi embedded.":""}</p>`); progress(100); break;
    }
    case "pdf-to-excel": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const pages=await getPagesText(buf, p=>progress(p));
      const rows=pages.map(p=>[p]);
      const out=E.rowsToXlsx(rows);
      downloadLink(new Blob([out],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),"pdf-text.xlsx");
      showResult(`<p>PDF → XLSX (text-only, ${rows.length} row(s): one row per page, ${fmtBytes(out.length)}). Table/cell layout is NOT reconstructed.</p>`); progress(100); break;
    }
    case "html-to-pdf": {
      const htmlFiles=files.filter(f=>/\.html?$/i.test(f.name)||f.type==="text/html");
      const src=(htmlFiles.length?htmlFiles:files)[0];
      if(!src) throw new Error("Choose an .html file first.");
      const html=await src.text(); progress(30);
      const text=E.htmlToText(html);
      const _r=await textToPdfAuto(text); const out=_r.bytes; const fb=_r.raster;
      downloadLink(new Blob([out],{type:"application/pdf"}),"html-text.pdf");
      showResult(`<p>HTML → PDF (text-only, ${fmtBytes(out.length)}). CSS styling, layout, images and scripts are NOT preserved.${fb?" Hindi embedded.":""}</p>`); progress(100); break;
    }
    case "pdf-compare": {
      if(pdfFiles.length<2) throw new Error("Choose 2 PDFs to compare.");
      const aBuf=await readPdf(pdfFiles[0]); const bBuf=await readPdf(pdfFiles[1]);
      const cmp=await E.compareMetadata(aBuf,bBuf);
      const aPages=await getPagesText(aBuf, p=>progress(p*50));
      const bPages=await getPagesText(bBuf, p=>progress(50+p*50));
      const words=aPages.join(" ").split(/\s+/).filter(Boolean).length;
      const wordsB=bPages.join(" ").split(/\s+/).filter(Boolean).length;
      showResult(`<div class="kv"><dt>A pages</dt><dd>${cmp.a.pages}</dd><dt>B pages</dt><dd>${cmp.b.pages}</dd><dt>A words</dt><dd>${words}</dd><dt>B words</dt><dd>${wordsB}</dd><dt>A chars</dt><dd>${aPages.join(" ").length}</dd><dt>B chars</dt><dd>${bPages.join(" ").length}</dd><dt>A title</dt><dd>${esc(cmp.a.title||"—")}</dd><dt>B title</dt><dd>${esc(cmp.b.title||"—")}</dd><dt>Diffs</dt><dd>${esc(cmp.diffs.join(" • "))}</dd></div><p class="small muted">Text summary is from embedded PDF text only (not visual diff). No file is downloaded.</p>`); progress(100); break;
    }
    case "pdf-repair": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const out=await E.repairPdf(buf);
      downloadLink(new Blob([out],{type:"application/pdf"}),"repaired.pdf");
      showResult(`<p>Repaired (best-effort load + resave). ${fmtBytes(buf.length)} → ${fmtBytes(out.length)}. This does not fix every corrupt PDF; unreadable files show an error instead of a fake file.</p>`); progress(100); break;
    }
    case "form-fill": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const raw=(($("#formValues")||{}).value||"");
      const vals={};
      raw.split("\n").forEach(line=>{
        const idx=line.indexOf("=");
        if(idx<0) return;
        vals[line.slice(0,idx).trim()]=line.slice(idx+1).trim();
      });
      const out=await E.fillFormFields(buf, vals);
      downloadLink(new Blob([out],{type:"application/pdf"}),"filled.pdf");
      showResult(`<p>Filled ${Object.keys(vals).length} field(s) (if names matched). ${fmtBytes(out.length)}</p>`); progress(100); break;
    }
    case "form-flatten": {
      needPdf(pdfFiles); const buf=await readPdf(pdfFiles[0]);
      const out=await E.flattenFormFields(buf);
      downloadLink(new Blob([out],{type:"application/pdf"}),"flattened.pdf");
      showResult(`<p>Form flattened (values baked into the page, no longer editable). ${fmtBytes(out.length)}</p>`); progress(100); break;
    }
    default: throw new Error("Unknown tool: "+id);
  }
}

function init(){
  render.view="home";
  setTheme(getTheme());
  $("#hamburger").addEventListener("click",()=>{ $("#drawer").classList.add("open"); $("#scrim").hidden=false; });
  const close=()=>{ $("#drawer").classList.remove("open"); $("#scrim").hidden=true; };
  $("#drawerClose").addEventListener("click",close); $("#scrim").addEventListener("click",close);
  $("#themeToggle").addEventListener("click",()=>setTheme(getTheme()==="dark"?"light":"dark"));
  // service worker — only on http(s), guarded for file/WebViewer
  if(("serviceWorker" in navigator) && /^https?:/.test(location.protocol)){
    window.addEventListener("load",()=>{ navigator.serviceWorker.register("sw.js").catch(()=>{}); });
  }
  render();
}
document.addEventListener("DOMContentLoaded",init);
})();
