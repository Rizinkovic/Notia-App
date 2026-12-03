/* Notia early diagnostics: loaded before application scripts. */
(()=>{
 "use strict";
 const failures=[];
 let panel=null;
 const short=(value,max=1800)=>String(value??"").slice(0,max);
 function show(){
  if(!document.body)return;
  if(!panel){
   panel=document.createElement("section");panel.id="notia-diagnostics";panel.setAttribute("role","alert");
   panel.innerHTML='<div class="nd-head"><strong>Notia encountered a problem</strong><button type="button" id="nd-close" aria-label="Dismiss">×</button></div><p id="nd-summary"></p><details><summary>Technical details</summary><pre id="nd-details"></pre></details><div class="nd-actions"><button type="button" id="nd-copy">Copy error details</button><button type="button" id="nd-reload" class="pri">Reload Notia</button></div>';
   document.body.append(panel);
   panel.querySelector("#nd-close").addEventListener("click",()=>panel.remove());
   panel.querySelector("#nd-reload").addEventListener("click",()=>location.reload());
   panel.querySelector("#nd-copy").addEventListener("click",async()=>{
    const details=failures.map((f,i)=>(i+1)+". "+f.message+"\n"+f.stack).join("\n\n");
    try{await navigator.clipboard.writeText(details);panel.querySelector("#nd-copy").textContent="Copied"}catch{panel.querySelector("#nd-copy").textContent="Copy unavailable"}
   });
  }
  const last=failures[failures.length-1];
  panel.querySelector("#nd-summary").textContent=last.message;
  panel.querySelector("#nd-details").textContent=failures.slice(-8).map((f,i)=>(i+1)+". "+f.message+"\n"+f.stack).join("\n\n");
  panel.hidden=false;
 }
 function record(message,stack){
  failures.push({message:short(message),stack:short(stack||message,5000),at:new Date().toISOString()});
  if(failures.length>20)failures.shift();
  console.error("[Notia diagnostics]",message,stack||"");
  if(document.body)show();else document.addEventListener("DOMContentLoaded",show,{once:true});
 }
 addEventListener("error",event=>{
  if(event.target&&event.target!==window){
   const target=event.target;
   record("Failed to load "+(target.src||target.href||target.tagName||"resource"),"Resource loading error");
   return;
  }
  record(event.message||"Uncaught JavaScript error",(event.error&&event.error.stack)||((event.filename||"")+" line "+(event.lineno||"?")+":"+(event.colno||"?")));
 },true);
 addEventListener("unhandledrejection",event=>{
  const reason=event.reason;
  record("Unhandled asynchronous error: "+short(reason?.message||reason||"Unknown rejection"),reason?.stack||"No stack trace available");
 });
 window.addEventListener("notia-diagnostic",event=>record(event.detail?.message||"Application diagnostic",event.detail?.stack||""));
})();
