const message = document.getElementById("message");

document.getElementById("fundBtn").addEventListener("click", () => {
  message.textContent = "Za a ƙara hanyar saka kuɗi ta bank transfer da amincewar admin a mataki na gaba.";
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

document.getElementById("historyBtn").addEventListener("click", () => {
  message.textContent = "Tarihin wallet zai bayyana bayan an haɗa database da asusun reseller.";
  message.scrollIntoView({ behavior: "smooth", block: "nearest" });
});

document.getElementById("continueBtn").addEventListener("click", () => {
  const quantity = Number(document.getElementById("quantity").value);
  if (!Number.isInteger(quantity) || quantity < 1) {
    message.textContent = "Da fatan za a saka adadin PIN mai inganci.";
    return;
  }
  message.textContent = "Wannan demo ne kawai. Ba a haɗa GSUBZ API ko wallet ba, don haka ba a yi oda ko cire kuɗi ba.";
});
