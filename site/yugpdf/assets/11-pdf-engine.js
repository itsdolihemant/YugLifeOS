/* YugPDF PDF engine — pdf-lib helpers. UMD: works in browser (window.YugPDFEngine)
   and in Node tests (module.exports). Pure client-side, no network. */
(function(global){
  "use strict";
  function lib(){
    if (typeof PDFLib !== "undefined") return PDFLib;
    if (typeof module !== "undefined" && module.exports) {
      try { return require("./vendor/pdf-lib.min.js"); } catch(e){ return require("../node_modules/pdf-lib"); }
    }
    throw new Error("pdf-lib not loaded");
  }
  function L(){ return lib(); }
  function loadPdf(bytes){
    return L().PDFDocument.load(bytes, {ignoreEncryption:false}).catch(e=>{
      if(/encrypt/i.test(String(e&&e.message))) throw new Error("This PDF is password-protected (encrypted). YugPDF cannot open protected files. Remove the password in your PDF viewer first, then try again.");
      throw e;
    });
  }
  function pageOrderIndices(doc){ return doc.getPages().map((_,i)=>i); }

  async function mergePdfs(arrays){
    const {PDFDocument} = L();
    const out = await PDFDocument.create();
    for (let bi=0; bi<arrays.length; bi++){
      const src = await loadPdf(arrays[bi]);
      const pages = await out.copyPages(src, src.getPageIndices());
      pages.forEach(p=>out.addPage(p));
    }
    return out.save({useObjectStreams:true});
  }
  async function splitPdfs(bytes){
    const src = await loadPdf(bytes);
    const parts = [];
    for (let i=0;i<src.getPageCount();i++){
      const d = await L().PDFDocument.create();
      const [p] = await d.copyPages(src,[i]);
      d.addPage(p);
      parts.push(await d.save({useObjectStreams:true}));
    }
    return parts;
  }
  async function extractPages(bytes, indices){
    const src = await loadPdf(bytes);
    indices.forEach(i=>{ if(i<0||i>=src.getPageCount()) throw new Error("Page "+(i+1)+" out of range"); });
    const d = await L().PDFDocument.create();
    const pages = await d.copyPages(src, indices);
    pages.forEach(p=>d.addPage(p));
    return d.save({useObjectStreams:true});
  }
  async function deletePages(bytes, indices){
    const src = await loadPdf(bytes);
    const del = new Set(indices);
    const keep = src.getPageIndices().filter(i=>!del.has(i));
    if(!keep.length) throw new Error("All pages deleted — keep at least one page.");
    const d = await L().PDFDocument.create();
    const pages = await d.copyPages(src, keep);
    pages.forEach(p=>d.addPage(p));
    return d.save({useObjectStreams:true});
  }
  async function rotatePages(bytes, indices, angleDeg){
    const src = await loadPdf(bytes);
    const n = src.getPageCount();
    const targets = (indices && indices.length)? indices : Array.from({length:n},(_,i)=>i);
    targets.forEach(i=>{
      const page = src.getPage(i);
      const cur = page.getRotation().angle || 0;
      page.setRotation(L().degrees((cur+angleDeg)%360));
    });
    return src.save({useObjectStreams:true});
  }
  async function reorderPages(bytes, order){
    const src = await loadPdf(bytes);
    if(order.length!==src.getPageCount()) throw new Error("Order must contain every page exactly once.");
    const d = await L().PDFDocument.create();
    const pages = await d.copyPages(src, order);
    pages.forEach(p=>d.addPage(p));
    return d.save({useObjectStreams:true});
  }
  async function duplicatePages(bytes, indices, times){
    const src = await loadPdf(bytes);
    const out = await L().PDFDocument.create();
    // keep original order, repeat selected pages
    for(let i=0;i<src.getPageCount();i++){
      const [p] = await out.copyPages(src,[i]);
      out.addPage(p);
      if(indices.includes(i)){ for(let t=0;t<times;t++){ const [q]=await out.copyPages(src,[i]); out.addPage(q);} }
    }
    return out.save({useObjectStreams:true});
  }
  async function insertBlank(bytes, atIndex, count, width, height){
    const src = await loadPdf(bytes);
    const out = await L().PDFDocument.create();
    const indices = src.getPageIndices();
    let inserted=false;
    for(let pos=0;pos<=indices.length;pos++){
      if(pos===atIndex){ for(let k=0;k<count;k++) out.addPage([width||595,height||842]); inserted=true; }
      if(pos<indices.length){ const [p]=await out.copyPages(src,[indices[pos]]); out.addPage(p); }
    }
    if(!inserted) for(let k=0;k<count;k++) out.addPage([width||595,height||842]);
    return out.save({useObjectStreams:true});
  }
  async function reversePages(bytes){
    const src = await loadPdf(bytes);
    const order = src.getPageIndices().reverse();
    const d = await L().PDFDocument.create();
    const pages = await d.copyPages(src, order);
    pages.forEach(p=>d.addPage(p));
    return d.save({useObjectStreams:true});
  }
  async function stripMetadata(bytes){
    const src = await loadPdf(bytes);
    try{ src.setTitle(""); }catch(e){}
    try{ src.setAuthor(""); }catch(e){}
    try{ src.setSubject(""); }catch(e){}
    try{ src.setKeywords([]); }catch(e){}
    try{ src.setProducer(""); }catch(e){}
    try{ src.setCreator(""); }catch(e){}
    try{ src.setCreationDate(new Date(0)); }catch(e){}
    try{ src.setModificationDate(new Date(0)); }catch(e){}
    return src.save({useObjectStreams:true});
  }
  async function metadataOf(bytes){
    const src = await loadPdf(bytes);
    return {
      pages: src.getPageCount(),
      title: src.getTitle()||"",
      author: src.getAuthor()||"",
      subject: src.getSubject()||"",
      creator: src.getCreator()||"",
      producer: src.getProducer()||"",
      keywords: (()=>{ const k=src.getKeywords(); if(!k) return ""; return Array.isArray(k)? k.join(", ") : String(k); })(),
      creation: src.getCreationDate()? src.getCreationDate().toISOString() : "",
      modified: src.getModificationDate()? src.getModificationDate().toISOString() : ""
    };
  }
  async function setMetadata(bytes, meta){
    const src = await loadPdf(bytes);
    src.setTitle(meta.title||""); src.setAuthor(meta.author||"");
    src.setSubject(meta.subject||""); src.setCreator(meta.creator||""); src.setProducer(meta.producer||"");
    src.setKeywords(meta.keywords? meta.keywords.split(",").map(s=>s.trim()).filter(Boolean):[]);
    src.setModificationDate(new Date());
    return src.save({useObjectStreams:true});
  }
  async function addTextPageNumbers(bytes, opts){
    const src = await loadPdf(bytes);
    const font = await src.embedFont(L().StandardFonts.Helvetica);
    const pages = src.getPages();
    const total = pages.length;
    pages.forEach((page,i)=>{
      const {width,height}=page.getSize();
      const text = (opts.format||"{p} / {t}").replace("{p}",String(i+1)).replace("{t}",String(total));
      const size = opts.size||10;
      const w = font.widthOfTextAtSize(text,size);
      const x = opts.pos==="center"? width/2 - w/2 : width - w - (opts.margin||28);
      page.drawText(text,{x,y: opts.atBottom? (opts.margin||28) : height-(opts.margin||28),size,font,color:L().rgb(0,0,0)});
    });
    return src.save({useObjectStreams:true});
  }
  async function addWatermark(bytes, text, opts){
    const src = await loadPdf(bytes);
    let font;
    if(opts && opts.fontBytes){
      registerFontkitOnce(src);
      font = await src.embedFont(opts.fontBytes, {subset:true});
    } else {
      font = await src.embedFont(L().StandardFonts.HelveticaBold);
    }
    const {rgb,degrees}=L();
    src.getPages().forEach(page=>{
      const {width,height}=page.getSize();
      const size = opts.size||48;
      const tw = font.widthOfTextAtSize(text,size);
      page.drawText(text,{x:opts.x!==undefined?opts.x:width/2-tw/2,y:opts.y!==undefined?opts.y:height/2,size,font,color:rgb(opts.r??0.75,opts.g??0.1,opts.b??0.1),opacity:opts.opacity??0.18,rotate:degrees(opts.angle??30)});
    });
    return src.save({useObjectStreams:true});
  }
  async function drawOnPages(bytes, ops){
    // ops: [{page, x,y,size,text,color,opacity,rotate}]
    const src = await loadPdf(bytes);
    const font = await src.embedFont(L().StandardFonts.Helvetica);
    const {rgb,degrees}=L();
    ops.forEach(op=>{
      const page = src.getPage(op.page);
      page.drawText(op.text,{x:op.x,y:op.y,size:op.size||14,font,color:rgb(op.colour?op.colour[0]:0,op.colour?op.colour[1]:0,op.colour?op.colour[2]:0),opacity:op.opacity??1,rotate:degrees(op.rotate||0)});
    });
    return src.save({useObjectStreams:true});
  }
  async function imagesToPdf(imageBytesArray, mimeArray){
    const {PDFDocument}=L();
    const doc = await PDFDocument.create();
    for(let i=0;i<imageBytesArray.length;i++){
      let img;
      const t = (mimeArray[i]||"").toLowerCase();
      if(t.includes("png")) img = await doc.embedPng(imageBytesArray[i]);
      else if(t.includes("jpeg")||t.includes("jpg")) img = await doc.embedJpg(imageBytesArray[i]);
      else throw new Error("Unsupported image type: "+(mimeArray[i]||"unknown")+" — use JPG/PNG.");
      const w = img.width, h = img.height;
      const page = doc.addPage([w,h]);
      page.drawImage(img,{x:0,y:0,width:w,height:h});
    }
    return doc.save({useObjectStreams:true});
  }
  async function textToPdf(text, opts){
    const {PDFDocument,StandardFonts,rgb}=L();
    const doc = await PDFDocument.create();
    let font;
    if(opts && opts.fontBytes){
      registerFontkitOnce(doc);
      font = await doc.embedFont(opts.fontBytes, {subset:true});
    } else {
      font = await doc.embedFont(StandardFonts.Helvetica);
    }
    const bw = 28; const lineH = 18; const maxW = 595-2*bw;
    const paras = String(text||"").split(/\r?\n/);
    const lines=[];
    paras.forEach(para=>{
      const words = String(para).split(/\s+/).filter(Boolean);
      if(!words.length){ lines.push(""); return; }
      let line="";
      for(const w of words){
        const test = line? line+" "+w : w;
        try{
          if(font.widthOfTextAtSize(test,12)>maxW && line){ lines.push(line); line=w; } else line=test;
        }catch(e){ line=test; }
      }
      if(line) lines.push(line);
    });
    if(!lines.length) lines.push(" ");
    let page = doc.addPage([595,842]);
    let y = 842-42;
    lines.forEach(l=>{
      if(y<48){ page=doc.addPage([595,842]); y=842-42; }
      // pdf-lib standard font is Latin-only; non-Latin chars may render as boxes — caller must warn.
      page.drawText(l,{x:bw,y,size:12,font,color:rgb(0,0,0)});
      y-=lineH;
    });
    return doc.save({useObjectStreams:true});
  }
  async function extractEmbeddedImages(bytes){
    const src = await loadPdf(bytes);
    // Best-effort: enumerate indirect objects, find Image XObjects with Width/Height.
    // Returns [{bytes, ext}] for images we can decode via embed helpers is hard;
    // Instead we collect raw image dicts — for Stage 1-2 app.js falls back to page renders.
    const found=[];
    try{
      const ctx = src.context;
      ctx.enumerateIndirectObjects().forEach(([ref,obj])=>{
        try{
          if(obj && obj.dict){
            const dict = obj.dict;
            const subtype = dict.get(L().PDFName.of("Subtype"));
            if(subtype && String(subtype).includes("Image")){
              const w = dict.get(L().PDFName.of("Width"));
              const h = dict.get(L().PDFName.of("Height"));
              if(w&&h) found.push({ref:String(ref), width:String(w), height:String(h)});
            }
          }
        }catch(e){}
      });
    }catch(e){}
    return found;
  }
  async function imagePagesToPdf(pngArray, w, h){
    const doc = await L().PDFDocument.create();
    for(const b of pngArray){ const img=await doc.embedPng(b); const page=doc.addPage([w,h]); page.drawImage(img,{x:0,y:0,width:w,height:h}); }
    return doc.save({useObjectStreams:true});
  }
  async function addImageWatermark(bytes, pngBytes, w, h, opts){
    const src = await loadPdf(bytes); const img = await src.embedPng(pngBytes);
    const th=((opts.angle??30)*Math.PI)/180, cos=Math.cos(th), sin=Math.sin(th);
    src.getPages().forEach(page=>{
      const {width,height}=page.getSize(); const cx=width/2, cy=height/2;
      page.drawImage(img,{x:cx-(w/2*cos-h/2*sin), y:cy-(w/2*sin+h/2*cos), width:w, height:h, rotate:L().degrees(opts.angle??30), opacity:opts.opacity??0.18});
    });
    return src.save({useObjectStreams:true});
  }
  function parsePageRange(str, total){
    const out=[];
    String(str||"").split(",").forEach(part=>{
      const p = part.trim(); if(!p) return;
      if(p.includes("-")||p.includes("–")){
        const [a,b]=p.split(/[-–]/).map(s=>s.trim());
        let s=parseInt(a,10), e=parseInt(b,10);
        if(isNaN(s)||isNaN(e)) throw new Error("Bad range: "+p);
        if(s>e){ const t=s;s=e;e=t; }
        for(let i=s;i<=e;i++){ if(i<1||i>total) throw new Error("Page "+i+" out of range 1-"+total); out.push(i-1); }
      } else {
        const n=parseInt(p,10);
        if(isNaN(n)) throw new Error("Bad page: "+p);
        if(n<1||n>total) throw new Error("Page "+n+" out of range 1-"+total);
        out.push(n-1);
      }
    });
    return [...new Set(out)];
  }
  function safeName(name, base){
    const clean = String(name||"").replace(/[^\w.\- ]+/g,"_").replace(/\s+/g,"_").slice(0,120) || "yugpdf";
    const dot = clean.lastIndexOf(".");
    const stem = dot>0? clean.slice(0,dot):clean;
    const ext = dot>0? clean.slice(dot):"";
    return stem+base+ext;
  }

  /* ---- v2 additions: stored ZIP (no compression, works everywhere, no dependency) ---- */
  const CRC_TABLE = (function(){
    const t = new Uint32Array(256);
    for(let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1); t[n]=c>>>0; }
    return t;
  })();
  function crc32(bytes){
    let c=0xFFFFFFFF;
    const b = bytes instanceof Uint8Array? bytes : new Uint8Array(bytes);
    for(let i=0;i<b.length;i++) c = CRC_TABLE[(c^b[i])&0xFF] ^ (c>>>8);
    return (c^0xFFFFFFFF)>>>0;
  }
  function zipStore(files){
    // files: [{name: string, data: Uint8Array|ArrayBuffer}] -> Uint8Array (METHOD 0 stored)
    if(typeof TextEncoder==="undefined") throw new Error("TextEncoder not available");
    const enc = new TextEncoder();
    const parts=[]; const centrals=[]; let offset=0;
    const now = new Date();
    const dosTime = (((now.getHours()&31)<<11) | ((now.getMinutes()&63)<<5) | ((Math.floor(now.getSeconds()/2))&31)) & 0xFFFF;
    const dosDate = (((Math.max(1980,now.getFullYear())-1980)&127)<<9 | ((now.getMonth()+1)&15)<<5 | (now.getDate()&31)) & 0xFFFF;
    function addPart(a){ parts.push(a); offset+=a.length; }
    for(let i=0;i<files.length;i++){
      const f=files[i];
      const nameBytes = enc.encode(f.name);
      const data = f.data instanceof Uint8Array? f.data : new Uint8Array(f.data);
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true);
      lh.setUint16(8,0,true); lh.setUint16(10,dosTime,true); lh.setUint16(12,dosDate,true);
      lh.setUint32(14,crc,true); lh.setUint32(18,data.length,true); lh.setUint32(22,data.length,true);
      lh.setUint16(26,nameBytes.length,true); lh.setUint16(28,0,true);
      const lhBytes = new Uint8Array(lh.buffer);
      const cd = new DataView(new ArrayBuffer(46));
      cd.setUint32(0,0x02014b50,true); cd.setUint16(4,20,true); cd.setUint16(6,20,true);
      cd.setUint16(8,0x0800,true); cd.setUint16(10,0,true); cd.setUint16(12,dosTime,true);
      cd.setUint16(14,dosDate,true); cd.setUint32(16,crc,true); cd.setUint32(20,data.length,true);
      cd.setUint32(24,data.length,true); cd.setUint16(28,nameBytes.length,true);
      cd.setUint16(30,0,true); cd.setUint16(32,0,true); cd.setUint16(34,0,true);
      cd.setUint16(36,0,true); cd.setUint32(38,0,true); cd.setUint32(42,offset,true);
      centrals.push({cdBytes:new Uint8Array(cd.buffer), nameBytes});
      addPart(lhBytes); addPart(nameBytes); addPart(data);
    }
    const cdStart = offset;
    let cdSize=0;
    for(const c of centrals){ parts.push(c.cdBytes); parts.push(c.nameBytes); cdSize += c.cdBytes.length + c.nameBytes.length; offset += c.cdBytes.length + c.nameBytes.length; }
    const tail = new DataView(new ArrayBuffer(22));
    tail.setUint32(0,0x06054b50,true); tail.setUint16(8,centrals.length,true); tail.setUint16(10,centrals.length,true);
    tail.setUint32(12,cdSize,true); tail.setUint32(16,cdStart,true); tail.setUint16(20,0,true);
    parts.push(new Uint8Array(tail.buffer)); offset+=22;
    const out = new Uint8Array(offset); let o=0;
    for(const part of parts){ out.set(part,o); o+=part.length; }
    return out;
  }
  function escapeXml(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;"); }
  function textToDocx(pages){
    // Honest limited DOCX: extracted text as paragraphs. Images/layout/fonts are NOT preserved.
    const enc = new TextEncoder();
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
    let body = "";
    const list = (pages && pages.length)? pages : [""];
    list.forEach((pageText, idx)=>{
      const lines = String(pageText||"").split(/\r?\n/);
      if(!lines.length) lines.push("");
      for(const ln of lines){
        body += '<w:p><w:r><w:t xml:space="preserve">' + escapeXml(ln) + '</w:t></w:r></w:p>';
      }
      if(idx < list.length-1){
        body += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      }
    });
    const documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + body + '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body></w:document>';
    return zipStore([
      {name:"[Content_Types].xml", data: enc.encode(contentTypes)},
      {name:"_rels/.rels", data: enc.encode(rels)},
      {name:"word/document.xml", data: enc.encode(documentXml)}
    ]);
  }
  function buildHtmlFromPages(pages){
    const list = (pages && pages.length)? pages : [""];
    const sections = list.map((pg,i)=>{
      const paras = String(pg||"").split(/\n{2,}/).map(p=>p.trim()).filter(Boolean);
      const inner = paras.length? paras.map(p=>"<p>"+escapeXml(p).replace(/\n/g,"<br>")+"</p>").join("\n") : "<p></p>";
      return '<section data-page="'+(i+1)+'"><h2>Page '+(i+1)+'</h2>\n'+inner+'</section>';
    }).join("\n<hr>\n");
    return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>YugPDF export (text-only)</title><style>body{font-family:system-ui,sans-serif;max-width:800px;margin:2rem auto;padding:0 1rem}section{margin-bottom:2rem;color:#111}</style></head><body><p><em>Exported by YugPDF — text-only, layout/images not preserved.</em></p>\n'+sections+'\n</body></html>\n';
  }


  /* ---- v3 additions: unzip + Office/HTML text conversions + repair/compare/forms + Hindi font ---- */
  function fflib(){
    if(typeof fflate!=="undefined") return fflate;
    if(typeof globalThis!=="undefined" && globalThis.fflate) return globalThis.fflate;
    if(typeof module!=="undefined" && module.exports){
      try{ return require("./vendor/fflate.min.js"); }catch(e){
        throw new Error("Unzip library not loaded (fflate). Reinstall YugPDF package.");
      }
    }
    throw new Error("Unzip library (fflate) not loaded.");
  }
  function fontkitLib(){
    if(typeof module!=="undefined" && module.exports){
      try{ require("./vendor/regenerator-runtime.js"); }catch(e){}
      try{ return require("./vendor/fontkit.min.js"); }catch(e){
        throw new Error("Hindi font library (fontkit) not found. Reinstall YugPDF package.");
      }
    }
    if(typeof fontkit!=="undefined") return fontkit;
    if(typeof globalThis!=="undefined" && globalThis.fontkit) return globalThis.fontkit;
    throw new Error("Hindi font library (fontkit) not loaded.");
  }
  function registerFontkitOnce(doc){
    try{ doc.registerFontkit(fontkitLib()); }
    catch(e){
      if(/fontkit|regenerator/i.test(String(e && e.message))) throw e;
      throw new Error("Hindi font setup failed: "+(e && e.message ? e.message : e));
    }
  }
  function hasDevanagari(text){ return /[\u0900-\u097F]/.test(String(text==null?"":text)); }
  function unzipBytes(bytes){
    const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if(u8.length<4 || u8[0]!==0x50 || u8[1]!==0x4b) throw new Error("Not a valid Office file (DOCX/PPTX/XLSX must be a ZIP). Choose a real .docx, .pptx or .xlsx file.");
    const obj = fflib().unzipSync(u8);
    const out=[];
    for(const name of Object.keys(obj)) out.push({name, data: obj[name]});
    if(!out.length) throw new Error("Office file has no readable parts.");
    return out;
  }
  function decodeXmlEntities(s){
    return String(s==null?"":s)
      .replace(/&#x([0-9a-fA-F]+);/g, (m,h)=>{ try{ return String.fromCharCode(parseInt(h,16)); }catch(e){ return m; }})
      .replace(/&#(\d+);/g, (m,d)=>{ try{ return String.fromCharCode(parseInt(d,10)); }catch(e){ return m; }})
      .replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&amp;/g,"&");
  }
  function bytesToText(u8){ return new TextDecoder("utf-8").decode(u8); }
  function docxToParagraphs(bytes){
    const parts = unzipBytes(bytes);
    const docPart = parts.find(p=>p.name==="word/document.xml") || parts.find(p=>p.name==="word/document2.xml");
    if(!docPart) throw new Error("DOCX document.xml not found. This .docx may be corrupted or in the old .doc format — save as modern .docx in Word and retry.");
    const xml = bytesToText(docPart.data);
    const paras = xml.match(/<w:p[\s\S]*?<\/w:p>/g) || [];
    const out=[];
    if(paras.length){
      for(const para of paras){
        const tmp = para.replace(/<w:tab[^>]*?\/>/g,"\t").replace(/<w:br[^>]*?\/>/g,"\n");
        let text="";
        const re=/<w:t[^>]*>([\s\S]*?)<\/w:t>/g; let m;
        while((m=re.exec(tmp))!==null) text += decodeXmlEntities(m[1]);
        out.push(text);
      }
    } else {
      const re=/<w:t[^>]*>([\s\S]*?)<\/w:t>/g; let m; let text="";
      while((m=re.exec(xml))!==null) text += decodeXmlEntities(m[1]);
      out.push(text);
    }
    const clean = out.map(x=>String(x));
    if(!clean.join("").trim()) throw new Error("No text found in this DOCX (it may contain only images or be empty). PDF was not created.");
    return clean;
  }
  function pptxToSlidesText(bytes){
    const parts = unzipBytes(bytes);
    const slides = parts.filter(p=>/^ppt\/slides\/slide\d+\.xml$/.test(p.name))
      .sort((a,b)=>{
        const na=parseInt(a.name.match(/slide(\d+)\.xml/)[1],10);
        const nb=parseInt(b.name.match(/slide(\d+)\.xml/)[1],10);
        return na-nb;
      });
    if(!slides.length) throw new Error("No slides found in this .pptx. Choose a real modern PowerPoint .pptx file.");
    const out = slides.map(part=>{
      const xml = bytesToText(part.data);
      let text="";
      const re=/<a:t>([\s\S]*?)<\/a:t>/g; let m;
      while((m=re.exec(xml))!==null) text += decodeXmlEntities(m[1]) + " ";
      return text.trim();
    });
    if(!out.join("").trim()) throw new Error("No text found in this PPTX slides (they may contain only images). PDF was not created.");
    return out;
  }
  function colLettersToIndex(letters){
    let n=0;
    for(const ch of String(letters).toUpperCase()) n = n*26 + (ch.charCodeAt(0)-64);
    return n-1;
  }
  function xlsxToRows(bytes){
    const parts = unzipBytes(bytes);
    let shared=[];
    const ss = parts.find(p=>p.name==="xl/sharedStrings.xml");
    if(ss){
      const xml = bytesToText(ss.data);
      const re=/<t[^>]*>([\s\S]*?)<\/t>/g; let m;
      while((m=re.exec(xml))!==null) shared.push(decodeXmlEntities(m[1]));
    }
    let sheetPart = parts.find(p=>p.name==="xl/worksheets/sheet1.xml");
    if(!sheetPart) sheetPart = parts.find(p=>/^xl\/worksheets\/sheet\d+\.xml$/.test(p.name));
    if(!sheetPart) throw new Error("Sheet data not found in this .xlsx. Choose a real Excel file.");
    const xml = bytesToText(sheetPart.data);
    const rowMatches = xml.match(/<row[\s\S]*?<\/row>/g) || [];
    const rows=[];
    for(const rowXml of rowMatches){
      const cells=[]; let maxIdx=-1;
      const cre=/<c\s([^>]*?)>([\s\S]*?)<\/c>/g; let cm;
      while((cm=cre.exec(rowXml))!==null){
        const attrs=cm[1], inner=cm[2];
        const rm=/r="([A-Z]+)\d+"/i.exec(attrs);
        const idx = rm ? colLettersToIndex(rm[1]) : cells.length;
        let val="";
        const tm=/\bt="([^"]+)"/.exec(attrs);
        const tAttr = tm ? tm[1] : "";
        const vm=/<v>([\s\S]*?)<\/v>/.exec(inner);
        const ism=/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>[\s\S]*?<\/is>/.exec(inner);
        if(tAttr==="s" && vm) val = shared[parseInt(vm[1],10)] || "";
        else if(ism) val = decodeXmlEntities(ism[1]);
        else if(vm) val = decodeXmlEntities(vm[1]);
        cells[idx]=val;
        if(idx>maxIdx) maxIdx=idx;
      }
      if(maxIdx>=0){
        for(let i=0;i<=maxIdx;i++) if(cells[i]===undefined) cells[i]="";
        rows.push(cells.slice(0,maxIdx+1));
      } else rows.push([]);
    }
    if(!rows.length) rows.push([]);
    if(!rows.flat().join("").trim()) throw new Error("No cell text found in this XLSX (empty or formulas-only file). PDF was not created.");
    return rows;
  }
  function rowsToXlsx(rows){
    const list = (rows && rows.length) ? rows : [[""]];
    const enc = new TextEncoder();
    function colName(i){ let n=i+1, s=""; while(n>0){ const r=(n-1)%26; s=String.fromCharCode(65+r)+s; n=Math.floor((n-1)/26); } return s; }
    let sheetRows="";
    list.forEach((row,ri)=>{
      sheetRows += '<row r="'+(ri+1)+'">';
      (row||[]).forEach((cell,ci)=>{
        const v = cell==null?"":String(cell);
        if(v==="") return;
        const ref = colName(ci)+(ri+1);
        sheetRows += '<c r="'+ref+'" t="inlineStr"><is><t xml:space="preserve">'+escapeXml(v)+'</t></is></c>';
      });
      sheetRows += '</row>';
    });
    const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>';
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    const workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>';
    const wbRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>';
    const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+sheetRows+'</sheetData></worksheet>';
    return zipStore([
      {name:"[Content_Types].xml", data: enc.encode(contentTypes)},
      {name:"_rels/.rels", data: enc.encode(rels)},
      {name:"xl/workbook.xml", data: enc.encode(workbook)},
      {name:"xl/_rels/workbook.xml.rels", data: enc.encode(wbRels)},
      {name:"xl/worksheets/sheet1.xml", data: enc.encode(sheet)}
    ]);
  }
  function htmlToText(html){
    let s = String(html==null?"":html);
    s = s.replace(/<script[\s\S]*?<\/script>/gi,"\n").replace(/<style[\s\S]*?<\/style>/gi,"\n");
    s = s.replace(/<br[^>]*?>/gi,"\n").replace(/<\/(p|div|h[1-6]|li|tr|section|article|header|footer|main)>/gi,"\n");
    s = s.replace(/<li[^>]*?>/gi,"\n- ").replace(/<(td|th)[^>]*?>/gi,"\t");
    s = s.replace(/<[^>]+>/g,"");
    s = decodeXmlEntities(s);
    s = s.replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").replace(/^\s+|\s+$/g,"");
    if(!s) throw new Error("No text found in this HTML. PDF was not created.");
    return s;
  }
  async function repairPdf(bytes){
    try{
      const doc = await loadPdf(bytes);
      return await doc.save({useObjectStreams:true});
    }catch(e){
      throw new Error("Could not repair: file is not a readable PDF. (" + (e && e.message ? e.message : e) + ") Repair is best-effort only (load + resave); truly corrupt or password-protected files need a backend parser.");
    }
  }
  async function compareMetadata(aBytes, bBytes){
    const a = await metadataOf(aBytes);
    const b = await metadataOf(bBytes);
    const diffs=[];
    if(a.pages!==b.pages) diffs.push("Pages: A has "+a.pages+", B has "+b.pages);
    for(const k of ["title","author","subject","creator","producer","keywords"]){
      if((a[k]||"")!==(b[k]||"")) diffs.push(k+": A="+(a[k]||"(empty)")+" | B="+(b[k]||"(empty)"));
    }
    if(!diffs.length) diffs.push("Metadata matches (page count and title/author/etc. are the same). Text differences need the on-screen text summary.");
    return {a,b,diffs};
  }
  async function fillFormFields(bytes, valuesObj){
    const doc = await loadPdf(bytes);
    const form = doc.getForm();
    const vals = valuesObj || {};
    const keys = Object.keys(vals);
    if(!keys.length) throw new Error("No field values given. Enter FieldName=Value lines first.");
    for(const key of keys){
      let field;
      try{ field = form.getField(key); }
      catch(e){ throw new Error("Form field not found: "+key+". Use the exact field names from the PDF (see Limitations)."); }
      const val = vals[key];
      if(typeof field.setText==="function") field.setText(String(val));
      else if(typeof field.check==="function" && typeof field.uncheck==="function"){ const on=(val===true || ["true","1","yes","on","checked"].includes(String(val).toLowerCase())); if(on) field.check(); else field.uncheck(); }
      else if(typeof field.select==="function") field.select(String(val));
      else throw new Error("Field type not supported for fill: "+key);
    }
    return await doc.save({useObjectStreams:true});
  }
  async function flattenFormFields(bytes){
    const doc = await loadPdf(bytes);
    try{ await doc.getForm().flatten(); }
    catch(e){ throw new Error("Flatten not supported for this PDF: "+(e && e.message ? e.message : e)); }
    return await doc.save({useObjectStreams:true});
  }

  const api={imagePagesToPdf,addImageWatermark,loadPdf,zipStore,crc32,textToDocx,buildHtmlFromPages,escapeXml,mergePdfs,splitPdfs,extractPages,deletePages,rotatePages,reorderPages,duplicatePages,insertBlank,reversePages,stripMetadata,metadataOf,setMetadata,addTextPageNumbers,addWatermark,drawOnPages,imagesToPdf,textToPdf,extractEmbeddedImages,parsePageRange,safeName,unzipBytes,docxToParagraphs,pptxToSlidesText,xlsxToRows,rowsToXlsx,htmlToText,repairPdf,compareMetadata,fillFormFields,flattenFormFields,hasDevanagari,fontkitLib,fflib,registerFontkitOnce};
  if(typeof module!=="undefined"&&module.exports) module.exports=api;
  global.YugPDFEngine=api;
})(typeof window!=="undefined"?window:globalThis);
