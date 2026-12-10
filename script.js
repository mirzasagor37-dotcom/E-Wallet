const radios = document.querySelectorAll('input[name="method"]');
const numberElement = document.querySelector("#payment-number");
const copyButton = document.querySelector("#copy-number");
const form = document.querySelector("#payment-form");
const status = document.querySelector("#status");

radios.forEach((radio) => {
  radio.addEventListener("change", () => {
    numberElement.textContent = radio.dataset.number;
    status.textContent = "";
  });
});

copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(numberElement.textContent);
  copyButton.textContent = "কপি হয়েছে";
  setTimeout(() => {
    copyButton.textContent = "কপি";
  }, 1400);
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const data = new FormData(form);
  const amount = data.get("amount");
  const method = data.get("method");
  const transaction = data.get("transaction").trim();

  if (!amount || Number(amount) < 1) {
    status.style.color = "#c43b4b";
    status.textContent = "সঠিক পরিমাণ লিখুন";
    return;
  }

  if (!transaction) {
    status.style.color = "#c43b4b";
    status.textContent = "ট্রানজ্যাকশন আইডি লিখুন";
    return;
  }

  status.style.color = "#18864b";
  status.textContent = `${method}-এ ${amount} টাকা পাঠিয়ে ${transaction} আইডি জমা হয়েছে।`;
});
