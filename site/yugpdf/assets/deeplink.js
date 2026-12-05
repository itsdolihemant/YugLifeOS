/* YugPDF deep links: ?tool=<tool id> opens that tool directly (used by the SEO landing pages). */
(function(){
  function go(){
    var id=new URLSearchParams(location.search).get("tool");
    if(!id) return;
    var nav=document.querySelector('[data-nav="all"]');
    if(!nav) return;
    nav.click();
    var cards=document.querySelectorAll("[data-tool]");
    for(var i=0;i<cards.length;i++){ if(cards[i].dataset.tool===id){ cards[i].click(); return; } }
  }
  if(document.readyState==="loading"){ document.addEventListener("DOMContentLoaded",function(){ setTimeout(go,0); }); }
  else { setTimeout(go,0); }
})();
