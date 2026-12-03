// Notia 1.2 — security (lock, encrypted storage, vault), backups (.ntia), settings & shortcuts, updates, notifications, "open with"
addL({settings:["Settings","Paramètres"],st_gen:["General","Général"],st_sec:["Security & privacy","Sécurité et confidentialité"],st_bk:["Backup & recovery","Sauvegarde et récupération"],st_key:["Keyboard shortcuts","Raccourcis clavier"],saved:["Saved","Enregistré"],
vault:["Passwords","Mots de passe"],v_add:["Add","Ajouter"],v_hint:["Passwords are encrypted on disk and re-ask your PIN/password after 5 minutes. Clipboard is cleared 20 s after copying.","Les mots de passe sont chiffrés sur le disque et votre code est redemandé après 5 minutes. Le presse-papiers est vidé 20 s après la copie."],v_site:["Website / app","Site / application"],v_user:["Username / email","Identifiant / e-mail"],v_pass:["Password","Mot de passe"],v_note:["Notes","Notes"],v_gen:["Generate","Générer"],v_copied:["Copied (auto-clears in 20 s)","Copié (effacé dans 20 s)"],
lk_enter:["Enter your PIN or password","Entrez votre code PIN ou mot de passe"],unlock:["Unlock","Déverrouiller"],lk_bad:["Wrong PIN / password","Code ou mot de passe incorrect"],lk_wait:["Too many attempts. Wait {s} s.","Trop d’essais. Patientez {s} s."],lk_pin:["5-digit PIN","Code PIN à 5 chiffres"],lk_pw:["Password (8+ characters)","Mot de passe (8 caractères min.)"],lk_new:["Choose a PIN or password","Choisissez un code PIN ou un mot de passe"],lk_again:["Repeat","Répétez"],lk_mis:["Entries do not match or are too weak","Les saisies diffèrent ou sont trop faibles"],
lk_warn:["All your data will be encrypted on disk (AES-256-GCM). If you forget it, your notes cannot be recovered. A 5-digit PIN stops casual access but is quick to guess offline: prefer a password for strong protection.","Toutes vos données seront chiffrées sur le disque (AES-256-GCM). Si vous l’oubliez, vos notes sont irrécupérables. Un PIN à 5 chiffres bloque l’accès courant mais se devine vite hors ligne : préférez un mot de passe pour une vraie protection."],
lk_set:["Set / change PIN or password","Définir / changer le PIN ou mot de passe"],lk_rm:["Remove protection","Retirer la protection"],lk_now:["Lock now (Ctrl+Alt+L)","Verrouiller (Ctrl+Alt+L)"],lk_auto:["Auto-lock after (minutes, 0 = never)","Verrouillage auto après (minutes, 0 = jamais)"],lk_hide:["Lock when Notia is hidden to the tray (reminders pause while locked)","Verrouiller quand Notia est réduite dans la barre système (les rappels sont suspendus)"],lk_on:["Protection is ON","Protection ACTIVE"],lk_off:["Protection is OFF — data stored unencrypted","Protection INACTIVE — données non chiffrées"],lk_catinfo:["Click 🔓 next to a category to lock it.","Cliquez sur 🔓 à côté d’une catégorie pour la verrouiller."],
priv:["Privacy shield: hide Notia from screenshots, screen recorders and AI screen-capture tools","Bouclier de confidentialité : masque Notia aux captures d’écran, enregistreurs et outils IA de capture"],
bk_exp:["Export a backup…","Exporter une sauvegarde…"],bk_res:["Restore a backup…","Restaurer une sauvegarde…"],bk_enc:["Encrypted (recommended)","Chiffrée (recommandé)"],bk_plain:["Not encrypted","Non chiffrée"],bk_pass:["Backup passphrase","Phrase secrète de la sauvegarde"],bk_auto:["Automatic daily backup to Documents\\Notia Backups","Sauvegarde quotidienne automatique dans Documents\\Notia Backups"],bk_autoenc:["Encrypt automatic backups","Chiffrer les sauvegardes automatiques"],bk_ok:["Backup saved","Sauvegarde enregistrée"],bk_bad:["Cannot read this backup (wrong passphrase or corrupted file)","Sauvegarde illisible (phrase secrète incorrecte ou fichier corrompu)"],bk_found:["A previous Notia backup was found on this PC. Restore it?","Une sauvegarde Notia a été trouvée sur ce PC. La restaurer ?"],bk_vault:["The passwords vault would be saved UNENCRYPTED. Continue?","Le coffre de mots de passe serait enregistré NON CHIFFRÉ. Continuer ?"],bk_done:["Backup restored and merged with your current data","Sauvegarde restaurée et fusionnée avec vos données"],bk_note:["Backups contain notes, tasks, passwords and library info (not your book files). Restoring merges: nothing is deleted.","Les sauvegardes contiennent notes, tâches, mots de passe et infos de bibliothèque (pas vos livres). La restauration fusionne : rien n’est supprimé."],
up_chk:["Check for updates at startup","Rechercher les mises à jour au démarrage"],up_now:["Check now","Vérifier maintenant"],up_new:["A new version of Notia is available.","Une nouvelle version de Notia est disponible."],up_dl:["Download","Télécharger"],up_ok:["Notia is up to date","Notia est à jour"],up_fail:["Could not check for updates (offline?)","Impossible de vérifier les mises à jour (hors ligne ?)"],
nt_on:["Notifications (book reminders, inactivity)","Notifications (rappels de lecture, inactivité)"],nt_book:["Keep reading “{b}” — {p}% done. Finish it!","Continuez « {b} » — {p} % lu. Terminez-le !"],nt_idle:["Notia is missing you, write a new idea now ✍️","Notia vous manque, écrivez une nouvelle idée maintenant ✍️"],st_start:["Start with Windows","Démarrer avec Windows"]});
// ---------- crypto helpers ----------
const SUB=crypto.subtle,IT=600000,b64=u=>{let s="";for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},ub=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),rnd=n=>crypto.getRandomValues(new Uint8Array(n));
async function kdf(secret,salt,it){const k=await SUB.importKey("raw",new TextEncoder().encode(secret),"PBKDF2",false,["deriveBits"]),bits=new Uint8Array(await SUB.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:it},k,512));return{key:await SUB.importKey("raw",bits.slice(0,32),"AES-GCM",false,["encrypt","decrypt"]),ver:b64(bits.slice(32))}}
async function aesE(key,u8){const iv=rnd(12);return{iv,ct:new Uint8Array(await SUB.encrypt({name:"AES-GCM",iv},key,u8))}}
const aesD=async(key,iv,ct)=>new Uint8Array(await SUB.decrypt({name:"AES-GCM",iv},key,ct)),cat8=(...a)=>{a=a.map(x=>typeof x=="string"?new TextEncoder().encode(x):x);const o=new Uint8Array(a.reduce((s,x)=>s+x.length,0));let p=0;a.forEach(x=>{o.set(x,p);p+=x.length});return o};
async function gz(u8,c){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(c?new CompressionStream("gzip"):new DecompressionStream("gzip"))).arrayBuffer())}
const mkdlg=(html,wire)=>new Promise(r=>{const d=document.createElement("dialog");d.innerHTML=html;document.body.append(d);d.q=x=>d.querySelector(x);d.onclose=()=>{const v=d.returnValue;d.remove();r(v)};wire(d);d.showModal()});
const secretDlg=(msg,pin)=>new Promise(r=>{const d=document.createElement("dialog");d.innerHTML=`<p>${esc(msg)}</p><input type="password" id="sp" autocomplete="off" spellcheck="false" style="width:100%" ${pin?'inputmode="numeric" maxlength="5"':""}><div class="sg"><button class="pri" id="so">${t("ok")}</button><button id="sx">${t("cancel")}</button></div>`;document.body.append(d);let v=null;const fin=()=>{v=d.querySelector("#sp").value;d.close()};d.onclose=()=>{d.remove();r(v)};d.querySelector("#so").onclick=fin;d.querySelector("#sx").onclick=()=>{v=null;d.close()};d.querySelector("#sp").onkeydown=e=>e.key=="Enter"&&fin();d.showModal()});
// ---------- protected storage (whole database encrypted at rest when a PIN/password is set) ----------
let K=null,GT=0,ACT=Date.now(),PEND=null,REM=false;const LOCKED=()=>SEALED&&!K&&!REM;const _sv=save;
save=function(){if(LOCKED())return;if(db.lk&&K){try{localStorage.notia_pref=JSON.stringify({lang:db.lang,theme:db.theme,priv:PREF.priv})}catch{}clearTimeout(save.t);save.t=setTimeout(sealSave,150)}else _sv()};
async function sealSave(){if(!K||!db.lk)return;try{const{iv,ct}=await aesE(K,new TextEncoder().encode(JSON.stringify(db)));localStorage.notia=JSON.stringify({sealed:1,s:db.lk.s,it:db.lk.it,ty:db.lk.ty,iv:b64(iv),c:b64(ct)})}catch{toast("Storage error")}}
addEventListener("pagehide",()=>{if(db.lk&&K&&save.t){clearTimeout(save.t);sealSave()}});
const lockNow=async()=>{if(!K)return toast(t("lk_off"));clearTimeout(save.t);await sealSave();location.reload()};
function lockScreen(){
 const h=JSON.parse(localStorage.notia),pin=h.ty==="pin",o=document.createElement("div");o.id="ls";
 o.innerHTML=`<section class="lock-card">
  <img src="icon.svg" alt="Notia" class="lock-logo">
  <div class="lock-brand">Notia</div>
  <h2>${t("lk_enter")}</h2>
  <p class="lock-subtitle">${pin?"Enter your 5-digit PIN to unlock your workspace.":"Enter your password to unlock your workspace."}</p>
  <label class="lock-label" for="lp">${pin?"PIN":"Password"}</label>
  <div class="lock-entry">
   <input id="lp" type="text" inputmode="${pin?"numeric":"text"}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" ${pin?'maxlength="5"':""} aria-label="${pin?"PIN":"Password"}">
   <button id="lshow" type="button" aria-label="Hide password" title="Hide password">Hide</button>
  </div>
  <small id="lc" class="lock-hint" aria-live="polite"></small>
  <button class="pri lock-submit" id="lb" type="button">${t("unlock")}</button>
  <small id="lm" class="lock-message" role="status" aria-live="polite"></small>
  <div class="lock-footer">Your workspace is encrypted and stored on this device.</div>
 </section>`;
 document.body.append(o);
 let fails=0,until=0;
 const inp=$("#lp"),lb=$("#lb"),count=$("#lc"),msg=$("#lm");
 const go=async()=>{
  if(lb.disabled)return;
  const wait=until-Date.now();
  if(wait>0){msg.textContent=t("lk_wait").replace("{s}",Math.ceil(wait/1000));return}
  const secret=inp.value;
  if(!secret){msg.textContent=t("lk_enter");inp.focus();return}
  lb.disabled=true;msg.textContent="";
  try{
   const{key,ver}=await kdf(secret,ub(h.s),h.it);
   if(h.v&&ver!==h.v)throw new Error("credential-mismatch");
   const plain=await aesD(key,ub(h.iv),ub(h.c));
   const decoded=JSON.parse(new TextDecoder().decode(plain));
   if(!decoded||typeof decoded!=="object"||Array.isArray(decoded))throw new Error("invalid-database");
   db=decoded;K=key;o.remove();after();
  }catch(err){
   fails++;if(fails>=3)until=Date.now()+Math.min(60,2**(fails-2))*1000;
   console.warn("[Notia unlock]",err);
   msg.textContent=err?.message==="invalid-database"?"The encrypted data could not be read. Your data may be damaged.":t("lk_bad");
   inp.focus();inp.select();
  }finally{lb.disabled=false}
 };
 $("#lb").onclick=go;
 $("#lshow").onclick=()=>{const hidden=inp.type==="text";inp.type=hidden?"password":"text";$("#lshow").textContent=hidden?"Show":"Hide";$("#lshow").setAttribute("aria-label",hidden?"Show password":"Hide password");inp.focus()};
 inp.onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();go()}};
 inp.oninput=()=>{count.textContent=pin?inp.value.length+"/5":"";msg.textContent="";if(pin&&inp.value.length===5)go()};
 setTimeout(()=>inp.focus(),50);
}
async function setupLock(){const v=await mkdlg(`<h3>🔒 ${t("lk_new")}</h3><p><label><input type="radio" name="ty" value="pin" checked> ${t("lk_pin")}</label><br><label><input type="radio" name="ty" value="pw"> ${t("lk_pw")}</label></p><input type="password" id="a1" autocomplete="off" spellcheck="false" style="width:100%"><br><br><input type="password" id="a2" placeholder="${t("lk_again")}" autocomplete="off" spellcheck="false" style="width:100%"><p><small>${t("lk_warn")}</small></p><div class="sg"><button class="pri" id="ok">${t("ok")}</button><button id="cx">${t("cancel")}</button></div>`,d=>{d.q("#ok").onclick=()=>d.close(JSON.stringify([d.q("input[name=ty]:checked").value,d.q("#a1").value,d.q("#a2").value]));d.q("#cx").onclick=()=>d.close("")});
if(!v)return false;const[ty,a,b]=JSON.parse(v);if(a!=b||(ty=="pin"?!/^\d{5}$/.test(a):a.length<8)){toast(t("lk_mis"));return false}
const salt=rnd(16),{key,ver}=await kdf(a,salt,IT);db.lk={...db.lk,s:b64(salt),it:IT,v:ver,ty};K=key;REM=false;GT=Date.now();save();render();return true}
gate=()=>new Promise(async r=>{if(Date.now()-GT<3e5&&db.lk)return r(true);if(!db.lk)return r(await setupLock());const s=await secretDlg(t("lk_enter"),db.lk.ty=="pin");if(s==null)return r(false);const{ver}=await kdf(s,ub(db.lk.s),db.lk.it);if(ver==db.lk.v){GT=Date.now();r(true)}else{toast(t("lk_bad"));r(false)}});
hid=n=>db.cats.find(c=>c.id==n.cat)?.lk&&Date.now()-GT>=3e5;
document.addEventListener("click",async e=>{const l=e.target.closest("[data-lk]");if(!l)return;const c=db.cats.find(z=>z.id==l.dataset.lk);if(!c||!await gate())return;c.lk=c.lk?0:1;if(c.lk){GT=0;if(cat==c.id||cur_()?.cat==c.id){cat="all";cur=null;open(null)}}save();render()});
["mousemove","keydown","click"].forEach(v=>addEventListener(v,()=>ACT=Date.now(),{passive:true}));
setInterval(()=>{if(K&&db.lk?.min&&Date.now()-ACT>db.lk.min*6e4&&!document.hidden)lockNow();if(GT&&Date.now()-GT>=3e5){GT=0;const n=cur_();if(n&&hid(n))open(null);render()}},20000);
document.addEventListener("visibilitychange",()=>{if(document.hidden&&K&&db.lk?.hide)lockNow()});
// ---------- password vault ----------
const gen=(n=18)=>{const C="abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_=+?",o=[];while(o.length<n){const b=rnd(1)[0];if(b<256-256%C.length)o.push(C[b%C.length])}return o.join("")};
function copy(s){navigator.clipboard.writeText(s).then(()=>{toast(t("v_copied"));clearTimeout(copy.t);copy.t=setTimeout(()=>navigator.clipboard.writeText(" ").catch(()=>{}),2e4)}).catch(()=>{})}
function vault(){const el=$("#vault");if(!$("#vl2")){el.innerHTML=`<div class="sg"><h2 style="margin:0">🔐 ${t("vault")}</h2><button class="pri" id="va">+ ${t("v_add")}</button><input id="vq" type="text" placeholder="${t("search")}" autocomplete="off"></div><small>${t("v_hint")}</small><div id="vl2"></div>`;$("#vq").oninput=vlist}vlist()}
function vlist(){const q=($("#vq")?.value||"").toLowerCase();$("#vl2").innerHTML=(db.vault??=[]).filter(v=>!q||(v.site+" "+v.user).toLowerCase().includes(q)).sort((a,b)=>a.site.localeCompare(b.site)).map(v=>`<div class="vr"><div><b>${esc(v.site)}</b><br><small>${esc(v.note||"")}</small></div><div>${esc(v.user)} <button data-vc="${v.id}:u">📋</button></div><div><span data-pw="${v.id}">••••••••</span> <button data-vs="${v.id}">👁</button> <button data-vc="${v.id}:p">📋</button></div><div><button data-ve="${v.id}">✎</button> <button data-vd="${v.id}">✕</button></div></div>`).join("")}
async function vedit(id){const o=db.vault.find(v=>v.id==id)||{id:uid(),site:"",user:"",pw:"",note:""},f=(k,l,ty="text")=>`<label>${l}<br><input type="${ty}" data-f="${k}" value="${esc(o[k])}" autocomplete="off" spellcheck="false" style="width:100%"></label><br>`;
const d=document.createElement("dialog");d.innerHTML=`<h3>🔐 ${t("vault")}</h3>${f("site",t("v_site"))}${f("user",t("v_user"))}${f("pw",t("v_pass"))}<button id="gn">🎲 ${t("v_gen")}</button><br>${f("note",t("v_note"))}<div class="sg"><button class="pri" id="vo">${t("save_")}</button><button id="vx">${t("cancel")}</button></div>`;document.body.append(d);
d.querySelector("#gn").onclick=()=>d.querySelector('[data-f="pw"]').value=gen();d.querySelector("#vx").onclick=()=>d.close();d.querySelector("#vo").onclick=()=>{d.querySelectorAll("[data-f]").forEach(i=>o[i.dataset.f]=i.value);if(!o.site.trim())return;o.ts=Date.now();if(!db.vault.includes(o))db.vault.push(o);save();d.close();vlist()};d.onclose=()=>d.remove();d.showModal()}
document.addEventListener("click",async e=>{const q=s=>e.target.closest(s);if(q("#va"))return vedit();const g=(a)=>q(`[${a}]`)?.getAttribute(a);let a;
if(a=g("data-vc")){const[id,w]=a.split(":"),v=db.vault.find(z=>z.id==id);return copy(w=="u"?v.user:v.pw)}
if(a=g("data-vs")){const s=document.querySelector(`[data-pw="${a}"]`),v=db.vault.find(z=>z.id==a);s.textContent=s.textContent.includes("•")?v.pw:"••••••••";return}
if(a=g("data-ve"))return vedit(a);if(a=g("data-vd")){if(await ask(t("confirm"))){db.vault=db.vault.filter(z=>z.id!=a);save();vlist()}}});
const _r3=render;render=function(){if(tab=="vault"&&Date.now()-GT>=3e5){tab="notes";_r3();gate().then(ok=>{if(ok){tab="vault";render()}});return}_r3();$("#vault").hidden=tab!="vault";if(tab=="vault"){$$("nav button").forEach(b=>b.classList.toggle("on",b.dataset.tab=="vault"));vault()}};
// ---------- backup & restore (.ntia: NTIA0 = gzip, NTIA1 = gzip + AES-256-GCM / PBKDF2) ----------
const stamp=()=>{const d=new Date();return d.getFullYear()+p2(d.getMonth()+1)+p2(d.getDate())+"-"+p2(d.getHours())+p2(d.getMinutes())};
async function mkBackup(pass){const o={...db};delete o.lk;const raw=await gz(new TextEncoder().encode(JSON.stringify({v:1,app:"notia",ts:Date.now(),db:o})),1);if(!pass)return cat8("NTIA0",raw);const salt=rnd(16),{key}=await kdf(pass,salt,IT),{iv,ct}=await aesE(key,raw);return cat8("NTIA1",salt,iv,ct)}
async function readBackup(u8,pass){const m=new TextDecoder().decode(u8.subarray(0,5));if(m=="NTIA0")return JSON.parse(new TextDecoder().decode(await gz(u8.subarray(5))));if(m!="NTIA1")throw Error("format");const{key}=await kdf(pass,u8.slice(5,21),IT);return JSON.parse(new TextDecoder().decode(await gz(await aesD(key,u8.slice(21,33),u8.slice(33)))))}
function merge(o){const by=(a,b)=>{const m=new Map((a||[]).map(x=>[x.id,x]));(b||[]).forEach(x=>{const y=m.get(x.id);if(!y||(x.ts||0)>(y.ts||0))m.set(x.id,x)});return[...m.values()]};db.cats=by(db.cats,o.cats);db.notes=by(db.notes,o.notes);db.todos=by(db.todos,o.todos);db.vault=by(db.vault,o.vault);db.lib.books=by(db.lib.books,o.lib?.books).slice(0,10)}
async function backupDlg(){const v=await mkdlg(`<h3>${t("bk_exp")}</h3><p><label><input type="radio" name="e" value="1" checked> ${t("bk_enc")}</label><br><label><input type="radio" name="e" value="0"> ${t("bk_plain")}</label></p><input type="password" id="bp" placeholder="${t("bk_pass")}" autocomplete="off" spellcheck="false" style="width:100%"><div class="sg"><button class="pri" id="ok">${t("ok")}</button><button id="cx">${t("cancel")}</button></div>`,d=>{d.q("#ok").onclick=()=>d.close(JSON.stringify([d.q("input[name=e]:checked").value,d.q("#bp").value]));d.q("#cx").onclick=()=>d.close("")});
if(!v)return;const[e,p]=JSON.parse(v);if(e=="1"&&p.length<8)return toast(t("lk_mis"));if(e=="0"&&db.vault?.length&&!await ask(t("bk_vault")))return;
try{const d=await mkBackup(e=="1"?p:null);if(await I("save_file",{name:`Notia-${stamp()}.ntia`,data:[...d]}))toast("✓ "+t("bk_ok"))}catch(x){toast(String(x))}}
async function restore(path){try{path??=await TR.dialog.open({filters:[{name:"Notia backup",extensions:["ntia"]}]});if(!path)return;const u=new Uint8Array(await I("read_file",{path}));let pass=null;if(new TextDecoder().decode(u.subarray(0,5))=="NTIA1"){pass=await secretDlg(t("bk_pass"));if(!pass)return}
const o=await readBackup(u,pass);if(o.app!="notia")throw Error("format");merge(o.db);save();render();toast("✓ "+t("bk_done"))}catch{toast(t("bk_bad"))}}
let BP=null;async function autoBackup(){const b=db.bk;if(!b?.auto||Date.now()-(b.last||0)<20*36e5)return;let pass=null;if(b.enc){pass=BP??=await secretDlg(t("bk_pass"));if(!pass||pass.length<8)return}try{await I("backup_write",{name:`Notia-${stamp()}.ntia`,data:[...await mkBackup(pass)]});b.last=Date.now();save()}catch{}}
// ---------- updates & notifications ----------
const newer=(a,b)=>{const x=a.split(".").map(Number),y=b.split(".").map(Number);for(let i=0;i<3;i++)if((x[i]||0)!=(y[i]||0))return(x[i]||0)>(y[i]||0);return false};
async function checkUpd(manual){try{const j=await(await fetch("https://api.github.com/repos/Rizinkovic/Notia-App/releases/latest",{headers:{Accept:"application/vnd.github+json"}})).json(),v=(j.tag_name||"").replace(/^v/,"");db.upLast=Date.now();if(v&&newer(v,VER)){if(!manual&&db.upSeen==v)return;db.upSeen=v;save();const url=j.assets?.find(a=>/\.exe$/i.test(a.name))?.browser_download_url||j.html_url;notify("Notia "+v,t("up_new"));const d=$("#dlg");d.innerHTML=`<h3>Notia v${esc(v)}</h3><p>${t("up_new")}</p><div class="sg"><button class="pri" id="ud">⬇ ${t("up_dl")}</button><button id="x">${t("close")}</button></div>`;d.showModal();$("#ud").onclick=()=>open_(url);$("#x").onclick=()=>d.close()}else if(manual)toast("✓ "+t("up_ok"))}catch{if(manual)toast(t("up_fail"))}}
function notify(title,body){if(db.nt?.off)return;toast(body);try{TR.notification.sendNotification({title,body})}catch{}}
function nudge(){if(LOCKED())return;const n=db.nt??={},now=Date.now();if(!book){const k=toFinish();if(k&&pct(k)>0&&now-(n.bk||0)>8*36e5){n.bk=now;save();notify("Notia","📖 "+t("nt_book").replace("{b}",k.name).replace("{p}",pct(k)))}}
const last=Math.max(db.created||now,...db.notes.map(x=>x.ts||0));if(now-last>3*864e5&&now-(n.idle||0)>3*864e5){n.idle=now;save();notify("Notia","✍️ "+t("nt_idle"))}}
// ---------- settings & shortcuts ----------
const SK=[["Ctrl+N","New note","Nouvelle note"],["Ctrl+F","Search all notes","Chercher dans toutes les notes"],["Ctrl+Shift+F","Find inside the current note","Chercher dans la note courante"],["Ctrl+B / I / U","Bold / italic / underline","Gras / italique / souligné"],["Ctrl+K","Insert link","Insérer un lien"],["Ctrl+Alt+1 / 2 / 0","Heading 1 / Heading 2 / Normal","Titre 1 / Titre 2 / Normal"],["Ctrl+Shift+7 / 8","Numbered / bullet list (also type “- ” or “1. ”)","Liste numérotée / à puces (ou tapez « - » ou « 1. »)"],["Ctrl+Shift+L / E / R / J","Align left / center / right / justify","Aligner à gauche / centrer / droite / justifier"],["Ctrl+Shift+T","Insert table (Tab in last cell adds a row)","Insérer un tableau (Tab dans la dernière cellule ajoute une ligne)"],["Ctrl+Shift+M","Math formula","Formule mathématique"],["Ctrl+Shift+D","Drawing / diagram","Dessin / diagramme"],["Ctrl+Shift+G","Chart","Graphique"],["Ctrl+P","Print","Imprimer"],["Ctrl+S","Save now","Enregistrer maintenant"],["Ctrl+Shift+B","Export a backup","Exporter une sauvegarde"],["Ctrl+1 / 2 / 3 / 4","Notes / Tasks / Library / Passwords","Notes / Tâches / Bibliothèque / Mots de passe"],["Ctrl+,","Settings","Paramètres"],["Ctrl+Alt+L","Lock Notia","Verrouiller Notia"],
["← / → · PgUp / PgDn","Reader: previous / next page","Lecteur : page précédente / suivante"],["↓ / ↑ · Space","Reader: keep reading (auto next page at the end)","Lecteur : continuer la lecture (page suivante automatique)"],["Home / End","Reader: first / last page","Lecteur : première / dernière page"],["Ctrl+L","Reader: full screen (Esc to exit)","Lecteur : plein écran (Échap pour quitter)"],["Ctrl+F","Reader: search in book","Lecteur : chercher dans le livre"],["T","Reader: table of contents","Lecteur : table des matières"],["H","Reader: highlight selection","Lecteur : surligner la sélection"],["Ctrl+D","Reader: bookmark page","Lecteur : marquer la page"],["Ctrl + / Ctrl −","Reader: zoom (or Ctrl+wheel)","Lecteur : zoom (ou Ctrl+molette)"]];
async function settings(){const d=$("#dlg"),on=!!db.lk,fr=db.lang=="fr";let as=false;try{as=await TR.autostart.isEnabled()}catch{}
d.className="big";d.innerHTML=`<h2>⚙ ${t("settings")}</h2>
<details open><summary>${t("st_gen")}</summary><p><label><input type="checkbox" id="s_as" ${as?"checked":""}> ${t("st_start")}</label></p><p><label><input type="checkbox" id="s_nt" ${db.nt?.off?"":"checked"}> ${t("nt_on")}</label></p><p><label><input type="checkbox" id="s_up" ${db.upc===0?"":"checked"}> ${t("up_chk")}</label> <button id="s_upn">${t("up_now")}</button></p><p><button id="s_ab">ⓘ ${t("about")}</button></p></details>
<details><summary>${t("st_sec")}</summary><p><b>${on?t("lk_on"):t("lk_off")}</b></p><div class="sg"><button id="s_lk">${t("lk_set")}</button>${on?`<button id="s_lr">${t("lk_rm")}</button><button id="s_ln">${t("lk_now")}</button>`:""}</div>
${on?`<p><label>${t("lk_auto")} <input type="number" id="s_min" min="0" max="240" value="${db.lk.min??10}" style="width:70px"></label></p><p><label><input type="checkbox" id="s_hd" ${db.lk.hide?"checked":""}> ${t("lk_hide")}</label></p>`:""}<p><label><input type="checkbox" id="s_pv" ${PREF.priv===0?"":"checked"}> ${t("priv")}</label></p></details>
<details><summary>${t("st_bk")}</summary><div class="sg"><button id="s_be">${t("bk_exp")}</button><button id="s_br">${t("bk_res")}</button></div><p><label><input type="checkbox" id="s_ba" ${db.bk?.auto?"checked":""}> ${t("bk_auto")}</label><br><label><input type="checkbox" id="s_bn" ${db.bk?.enc?"checked":""}> ${t("bk_autoenc")}</label></p><p><small>${t("bk_note")}</small></p></details>
<details><summary>${t("st_key")}</summary><table class="kt">${SK.map(k=>`<tr><td><span class="kb">${esc(k[0])}</span></td><td>${esc(k[fr?2:1])}</td></tr>`).join("")}</table></details><div class="sg"><button id="x">${t("close")}</button></div>`;d.showModal();
const B=(i,f)=>{const e=$("#"+i);e&&(e.onclick=f)},C=(i,f)=>{const e=$("#"+i);e&&(e.onchange=f)};B("x",()=>d.close());B("s_ab",()=>{d.close();$("#about").click()});B("s_upn",()=>checkUpd(true));B("s_lk",async()=>{if(db.lk&&!await gate())return;if(await setupLock())settings()});
B("s_lr",async()=>{if(!await gate())return;db.lk=null;K=null;REM=true;clearTimeout(save.t);_sv();toast("🔓");settings()});B("s_ln",lockNow);B("s_be",backupDlg);B("s_br",()=>restore());
C("s_as",e=>TR.autostart[e.target.checked?"enable":"disable"]());C("s_nt",e=>{(db.nt??={}).off=!e.target.checked;save()});C("s_up",e=>{db.upc=e.target.checked?1:0;save()});C("s_min",e=>{db.lk.min=Math.max(0,+e.target.value||0);save()});C("s_hd",e=>{db.lk.hide=e.target.checked;save()});
C("s_pv",e=>{PREF.priv=e.target.checked?1:0;save();I("privacy",{on:!!PREF.priv}).catch(()=>{})});C("s_ba",e=>{(db.bk??={}).auto=e.target.checked;save();autoBackup()});C("s_bn",e=>{(db.bk??={}).enc=e.target.checked;save()})}
$("#dlg").addEventListener("close",()=>$("#dlg").className="");
document.addEventListener("click",e=>{if(e.target.closest("#gear"))settings()});
addEventListener("keydown",e=>{if(!e.ctrlKey||$("#ls"))return;const K_=e.key.toLowerCase(),f=fn=>{e.preventDefault();fn()};if(e.altKey&&K_=="l")return f(lockNow);if(K_==","&&!e.shiftKey)return f(settings);
if(!e.shiftKey&&!e.altKey&&"1234".includes(e.key)&&e.key.length==1)return f(()=>{if(window.book)closeBook();tab=["notes","tasks","lib","vault"][e.key-1];render()});if(K_=="s"&&!e.shiftKey)return f(()=>{save();toast("✓ "+t("saved"))});if(K_=="b"&&e.shiftKey)return f(backupDlg)},true);
// ---------- boot ----------
function boot2(){db.cats?.forEach(c=>{delete c.lk});db.created??=Date.now();db.lib??={books:[],secs:0,view:"flow"};I("privacy",{on:PREF.priv!==0}).catch(()=>{});setTimeout(()=>{autoBackup();if(db.upc!==0&&Date.now()-(db.upLast||0)>20*36e5)checkUpd(false)},4000);setTimeout(nudge,20000);setInterval(nudge,30*6e4);
if(FRESH&&!SEALED)I("backup_list").then(async l=>{if(l.length&&await ask(t("bk_found")))restore(l[0][1])}).catch(()=>{})}
try{TR.event.listen("open-file",e=>{LOCKED()?PEND=e.payload:openExt(e.payload)})}catch{}
I("take_open_file").then(p=>{if(p)LOCKED()?PEND=p:openExt(p)}).catch(()=>{});
if(SEALED)lockScreen();else boot2();
render();

/* Keep unexpected runtime failures visible and recoverable instead of leaving a silent, broken-looking window. */
(()=>{
 let last="",lastAt=0,repeat=0;
 function reportRuntimeError(message,source,line,col){
  try{if(typeof save==="function")save()}catch{}
  const now=Date.now(),key=String(message||"Unexpected application error");
  if(key===last&&now-lastAt<10000)repeat++;else repeat=1;
  last=key;lastAt=now;
  console.error("[Notia runtime]",key,source||"",line||"",col||"");
  let bar=document.querySelector("#runtime-error");
  if(!bar){
   bar=document.createElement("div");bar.id="runtime-error";
   bar.innerHTML='<span id="runtime-error-text"></span><button type="button" id="runtime-retry">Reload Notia</button><button type="button" id="runtime-dismiss" aria-label="Dismiss">×</button>';
   document.body.append(bar);
   bar.querySelector("#runtime-retry").onclick=()=>location.reload();
   bar.querySelector("#runtime-dismiss").onclick=()=>bar.remove();
  }
  const detail=key.length>180?key.slice(0,177)+"…":key;
  bar.querySelector("#runtime-error-text").textContent="Notia hit an unexpected error"+(repeat>1?" ("+repeat+" times)":"")+": "+detail;
 }
 addEventListener("error",e=>reportRuntimeError(e.message,e.filename,e.lineno,e.colno));
 addEventListener("unhandledrejection",e=>{
  const reason=e.reason,message=reason?.message||String(reason||"Unexpected asynchronous error");
  reportRuntimeError(message);
 });
})();
