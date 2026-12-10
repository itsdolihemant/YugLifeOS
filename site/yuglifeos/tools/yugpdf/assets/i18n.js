/* Centralized translations. Only English is complete in Stage 1-2.
   Hindi etc. can be added here without touching components. */
window.YugPDF_I18N = {
  en: {
    appName: "YugPDF",
    tagline: "Every PDF Tool. Completely Free. Forever.",
    heroTitle: "Everything You Need to Work with PDF",
    heroSub: "Convert, edit, compress, organize and protect your PDF files. Completely free, private and simple.",
    search: "Search tools…",
    freeForever: "Free Forever",
    madeBy: "Made by YugTools",
    dropHint: "Drag & drop files here, or use file picker",
    choose: "Choose files",
    run: "Process",
    download: "Download",
    cancel: "Cancel",
    processing: "Processing…",
    success: "Done.",
    error: "Error",
    limited: "Not in Stage 1-2",
    offlineNote: "All processing stays in your browser. No uploads.",
    recent: "Recently used",
    allTools: "All PDF Tools",
    back: "← Back"
  },
  hi: {
    appName: "YugPDF",
    tagline: "Har PDF Tool. Bilkul Free. Hamesha ke liye.",
    heroTitle: "PDF ka saara kaam, ek jagah",
    heroSub: "PDF convert, edit, compress, organize aur protect karo. Bilkul free, private aur simple.",
    search: "Tools dhoondo…",
    freeForever: "Hamesha Free",
    madeBy: "Made by YugTools",
    dropHint: "Files yahan drag & drop karo, ya file picker use karo",
    choose: "Files chuno",
    run: "Process",
    download: "Download",
    cancel: "Cancel",
    processing: "Processing…",
    success: "Ho gaya.",
    error: "Error",
    limited: "Stage 1-2 mein nahi",
    offlineNote: "Sab processing tumhare browser mein hota hai. Upload nahi hota.",
    recent: "Recently used",
    allTools: "Saare PDF Tools",
    back: "← Peeche"
  }
};
window.YugPDF_I18N.active = "en";
window.YugPDF_I18N.t = function(key){
  const lang = window.YugPDF_I18N.active;
  const dict = window.YugPDF_I18N[lang] || window.YugPDF_I18N.en;
  return dict[key] || window.YugPDF_I18N.en[key] || key;
};
