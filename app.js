// ME DUTSE TECH — Supabase-connected reseller portal
// Only the publishable key belongs in browser code. Supplier/admin secrets stay server-side.
const SUPABASE_URL = "https://uxdqitosmbjyatukrhlh.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_8JiuEhnxLw7HfPSEBGRBhA_X-vTAOcw";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const $ = (selector) => document.querySelector(selector);
const message = $("#message");
const authMessage = $("#authMessage");
const valueInput = $("#value");
const quantityInput = $("#quantity");
const totalAmount = $("#totalAmount");
let selectedNetwork = "mtn";
let authMode = "login";
let currentUser = null;

function naira(amount) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 2 }).format(Number(amount || 0));
}
function showMessage(text) {
  message.textContent = text;
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function showAuthMessage(text, isError = false) {
  authMessage.textContent = text;
  authMessage.classList.toggle("error", isError);
}
function normalizePhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (digits.startsWith("234") && digits.length === 13) return "+" + digits;
  if (digits.startsWith("0") && digits.length === 11) return "+234" + digits.slice(1);
  if (digits.length === 10) return "+234" + digits;
  return null;
}
async function phoneLoginEmail(phone) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(phone));
  const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  return "u" + hex.slice(0, 32) + "@login.medutsetech.invalid";
}
function updateTotal() {
  const value = Number(valueInput.value);
  const quantity = Math.max(0, Number(quantityInput.value) || 0);
  totalAmount.textContent = naira(value * quantity);
}
function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";
  $("#loginTab").classList.toggle("active", !signup);
  $("#signupTab").classList.toggle("active", signup);
  $("#nameField").hidden = !signup;
  $("#authTitle").textContent = signup ? "Buɗe sabon asusu" : "Shiga asusunka";
  $("#authSubtitle").textContent = signup ? "Cika bayananka domin neman zama reseller." : "Shigar da lambar waya da password domin ci gaba.";
  $("#authSubmit").textContent = signup ? "Buɗe asusu" : "Shiga yanzu";
  $("#authPassword").autocomplete = signup ? "new-password" : "current-password";
  showAuthMessage("");
}
function showPendingApproval() {
  $(".app-shell").hidden = true;
  $("#authScreen").hidden = false;
  showAuthMessage("An karɓi asusunka. Yana jiran amincewar admin. Za ka iya sake shiga bayan an amince da kai.");
  let logout = $("#authLogout");
  if (!logout) {
    logout = document.createElement("button");
    logout.id = "authLogout";
    logout.type = "button";
    logout.className = "btn btn-outline-light btn-block";
    logout.textContent = "Fita daga asusu";
    $("#authForm").after(logout);
    logout.addEventListener("click", async () => {
      await db.auth.signOut();
      showAuthMessage("Ka fita daga asusunka.");
      logout.remove();
    });
  }
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function updateDashboard(profile, wallet, orders) {
  $(".balance-card .stat-value").textContent = naira(wallet?.balance || 0);
  const cards = document.querySelectorAll(".stats-grid .stat-card");
  cards[1].querySelector(".stat-value").textContent = String(orders.length);
  cards[2].querySelector(".stat-value").textContent = String(orders.reduce((sum, o) => sum + Number(o.delivered_quantity || 0), 0));
  cards[3].querySelector(".stat-value").textContent = naira(0);
  $(".side-user b").textContent = profile.full_name || "Reseller";
  $(".side-user small").textContent = profile.phone || "";
  $(".top-user b").textContent = profile.full_name || "Reseller";
  $(".top-user small").textContent = "Asusun " + profile.account_status;
  $(".top-avatar").textContent = (profile.full_name || "MD").trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase();
  const empty = $(".recent-panel .empty-state");
  if (orders.length) {
    empty.innerHTML = orders.slice(0,6).map(o => `<div style="display:flex;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #e7edf2;text-align:left"><span><b>${safe(o.network.toUpperCase())} ₦${safe(o.denomination)}</b><small style="display:block;color:#748496;margin-top:4px">${safe(o.quantity)} PIN · ${new Date(o.created_at).toLocaleString("ha-NG")}</small></span><b>${naira(o.total_amount)}<small style="display:block;text-align:right;color:#748496;margin-top:4px">${safe(o.status)}</small></b></div>`).join("");
  } else {
    empty.innerHTML = '<span class="empty-icon">▤</span><b>Babu oda tukuna</b><p>Da zarar ka yi oda, tarihin zai bayyana a nan.</p>';
  }
}
async function loadDashboard(user) {
  currentUser = user;
  const [{ data: profile, error: pe }, { data: wallet, error: we }, { data: orders, error: oe }] = await Promise.all([
    db.from("profiles").select("id,full_name,phone,account_status").eq("id", user.id).single(),
    db.from("wallets").select("balance,currency").eq("user_id", user.id).single(),
    db.from("orders").select("id,network,denomination,quantity,total_amount,status,delivered_quantity,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(20)
  ]);
  if (pe || we) return showAuthMessage("Ba a iya karanta bayanan asusunka ba. Ka sake shiga ko ka tuntuɓi admin.", true);
  if (profile.account_status !== "approved") return showPendingApproval();
  $("#authScreen").hidden = true;
  $(".app-shell").hidden = false;
  updateDashboard(profile, wallet, orders || []);
  if (oe) showMessage("An haɗa asusunka, amma tarihin oda bai samu ba.");
}
async function refreshSession() {
  const { data: { session } } = await db.auth.getSession();
  if (session?.user) await loadDashboard(session.user);
}
$("#loginTab").addEventListener("click", () => setAuthMode("login"));
$("#signupTab").addEventListener("click", () => setAuthMode("signup"));
$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const phone = normalizePhone($("#authPhone").value);
  const password = $("#authPassword").value;
  const fullName = $("#fullName").value.trim();
  if (!phone) return showAuthMessage("Shigar da ingantacciyar lambar waya ta Najeriya.", true);
  if (password.length < 8) return showAuthMessage("Password ya zama aƙalla haruffa 8.", true);
  if (authMode === "signup" && fullName.length < 3) return showAuthMessage("Shigar da cikakken suna.", true);
  const email = await phoneLoginEmail(phone);
  $("#authSubmit").disabled = true;
  showAuthMessage("Ana haɗa asusunka...");
  try {
    if (authMode === "signup") {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { full_name: fullName, phone } } });
      if (error) throw error;
      if (!data.session) {
        showAuthMessage("Supabase yana neman tabbatar da email. A kashe Email confirmation a Supabase Auth; wannan tsarin ba ya amfani da SMS OTP.", true);
        return;
      }
      await loadDashboard(data.user);
    } else {
      const { data, error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await loadDashboard(data.user);
    }
  } catch (error) {
    const msg = String(error.message || "An samu matsala.");
    showAuthMessage(msg.includes("already registered") || msg.includes("already been registered") ? "Wannan lambar wayar tana da asusu. Ka shiga maimakon buɗe sabon asusu." : msg, true);
  } finally {
    $("#authSubmit").disabled = false;
  }
});
$("#logoutBtn").addEventListener("click", async () => {
  await db.auth.signOut();
  currentUser = null;
  $(".app-shell").hidden = true;
  $("#authScreen").hidden = false;
  showAuthMessage("Ka fita daga asusunka.");
});
db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" && session?.user) setTimeout(() => loadDashboard(session.user), 0);
});
document.querySelectorAll(".network-option").forEach(button => button.addEventListener("click", () => {
  selectedNetwork = button.dataset.network;
  document.querySelectorAll(".network-option").forEach(item => item.classList.toggle("selected", item === button));
  message.textContent = "";
}));
valueInput.addEventListener("change", updateTotal);
quantityInput.addEventListener("input", updateTotal);

async function requestFunding() {
  if (!currentUser) return showMessage("Da farko ka shiga asusunka.");
  const amountText = window.prompt("Nawa ka tura zuwa asusun banki? (₦)");
  if (amountText === null) return;
  const amount = Number(amountText.replace(/,/g, ""));
  if (!Number.isFinite(amount) || amount < 100) return showMessage("Adadin kuɗi bai inganta ba. Mafi ƙaranci ₦100.");
  const reference = window.prompt("Shigar da bank transfer reference ko sunan mai tura kuɗi:");
  if (reference === null || !reference.trim()) return showMessage("Ana buƙatar transfer reference.");
  const { error } = await db.from("funding_requests").insert({ user_id: currentUser.id, amount, transfer_reference: reference.trim(), status: "pending" });
  if (error) return showMessage("Ba a aika buƙatar ba: " + error.message);
  showMessage("An aika buƙatar saka kuɗi. Admin zai duba transfer ɗinka kafin wallet ya ƙaru.");
}
function showHistory() {
  $("#orders").scrollIntoView({ behavior: "smooth" });
  showMessage("Ana nuna odarka ta ƙarshe a ƙasa. Ana sabunta bayanai daga Supabase.");
}
$("#fundBtn").addEventListener("click", requestFunding);
$("#quickFund").addEventListener("click", requestFunding);
$("#walletHistoryBtn").addEventListener("click", showHistory);
$("#quickHistory").addEventListener("click", showHistory);
$("#viewHistory").addEventListener("click", e => { e.preventDefault(); showHistory(); });
$("#quickSupport").addEventListener("click", () => showMessage("Tuntuɓi admin domin taimako."));
$("#continueBtn").addEventListener("click", () => {
  const value = Number(valueInput.value), quantity = Number(quantityInput.value);
  if (!Number.isInteger(quantity) || quantity < 1) { showMessage("Da fatan za a saka yawan PIN mai inganci."); quantityInput.focus(); return; }
  if (value < 500 && quantity < 10) { showMessage("Ga wannan darajar PIN, ana buƙatar aƙalla guda 10 bisa ƙa'idar GSUBZ."); quantityInput.focus(); return; }
  showMessage("An haɗa Supabase, amma ba a kunna samar da e-PIN ba tukuna. Ana buƙatar kammala GSUBZ backend, farashin reseller, da tsarin cire kuɗi/refund mai kariya.");
});
$("#todayDate").textContent = new Intl.DateTimeFormat("ha-NG", { day:"numeric", month:"long", year:"numeric" }).format(new Date());
$("#year").textContent = new Date().getFullYear();
updateTotal();
refreshSession();
