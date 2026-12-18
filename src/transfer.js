// Notia 1.3 — send and receive books over Wi-Fi (QR code or link), straight into the library.
// Protocol and server live in src-tauri/src/bookxfer.rs (shared with Notia Mobile).
// A received book goes directly to the library; when the library already holds 10 books the person must remove one to continue.
addL({
bt_btn:["📶 Share / receive","📶 Partager / recevoir"],
bt_title:["Share books over Wi-Fi","Partager des livres par Wi-Fi"],
bt_send:["Send a book","Envoyer un livre"],bt_recv:["Receive a book","Recevoir un livre"],
bt_pick:["Pick a book to send. Both devices must be on the same Wi-Fi.","Choisissez un livre à envoyer. Les deux appareils doivent être sur le même Wi-Fi."],
bt_file:["Choose another file…","Choisir un autre fichier…"],
bt_empty:["Your library is empty. Use “Choose another file…”.","Votre bibliothèque est vide. Utilisez « Choisir un autre fichier… »."],
bt_qr_help:["On the other device: Notia → Library → QR button, then scan this code. On another computer, paste the link below under “Receive a book”. Keep this window open until the book arrives.","Sur l’autre appareil : Notia → Bibliothèque → bouton QR, puis scannez ce code. Sur un autre ordinateur, collez le lien ci-dessous dans « Recevoir un livre ». Gardez cette fenêtre ouverte jusqu’à l’arrivée du livre."],
bt_wait:["Waiting for the other device…","En attente de l’autre appareil…"],
bt_served:["Sent","Envoyé"],
bt_rx_btn:["Show a QR code (the phone sends its book here)","Afficher un QR code (le téléphone envoie son livre ici)"],
bt_rx_help:["On the phone: Notia → Library → ⋮ on a book → “Send over Wi-Fi” → “Send to Notia Desktop”, then scan this code. Keep this window open until the book arrives.","Sur le téléphone : Notia → Bibliothèque → ⋮ sur un livre → « Envoyer par Wi-Fi » → « Envoyer à Notia Desktop », puis scannez ce code. Gardez cette fenêtre ouverte jusqu’à l’arrivée du livre."],
bt_link_help:["Or paste the link shown under the QR code of the other device:","Ou collez le lien affiché sous le QR code de l’autre appareil :"],
bt_link_ph:["http://192.168.1.20:5000/…/book","http://192.168.1.20:5000/…/book"],bt_link_btn:["Receive","Recevoir"],
bt_recving:["Receiving…","Réception…"],
bt_got:["Added to your library:","Ajouté à votre bibliothèque :"],
bt_have:["Already in your library:","Déjà dans votre bibliothèque :"],
bt_fulltitle:["Your library is full (10/10)","Votre bibliothèque est pleine (10/10)"],
bt_full:["To add “{n}”, remove one of your books.","Pour ajouter « {n} », retirez un de vos livres."],
bt_rm:["Remove","Retirer"],bt_cancel:["Cancel","Annuler"],
bt_rmq:["Remove “{b}” from your library? Its reading progress, bookmarks and highlights will be deleted.","Retirer « {b} » de votre bibliothèque ? Sa progression, ses signets et ses surlignages seront supprimés."],
bt_kept:["“{n}” was not added.","« {n} » n’a pas été ajouté."],
bt_e_link:["This is not a Notia link. Use the link shown under the QR code of the other device.","Ce n’est pas un lien Notia. Utilisez le lien affiché sous le QR code de l’autre appareil."],
bt_e_lan:["This address is not on a local network. Both devices must be on the same Wi-Fi.","Cette adresse n’est pas sur un réseau local. Les deux appareils doivent être sur le même Wi-Fi."],
bt_e_gone:["The other device no longer shares this book. Show its QR code again.","L’autre appareil ne partage plus ce livre. Affichez de nouveau son QR code."],
bt_e_type:["Notia Desktop opens PDF, EPUB, MOBI and AZW books only.","Notia Desktop ouvre uniquement les livres PDF, EPUB, MOBI et AZW."],
bt_e_big:["This file is too large (150 MB maximum).","Ce fichier est trop volumineux (150 Mo maximum)."],
bt_e_bad:["The file looks damaged or is not a valid book.","Le fichier semble endommagé ou n’est pas un livre valide."],
bt_e_net:["Could not reach the other device. Same Wi-Fi? Is its code still showing? A firewall may also block it","Impossible de joindre l’autre appareil. Même Wi-Fi ? Son code est-il toujours affiché ? Un pare-feu peut aussi bloquer"],
bt_e_http:["The other device answered with an error","L’autre appareil a répondu par une erreur"]});
(()=>{
const MAXB=10,OPEN=/\.(pdf|epub|mobi|azw)$/i,MAXSZ=150*1024*1024,LIBX=["pdf","epub","mobi","azw","azw3","prc","cbz","docx","txt","html","htm"];
const tok=()=>Array.from(crypto.getRandomValues(new Uint8Array(16))).map(v=>v.toString(16).padStart(2,"0")).join("");
const fill=(k,o)=>Object.entries(o).reduce((s,[a,b])=>s.replace("{"+a+"}",b),t(k));
const qrBox=async url=>`<div class="btqr">${await I("qr_svg",{text:url})}</div>`;
// Error codes from the Rust side (E_LINK, E_NET:details, E_HTTP:404 …) -> a sentence in the person's language.
const errMsg=e=>{const s=String(e?.message??e),c=s.match(/^E_([A-Z]+)(?::(.*))?$/);if(!c)return s;const k="bt_e_"+c[1].toLowerCase();
return L.en[k]?t(k)+(c[2]?" ("+c[2]+")":"")+(c[1]=="NET"?".":""):s};
const refresh=()=>{if(typeof tab!="undefined"&&tab=="lib"&&!book)lib()};
let q=Promise.resolve();const enqueue=f=>(q=q.then(f).catch(e=>toast(errMsg(e))));

// ---- "your library is full": the person chooses which book to remove (nothing is removed until they confirm) ----
function pickRemoval(newName){return new Promise(res=>{
 const d=document.createElement("dialog");let out=null;
 d.innerHTML=`<h3>${t("bt_fulltitle")}</h3><p>${esc(fill("bt_full",{n:newName}))}</p><div class="btrl">${db.lib.books.map(k=>`<div class="btrow"><div><b>${esc(k.name||"")}</b><br><small>${esc((k.fmt||"").toUpperCase())} · ${pct(k)}% ${t("read")}</small></div><button data-rmv="${esc(k.id)}">${t("bt_rm")}</button></div>`).join("")}</div><div class="sg"><button id="btc">${t("bt_cancel")}</button></div>`;
 document.body.append(d);
 d.onclose=()=>{d.remove();res(out)};
 d.onclick=async e=>{
  if(e.target.closest("#btc"))return d.close();
  const id=e.target.closest("[data-rmv]")?.dataset.rmv,k=db.lib.books.find(z=>z.id==id);if(!k)return;
  if(await ask(fill("bt_rmq",{b:k.name}))){out=k;d.close()}};
 d.showModal()})}

// ---- a book arrived (path is inside Documents\Notia Library): put it in the library ----
async function intake(path,name){
 normBooks();
 const have=db.lib.books.find(k=>k.path==path);
 if(have){CI=db.lib.books.indexOf(have);refresh();toast(t("bt_have")+" "+have.name);return have}
 if(db.lib.books.length>=MAXB){
  const victim=await pickRemoval(name);
  if(!victim){await I("book_discard",{path}).catch(()=>{});toast(fill("bt_kept",{n:name}));return null}
  db.lib.books=db.lib.books.filter(k=>k.id!=victim.id);save()}
 const k=await addBook(path);                       // there is room now, so this just adds it
 if(k){CI=db.lib.books.indexOf(k);refresh();toast("✓ "+t("bt_got")+" "+k.name)}
 return k}

// ---- dialog ----
let dlg=null;const $d=s=>dlg?.querySelector(s);
function openDlg(){
 if(dlg)return;
 dlg=document.createElement("dialog");dlg.id="btd";document.body.append(dlg);
 dlg.onclose=()=>{I("book_stop").catch(()=>{});dlg.remove();dlg=null};
 dlg.onclick=onClick;dlg.showModal();show("send")}
function show(which){
 dlg.innerHTML=`<h3>${t("bt_title")}</h3><div class="sg"><button data-btt="send" class="${which=="send"?"on":""}">📤 ${t("bt_send")}</button><button data-btt="recv" class="${which=="recv"?"on":""}">📥 ${t("bt_recv")}</button></div><div id="btbody"></div><div class="sg"><button id="btx">${t("close")}</button></div>`;
 I("book_stop").catch(()=>{});                       // switching tab ends the previous session
 which=="send"?sendTab():recvTab()}

function sendTab(){
 const B=db.lib.books;normBooks();
 $d("#btbody").innerHTML=`<p>${t("bt_pick")}</p><div id="btl">${B.map(k=>`<button class="btb" data-bsp="${esc(k.id)}">📤 ${esc(k.name||"")} <small>${esc((k.fmt||"").toUpperCase())}</small></button>`).join("")||`<p><small>${t("bt_empty")}</small></p>`}</div><div class="sg"><button id="btf">${t("bt_file")}</button></div><div id="bts"></div>`}

async function offer(path){
 const out=$d("#bts");if(!out)return;
 try{
  const url=await I("book_offer_start",{path,token:tok()});
  out.innerHTML=await qrBox(url)+`<p>${t("bt_qr_help")}</p><small class="btu">${esc(url)}</small><p id="btst" class="btwait">${t("bt_wait")}</p>`;
 }catch(e){out.innerHTML=`<p class="bterr">${esc(errMsg(e))}</p>`}}

function recvTab(){
 $d("#btbody").innerHTML=`<div class="sg"><button id="btrx" class="pri">▦ ${t("bt_rx_btn")}</button></div><div id="btrs"></div><hr><p>${t("bt_link_help")}</p><div class="sg"><input id="btlink" type="text" spellcheck="false" placeholder="${t("bt_link_ph")}" style="flex:1;min-width:200px"><button id="btgo">${t("bt_link_btn")}</button></div><p id="btmsg"></p>`}

async function showRx(){
 const out=$d("#btrs");if(!out)return;
 try{
  const url=await I("book_receive_start",{token:tok()});
  out.innerHTML=await qrBox(url)+`<p>${t("bt_rx_help")}</p><small class="btu">${esc(url)}</small><p id="btrst" class="btwait">${t("bt_wait")}</p>`;
 }catch(e){out.innerHTML=`<p class="bterr">${esc(errMsg(e))}</p>`}}

// Pull a book from a link shown by another device (a phone's QR code text, or another computer).
async function pull(url){
 const m=$d("#btmsg");if(!m)return;m.className="";m.textContent=t("bt_recving");
 try{
  const info=JSON.parse(await I("book_probe",{url})),name=String(info.name||"book");
  if(!OPEN.test(name))throw "E_TYPE";
  if(+info.size>MAXSZ)throw "E_BIG";
  const[path,nm]=await I("book_fetch",{url});
  const k=await enqueue(()=>intake(path,nm));
  const m2=$d("#btmsg");if(m2){m2.className=k?"btok":"";m2.textContent=k?"✓ "+k.name:""}
 }catch(e){const m2=$d("#btmsg");if(m2){m2.className="bterr";m2.textContent=errMsg(e)}}}

async function onClick(e){
 const c=s=>e.target.closest(s);
 if(c("#btx"))return dlg.close();
 const tb=c("[data-btt]");if(tb)return show(tb.dataset.btt);
 const bs=c("[data-bsp]");if(bs){const k=db.lib.books.find(z=>z.id==bs.dataset.bsp);if(k&&k.path)offer(k.path);return}
 if(c("#btf")){const p=await TR.dialog.open({filters:[{name:"Documents",extensions:LIBX}]});if(p)offer(p);return}
 if(c("#btrx"))return showRx();
 if(c("#btgo")){const u=$d("#btlink").value.trim();if(u)pull(u);return}}

document.addEventListener("click",e=>{if(e.target.closest("#bshare"))openDlg()});
try{
 TR.event.listen("book-served",e=>{const el=document.getElementById("btst");if(el){el.className="btok";el.textContent="✓ "+t("bt_served")+" — "+e.payload}});
 TR.event.listen("book-received",e=>{const[path,name]=e.payload;
  const el=document.getElementById("btrst");if(el){el.className="btok";el.textContent="✓ "+name}
  enqueue(()=>intake(path,name))});
}catch{}
})();
