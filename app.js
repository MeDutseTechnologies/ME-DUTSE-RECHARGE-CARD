// ME DUTSE TECH — Supabase-connected reseller portal
const SUPABASE_URL="https://uxdqitosmbjyatukrhlh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY="sb_publishable_8JiuEhnxLw7HfPSEBGRBhA_X-vTAOcw";
if(!window.supabase?.createClient){const loader=document.querySelector("#appLoading");if(loader){loader.innerHTML="<b>ME DUTSE TECH</b><small>Unable to load secure connection. Check your internet and reload.</small>"}throw new Error("Supabase client library did not load");}
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY);
const withTimeout=(promise,ms=20000)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error("Connection timed out. Check your internet and reload.")),ms))]);
const $=s=>document.querySelector(s);
function applyPortalTheme(theme){
 const dark=theme==="dark";
 document.documentElement.dataset.theme=dark?"dark":"light";
 const button=$("#themeToggle");
 if(button){button.textContent=dark?"☀ Light Mode":"☾ Dark Mode";button.setAttribute("aria-pressed",String(dark));button.setAttribute("aria-label",dark?"Switch to light theme":"Switch to dark theme");}
 try{localStorage.setItem("medutse-theme",dark?"dark":"light")}catch(_){}
}
function initPortalTheme(){
 let theme="light";
 try{theme=localStorage.getItem("medutse-theme")==="dark"?"dark":"light"}catch(_){}
 applyPortalTheme(theme);
}

const message=$("#message"),authMessage=$("#authMessage"),valueInput=$("#value"),quantityInput=$("#quantity"),totalAmount=$("#totalAmount");
let selectedNetwork="mtn",authMode="login",currentUser=null,currentProfile=null,currentIsAdmin=false,currentCanManageAccounts=false,currentAdminRole="admin",resellerPriceMap={};
let gsubzSecurityEvidence={};
const naira=n=>new Intl.NumberFormat("en-NG",{style:"currency",currency:"NGN",minimumFractionDigits:2}).format(Number(n||0));
function showMessage(t,e=false){message.textContent=t;message.classList.toggle("error",e)}
async function getOrderInvokeError(error){
 let payload=null;
 try{if(error?.context?.json)payload=await error.context.json();else if(error?.context?.text){const raw=await error.context.text();payload=JSON.parse(raw)}}catch(_){}
 const code=payload?.code||"";
 if(code==="INSUFFICIENT_BALANCE")return payload.error||"Insufficient wallet balance. Please fund your wallet before placing this order.";
 if(code==="PRICE_NOT_CONFIGURED")return payload.error||"This e-PIN price is not available. Please contact the administrator.";
 if(code==="WALLET_NOT_FOUND")return payload.error||"Your wallet account could not be found. Please contact support.";
 if(code==="ACCOUNT_NOT_ACTIVE")return payload.error||"Your reseller account is not active for e-PIN orders. Please contact support.";
 if(code==="SERVER_PERMISSION_ERROR")return payload.error||"The order service is temporarily unavailable. No wallet debit was completed.";
 if(payload?.error)return payload.error;
 const msg=String(error?.message||"");
 if(msg.includes("Edge Function returned a non-2xx status code"))return "The order could not be completed. The server returned an error. No wallet debit was confirmed; contact support if this continues.";
 return msg||"Order could not be submitted. Please try again later.";
}
function showAuthMessage(t,e=false){authMessage.textContent=t;authMessage.classList.toggle("error",e)}
function normalizePhone(raw){const d=String(raw||"").replace(/\D/g,"");if(d.startsWith("234")&&d.length===13)return "+"+d;if(d.startsWith("0")&&d.length===11)return "+234"+d.slice(1);if(d.length===10)return "+234"+d;return null}
async function phoneLoginEmail(phone){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(phone));const h=Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,"0")).join("");return "u"+h.slice(0,32)+"@login.medutsetech.invalid"}
function updateTotal(){const unit=Number(resellerPriceMap[selectedNetwork+"_"+Number(valueInput.value)]||0);const q=Math.max(0,Number(quantityInput.value)||0);totalAmount.textContent=unit>0?naira(unit*q):"Price not configured";}
function setAuthMode(mode){authMode=mode;const signup=mode==="signup";$("#loginTab").classList.toggle("active",!signup);$("#signupTab").classList.toggle("active",signup);$("#nameField").hidden=!signup;$("#authTitle").textContent=signup?"Create your reseller account":"Sign in to your account";$("#authSubtitle").textContent=signup?"Enter your details to register as a reseller.":"Enter your phone number and password to continue." ;$("#authSubmit").textContent=signup?"Create Account":"Sign In";$("#authPassword").autocomplete=signup?"new-password":"current-password";showAuthMessage("")}
function showPendingApproval(){$(".app-shell").hidden=true;$("#authScreen").hidden=false;showAuthMessage("Your account is awaiting admin approval. Wallet funding and orders will be available after approval.");let b=$("#authLogout");if(!b){b=document.createElement("button");b.id="authLogout";b.type="button";b.className="btn btn-outline-dark btn-block";b.textContent="Sign Out";$("#authForm").after(b);b.addEventListener("click",async()=>{await db.auth.signOut();b.remove();showAuthMessage("You have signed out.")})}}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function updateDashboard(p,w,orders){$(".balance-card .stat-value").textContent=naira(w?.balance||0);const c=document.querySelectorAll(".stats-grid .stat-card");c[1].querySelector(".stat-value").textContent=orders.length;c[2].querySelector(".stat-value").textContent=orders.reduce((n,o)=>n+Number(o.delivered_quantity||0),0);c[3].querySelector(".stat-value").textContent=naira(0);const name=[p.first_name,p.surname].filter(Boolean).join(" ")||p.full_name||"Reseller";$(".side-user b").textContent=name;$(".side-user small").textContent=p.phone||"";$(".top-user b").textContent=name;$(".top-user small").textContent="Account: "+p.account_status;$(".top-avatar").textContent=name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();const list=$(".recent-panel .empty-state");if(orders.length){list.innerHTML=orders.slice(0,8).map(o=>`<div class="order-row"><span><b>${safe(o.network.toUpperCase())} ₦${safe(o.denomination)}</b><small>${safe(o.quantity)} PIN · ${new Date(o.created_at).toLocaleString("en-NG")}</small></span><span class="order-meta"><b>${naira(o.total_amount)}</b><small>${safe(o.status)}</small><div class="voucher-actions"><button class="voucher-action-btn open-voucher-pdf" data-order-id="${safe(o.id)}" type="button" aria-label="Open voucher PDF"><span class="voucher-action-icon" aria-hidden="true">↗</span><span>Open PDF</span></button><button class="voucher-action-btn share share-voucher-pdf" data-order-id="${safe(o.id)}" type="button" aria-label="Share voucher PDF"><span class="voucher-action-icon" aria-hidden="true">⌯</span><span>Share PDF</span></button></div></span></div>`).join("");list.querySelectorAll(".open-voucher-pdf").forEach(b=>b.addEventListener("click",()=>openOrderVoucherPdf(b.dataset.orderId)));list.querySelectorAll(".share-voucher-pdf").forEach(b=>b.addEventListener("click",()=>shareOrderVoucherPdf(b.dataset.orderId)))}else list.innerHTML='<span class="empty-icon">▤</span><b>No orders yet</b><p>Your recent orders will appear here.</p>'}
function resetDashboardMode(){const shell=$(".app-shell");shell.classList.remove("admin-mode");shell.classList.add("customer-mode");document.querySelectorAll(".admin-only-nav").forEach(a=>a.remove());document.querySelectorAll(".side-nav .nav-link").forEach(a=>a.hidden=false);$(".demo-alert").hidden=false;$(".stats-grid").hidden=false;$(".content-grid").hidden=false;$("#fundingPanel").hidden=true;$("#orders").hidden=false;$("#adminFundingPanel").hidden=true;$("#adminAccountsPanel").hidden=true;$("#adminAnalyticsPanel").hidden=true;$("#adminTransactionsPanel").hidden=true;$("#transactionHistoryPanel").hidden=true;$("#myProfile").hidden=true;document.querySelectorAll(".admin-module-placeholder").forEach(x=>x.hidden=true);$("#adminPricingShortcut").hidden=true;$("#networkPricingPanel").hidden=true;$(".page-heading .eyebrow").textContent="RESELLER DASHBOARD";$(".page-heading h1").innerHTML="Welcome to <span>ME DUTSE TECH</span>";$(".page-heading .subheading").textContent="Here is a summary of your account and activity.";}
async function loadDashboard(user){currentUser=user;resetDashboardMode();const [{data:p,error:pe},{data:w,error:we},{data:o,error:oe},{data:r,error:re}]=await withTimeout(Promise.all([db.from("profiles").select("id,first_name,surname,full_name,phone,account_status").eq("id",user.id).single(),db.from("wallets").select("balance,currency").eq("user_id",user.id).maybeSingle(),db.from("orders").select("id,network,denomination,quantity,total_amount,status,delivered_quantity,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(30),db.from("admin_roles").select("role").eq("user_id",user.id)]));if(pe){$("#appLoading")?.remove();$("#authScreen").hidden=false;return showAuthMessage("Unable to load your account profile. Please sign in again or contact support.",true)}currentProfile=p;if(re){$("#appLoading")?.remove();$(".app-shell").hidden=true;$("#authScreen").hidden=false;return showAuthMessage("Unable to verify account permissions. Check your connection and try again.",true)}currentIsAdmin=!!(r&&r.length);currentAdminRole=(r||[]).some(x=>x.role==="super_admin")?"Super Admin":((r||[])[0]?.role==="admin"?"Admin":"Staff Admin");currentCanManageAccounts=!!(r||[]).some(x=>["super_admin","admin"].includes(x.role));if(p.account_status==="suspended"&&!currentIsAdmin){await db.auth.signOut();currentUser=null;$("#authScreen").hidden=false;return showAuthMessage("Your reseller account is suspended. Please contact ME DUTSE TECH support.",true)}await loadResellerPrices();$("#authScreen").hidden=true;$(".app-shell").hidden=false;updateDashboard(p,w||{balance:0},o||[]);if(!currentIsAdmin)await loadCustomerOrderAttempts();$("#adminFundingPanel").hidden=!currentIsAdmin;$("#adminAccountsPanel").hidden=!currentCanManageAccounts;if(currentIsAdmin){configureAdminDashboard();$(".page-heading .eyebrow").textContent="ADMIN DASHBOARD";$(".page-heading h1").innerHTML="Welcome to <span>ME DUTSE TECH ADMIN</span>";$(".page-heading .subheading").textContent="Manage reseller accounts, wallet funding and portal operations.";await loadAdminFunding();await loadAdminAnalytics();await loadAdminTransactions();if(currentCanManageAccounts)await loadAdminAccounts();await loadAdminCustomers();await loadAdminOrders();await loadGsubzBalance();await loadAdminRoles();await loadAdminAuditLogs();await loadSecurityChecks();await loadAdminPricing()}if(we)showMessage("Wallet information is temporarily unavailable.",true);if(oe)showMessage("Your account is connected, but order history could not be loaded.",true);$("#appLoading")?.remove()}
function configureAdminDashboard(){toggleAccountMenu(false);document.querySelector(".app-shell").classList.add("admin-mode");$(".side-user b").textContent=currentAdminRole;$(".side-user small").textContent=currentUser?.phone||"Administrator account";$(".top-user b").textContent=currentAdminRole;$(".top-user small").textContent="Administration";$(".top-avatar").textContent="AD";document.querySelectorAll(".side-nav .nav-link").forEach(a=>{a.hidden=true});const nav=$(".side-nav");const items=[["#adminDashboard","Dashboard"],["#adminTransactionsPanel","Transaction History"],["#adminAccountsPanel","Reseller Accounts"],["#customerManagementPanel","Customer Management"],["#ordersManagementPanel","Orders Management"],["#adminFundingPanel","Wallet & Funding"],["#adminAnalyticsPanel","Profit & Sales Analytics"],["#networkPricingPanel","Network & Pricing"],["#supplierManagementPanel","Supplier Management"],["#reportsExportPanel","Reports & Export"],["#adminRolesPanel","Admin Roles"],["#securitySettingsPanel","Security & Settings"]];items.forEach(([href,label])=>{let a=nav.querySelector('a[href="'+href+'"]');if(!a){a=document.createElement("a");a.className="nav-link admin-only-nav";a.href=href;a.innerHTML='<span class="nav-icon">▤</span> '+label;nav.append(a)}a.hidden=false});document.querySelectorAll(".demo-alert,.stats-grid,.content-grid,#fundingPanel,#orders").forEach(el=>el.hidden=true);$("#adminAccountsPanel").hidden=false;$("#customerOrderIssuesPanel").hidden=true;$("#adminFundingPanel").hidden=false;$("#adminAnalyticsPanel").hidden=false;$("#adminTransactionsPanel").hidden=false;$("#transactionHistoryPanel").hidden=true;$("#auditLogsPanel").hidden=false;document.querySelectorAll(".admin-module-placeholder").forEach(x=>x.hidden=false);$("#adminPricingShortcut").hidden=false;$("#networkPricingPanel").hidden=true;$("#myProfile").hidden=true;$("#sideAccountMenuToggle").hidden=false}
async function refreshSession(){try{const {data:{session},error}=await withTimeout(db.auth.getSession(),15000);if(error)throw error;if(session?.user){await loadDashboard(session.user)}else{$("#appLoading")?.remove();$("#authScreen").hidden=false;$(".app-shell").hidden=true}}catch(e){$("#appLoading")?.remove();$(".app-shell").hidden=true;$("#authScreen").hidden=false;showAuthMessage(e?.message?.includes("timed out")?"Connection is taking too long. Check your internet, then reload the page.":"Unable to restore your session. Please sign in again.",true)}}
initPortalTheme();
$("#themeToggle").addEventListener("click",()=>applyPortalTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));
$("#loginTab").addEventListener("click",()=>setAuthMode("login"));$("#signupTab").addEventListener("click",()=>setAuthMode("signup"));
$("#authForm").addEventListener("submit",async e=>{e.preventDefault();const phone=normalizePhone($("#authPhone").value),password=$("#authPassword").value,first=$("#firstName").value.trim(),surname=$("#surname").value.trim();if(!phone)return showAuthMessage("Enter a valid Nigerian phone number.",true);if(password.length<8)return showAuthMessage("Password must be at least 8 characters.",true);if(authMode==="signup"&&(!first||!surname))return showAuthMessage("Enter both your first name and surname.",true);const email=await phoneLoginEmail(phone);$("#authSubmit").disabled=true;showAuthMessage("Connecting to your account...");try{if(authMode==="signup"){const {data,error}=await db.auth.signUp({email,password,options:{data:{first_name:first,surname,full_name:first+" "+surname,phone}}});if(error)throw error;if(!data.session){showAuthMessage("Email confirmation is still enabled in Supabase. Disable Confirm email in Authentication settings to use phone and password without OTP.",true);return}await loadDashboard(data.user)}else{const {data,error}=await db.auth.signInWithPassword({email,password});if(error)throw error;await loadDashboard(data.user)}}catch(err){const m=String(err.message||"An unexpected error occurred.");showAuthMessage(m.includes("already registered")||m.includes("already been registered")?"This phone number already has an account. Please sign in.":m,true)}finally{$("#authSubmit").disabled=false}});
$("#logoutBtn").addEventListener("click",async()=>{await db.auth.signOut();currentUser=null;currentIsAdmin=false;$(".app-shell").hidden=true;$("#authScreen").hidden=false;showAuthMessage("You have signed out.")});
// Session restoration is handled once by refreshSession(); login/signup handlers load the account directly.
document.querySelectorAll(".network-option").forEach(b=>b.addEventListener("click",()=>{selectedNetwork=b.dataset.network;document.querySelectorAll(".network-option").forEach(x=>x.classList.toggle("selected",x===b));updateTotal();showMessage("")}));
function updateQuantityRules(){const min=10;quantityInput.min=String(min);if(Number(quantityInput.value)<min)quantityInput.value=String(min);const hint=$("#quantityHint");if(hint)hint.textContent="GSUBZ minimum: 10 PINs for all denominations.";updateTotal()}valueInput.addEventListener("change",updateQuantityRules);quantityInput.addEventListener("input",updateTotal);
function openFunding(){$("#fundingPanel").hidden=false;$("#fundingPanel").scrollIntoView({behavior:"smooth",block:"start"})}
$("#fundBtn").addEventListener("click",openFunding);$("#quickFund").addEventListener("click",openFunding);$("#closeFunding").addEventListener("click",()=>$("#fundingPanel").hidden=true);
function fundingMessage(t,e=false){$("#fundingMessage").textContent=t;$("#fundingMessage").classList.toggle("error",e)}
$("#copyAccount").addEventListener("click",async()=>{try{await navigator.clipboard.writeText("0679863633");$("#copyAccount").textContent="Copied";setTimeout(()=>$("#copyAccount").textContent="Copy",1800)}catch{fundingMessage("Please copy the account number manually.")}});
$("#fundingForm").addEventListener("submit",async e=>{e.preventDefault();if(!currentUser)return fundingMessage("Please sign in first.",true);const amount=Number($("#fundAmount").value),file=$("#fundReceipt").files[0],ref=$("#fundReference").value.trim();if(!Number.isFinite(amount)||amount<100)return fundingMessage("Minimum funding amount is ₦100.",true);if(!file)return fundingMessage("Upload your transfer receipt.",true);if(file.size>5*1024*1024)return fundingMessage("Receipt must be 5 MB or smaller.",true);if(!["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type))return fundingMessage("Use JPG, PNG, WEBP or PDF format.",true);$("#submitFunding").disabled=true;fundingMessage("Uploading receipt and submitting request...");try{const ext=(file.name.split(".").pop()||"file").toLowerCase().replace(/[^a-z0-9]/g,"");const path=currentUser.id+"/"+crypto.randomUUID()+"."+ext;const {error:up}=await db.storage.from("funding-receipts").upload(path,file,{contentType:file.type,upsert:false});if(up)throw up;const {error:ins}=await db.from("funding_requests").insert({user_id:currentUser.id,amount,transfer_reference:ref||null,receipt_path:path,status:"pending"});if(ins){await db.storage.from("funding-receipts").remove([path]);throw ins}fundingMessage("Funding request submitted. A ₦50 service charge will be deducted; the remaining amount will be credited after admin verifies the receipt.");$("#fundingForm").reset();if(currentIsAdmin)await loadAdminFunding()}catch(err){fundingMessage(err.message||"Unable to submit funding request.",true)}finally{$("#submitFunding").disabled=false}});
function showProfile(section="profile"){if(!currentProfile)return;$("#myProfile").hidden=false;$("#adminAnalyticsPanel").hidden=true;$("#adminAccountsPanel").hidden=true;$("#adminFundingPanel").hidden=true;document.querySelectorAll(".admin-module-placeholder").forEach(x=>x.hidden=true);$("#profileFullName").value=currentProfile.full_name||[currentProfile.first_name,currentProfile.surname].filter(Boolean).join(" ");$("#profilePhone").value=currentProfile.phone||"";$("#profileDisplayName").textContent=currentProfile.full_name||[currentProfile.first_name,currentProfile.surname].filter(Boolean).join(" ")||"Customer";$("#profileDisplayEmail").textContent="medutsetechnologies@gmail.com";$("#profileInitial").textContent=($("#profileDisplayName").textContent.trim()[0]||"U").toUpperCase();$("#profileAccountStatus").textContent=currentProfile.account_status||"Unknown";$("#kycStatus").textContent="Optional verification is not available yet. Do not submit NIN or BVN until secure verification is enabled.";if(section==="edit")$("#profileFullName").focus();if(section==="password")$("#newPassword").focus();if(section==="privacy"){$("#privacyPolicyText").hidden=false;$("#privacyPolicyText").scrollIntoView({behavior:"smooth",block:"center"})}if(section==="delete")$("#deleteAccountBtn").focus();if(section==="settings")$("#profileAccountStatus").scrollIntoView({behavior:"smooth",block:"center"});$("#myProfile").scrollIntoView({behavior:"smooth",block:"start"})}
function toggleAccountMenu(force){const menu=$("#accountMenu");const open=typeof force==="boolean"?force:menu.hidden;menu.hidden=!open;$("#topAccountMenuToggle").setAttribute("aria-expanded",String(open));$("#sideAccountMenuToggle").setAttribute("aria-expanded",String(open))}
$("#topAccountMenuToggle").addEventListener("click",()=>toggleAccountMenu());
$("#sideAccountMenuToggle").addEventListener("click",()=>toggleAccountMenu());
document.querySelectorAll("[data-account-action]").forEach(b=>b.addEventListener("click",()=>{toggleAccountMenu(false);showProfile(b.dataset.accountAction)}));
document.addEventListener("click",e=>{if(!e.target.closest("#accountMenu")&&!e.target.closest("#topAccountMenuToggle")&&!e.target.closest("#sideAccountMenuToggle"))toggleAccountMenu(false)});
$("#editProfileForm").addEventListener("submit",async e=>{e.preventDefault();const full=$("#profileFullName").value.trim();if(!full)return;const parts=full.split(/\\s+/);const {error}=await db.from("profiles").update({full_name:full,first_name:parts[0],surname:parts.slice(1).join(" ")}).eq("id",currentUser.id);if(error){$("#profileMessage").textContent="Unable to save profile: "+error.message;return}currentProfile={...currentProfile,full_name:full,first_name:parts[0],surname:parts.slice(1).join(" ")};$("#profileMessage").textContent="Profile updated successfully.";$("#profileDisplayName").textContent=full;document.querySelector(".side-user b").textContent=full});
$("#changePasswordForm").addEventListener("submit",async e=>{e.preventDefault();const p=$("#newPassword").value,c=$("#confirmPassword").value;if(p.length<8){$("#passwordMessage").textContent="Password must be at least 8 characters.";return}if(p!==c){$("#passwordMessage").textContent="Passwords do not match.";return}const {error}=await db.auth.updateUser({password:p});if(error){$("#passwordMessage").textContent="Password update failed: "+error.message;return}$("#passwordMessage").textContent="Password updated successfully.";$("#changePasswordForm").reset()});
$("#privacyPolicyBtn").addEventListener("click",()=>{$("#privacyPolicyText").hidden=!$("#privacyPolicyText").hidden});
$("#deleteAccountBtn").addEventListener("click",()=>alert("Account deletion is not enabled yet. Please contact ME DUTSE TECH support to request account closure. Your account and transaction records will not be deleted by this button."));

async function loadCustomerTransactions(){if(!currentUser)return;const host=$("#customerTransactionsList");host.innerHTML="<p>Loading your transactions...</p>";const [tx,orders,funds]=await Promise.all([db.from("wallet_transactions").select("id,transaction_type,amount,status,reference,description,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(100),db.from("orders").select("id,network,denomination,quantity,total_amount,status,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(100),db.from("funding_requests").select("id,amount,status,transfer_reference,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(100)]);const err=tx.error||orders.error||funds.error;if(err){host.textContent="Unable to load transaction history: "+err.message;return}const rows=[...(tx.data||[]).map(x=>({kind:"Wallet "+x.transaction_type,title:x.description||("Wallet "+x.transaction_type),detail:x.reference||"Wallet transaction",amount:x.amount,status:x.status,date:x.created_at})),...(orders.data||[]).map(x=>({kind:"e-PIN order",title:(x.network||"").toUpperCase()+" ₦"+x.denomination,detail:x.quantity+" PIN · Order "+x.id.slice(0,8),amount:x.total_amount,status:x.status,date:x.created_at})),...(funds.data||[]).map(x=>({kind:"Funding request",title:"Wallet funding",detail:x.transfer_reference||"Bank transfer",amount:x.amount,status:x.status,date:x.created_at}))].sort((a,b)=>new Date(b.date)-new Date(a.date));if(!rows.length){host.innerHTML="<p>No transactions yet. Your wallet activity and e-PIN orders will appear here.</p>";return}host.innerHTML=rows.map(x=>'<article class="transaction-row"><div class="transaction-main"><b>'+safe(x.title)+'</b><small>'+safe(x.kind)+' · '+safe(x.detail)+'<br>'+new Date(x.date).toLocaleString("en-NG")+'</small></div><div class="transaction-amount">'+naira(x.amount)+'</div><div class="transaction-status '+safe(x.status)+'">'+safe(x.status)+'</div></article>').join("")}
async function loadAdminTransactions(){
 if(!currentIsAdmin)return;
 const epinHost=$("#adminEpinTransactionsList"),walletHost=$("#adminWalletTransactionsList");
 epinHost.innerHTML="<p>Loading e-PIN transactions...</p>";
 walletHost.innerHTML="<p>Loading wallet funding transactions...</p>";
 const [tx,orders,funds]=await Promise.all([
  db.from("wallet_transactions").select("id,user_id,transaction_type,amount,status,reference,description,created_at").order("created_at",{ascending:false}).limit(500),
  db.from("orders").select("id,user_id,network,denomination,quantity,total_amount,status,created_at").order("created_at",{ascending:false}).limit(500),
  db.from("funding_requests").select("id,user_id,amount,status,transfer_reference,created_at").order("created_at",{ascending:false}).limit(500)
 ]);
 const err=tx.error||orders.error||funds.error;
 if(err){epinHost.textContent="Unable to load transactions.";walletHost.textContent="Unable to load transactions.";return}
 const ledger=tx.data||[];
 const isEpinLedger=x=>/debit|refund/i.test(String(x.transaction_type||""))||/epin|e-pin/i.test(String(x.reference||"")+" "+String(x.description||""));
 const isWalletCredit=x=>/credit|deposit|fund/i.test(String(x.transaction_type||""))&&!isEpinLedger(x);
 const epinRows=[
  ...(orders.data||[]).map(x=>({...x,kind:"e-PIN order",title:(x.network||"").toUpperCase()+" ₦"+x.denomination,detail:x.quantity+" PIN · Order "+x.id.slice(0,8),amount:x.total_amount})),
  ...ledger.filter(isEpinLedger).map(x=>({...x,kind:"Wallet "+x.transaction_type,title:x.description||("Wallet "+x.transaction_type),detail:x.reference||"e-PIN wallet entry"}))
 ].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 const walletRows=[
  ...(funds.data||[]).map(x=>({...x,kind:"Funding request",title:"Wallet deposit request",detail:x.transfer_reference||"Bank transfer"})),
  ...ledger.filter(isWalletCredit).map(x=>({...x,kind:"Wallet "+x.transaction_type,title:x.description||"Wallet credit",detail:x.reference||"Wallet funding"}))
 ].sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));
 const ids=[...new Set([...epinRows,...walletRows].map(x=>x.user_id).filter(Boolean))];
 const {data:profiles,error:pe}=ids.length?await db.from("profiles").select("id,first_name,surname,full_name,phone").in("id",ids):{data:[],error:null};
 if(pe){epinHost.textContent="Unable to load customer details.";walletHost.textContent="Unable to load customer details.";return}
 const map=new Map((profiles||[]).map(p=>[p.id,p]));
 const render=(rows,host,empty)=>{if(!rows.length){host.innerHTML="<p>"+empty+"</p>";return}
 host.innerHTML=rows.map(x=>{const p=map.get(x.user_id)||{},name=[p.first_name,p.surname].filter(Boolean).join(" ")||p.full_name||"Customer",status=String(x.status||"unknown").toLowerCase(),stamp=new Date(x.created_at);return '<article class="admin-transaction-card"><div class="admin-transaction-top"><div class="admin-transaction-product"><b>'+safe(x.title)+'</b><small>'+safe(x.kind)+' · '+safe(x.detail||"—")+'</small></div><span class="admin-transaction-status '+safe(status)+'">'+safe(status)+'</span></div><div class="admin-transaction-customer"><b>'+safe(name)+'</b><span>'+safe(p.phone||"No phone") +'</span></div><div class="admin-transaction-footer"><span>'+naira(x.amount)+'</span><time>'+stamp.toLocaleString("en-NG") +'</time></div></article>'}).join("")};
 render(epinRows,epinHost,"No e-PIN transactions found.");
 render(walletRows,walletHost,"No wallet funding transactions found.");
}
$("#refreshCustomerTransactions").addEventListener("click",loadCustomerTransactions);document.querySelector('a[href="#transactionHistoryPanel"]').addEventListener("click",()=>{$("#transactionHistoryPanel").hidden=false;loadCustomerTransactions()});$("#refreshAdminTransactions").addEventListener("click",loadAdminTransactions);

async function loadAdminFunding(){if(!currentIsAdmin)return;const host=$("#adminFundingList");host.innerHTML="<p>Loading requests...</p>";const {data,error}=await db.from("funding_requests").select("id,user_id,amount,service_charge,transfer_reference,receipt_path,created_at,status").eq("status","pending").order("created_at",{ascending:true}).limit(100);if(error){host.textContent="Unable to load funding requests: "+error.message;return}if(!data?.length){host.innerHTML="<p>There are no pending funding requests.</p>";return}host.innerHTML=data.map(r=>{const fee=Number(r.service_charge||0),net=Number(r.amount)-fee;return `<article class="admin-funding-row"><div><b>Transfer: ${naira(r.amount)}</b><small>Wallet credit: ${naira(net)} · Fee: ${naira(fee)}</small><small>Customer ID: ${safe(r.user_id)}</small><small>Reference: ${safe(r.transfer_reference||"Not provided")}</small><small>${new Date(r.created_at).toLocaleString("en-NG")}</small></div><div class="admin-funding-actions"><button class="receipt-link" data-path="${safe(r.receipt_path)}" type="button">View Receipt</button><button class="btn btn-primary approve-funding" data-id="${safe(r.id)}" data-gross="${safe(r.amount)}" data-fee="${safe(fee)}" data-net="${safe(net)}" type="button">Approve & Credit</button></div></article>`}).join("");host.querySelectorAll(".receipt-link").forEach(b=>b.addEventListener("click",async()=>{const {data:d,error:er}=await db.storage.from("funding-receipts").createSignedUrl(b.dataset.path,300);if(er)return alert("Unable to open receipt: "+er.message);window.open(d.signedUrl,"_blank","noopener")}));host.querySelectorAll(".approve-funding").forEach(b=>b.addEventListener("click",async()=>{const promptText="Confirm receipt of "+naira(b.dataset.gross)+"?\nService charge: "+naira(b.dataset.fee)+"\nWallet credit: "+naira(b.dataset.net);if(!confirm(promptText))return;b.disabled=true;b.textContent="Processing...";const {data:result,error:er}=await db.rpc("approve_funding_request",{p_request_id:b.dataset.id});if(er){alert("Approval failed: "+er.message);b.disabled=false;b.textContent="Approve & Credit";return}await loadAdminFunding();alert("Funding approved. "+naira(result?.credited_amount??b.dataset.net)+" credited to the wallet.")}))}
async function loadAdminAnalytics(){if(!currentIsAdmin)return;const panel=$("#adminAnalyticsPanel");if(panel)panel.hidden=false;const host=$("#topCustomersList");host.innerHTML="<p>Loading customer rankings...</p>";let rows=[];for(let offset=0;offset<10000;offset+=1000){const {data:batch,error}=await db.from("orders").select("user_id,total_amount,status,created_at,profit_amount,supplier_cost").in("status",["success","partial"]).order("created_at",{ascending:false}).range(offset,offset+999);if(error){host.textContent="Unable to load analytics: "+error.message;return}rows.push(...(batch||[]));if(!batch||batch.length<1000)break;}const now=new Date();const startToday=new Date(now.getFullYear(),now.getMonth(),now.getDate());const startWeek=new Date(startToday);startWeek.setDate(startWeek.getDate()-((startWeek.getDay()+6)%7));const startMonth=new Date(now.getFullYear(),now.getMonth(),1);const startYear=new Date(now.getFullYear(),0,1);const periods=[["Today",startToday,new Date(startToday.getTime()-86400000)],["Week",startWeek,new Date(startWeek.getTime()-7*86400000)],["Month",startMonth,new Date(now.getFullYear(),now.getMonth()-1,1)],["Year",startYear,new Date(now.getFullYear()-1,0,1)]];const endPrevious=[new Date(startToday),new Date(startWeek),new Date(startMonth),new Date(startYear)];function inRange(r,start,end){const d=new Date(r.created_at);return d>=start&&(!end||d<end)}function profitFor(list){if(!list.length)return null;let total=0;for(const r of list){let value=null;if(r.profit_amount!==null&&r.profit_amount!==undefined&&Number.isFinite(Number(r.profit_amount)))value=Number(r.profit_amount);else if(r.supplier_cost!==null&&r.supplier_cost!==undefined&&r.total_amount!==null&&r.total_amount!==undefined&&Number.isFinite(Number(r.supplier_cost))&&Number.isFinite(Number(r.total_amount)))value=Number(r.total_amount)-Number(r.supplier_cost);if(value===null)return null;total+=value}return total}function trendText(current,previous){if(current===null||previous===null)return "↕ Trend unavailable";if(previous===0)return current>0?"↑ New profit":"— No change";const pct=((current-previous)/Math.abs(previous))*100;return (pct>0?"↑ ":pct<0?"↓ ":"— ")+Math.abs(pct).toFixed(1)+"% vs previous period"}const periodProfits=[];for(let i=0;i<periods.length;i++){const [key,start,previousStart]=periods[i];const currentRows=rows.filter(r=>inRange(r,start,now));const previousRows=rows.filter(r=>inRange(r,previousStart,start));const current=profitFor(currentRows),previous=profitFor(previousRows);$("#profit"+key).textContent=current===null?"Awaiting cost data":naira(current);const trend=$("#trend"+key);trend.textContent=trendText(current,previous);trend.className="profit-trend "+(current!==null&&previous!==null&&current>previous?"up":current!==null&&previous!==null&&current<previous?"down":"neutral");if(current!==null)periodProfits.push({key,value:current})}const highest=periodProfits.length?periodProfits.reduce((a,b)=>b.value>a.value?b:a):null;const lowest=periodProfits.length?periodProfits.reduce((a,b)=>b.value<a.value?b:a):null;$("#profitHighest").textContent=highest?naira(highest.value):"Awaiting cost data";$("#profitHighestLabel").textContent=highest?"Highest: "+highest.key+" profit":"No verified profit data";$("#profitLowest").textContent=lowest?naira(lowest.value):"Awaiting cost data";$("#profitLowestLabel").textContent=lowest?"Lowest: "+lowest.key+" profit":"No verified profit data";const total=profitFor(rows);$("#profitTotal").textContent=total===null?"Awaiting cost data":naira(total);const byUser=new Map();rows.forEach(r=>{const x=byUser.get(r.user_id)||{amount:0,orders:0};x.amount+=Number(r.total_amount||0);x.orders++;byUser.set(r.user_id,x)});const ranked=[...byUser.entries()].sort((a,b)=>b[1].amount-a[1].amount).slice(0,10);if(!ranked.length){host.innerHTML="<p>No completed customer orders yet.</p>";return}const ids=ranked.map(x=>x[0]);const {data:profiles,error:profileError}=await db.from("profiles").select("id,first_name,surname,full_name,phone").in("id",ids);if(profileError){host.textContent="Unable to load customer names: "+profileError.message;return}const profileMap=new Map((profiles||[]).map(p=>[p.id,p]));host.innerHTML=ranked.map(([id,x],i)=>{const p=profileMap.get(id)||{};const name=[p.first_name,p.surname].filter(Boolean).join(" ")||p.full_name||"Customer";return '<article class="top-customer-row"><span class="rank-number">'+(i+1)+'</span><span class="customer-identity"><b>'+safe(name)+'</b><small>'+safe(p.phone||"Customer")+' · '+x.orders+' orders</small></span><strong>'+naira(x.amount)+'</strong></article>'}).join("")}
$("#refreshAnalytics").addEventListener("click",loadAdminAnalytics);

async function loadAdminAccounts(){
if(!currentCanManageAccounts)return;
const host=$("#adminAccountsList");
host.innerHTML="<p>Loading reseller accounts and cumulative PIN totals...</p>";
const {data,error}=await db.from("profiles").select("id,first_name,surname,full_name,phone,account_status,created_at").order("created_at",{ascending:false}).limit(1000);
if(error){host.textContent="Unable to load accounts: "+error.message;return}
const ids=(data||[]).map(u=>u.id);
const {data:adminRows,error:roleError}=ids.length?await db.from("admin_roles").select("user_id").in("user_id",ids):{data:[],error:null};
if(roleError){host.textContent="Unable to verify administrator accounts safely: "+roleError.message;return}
const adminIds=new Set((adminRows||[]).map(x=>x.user_id));
const resellerRows=(data||[]).filter(u=>!adminIds.has(u.id));
if(!resellerRows.length){host.innerHTML="<p>No reseller accounts found.</p>";return}
const resellerIds=resellerRows.map(u=>u.id);
const {data:totals,error:totalsError}=await db.from("admin_customer_card_totals").select("user_id,total_cards_issued,delivered_orders").in("user_id",resellerIds);
if(totalsError){host.textContent="Unable to load cumulative PIN totals: "+totalsError.message;return}
const totalsMap=new Map((totals||[]).map(x=>[x.user_id,x]));
host.innerHTML=resellerRows.map(u=>{
const nm=[u.first_name,u.surname].filter(Boolean).join(" ")||u.full_name||"Reseller";
const stats=totalsMap.get(u.id)||{};
const cards=Number(stats.total_cards_issued||0);
const deliveredOrders=Number(stats.delivered_orders||0);
return `<article class="admin-funding-row"><div><b>${safe(nm)}</b><small>Phone: ${safe(u.phone||"Not provided")}</small><small>Status: ${safe(u.account_status)}</small><small>Registered: ${new Date(u.created_at).toLocaleString("en-NG")}</small><div class="customer-card-total"><strong>${new Intl.NumberFormat("en-NG").format(cards)}</strong><span>Total PINs issued</span></div><small>Cumulative delivered PINs across all time · ${new Intl.NumberFormat("en-NG").format(deliveredOrders)} delivered orders</small></div><div class="admin-funding-actions">${u.account_status==="approved"?`<button class="btn btn-outline-dark account-status-btn" data-id="${safe(u.id)}" data-status="suspended" type="button">Suspend</button>`:u.account_status==="suspended"?`<button class="btn btn-primary account-status-btn" data-id="${safe(u.id)}" data-status="approved" type="button">Restore Access</button>`:""}</div></article>`
}).join("");
host.querySelectorAll(".account-status-btn").forEach(b=>b.addEventListener("click",async()=>{
const action=b.dataset.status==="approved"?"approve this reseller account":"suspend this reseller account";
if(!confirm("Are you sure you want to "+action+"?"))return;
b.disabled=true;
const {error:er}=await db.from("profiles").update({account_status:b.dataset.status}).eq("id",b.dataset.id);
if(er){alert("Account update failed: "+er.message);b.disabled=false;return}
await loadAdminAccounts();alert("Reseller account status updated.")
}))
}
$("#refreshAccounts").addEventListener("click",loadAdminAccounts);document.querySelectorAll(".admin-only-nav").forEach(a=>a.addEventListener("click",e=>{const target=document.querySelector(a.getAttribute("href"));if(target){e.preventDefault();target.scrollIntoView({behavior:"smooth",block:"start"})}}));
$("#refreshFunding").addEventListener("click",loadAdminFunding);$("#refreshPricing").addEventListener("click",loadAdminPricing);
document.addEventListener("click",e=>{const a=e.target.closest("a.admin-only-nav");if(!a)return;const target=document.querySelector(a.getAttribute("href"));if(target){e.preventDefault();if(target.id==="networkPricingPanel")target.hidden=false;target.scrollIntoView({behavior:"smooth",block:"start"})}});$("#openPricingPanel").addEventListener("click",()=>{$("#networkPricingPanel").hidden=false;$("#networkPricingPanel").scrollIntoView({behavior:"smooth",block:"start"})});$("#closePricingPanel").addEventListener("click",()=>{$("#networkPricingPanel").hidden=true;$("#adminPricingShortcut").scrollIntoView({behavior:"smooth",block:"center"})});


async function loadAdminCustomers(){
 if(!currentIsAdmin)return;
 const host=$("#adminCustomerDirectory");host.innerHTML="<p>Loading reseller directory...</p>";
 const [{data,error},{data:roleRows,error:roleError}]=await Promise.all([
  db.from("profiles").select("id,first_name,surname,full_name,phone,account_status,created_at").order("created_at",{ascending:false}).limit(1000),
  db.from("admin_roles").select("user_id")
 ]);
 if(error||roleError){host.textContent="Unable to load reseller directory.";return}
 const adminIds=new Set((roleRows||[]).map(x=>x.user_id));
 window.adminCustomerRows=(data||[]).filter(u=>!adminIds.has(u.id));renderAdminCustomers();
}
function renderAdminCustomers(){
 const host=$("#adminCustomerDirectory"),term=($("#customerSearch")?.value||"").trim().toLowerCase();
 const rows=(window.adminCustomerRows||[]).filter(u=>[u.first_name,u.surname,u.full_name,u.phone].join(" ").toLowerCase().includes(term));
 $("#customerCount").textContent=rows.length+" customers";
 if(!rows.length){host.innerHTML="<p>No matching reseller accounts.</p>";return}
 host.innerHTML=rows.map(u=>{
  const name=[u.first_name,u.surname].filter(Boolean).join(" ")||u.full_name||"Reseller";
  const suspended=u.account_status==="suspended";
  const action=currentCanManageAccounts?'<button class="btn btn-outline-dark customer-status-action admin-card-action" data-id="'+safe(u.id)+'" data-status="'+(suspended?"approved":"suspended")+'">'+(suspended?"Restore":"Suspend")+'</button>':"";
  const stamp=new Date(u.created_at);
  return '<article class="order-issue-card admin-directory-card"><div class="order-issue-top"><div class="order-issue-product"><span class="order-issue-network">USER</span><div><b>'+safe(name)+'</b><small>'+safe(u.phone||"No phone number")+'</small></div></div><span class="admin-card-status '+(suspended?"is-failed":"is-approved")+'">'+safe(u.account_status||"unknown")+'</span></div><div class="order-issue-footer"><span>REGISTERED</span><time>'+stamp.toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"})+'</time></div>'+action+'</article>';
 }).join("");
 host.querySelectorAll(".customer-status-action").forEach(b=>b.addEventListener("click",async()=>{
  if(!confirm("Confirm "+b.textContent.toLowerCase()+" this reseller?"))return;
  b.disabled=true;
  const {error}=await db.from("profiles").update({account_status:b.dataset.status}).eq("id",b.dataset.id);
  if(error){alert("Update failed: "+error.message);b.disabled=false;return}
  await loadAdminCustomers();await loadAdminAccounts();await loadAdminAuditLogs();
 }));
}

async function loadCustomerOrderAttempts(){
 const host=$("#customerOrderIssuesList");if(!host||!currentUser)return;
 host.innerHTML="<p>Loading recent order attempts...</p>";
 const {data,error}=await db.from("epin_order_attempts").select("id,network,denomination,quantity,error_code,error_message,created_at").eq("user_id",currentUser.id).order("created_at",{ascending:false}).limit(10);
 if(error){host.textContent="Order attempt history is temporarily unavailable.";return}
 if(!data?.length){host.innerHTML="<p>No failed order attempts. Your unsuccessful orders will be listed here with the reason.</p>";return}
 host.innerHTML=data.map(x=>{const network=(x.network||"").toUpperCase(),stamp=new Date(x.created_at);return '<article class="order-issue-card"><div class="order-issue-top"><div class="order-issue-product"><span class="order-issue-network">'+safe(network)+'</span><div><b>₦'+safe(x.denomination)+' e-PIN</b><small>'+safe(x.quantity)+' PINs requested</small></div></div><span class="order-issue-status"><i></i> Failed</span></div><div class="order-issue-reason"><span class="order-issue-reason-icon">!</span><p>'+safe(x.error_message||"The order could not be completed.")+'</p></div><div class="order-issue-footer"><span>ORDER ATTEMPT</span><time>'+stamp.toLocaleDateString("en-NG",{day:"2-digit",month:"short",year:"numeric"})+' · '+stamp.toLocaleTimeString("en-NG",{hour:"2-digit",minute:"2-digit"})+'</time></div></article>'}).join("");
}
async function loadAdminOrders(){
 if(!currentIsAdmin)return;const host=$("#adminOrdersList");host.innerHTML="<p>Loading orders...</p>";
 const [orders,attempts]=await Promise.all([
  db.from("orders").select("id,user_id,network,denomination,quantity,total_amount,status,delivered_quantity,supplier_order_id,created_at").order("created_at",{ascending:false}).limit(500),
  db.from("epin_order_attempts").select("id,user_id,network,denomination,quantity,error_code,error_message,created_at").order("created_at",{ascending:false}).limit(200)
 ]);
 if(orders.error||attempts.error){host.textContent="Unable to load orders: "+(orders.error?.message||attempts.error?.message);return}
 const all=[...(orders.data||[]),...(attempts.data||[])],ids=[...new Set(all.map(x=>x.user_id))];
 const {data:profiles,error:pe}=ids.length?await db.from("profiles").select("id,full_name,first_name,surname,phone").in("id",ids):{data:[],error:null};
 if(pe){host.textContent="Unable to load reseller details: "+pe.message;return}
 const pm=new Map((profiles||[]).map(x=>[x.id,x]));window.adminOrderRows=(orders.data||[]).map(o=>({...o,profile:pm.get(o.user_id)||{}}));
 window.adminOrderFailures=(attempts.data||[]).map(o=>({...o,profile:pm.get(o.user_id)||{}}));renderAdminOrders();

}
function renderAdminOrders(){
 const host=$("#adminOrdersList"),term=($("#orderSearch")?.value||"").trim().toLowerCase(),status=$("#orderStatusFilter")?.value||"";
 const rows=(window.adminOrderRows||[]).filter(o=>(!status||o.status===status)&&[o.id,o.network,o.supplier_order_id,o.profile.phone,o.profile.full_name,o.profile.first_name,o.profile.surname].join(" ").toLowerCase().includes(term));
 const failures=(window.adminOrderFailures||[]).filter(o=>(!status||status==="failed")&&[o.id,o.network,o.profile.phone,o.profile.full_name,o.profile.first_name,o.profile.surname,o.error_code,o.error_message].join(" ").toLowerCase().includes(term));
 let markup=rows.length?rows.map(o=>{
  const p=o.profile||{},name=[p.first_name,p.surname].filter(Boolean).join(" ")||p.full_name||p.phone||"Reseller";
  const stamp=new Date(o.created_at),state=String(o.status||"unknown").toLowerCase();
  const stateClass=["failed","rejected","cancelled"].includes(state)?"is-failed":(["success","completed","successful"].includes(state)?"is-approved":"is-pending");
  return '<article class="order-issue-card admin-directory-card admin-order-card"><div class="order-issue-top"><div class="order-issue-product"><span class="order-issue-network">'+safe((o.network||"").toUpperCase())+'</span><div><b>₦'+safe(o.denomination)+' e-PIN · '+safe(o.quantity)+' PINs</b><small>'+safe(name)+' · '+safe(p.phone||"")+'</small></div></div><span class="admin-card-status '+stateClass+'">'+safe(state)+'</span></div><div class="admin-order-detail"><span>Order '+safe(o.id.slice(0,8))+'</span><span>Delivered '+safe(o.delivered_quantity)+'/'+safe(o.quantity)+'</span><span>Supplier ref: '+safe(o.supplier_order_id||"—")+'</span></div><div class="order-issue-footer"><span>ORDER DATE</span><time>'+stamp.toLocaleString("en-NG")+'</time></div><div class="admin-order-amount">'+naira(o.total_amount)+'</div></article>';
 }).join(""):'<p>No orders match this filter.</p>';
 if(failures.length){
  markup+='<h3 class="admin-subheading admin-failed-heading">Failed e-PIN Attempts</h3>';
  markup+=failures.map(x=>{
   const p=x.profile||{},name=[p.first_name,p.surname].filter(Boolean).join(" ")||p.full_name||"Customer",stamp=new Date(x.created_at);
   return '<article class="order-issue-card admin-directory-card admin-failure-card"><div class="order-issue-top"><div class="order-issue-product"><span class="order-issue-network">'+safe((x.network||"").toUpperCase())+'</span><div><b>₦'+safe(x.denomination)+' e-PIN · '+safe(x.quantity)+' PINs</b><small>'+safe(name)+' · '+safe(p.phone||"")+'</small></div></div><span class="admin-card-status is-failed">Failed</span></div><div class="order-issue-reason"><span class="order-issue-reason-icon">!</span><p>'+safe(x.error_message||"The order could not be completed.")+'</p></div><div class="order-issue-footer"><span>'+safe(x.error_code||"ORDER ATTEMPT")+'</span><time>'+stamp.toLocaleString("en-NG")+'</time></div></article>';
  }).join("");
 }
 host.innerHTML=markup;
}

async function loadGsubzBalance(){
 if(!currentIsAdmin)return;const value=$("#gsubzBalanceValue"),meta=$("#gsubzBalanceMeta"),status=$("#gsubzConnectionStatus");
 gsubzSecurityEvidence={};value.textContent="Checking...";status.textContent="Connecting";
 const {data,error}=await db.functions.invoke("gsubz-wallet-balance",{body:{}});
 if(error||data?.error){value.textContent="Unavailable";meta.textContent=data?.error||error?.message||"Balance check failed.";status.textContent="Connection issue";return}
 gsubzSecurityEvidence=data.security||{};
 value.textContent=naira(data.balance);meta.textContent="Last checked "+new Date(data.checked_at).toLocaleString("en-NG");status.textContent="Connected";
}
function downloadAdminCsv(filename,rows,columns){
 const quote=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
 const csv=[columns.map(x=>quote(x[1])).join(","),...rows.map(row=>columns.map(x=>quote(row[x[0]])).join(","))].join("\r\n");
 const blob=new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 $("#reportExportMessage").textContent=rows.length+" records exported to "+filename;
}
async function exportAdminReport(kind){
 $("#reportExportMessage").textContent="Preparing report...";
 let table,columns,filename;
 if(kind==="orders"){table="orders";columns=[["id","Order ID"],["user_id","Reseller ID"],["network","Network"],["denomination","Denomination"],["quantity","Quantity"],["delivered_quantity","Delivered"],["total_amount","Total Amount"],["status","Status"],["supplier_order_id","Supplier Reference"],["created_at","Date"]];filename="me-dutse-orders.csv"}
 else if(kind==="wallet"){table="wallet_transactions";columns=[["id","Transaction ID"],["user_id","Reseller ID"],["transaction_type","Type"],["amount","Amount"],["status","Status"],["reference","Reference"],["description","Description"],["created_at","Date"]];filename="me-dutse-wallet-transactions.csv"}
 else{table="profiles";columns=[["id","User ID"],["first_name","First Name"],["surname","Surname"],["full_name","Full Name"],["phone","Phone"],["account_status","Status"],["created_at","Registered"]];filename="me-dutse-resellers.csv"}
 const {data,error}=await db.from(table).select(columns.map(x=>x[0]).join(",")).order("created_at",{ascending:false}).limit(5000);
 if(error){$("#reportExportMessage").textContent="Export failed: "+error.message;return}
 downloadAdminCsv(filename,data||[],columns);
}
async function loadAdminRoles(){
 const host=$("#adminRolesList");host.innerHTML="<p>Loading administrator directory...</p>";
 const {data,error}=await db.rpc("admin_list_roles");
 if(error){host.textContent="Unable to load administrator roles: "+error.message;return}
 host.innerHTML=(data||[]).map(x=>'<article class="admin-data-row"><div class="admin-data-main"><b>'+safe(x.full_name||"Administrator")+'</b><small>'+safe(x.phone||x.user_id)+' · '+safe(x.user_id)+'</small></div><span class="admin-status-pill">'+safe(x.role)+'</span></article>').join("")||"<p>No administrator roles found.</p>";
 const can=currentAdminRole==="Super Admin";$("#grantAdminRole").disabled=!can;$("#revokeAdminRole").disabled=!can;$("#adminRoleMessage").textContent=can?"Super Admin access: role changes are enabled and recorded.":"Read-only access. Only Super Admin can grant or revoke roles.";
}
async function changeAdminRole(action){
 if(currentAdminRole!=="Super Admin"){alert("Only Super Admin can manage roles.");return}
 const userId=$("#roleTargetUser").value.trim(),role=$("#roleTargetType").value;
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)){alert("Enter a valid user UUID.");return}
 if(!confirm((action==="grant"?"Grant ":"Revoke ")+role+" role for this user?"))return;
 const {data,error}=await db.rpc("admin_manage_role",{p_user_id:userId,p_role:role,p_action:action});
 if(error){alert("Role update failed: "+error.message);return}
 $("#adminRoleMessage").textContent="Role updated successfully.";await loadAdminRoles();await loadAdminAuditLogs();
}
async function loadAdminAuditLogs(){
 const host=$("#adminAuditLogs");host.innerHTML="<p>Loading audit events...</p>";
 const {data,error}=await db.from("audit_logs").select("id,actor_id,action,target_table,target_id,details,created_at").order("created_at",{ascending:false}).limit(200);
 if(error){host.textContent="Unable to load audit logs: "+error.message;return}
 host.innerHTML=(data||[]).map(x=>'<article class="admin-data-row"><div class="admin-data-main"><b>'+safe(x.action)+'</b><small>'+safe(x.target_table||"system")+' · '+safe(x.target_id||"—")+'</small><small>'+new Date(x.created_at).toLocaleString("en-NG")+' · Actor '+safe(x.actor_id||"system")+'</small><small>'+safe(JSON.stringify(x.details||{}))+'</small></div></article>').join("")||"<p>No audit events recorded yet.</p>";
}
async function loadSecurityChecks(){
 const host=$("#securityChecksList");host.innerHTML="<p>Checking security configuration...</p>";
 const [session,role,orders]=await Promise.all([db.auth.getSession(),db.from("admin_roles").select("role").eq("user_id",currentUser.id),db.from("orders").select("id",{count:"exact",head:true})]);
 const roles=role.data||[];
 const adminVerified=!role.error&&roles.some(x=>["admin","super_admin"].includes(x.role));
 const supplierVerified=gsubzSecurityEvidence.jwt_verified===true&&gsubzSecurityEvidence.admin_role_verified===true;
 const secretVerified=gsubzSecurityEvidence.secret_configured===true;
 const checks=[
  ["Authenticated session",!!session.data?.session],
  ["Administrator role verified",adminVerified],
  ["Database access",!orders.error]
 ];
 host.innerHTML=checks.map(([label,ok])=>'<div class="security-check-row"><span>'+safe(label)+'</span><b class="'+(ok===true?"good":ok===false?"neutral":String(ok).startsWith("Not verified")?"neutral":"good")+'">'+(ok===true?"Passed":ok===false?"Check failed":safe(ok))+'</b></div>').join("");
}
$("#refreshCustomers").addEventListener("click",loadAdminCustomers);$("#customerSearch").addEventListener("input",renderAdminCustomers);
$("#refreshOrdersAdmin").addEventListener("click",loadAdminOrders);$("#orderSearch").addEventListener("input",renderAdminOrders);$("#orderStatusFilter").addEventListener("change",renderAdminOrders);
$("#refreshGsubzBalance").addEventListener("click",loadGsubzBalance);
$("#exportOrdersCsv").addEventListener("click",()=>exportAdminReport("orders"));$("#exportWalletCsv").addEventListener("click",()=>exportAdminReport("wallet"));$("#exportCustomersCsv").addEventListener("click",()=>exportAdminReport("customers"));
$("#refreshAdminRoles").addEventListener("click",loadAdminRoles);$("#grantAdminRole").addEventListener("click",()=>changeAdminRole("grant"));$("#revokeAdminRole").addEventListener("click",()=>changeAdminRole("revoke"));
$("#refreshAuditLogs").addEventListener("click",loadAdminAuditLogs);$("#refreshSecurityStatus").addEventListener("click",loadSecurityChecks);

let jsPdfPromise;
function loadJsPdf(){
  if(window.jspdf?.jsPDF)return Promise.resolve(window.jspdf.jsPDF);
  if(jsPdfPromise)return jsPdfPromise;
  jsPdfPromise=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    script.src="https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js";
    script.onload=()=>window.jspdf?.jsPDF?resolve(window.jspdf.jsPDF):reject(new Error("PDF library unavailable"));
    script.onerror=()=>reject(new Error("Unable to load PDF creator. Check your internet and try again."));
    document.head.appendChild(script);
  });
  return jsPdfPromise;
}
async function createOrderVoucherPdf(id){
  const {data:o,error:oe}=await db.from("orders").select("id,network,denomination,quantity,status,delivered_quantity,created_at").eq("id",id).single();
  if(oe||!o)throw new Error("Unable to load this order.");
  const {data:p,error:pe}=await db.from("order_pins").select("pin,serial_number,created_at").eq("order_id",id).order("created_at",{ascending:true});
  if(pe||!p?.length)throw new Error("PINs are not available yet. The supplier must complete this order first.");
  const JsPDF=await loadJsPdf(),doc=new JsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
  const network=String(o.network||"").toUpperCase(),palette=({MTN:[255,204,0],AIRTEL:[237,28,36],GLO:[7,139,85],"9MOBILE":[7,139,85]})[network]||[8,127,96];
  const margin=5,gap=2,cols=4,rows=10,cardW=(200-gap*(cols-1))/cols,cardH=26.2,top=13;
  p.forEach((x,index)=>{
    if(index>0&&index%(cols*rows)===0)doc.addPage();
    const pageIndex=index%(cols*rows),col=pageIndex%cols,row=Math.floor(pageIndex/cols),page=Math.floor(index/(cols*rows));
    const x0=margin+col*(cardW+gap),y0=top+row*(cardH+1.25);
    if(pageIndex===0){doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(18,59,54);doc.text("ME DUTSE TECH · "+network+" RECHARGE PINS",margin,7);doc.setFont("helvetica","normal");doc.setFontSize(6);doc.setTextColor(80,100,115);doc.text("₦"+o.denomination+" · "+p.length+" PINs · Page "+(page+1),205,7,{align:"right"});}
    doc.setDrawColor(155,173,184);doc.setLineWidth(.25);doc.setFillColor(255,255,255);doc.roundedRect(x0,y0,cardW,cardH,1,1,"FD");
    doc.setFillColor(...palette);doc.rect(x0,y0,cardW,1.4,"F");
    doc.setFont("helvetica","bold");doc.setFontSize(6.5);doc.setTextColor(18,59,54);doc.text("ME DUTSE TECH",x0+1.5,y0+4);
    doc.setFillColor(...palette);doc.roundedRect(x0+cardW-12,y0+2,10.5,3.5,.6,.6,"F");doc.setFontSize(5.5);doc.setTextColor(...(network==="MTN"?[48,41,0]:[255,255,255]));doc.text(network,x0+cardW-6.75,y0+4.5,{align:"center"});
    doc.setFontSize(8);doc.setTextColor(25,55,72);doc.text("₦"+o.denomination,x0+1.5,y0+8.5);
    doc.setFontSize(5);doc.setTextColor(7,95,67);doc.text("PIN",x0+cardW/2,y0+11.2,{align:"center"});
    const pin=String(x.pin??"").replace(/\s+/g,""),pinDisplay=pin.replace(/(.{4})/g,"$1 ").trim();
    doc.setDrawColor(77,120,106);doc.setFillColor(242,247,245);doc.roundedRect(x0+1.5,y0+12,cardW-3,4.5,.7,.7,"FD");
    doc.setFont("courier","bold");doc.setFontSize(pin.length>=18?6:7);doc.setTextColor(16,43,64);doc.text(pinDisplay,x0+cardW/2,y0+15.1,{align:"center",maxWidth:cardW-4});
    doc.setFontSize(5.2);doc.setTextColor(7,95,67);doc.text("*311*"+pin+"#",x0+1.5,y0+19.2,{maxWidth:cardW-3});
    const issuedAt=x.created_at||o.created_at,dt=issuedAt?new Date(issuedAt):null,date=dt&&!Number.isNaN(dt.getTime())?dt.toLocaleDateString("en-GB",{timeZone:"Africa/Lagos"}):"—",time=dt&&!Number.isNaN(dt.getTime())?dt.toLocaleTimeString("en-GB",{timeZone:"Africa/Lagos",hour:"2-digit",minute:"2-digit"}):"—",serial=String(x.serial_number??"—").trim()||"—";
    doc.setFont("helvetica","bold");doc.setFontSize(4.5);doc.setTextColor(85,105,120);doc.text("SERIAL",x0+1.5,y0+21.5);doc.text("DATE",x0+1.5,y0+24);doc.text("TIME",x0+cardW/2,y0+24);
    doc.setFont("helvetica","normal");doc.setFontSize(5);doc.setTextColor(16,43,64);doc.text(serial.slice(0,25),x0+9,y0+21.5,{maxWidth:cardW-10});doc.text(date,x0+7,y0+24);doc.text(time,x0+cardW/2+6,y0+24);
  });
  return {doc,order:o,count:p.length,filename:"ME-DUTSE-TECH-"+network+"-"+o.denomination+"-PINs.pdf"};
}
async function openOrderVoucherPdf(id){
  try{
    showMessage("Preparing PDF for download…");
    const result=await createOrderVoucherPdf(id);
    const blob=result.doc.output("blob"),url=URL.createObjectURL(blob),a=document.createElement("a");
    a.href=url;a.download=result.filename;a.style.display="none";
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),120000);
    showMessage("PDF downloaded. Open it from your notification or Downloads. ME DUTSE TECH will remain open.");
  }catch(e){showMessage(e.message||"Unable to create PDF.",true)}
}
async function shareOrderVoucherPdf(id){
  try{showMessage("Preparing PDF for sharing…");const result=await createOrderVoucherPdf(id),blob=result.doc.output("blob"),file=new File([blob],result.filename,{type:"application/pdf"});
    if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:"ME DUTSE TECH Recharge PINs",text:"Recharge PIN voucher PDF"});showMessage("PDF share sheet opened.");}
    else{const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=result.filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),120000);showMessage("PDF downloaded. Open it from Downloads or share it with your PDF app.");}
  }catch(e){if(e?.name==="AbortError")return;showMessage(e.message||"Unable to share PDF.",true)}
}

function showHistory(){$("#transactionHistoryPanel").hidden=false;loadCustomerTransactions();$("#transactionHistoryPanel").scrollIntoView({behavior:"smooth",block:"start"})}
$("#walletHistoryBtn").addEventListener("click",showHistory);$("#quickHistory").addEventListener("click",showHistory);$("#viewHistory").addEventListener("click",e=>{e.preventDefault();showHistory()});$("#quickSupport").addEventListener("click",()=>window.open("https://wa.me/2349062007558","_blank","noopener"));
async function loadResellerPrices(){const {data,error}=await db.from("reseller_prices").select("network,denomination,price_per_pin").eq("enabled",true);if(error){resellerPriceMap={};showMessage("Unable to load current reseller prices. Please refresh.",true);updateTotal();return}resellerPriceMap={};(data||[]).forEach(x=>{resellerPriceMap[x.network+"_"+Number(x.denomination)]=Number(x.price_per_pin)});updateTotal()}
async function loadAdminPricing(){if(!currentIsAdmin)return;const host=$("#adminPricingRows");if(!host)return;host.innerHTML="<p>Loading pricing configuration...</p>";const {data,error}=await db.from("reseller_prices").select("network,denomination,price_per_pin,enabled").order("network").order("denomination");if(error){host.textContent="Unable to load pricing: "+error.message;return}const map=new Map((data||[]).map(x=>[x.network+"_"+x.denomination,x]));const networks=[["mtn","MTN"],["airtel","Airtel"],["glo","Glo"],["9mobile","9mobile"]];const values=[100,200,400,500];host.innerHTML=networks.map(([network,label])=>values.map(value=>{const row=map.get(network+"_"+value)||{};return '<div class="pricing-row"><b>'+label+' · ₦'+value+'</b><label class="pricing-price"><span>Reseller price / PIN (₦)</span><input type="number" min="0.01" step="0.01" inputmode="decimal" data-price-network="'+network+'" data-price-value="'+value+'" value="'+(row.price_per_pin??'')+'" placeholder="Set price"></label><label class="pricing-enabled"><input type="checkbox" data-enable-network="'+network+'" data-enable-value="'+value+'" '+(row.enabled===false?'':'checked')+'> Enabled</label><button class="btn btn-primary save-price" data-network="'+network+'" data-value="'+value+'" type="button">Save</button></div>'}).join("")).join("");host.querySelectorAll(".save-price").forEach(button=>button.addEventListener("click",async()=>{const n=button.dataset.network,v=Number(button.dataset.value),priceInput=host.querySelector('[data-price-network="'+n+'"][data-price-value="'+v+'"]'),enabledInput=host.querySelector('[data-enable-network="'+n+'"][data-enable-value="'+v+'"]'),price=Number(priceInput.value);if(!Number.isFinite(price)||price<=0){alert("Enter a reseller price greater than zero.");priceInput.focus();return}button.disabled=true;button.textContent="Saving...";const {error:saveError}=await db.from("reseller_prices").upsert({network:n,denomination:v,price_per_pin:price,enabled:enabledInput.checked,updated_by:currentUser.id,updated_at:new Date().toISOString()},{onConflict:"network,denomination"});button.disabled=false;button.textContent="Save";if(saveError){alert("Price could not be saved: "+saveError.message);return}await loadAdminPricing();await loadResellerPrices();alert("Reseller price saved.")}))}
$("#continueBtn").addEventListener("click",async()=>{const v=Number(valueInput.value),q=Number(quantityInput.value),unit=Number(resellerPriceMap[selectedNetwork+"_"+v]||0);const minQuantity=10;if(!Number.isInteger(q)||q<minQuantity||q>500){showMessage("Enter at least "+minQuantity+" PINs for this denomination (maximum 500).",true);quantityInput.focus();return}if(!unit){showMessage("This network and denomination is not available yet. Please contact the administrator.",true);return}const total=unit*q;if(!confirm("Confirm "+selectedNetwork.toUpperCase()+" ₦"+v+" e-PIN order\nQuantity: "+q+"\nPrice per PIN: "+naira(unit)+"\nTotal: "+naira(total)+"\n\nYour wallet will be debited after server-side validation."))return;const button=$("#continueBtn");button.disabled=true;button.textContent="Submitting securely...";showMessage("Submitting your order to the secure supplier service...");try{const {data,error}=await db.functions.invoke("gsubz-epin-order",{body:{network:selectedNetwork,denomination:v,quantity:q,idempotency_key:crypto.randomUUID()}});if(error)throw error;if(data?.error)throw new Error(data.error);showMessage(data?.message||"Order received. Check My Orders for the latest status.");await loadDashboard(currentUser)}catch(err){showMessage(await getOrderInvokeError(err),true);await loadCustomerOrderAttempts();if(currentIsAdmin)await loadAdminOrders()}finally{button.disabled=false;button.innerHTML='Continue to Order <span>→</span>'}});
document.addEventListener("click",async e=>{const b=e.target.closest("#refreshCustomerTransactions,#refreshAdminTransactions,#refreshAnalytics,#refreshAccounts,#refreshFunding,#refreshPricing,#refreshOrderIssues");if(!b)return;e.preventDefault();e.stopImmediatePropagation();const tasks={refreshCustomerTransactions:loadCustomerTransactions,refreshAdminTransactions:loadAdminTransactions,refreshAnalytics:loadAdminAnalytics,refreshAccounts:loadAdminAccounts,refreshFunding:loadAdminFunding,refreshPricing:loadAdminPricing,refreshOrderIssues:loadCustomerOrderAttempts};const task=tasks[b.id];if(!task)return;const original=b.textContent.trim()||"Refresh";b.disabled=true;b.textContent="Refreshing...";try{await task();b.textContent="Updated";}catch(err){b.textContent="Retry";showMessage("Refresh failed: "+(err?.message||"Please check your connection."),true)}finally{b.disabled=false;setTimeout(()=>{if(b.isConnected)b.textContent=original},1400)}},true);
$("#refreshAppBtn").addEventListener("click",async()=>{const b=$("#refreshAppBtn");b.disabled=true;b.textContent="Refreshing...";try{const reg="serviceWorker" in navigator?await navigator.serviceWorker.getRegistration():null;if(reg)await reg.update();const url=new URL(window.location.href);url.searchParams.set("refresh",String(Date.now()));window.location.replace(url.toString())}catch(e){b.disabled=false;b.textContent="Refresh";showMessage("Refresh failed. Check your internet and try again.",true)}});if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}let installPrompt=null;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;const b=$("#installAppBtn");if(b)b.hidden=false});$("#installAppBtn").addEventListener("click",async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("#installAppBtn").hidden=true});window.addEventListener("appinstalled",()=>{$("#installAppBtn").hidden=true});
$("#todayDate").textContent=new Intl.DateTimeFormat("en-NG",{day:"numeric",month:"long",year:"numeric"}).format(new Date());updateQuantityRules();refreshSession();
