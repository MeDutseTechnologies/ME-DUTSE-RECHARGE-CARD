const message = document.getElementById("message");
const valueInput = document.getElementById("value");
const quantityInput = document.getElementById("quantity");
const totalAmount = document.getElementById("totalAmount");
let selectedNetwork = "mtn";

function naira(amount) {
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: 2 }).format(amount);
}
function updateTotal() {
  const value = Number(valueInput.value);
  const quantity = Math.max(0, Number(quantityInput.value) || 0);
  totalAmount.textContent = naira(value * quantity);
}
function showMessage(text) {
  message.textContent = text;
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

document.getElementById("todayDate").textContent = new Intl.DateTimeFormat("ha-NG", {
  day: "numeric", month: "long", year: "numeric"
}).format(new Date());
document.getElementById("year").textContent = new Date().getFullYear();

document.querySelectorAll(".network-option").forEach((button) => {
  button.addEventListener("click", () => {
    selectedNetwork = button.dataset.network;
    document.querySelectorAll(".network-option").forEach((item) => {
      item.classList.toggle("selected", item === button);
    });
    message.textContent = "";
  });
});

valueInput.addEventListener("change", updateTotal);
quantityInput.addEventListener("input", updateTotal);

function showFundingNotice() {
  showMessage("Saka kuɗi ta bank transfer za a kunna bayan an haɗa Supabase da tsarin amincewar admin. Wannan demo bai karɓi kuɗi ba.");
}
function showHistoryNotice() {
  showMessage("Tarihin wallet da oda zai bayyana bayan an haɗa database. Babu wata ma'amala da aka yi a wannan demo.");
}
document.getElementById("fundBtn").addEventListener("click", showFundingNotice);
document.getElementById("quickFund").addEventListener("click", showFundingNotice);
document.getElementById("walletHistoryBtn").addEventListener("click", showHistoryNotice);
document.getElementById("quickHistory").addEventListener("click", showHistoryNotice);
document.getElementById("viewHistory").addEventListener("click", (event) => {
  event.preventDefault();
  showHistoryNotice();
});
document.getElementById("quickSupport").addEventListener("click", () => {
  showMessage("Sashen taimako zai samu bayan an kammala haɗa tsarin sadarwa da support.");
});

document.getElementById("continueBtn").addEventListener("click", () => {
  const value = Number(valueInput.value);
  const quantity = Number(quantityInput.value);
  if (!Number.isInteger(quantity) || quantity < 1) {
    showMessage("Da fatan za a saka yawan PIN mai inganci.");
    quantityInput.focus();
    return;
  }
  if (value < 500 && quantity < 10) {
    showMessage("Ga wannan darajar PIN, ana buƙatar aƙalla guda 10 bisa ƙa'idar GSUBZ.");
    quantityInput.focus();
    return;
  }
  showMessage("An tabbatar da zaɓinka. Amma wannan UI demo ne: ba a haɗa wallet ko GSUBZ API ba, saboda haka ba a aika oda ko cire kuɗi ba.");
});

updateTotal();
