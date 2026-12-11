const DB_KEY = "ewallet-demo-db-v1";
const SESSION_KEY = "ewallet-demo-session-v1";
const root = document.querySelector("#root");

const seedDatabase = () => ({
  version: 1,
  users: [
    { id: "demo-user", name: "Ww", email: "mirzasagor907@gmail.com", phone: "01889657569", pin: "1234", role: "user", balance: 2500 },
    { id: "demo-user-2", name: "সাবিনা রহমান", phone: "01700000002", pin: "1234", role: "user", balance: 1200 },
    { id: "demo-admin", name: "এডমিন", phone: "admin", pin: "1234", role: "admin", balance: 0 },
  ],
  transactions: [],
  gatewaySettings: {
    version: 2,
    personal: { method: "NAGAD", number: "" },
    agent: { method: "NAGAD", number: "" },
  },
});

let db;
let currentUserId = null;
let currentPage = "overview";
let depositStep = 1;
let selectedDepositMethod = "bKash";
let selectedDepositAmount = 1200;
const REFERRAL_CODE_KEY = "ewallet-demo-referral-code-v1";
let notice = null;
let noticeTimer;

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

const money = (amount) => `৳ ${Number(amount).toLocaleString("bn-BD")}`;
const userById = (id) => db.users.find((user) => user.id === id);
const currentUser = () => userById(currentUserId);
const isAdmin = () => currentUser()?.role === "admin";

function showFatalError(message) {
  root.innerHTML = `<section class="auth-shell"><div class="auth-card"><h1>৳ ওয়ালেট চালু করা যায়নি</h1><p class="auth-intro">${escapeHtml(message)}</p></div></section>`;
}

function initialize() {
  try {
    const stored = localStorage.getItem(DB_KEY);
    db = stored ? JSON.parse(stored) : seedDatabase();
    if (!db || db.version !== 1 || !Array.isArray(db.users) || !Array.isArray(db.transactions)) {
      throw new Error("ওয়ালেট ডেটার ফরম্যাট সঠিক নয়।");
    }
    let gatewaySettingsChanged = false;
    if (!db.gatewaySettings) {
      db.gatewaySettings = {
        version: 2,
        personal: { method: "NAGAD", number: "" },
        agent: { method: "NAGAD", number: "" },
      };
      gatewaySettingsChanged = true;
    } else if (db.gatewaySettings.version !== 2) {
      db.gatewaySettings = {
        version: 2,
        personal: { method: db.gatewaySettings.personal?.method || "NAGAD", number: "" },
        agent: db.gatewaySettings.agent || { method: "NAGAD", number: "" },
      };
      gatewaySettingsChanged = true;
    }
    if (!stored || gatewaySettingsChanged) localStorage.setItem(DB_KEY, JSON.stringify(db));
    currentUserId = localStorage.getItem(SESSION_KEY);
    if (!userById(currentUserId)) currentUserId = null;
  } catch (error) {
    console.error("Could not initialize the E-Wallet demo:", error);
    showFatalError("এই ব্রাউজারে ওয়ালেট ডেটা পড়া বা সংরক্ষণ করা যাচ্ছে না।");
    return;
  }
  render();
}

function commit(change) {
  const next = JSON.parse(JSON.stringify(db));
  change(next);
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(next));
    db = next;
    return true;
  } catch (error) {
    console.error("Could not save E-Wallet demo data:", error);
    notify("ওয়ালেট ডেটা সংরক্ষণ করা যায়নি। ব্রাউজারের স্টোরেজ পরীক্ষা করুন।", true);
    return false;
  }
}

function notify(message, error = false) {
  notice = { message, error };
  render();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    notice = null;
    render();
  }, 3200);
}

function render() {
  if (!db) return;
  if (!currentUser()) {
    renderLogin();
    return;
  }
  renderApplication();
}

function renderLogin() {
  root.innerHTML = `
    <section class="auth-shell">
      <div class="auth-card">
        <header class="brand">
          <div class="brand-mark">৳</div>
          <div><p class="eyebrow">৳ ওয়ালেট</p><h1>E-Wallet</h1></div>
        </header>
        <p class="auth-intro">অ্যাকাউন্টে প্রবেশ করে ব্যালেন্স, Send Money, লেনদেন এবং অ্যাডমিন অনুমোদনের ফিচার দেখুন।</p>
        <form id="login-form" class="form-stack">
          <div class="field">
            <label for="login-phone">মোবাইল / অ্যাডমিন আইডি</label>
            <input id="login-phone" name="phone" autocomplete="username" required placeholder="01700000001" />
          </div>
          <div class="field">
            <label for="login-pin">PIN</label>
            <input id="login-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required placeholder="••••" />
          </div>
          <p id="login-error" class="error-message" role="alert"></p>
          <button class="primary-button" type="submit">অ্যাকাউন্টে প্রবেশ</button>
        </form>
        <div class="demo-accounts">
          <p><strong>নমুনা অ্যাকাউন্ট:</strong> ব্যবহারকারী 01700000001 / PIN 1234 · অ্যাডমিন admin / PIN 1234</p>
          <div class="account-buttons">
            <button type="button" class="secondary-button" data-demo-login="demo-user">ব্যবহারকারী হিসেবে দেখুন</button>
            <button type="button" class="secondary-button" data-demo-login="demo-admin">অ্যাডমিন হিসেবে দেখুন</button>
          </div>
          <p>এই অ্যাপটি ব্রাউজারের Local Storage-এ ডেটা রাখে। এটি নিরাপদ লগইন বা বাস্তব টাকা পরিচালনার ব্যবস্থা নয়।</p>
        </div>
      </div>
    </section>
  `;
}

function navItems() {
  if (isAdmin()) {
    return [
      ["overview", "অ্যাডমিন ওভারভিউ"],
      ["gateway", "Gateway নাম্বার"],
      ["requests", "পেন্ডিং অনুরোধ"],
      ["users", "ব্যবহারকারী"],
      ["history", "সব লেনদেন"],
    ];
  }
  return [
    ["overview", "ড্যাশবোর্ড"],
    ["send", "Send Money"],
    ["deposit", "জমা"],
    ["withdraw", "উত্তোলন"],
    ["history", "লেনদেনের ইতিহাস"],
  ];
}

function renderApplication() {
  const user = currentUser();
  const nav = navItems().map(([page, label]) => `
    <button class="nav-button ${currentPage === page ? "active" : ""}" type="button" data-page="${page}">${label}</button>
  `).join("");
  const pageContent = isAdmin() ? renderAdminPage() : renderUserPage();

  root.innerHTML = `
    <header class="app-header">
      <div class="brand">
        <button type="button" class="menu-button" aria-label="Menu">☰</button>
        <div><h1>E-WALLET</h1></div>
      </div>
      <div class="header-actions">
        <button type="button" class="language-button">বাং <span>EN</span></button>
        <button type="button" class="settings-button" aria-label="Settings">⚙</button>
        <button type="button" class="user-w-button" aria-label="Profile">W</button>
        <button type="button" class="ghost-button" data-logout hidden>লগআউট</button>
      </div>
    </header>
    <div class="layout">
      <nav class="sidebar" aria-label="প্রধান মেনু">${nav}</nav>
      <section class="content" aria-live="polite">
        ${pageContent}
      </section>
    </div>
    ${isAdmin() ? "" : `
      <nav class="bottom-nav" aria-label="মোবাইল মেনু">
        <button type="button" class="bottom-nav-item ${currentPage === "overview" ? "active" : ""}" data-page="overview"><span>⌂</span><small>Home</small></button>
        <button type="button" class="bottom-nav-item vip-nav-item ${currentPage === "vip" ? "active" : ""}" data-page="vip" aria-label="VIP"><span>VIP</span></button>
        <button type="button" class="bottom-nav-item ${currentPage === "wallet" ? "active" : ""}" data-page="wallet"><span>⊞</span><small>Wallet</small></button>
        <button type="button" class="bottom-nav-item ${currentPage === "account" ? "active" : ""}" data-page="account"><span>👤</span><small>Account</small></button>
      </nav>
    `}
    ${notice ? `<div class="toast ${notice.error ? "error" : ""}" role="status">${escapeHtml(notice.message)}</div>` : ""}
  `;
}

function userTransactions(userId) {
  return db.transactions
    .filter((tx) => tx.userId === userId)
    .sort((a, b) => b.createdAt - a.createdAt);
}

function transactionLabel(tx) {
  return ({
    deposit: "জমা",
    withdraw: "উত্তোলন",
    send: "Send Money",
    receive: "টাকা গ্রহণ",
  })[tx.type] || "লেনদেন";
}

function statusLabel(status) {
  return ({ pending: "পেন্ডিং", approved: "অনুমোদিত", rejected: "বাতিল" })[status] || status;
}

function statusPill(status) {
  return `<span class="status-pill status-${escapeHtml(status)}">${statusLabel(status)}</span>`;
}

function formatDate(timestamp) {
  return new Date(timestamp).toLocaleString("bn-BD", { dateStyle: "medium", timeStyle: "short" });
}

function transactionRows(transactions, adminView = false) {
  if (!transactions.length) {
    return `<tr><td class="empty-state" colspan="${adminView ? 6 : 5}">📄 কোনো ট্রানজেকশন রেকর্ড পাওয়া যায়নি।</td></tr>`;
  }
  return transactions.map((tx) => {
    const user = userById(tx.userId);
    const incoming = tx.type === "deposit" || tx.type === "receive";
    const person = adminView ? `<td>${escapeHtml(user?.name || "অজানা")}<br><small>${escapeHtml(user?.phone || "")}</small></td>` : "";
    const note = tx.type === "send" || tx.type === "receive"
      ? `<td>${escapeHtml(tx.counterparty || "-")}</td>`
        : `<td>${escapeHtml([tx.method, tx.senderNumber, tx.accountNumber, tx.note].filter(Boolean).join(" · ") || "-")}</td>`;
    return `<tr>
      ${person}
      <td>${transactionLabel(tx)}</td>
      ${note}
      <td class="${incoming ? "amount-positive" : "amount-negative"}">${incoming ? "+" : "−"}${money(tx.amount)}</td>
      <td>${statusPill(tx.status)}</td>
      <td>${formatDate(tx.createdAt)}</td>
    </tr>`;
  }).join("");
}

function transactionTable(transactions, adminView = false) {
  return `<div class="table-wrap"><table>
    <thead><tr>${adminView ? "<th>ব্যবহারকারী</th>" : ""}
      <th>ধরন</th><th>${adminView ? "বিস্তারিত" : "প্রাপক / বিবরণ"}</th><th>পরিমাণ</th><th>অবস্থা</th><th>সময়</th>
    </tr></thead>
    <tbody>${transactionRows(transactions, adminView)}</tbody>
  </table></div>`;
}

function renderUserPage() {
  const user = currentUser();
  const transactions = userTransactions(user.id);
  if (currentPage === "refer") return renderReferralPage();
  if (currentPage === "account") {
    return `
      <section class="panel">
        <div class="account-profile-head">
          <div class="account-avatar">W</div>
          <div>
            <h2>${escapeHtml(user.name)}</h2>
            <p>${escapeHtml(user.email || "")}</p>
            <div class="account-badges">
              <span>ACTIVE</span>
              <span>SILVER</span>
              <span>KYC: NOT_SUBMITTED</span>
            </div>
          </div>
        </div>
        <form class="form-stack profile-form" data-action="profile">
          <div class="field">
            <label for="profile-name">Full Name</label>
            <input id="profile-name" name="name" value="${escapeHtml(user.name)}" autocomplete="name" required />
          </div>
          <div class="field">
            <label for="profile-email">Email Address</label>
            <input id="profile-email" name="email" type="email" value="${escapeHtml(user.email || "")}" autocomplete="email" required />
          </div>
          <div class="field">
            <label for="profile-phone">Phone Number</label>
            <input id="profile-phone" name="phone" type="tel" value="${escapeHtml(user.phone)}" autocomplete="tel" required />
          </div>
          <div class="field">
            <label for="profile-password">New Password (optional)</label>
            <input id="profile-password" name="password" type="password" autocomplete="new-password" placeholder="Leave empty to keep current password" />
          </div>
          <button type="submit" class="primary-button">Update Profile</button>
          <button type="button" class="danger-button" data-logout>Logout</button>
        </form>
      </section>
    `;
  }
  if (currentPage === "send") return renderTransferForm();
  if (currentPage === "deposit") return renderDepositPage();
  if (currentPage === "withdraw") return renderWithdrawPage();
  if (currentPage === "gateway") return renderGatewayPage();
  if (currentPage === "vip") {
    return `
      <section class="vip-card">
        <div class="vip-heading"><h2>VIP Status</h2></div>
        <p>Current Tier: <strong>SILVER</strong> <span>•</span> Min Withdraw: <strong>৳ 200</strong></p>
        <div class="vip-membership">
          <div>
            <strong>Silver Member</strong>
            <span>Standard Wallet Access</span>
          </div>
          <span class="vip-status">ACTIVE</span>
        </div>
      </section>
    `;
  }
  if (currentPage === "history") {
    return `
      <section class="history-page">
        <button type="button" class="back-dashboard" data-page="overview">← Dashboard</button>
        <h2>👛 Wallet Transactions</h2>
        ${transactions.length
          ? transactionTable(transactions)
          : `<div class="history-empty">📄<p>কোনো ট্রানজেকশন রেকর্ড পাওয়া যায়নি।</p></div>`}
      </section>
    `;
  }
  const approved = transactions.filter((tx) => tx.status === "approved");
  const totalIn = approved.filter((tx) => tx.type === "deposit" || tx.type === "receive").reduce((sum, tx) => sum + tx.amount, 0);
  const totalOut = approved.filter((tx) => tx.type === "withdraw" || tx.type === "send").reduce((sum, tx) => sum + tx.amount, 0);
  return `
    <section class="balance-card">
      <p class="label">TOTAL WITHDRAWABLE BALANCE</p>
      <div class="balance-line"><strong>${money(user.balance)}</strong><button type="button" class="balance-plus" data-page="send" aria-label="Add or send money">+</button></div>
    </section>
    <section class="panel">
      <div class="wallet-actions">
        <button class="wallet-action" type="button" data-page="deposit"><span class="action-symbol">⊕</span><strong>Deposit</strong></button>
        <button class="wallet-action" type="button" data-page="withdraw"><span class="action-symbol">↓</span><strong>Withdraw</strong></button>
        <button class="wallet-action" type="button" data-page="gateway"><span class="action-symbol">💳</span><strong>Gateway</strong></button>
        <button class="wallet-action" type="button" data-page="user"><span class="action-symbol">👤</span><strong>User</strong></button>
        <a class="wallet-action" href="https://1xlite-49931.com/en" target="_blank" rel="noopener noreferrer"><span class="action-symbol">1X</span><strong>1X</strong></a>
        <a class="wallet-action" href="https://www.ck44plus.com/m/register?r=qav1713" target="_blank" rel="noopener noreferrer"><span class="action-symbol">CK444</span><strong>CK444</strong></a>
        <button class="wallet-action" type="button" data-page="refer"><span class="action-symbol">🔗</span><strong>Refer</strong></button>
        <button class="wallet-action" type="button" data-page="history"><span class="action-symbol">📩 223</span><strong>Your Request</strong></button>
      </div>
    </section>
    <div class="wallet-stats">
      <div><span>Total Deposit</span><strong>${money(totalIn)}</strong></div>
      <div><span>Total Withdraw</span><strong>${money(totalOut)}</strong></div>
      <div><span>Today Commission</span><strong>${money(0)}</strong></div>
      <div><span>Total Commission</span><strong>${money(0)}</strong></div>
    </div>
    <section class="panel">
      <div class="section-heading"><h2>Recent Transactions</h2><button class="ghost-button" type="button" data-page="history">View All</button></div>
      ${transactionTable(transactions.slice(0, 5))}
    </section>
  `;
}

function renderTransferForm() {
  const user = currentUser();
  const recipients = db.users.filter((candidate) => candidate.role === "user" && candidate.id !== user.id);
  return `
    <section class="panel">
      <h2 class="page-title">Send Money</h2>
      <p class="notice">নির্বাচিত ওয়ালেট অ্যাকাউন্টে টাকা পাঠান।</p>
      <form class="form-stack" data-action="send" style="margin-top:18px">
        <div class="form-grid">
          <div class="field wide"><label for="recipient">প্রাপক নির্বাচন করুন</label>
            <select id="recipient" name="recipient" required>
              <option value="">ব্যবহারকারী বাছুন</option>
              ${recipients.map((recipient) => `<option value="${escapeHtml(recipient.id)}">${escapeHtml(recipient.name)} (${escapeHtml(recipient.phone)})</option>`).join("")}
            </select>
          </div>
          <div class="field"><label for="send-amount">পরিমাণ</label><input id="send-amount" name="amount" type="number" min="1" step="1" max="${Math.floor(availableBalance(user.id))}" required /></div>
          <div class="field"><label>পাঠানোর পর উপলব্ধ থাকবে</label><input value="${money(availableBalance(user.id))}" readonly /></div>
        </div>
        <div class="form-actions"><button class="primary-button" type="submit">পাঠান</button></div>
      </form>
    </section>
  `;
}

function renderReferralPage() {
  const referralCode = localStorage.getItem(REFERRAL_CODE_KEY) || "Ww";
  const referralLink = `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(referralCode)}`;
  const referredCount = 0;
  return `
    <section class="panel referral-page">
      <button type="button" class="back-dashboard" data-page="overview">← ড্যাশবোর্ড</button>
      <div class="referral-heading">
        <span>🔗</span>
        <h2>রেফার ও আমন্ত্রণ</h2>
      </div>
      <p class="referral-text">আপনি প্রতি একজন ব্যক্তিকে আমন্ত্রণ জানান এবং আট পার্সেন্ট কমিশন উপভোগ করুন। আপনার রেফার লিংক দিয়ে যুক্ত হওয়া সদস্যের কার্যক্রমের ওপর আট পার্সেন্ট কমিশন পাবেন এবং ইওয়ালেটের সমস্ত সুবিধা ও সার্ভিস উপভোগ করুন।</p>
      <div class="referral-count">
        <span>মোট রেফারকৃত ব্যক্তি:</span>
        <strong>${referredCount.toLocaleString("bn-BD")} জন</strong>
      </div>
      <div class="referral-link-card">
        <label for="referral-link">আপনার কাস্টমাইজ রেফার লিংক (ক্লিক করলেই কপি হবে)</label>
        <input id="referral-link" type="text" value="${escapeHtml(referralLink)}" readonly />
        <button type="button" class="primary-button" data-copy-referral>রেফার লিংক কপি করুন</button>
      </div>
    </section>
  `;
}

function renderDepositPage() {
  const methods = [
    { name: "bKash", number: "01352854058", className: "bkash" },
    { name: "NAGAD", number: "01708923753", className: "nagad" },
    { name: "Rocket", number: "01340612057", className: "rocket" },
  ];
  const amounts = [1000, 1200, 3000, 5000, 10000];
  if (depositStep === 1) {
    return `
      <section class="deposit-page panel">
        <button type="button" class="back-dashboard" data-page="overview">‹ ব্যাক</button>
        <h2 class="page-title">জমা দিন (Deposit)</h2>
        <form class="form-stack" data-action="deposit-next">
          <div class="deposit-section">
            <h3>পেমেন্ট মেথড নির্বাচন করুন</h3>
            <div class="deposit-method-grid">
              ${methods.map((method, index) => `
                <label class="deposit-method ${method.className}">
                  <input type="radio" name="method" value="${method.name}" ${index === 0 ? "checked" : ""} />
                  <span>${method.name === "bKash" ? "bKash" : method.name === "NAGAD" ? "নগদ" : "রকেট"}</span>
                  <small>${method.name}</small>
                </label>
              `).join("")}
            </div>
          </div>
          <div class="deposit-section">
            <h3>জমার পরিমাণ</h3>
            <div class="deposit-amount-grid">
              ${amounts.map((amount) => `
                <label class="deposit-amount ${amount === 1200 ? "selected" : ""}">
                  <input type="radio" name="amount" value="${amount}" ${amount === 1200 ? "checked" : ""} />
                  <span>${amount.toLocaleString("en-US")}</span>
                </label>
              `).join("")}
            </div>
            <label class="field deposit-custom-amount">
              <span>অন্য পরিমাণ লিখুন</span>
              <input type="number" name="customAmount" min="1200" max="25000" step="1" placeholder="৳ ১,২০০ – ২৫,০০০" />
            </label>
            <p class="deposit-limit">৳ 1,200 - 25,000</p>
          </div>
          <p class="deposit-note">পেমেন্ট যাচাই হওয়ার পর জমার অনুরোধ অনুমোদিত হবে।</p>
          <button type="submit" class="primary-button deposit-next">পরবর্তী <span>→</span></button>
        </form>
      </section>
    `;
  }
  const selectedMethod = methods.find((method) => method.name === selectedDepositMethod) || methods[0];
  const selectedAmount = selectedDepositAmount;
  return `
    <section class="deposit-page panel">
      <button type="button" class="back-dashboard" data-deposit-back>‹ ব্যাক</button>
      <h2 class="page-title">জমা দিন (Deposit)</h2>
      <div class="payment-instructions">
      <span>নির্বাচিত মেথড ও পরিমাণ</span>
      <strong>${selectedMethod.name} — ${money(selectedAmount)}</strong>
      <span>পেমেন্ট ধরন: Send Money</span>
      <span>${selectedMethod.name} নম্বর</span>
        <strong>${selectedMethod.number}</strong>
      </div>
      <p class="deposit-methods-note">পেমেন্ট মেথডসমূহ: বিকাশ (bKash), নগদ (NAGAD), রকেট (Rocket)</p>
      <p class="deposit-note">নির্বাচিত নম্বরে Send Money করে Sender Number ও TrxID লিখুন। যাচাই না হওয়া পর্যন্ত ব্যালেন্সে যোগ হবে না।</p>
      <form class="form-stack" data-action="deposit">
        <input type="hidden" name="method" value="${selectedMethod.name}" />
        <input type="hidden" name="amount" value="${selectedAmount}" />
        <div class="field">
        <label for="deposit-sender">আপনার সেন্ডার নাম্বার</label>
        <input id="deposit-sender" name="senderNumber" type="tel" inputmode="numeric" pattern="01[3-9][0-9]{8}" required maxlength="11" autocomplete="tel" placeholder="01XXXXXXXXX" />
        </div>
      <div class="field">
        <label for="deposit-transaction">ট্রানজেকশন আইডি (TrxID)</label>
        <input id="deposit-transaction" name="transaction" required maxlength="80" autocomplete="off" placeholder="Enter TrxID" />
      </div>
      <button type="submit" class="primary-button deposit-next">ডিপোজিট কনফার্ম করুন <span>→</span></button>
      <button type="button" class="ghost-button" data-deposit-back>← মেথড পরিবর্তন করুন</button>
      </form>
    </section>
  `;
}

function renderMoneyRequestForm(type) {
  const isDeposit = type === "deposit";
  const title = isDeposit ? "জমার অনুরোধ" : "উত্তোলনের অনুরোধ";
  const button = isDeposit ? "জমার অনুরোধ পাঠান" : "উত্তোলনের অনুরোধ পাঠান";
  return `
    <section class="panel">
      <h2 class="page-title">${title}</h2>
      <p class="notice danger-notice">এটি শুধুই পরীক্ষামূলক অনুরোধ। এখানে কোনো বাস্তব পেমেন্ট হবে না এবং কোনো বিকাশ/নগদ/রকেট নম্বর ব্যবহার করা হবে না।</p>
      <form class="form-stack" data-action="${type}" style="margin-top:18px">
        <div class="form-grid">
          <div class="field"><label for="request-amount">পরিমাণ</label><input id="request-amount" name="amount" type="number" min="1" step="1" ${isDeposit ? "" : `max="${Math.floor(availableBalance(currentUserId))}"`} required /></div>
          <div class="field"><label for="request-note">নোট (ঐচ্ছিক)</label><input id="request-note" name="note" maxlength="80" placeholder="লেনদেনের নোট" /></div>
        </div>
        <div class="form-actions"><button class="primary-button" type="submit">${button}</button></div>
      </form>
    </section>
  `;
}

function renderWithdrawPage() {
  const balance = availableBalance(currentUserId);
  const maxAmount = Math.min(100000, Math.floor(balance));
  return `
    <section class="panel withdraw-page">
      <h2 class="page-title">📤 Withdraw Money</h2>
      <div class="withdraw-balance">
        <span>Total Withdrawble:</span>
        <strong>${money(balance)}</strong>
      </div>
      <p class="withdraw-warning">⚠️ সর্বনিম্ন উত্তোলনের পরিমাণ 500 টাকা (সর্বোচ্চ 100,000 টাকা)</p>
      <form class="form-stack" data-action="withdraw">
        <div class="field">
          <label for="withdraw-method">Withdrawal Method</label>
          <select id="withdraw-method" name="method" required>
            <option value="bKash">bKash</option>
            <option value="NAGAD">Nagad</option>
            <option value="Rocket">Rocket</option>
          </select>
        </div>
        <div class="field">
          <label for="withdraw-account">Account Number / Pay ID</label>
          <input id="withdraw-account" name="accountNumber" required maxlength="40" autocomplete="off" placeholder="Enter account number or Pay ID" />
        </div>
        <div class="field">
          <label for="withdraw-amount">Amount (৳)</label>
          <input id="withdraw-amount" name="amount" type="number" min="500" max="${maxAmount}" step="1" required placeholder="Enter amount (Min 500)" />
        </div>
        <div class="field">
          <label for="withdraw-password">Login Password</label>
          <input id="withdraw-password" name="password" type="password" required autocomplete="current-password" placeholder="Enter your login password" />
        </div>
        <p class="withdraw-disclaimer">উত্তোলনের অনুরোধ Pending থাকবে। এটি একটি ডেমো ইন্টারফেস; বাস্তবে কোনো টাকা পাঠানো হয় না।</p>
        <button type="submit" class="primary-button">Withdraw Now</button>
      </form>
    </section>
  `;
}

function renderGatewayPage() {
  const methods = [
    { value: "bKash", label: "বিকাশ (bKash)" },
    { value: "NAGAD", label: "নগদ (Nagad)" },
    { value: "Rocket", label: "রকেট (Rocket)" },
  ];
  const gatewaySettings = db.gatewaySettings;
  const methodOptions = (selected) => methods.map((method) => `
    <option value="${method.value}" ${selected === method.value ? "selected" : ""}>${method.label}</option>
  `).join("");
  const currentAccount = (title, account, role) => `
    <div class="gateway-account">
      <div>
        <strong>${title} (${escapeHtml(account.method)})</strong>
        <span>${account.number ? escapeHtml(account.number) : "সেট করা হয়নি"}</span>
      </div>
      <small>${role}</small>
    </div>
  `;
  return `
    <section class="panel gateway-page">
      <button type="button" class="back-dashboard" data-page="overview">‹ ব্যাক</button>
      <h2 class="page-title">💳 গেটওয়ে নাম্বার সেটিংস</h2>
      <p class="gateway-warning">⚠️ নম্বর সেভ করার আগে ভালোভাবে যাচাই করুন। এখানে সর্বোচ্চ ২টি অ্যাকাউন্ট—১টি Personal ও ১টি Agent—সেট করা যাবে; যেকোনো একটি খালিও রাখা যাবে।</p>
      <p class="gateway-demo-note">এটি ব্রাউজার-ভিত্তিক ডেমো সেটিংস। নম্বর সংরক্ষণ করলে বাস্তব পেমেন্ট চালু হয় না এবং সেটিংস শুধু এই ব্রাউজারেই থাকে।</p>
      <form class="form-stack" data-action="gateway-settings">
        <fieldset class="gateway-fieldset">
          <legend>১. পার্সোনাল নাম্বার (Personal Account)</legend>
          <div class="field">
            <label for="gateway-personal-method">মেথড নির্বাচন করুন</label>
            <select id="gateway-personal-method" name="personalMethod">${methodOptions(gatewaySettings.personal.method)}</select>
          </div>
          <div class="field">
            <label for="gateway-personal-number">পার্সোনাল নাম্বার (ঐচ্ছিক)</label>
            <input id="gateway-personal-number" name="personalNumber" type="tel" inputmode="numeric" maxlength="11" pattern="01[3-9][0-9]{8}" value="${escapeHtml(gatewaySettings.personal.number)}" placeholder="01XXXXXXXXX" />
          </div>
        </fieldset>
        <fieldset class="gateway-fieldset">
          <legend>২. এজেন্ট নাম্বার (Agent Account)</legend>
          <div class="field">
            <label for="gateway-agent-method">মেথড নির্বাচন করুন</label>
            <select id="gateway-agent-method" name="agentMethod">${methodOptions(gatewaySettings.agent.method)}</select>
          </div>
          <div class="field">
            <label for="gateway-agent-number">এজেন্ট নাম্বার (ঐচ্ছিক)</label>
            <input id="gateway-agent-number" name="agentNumber" type="tel" inputmode="numeric" maxlength="11" pattern="01[3-9][0-9]{8}" value="${escapeHtml(gatewaySettings.agent.number)}" placeholder="01XXXXXXXXX" />
          </div>
        </fieldset>
        <button type="submit" class="primary-button">গেটওয়ে নাম্বার সংরক্ষণ করুন</button>
      </form>
      <div class="gateway-current">
        <h3>বর্তমান সংরক্ষিত গেটওয়ে নাম্বার <span>(সর্বোচ্চ ২টি, ১টিও সেট করা যাবে)</span></h3>
        ${currentAccount("পার্সোনাল", gatewaySettings.personal, "PERSONAL")}
        ${currentAccount("এজেন্ট", gatewaySettings.agent, "AGENT")}
      </div>
    </section>
  `;
}

function availableBalance(userId) {
  const user = userById(userId);
  const reserved = db.transactions
    .filter((tx) => tx.userId === userId && tx.type === "withdraw" && tx.status === "pending")
    .reduce((sum, tx) => sum + tx.amount, 0);
  return Math.max(0, (user?.balance || 0) - reserved);
}

function renderAdminPage() {
  const users = db.users.filter((user) => user.role === "user");
  const pending = db.transactions.filter((tx) => (tx.type === "deposit" || tx.type === "withdraw") && tx.status === "pending");
  const transactions = [...db.transactions].sort((a, b) => b.createdAt - a.createdAt);
  if (currentPage === "gateway") return renderGatewayPage();
  if (currentPage === "requests") {
    return `<section class="panel"><div class="section-heading"><h2>পেন্ডিং অনুরোধ</h2><p>${pending.length.toLocaleString("bn-BD")}টি অপেক্ষমাণ</p></div>${renderRequestsTable(pending)}</section>`;
  }
  if (currentPage === "users") {
    return `<section class="panel"><div class="section-heading"><h2>ব্যবহারকারী তালিকা</h2><p>${users.length.toLocaleString("bn-BD")}টি অ্যাকাউন্ট</p></div>${renderUsersTable(users)}</section>`;
  }
  if (currentPage === "history") {
    return `<section class="panel"><div class="section-heading"><h2>সব লেনদেন</h2><p>${transactions.length.toLocaleString("bn-BD")}টি রেকর্ড</p></div>${transactionTable(transactions, true)}</section>`;
  }
  return `
    <div class="stats-grid">
      <div class="stat-card"><span>ব্যবহারকারী</span><strong>${users.length.toLocaleString("bn-BD")}</strong></div>
      <div class="stat-card"><span>মোট কাল্পনিক ব্যালেন্স</span><strong>${money(users.reduce((sum, user) => sum + user.balance, 0))}</strong></div>
      <div class="stat-card"><span>অনুমোদনের অপেক্ষায়</span><strong>${pending.length.toLocaleString("bn-BD")}</strong></div>
    </div>
    <section class="panel"><div class="section-heading"><h2>পেন্ডিং অনুরোধ</h2><button class="ghost-button" type="button" data-page="requests">সব দেখুন</button></div>${renderRequestsTable(pending.slice(0, 5))}</section>
    <section class="panel"><div class="section-heading"><h2>সাম্প্রতিক লেনদেন</h2><button class="ghost-button" type="button" data-page="history">সব দেখুন</button></div>${transactionTable(transactions.slice(0, 5), true)}</section>
  `;
}

function renderRequestsTable(requests) {
  if (!requests.length) return `<div class="empty-state">কোনো পেন্ডিং অনুরোধ নেই।</div>`;
  return `<div class="table-wrap"><table>
    <thead><tr><th>ব্যবহারকারী</th><th>অনুরোধ</th><th>পরিমাণ</th><th>নোট</th><th>সময়</th><th>কাজ</th></tr></thead>
    <tbody>${requests.map((tx) => {
      const user = userById(tx.userId);
      return `<tr>
        <td>${escapeHtml(user?.name || "অজানা")}<br><small>${escapeHtml(user?.phone || "")}</small></td>
        <td>${transactionLabel(tx)}</td><td>${money(tx.amount)}</td>
        <td>${escapeHtml([tx.method, tx.senderNumber, tx.accountNumber, tx.note].filter(Boolean).join(" · ") || "-")}</td><td>${formatDate(tx.createdAt)}</td>
        <td><div class="request-actions">
          <button type="button" class="secondary-button" data-review="${escapeHtml(tx.id)}" data-decision="approved">অনুমোদন</button>
          <button type="button" class="danger-button" data-review="${escapeHtml(tx.id)}" data-decision="rejected">বাতিল</button>
        </div></td>
      </tr>`;
    }).join("")}</tbody>
  </table></div>`;
}

function renderUsersTable(users) {
  return `<div class="table-wrap"><table>
    <thead><tr><th>নাম</th><th>অ্যাকাউন্ট</th><th>ব্যালেন্স</th><th>পেন্ডিং উত্তোলন</th></tr></thead>
    <tbody>${users.map((user) => {
      const pendingWithdrawals = db.transactions
        .filter((tx) => tx.userId === user.id && tx.type === "withdraw" && tx.status === "pending")
        .reduce((sum, tx) => sum + tx.amount, 0);
      return `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.phone)}</td><td>${money(user.balance)}</td><td>${money(pendingWithdrawals)}</td></tr>`;
    }).join("")}</tbody>
  </table></div>`;
}

function createId() {
  return `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function handleLogin(form) {
  const formData = new FormData(form);
  const phone = String(formData.get("phone") || "").trim();
  const pin = String(formData.get("pin") || "").trim();
  const user = db.users.find((account) => account.phone === phone && account.pin === pin);
  const error = document.querySelector("#login-error");
  if (!user) {
    error.textContent = "অ্যাকাউন্ট বা PIN মিলছে না। নমুনা অ্যাকাউন্ট ব্যবহার করুন।";
    return;
  }
  try {
    localStorage.setItem(SESSION_KEY, user.id);
  } catch (storageError) {
    console.error("Could not save demo session:", storageError);
    error.textContent = "এই ব্রাউজারে সেশন সংরক্ষণ করা যায়নি।";
    return;
  }
  currentUserId = user.id;
  currentPage = "overview";
  render();
}

function handleAction(form) {
  const action = form.dataset.action;
  const data = new FormData(form);
  if (action === "gateway-settings") {
    const personalMethod = String(data.get("personalMethod") || "");
    const agentMethod = String(data.get("agentMethod") || "");
    const personalNumber = String(data.get("personalNumber") || "").trim();
    const agentNumber = String(data.get("agentNumber") || "").trim();
    const methods = ["bKash", "NAGAD", "Rocket"];
    if (!methods.includes(personalMethod) || !methods.includes(agentMethod)) {
      notify("বৈধ পেমেন্ট মেথড নির্বাচন করুন।", true);
      return;
    }
    if ((personalNumber && !/^01[3-9]\d{8}$/.test(personalNumber)) ||
        (agentNumber && !/^01[3-9]\d{8}$/.test(agentNumber))) {
      notify("প্রতিটি নম্বর ১১ সংখ্যার সঠিক বাংলাদেশি মোবাইল নম্বর হতে হবে।", true);
      return;
    }
    const saved = commit((next) => {
      next.gatewaySettings = {
        version: 2,
        personal: { method: personalMethod, number: personalNumber },
        agent: { method: agentMethod, number: agentNumber },
      };
    });
    if (saved) notify("গেটওয়ে নাম্বার সংরক্ষণ হয়েছে।");
    return;
  }
  if (action === "deposit-next") {
    const method = String(data.get("method") || "");
    const customAmount = String(data.get("customAmount") || "").trim();
    const amount = customAmount ? Number(customAmount) : Number(data.get("amount"));
    if (!["bKash", "NAGAD", "Rocket"].includes(method)) {
      notify("পেমেন্ট মেথড নির্বাচন করুন।", true);
      return;
    }
    if (!Number.isSafeInteger(amount) || amount < 1200 || amount > 25000) {
      notify("জমার পরিমাণ ৳ 1,200 থেকে ৳ 25,000-এর মধ্যে দিন।", true);
      return;
    }
    selectedDepositMethod = method;
    selectedDepositAmount = amount;
    depositStep = 2;
    notice = null;
    render();
    return;
  }
  if (action === "profile") {
    const name = String(data.get("name") || "").trim().slice(0, 60);
    const email = String(data.get("email") || "").trim().slice(0, 120);
    const phone = String(data.get("phone") || "").trim().slice(0, 20);
    const password = String(data.get("password") || "").trim();
    if (!name || !email || !phone) {
      notify("নাম, ইমেইল ও ফোন নম্বর পূরণ করুন।", true);
      return;
    }
    if (db.users.some((account) => account.id !== currentUserId && (account.email === email || account.phone === phone))) {
      notify("এই ইমেইল বা ফোন নম্বর অন্য অ্যাকাউন্টে ব্যবহৃত হচ্ছে।", true);
      return;
    }
    const saved = commit((next) => {
      const account = next.users.find((item) => item.id === currentUserId);
      account.name = name;
      account.email = email;
      account.phone = phone;
      if (password) account.pin = password;
    });
    if (saved) notify("প্রোফাইল সফলভাবে আপডেট হয়েছে।");
    return;
  }
  const amount = Number(data.get("amount"));
  if (!Number.isSafeInteger(amount) || amount < 1) {
    notify("১ বা তার বেশি পূর্ণসংখ্যার পরিমাণ লিখুন।", true);
    return;
  }
  const userId = currentUserId;
  const user = userById(userId);

  if (action === "withdraw") {
    const method = String(data.get("method") || "");
    const accountNumber = String(data.get("accountNumber") || "").trim();
    const password = String(data.get("password") || "");
    const balance = availableBalance(userId);
    if (!["bKash", "NAGAD", "Rocket"].includes(method)) {
      notify("একটি বৈধ Withdrawal Method নির্বাচন করুন।", true);
      return;
    }
    if (amount < 500 || amount > 100000) {
      notify("উত্তোলনের পরিমাণ ৳৫০০ থেকে ৳১,০০,০০০-এর মধ্যে হতে হবে।", true);
      return;
    }
    if (amount > balance) {
      notify("আপনার withdrawable balance যথেষ্ট নয়।", true);
      return;
    }
    if (!accountNumber || accountNumber.length > 40) {
      notify("সঠিক Account Number বা Pay ID লিখুন।", true);
      return;
    }
    if (!password || password !== user.pin) {
      notify("Login Password সঠিক নয়।", true);
      return;
    }
  }

  if (action === "deposit") {
    const senderNumber = String(data.get("senderNumber") || "").trim();
    const transaction = String(data.get("transaction") || "").trim();
    if (!/^01[3-9]\d{8}$/.test(senderNumber)) {
      notify("সঠিক ১১ সংখ্যার Sender Number লিখুন।", true);
      return;
    }
    if (!transaction) {
      notify("TrxID লিখুন।", true);
      return;
    }
  }

  if (action === "send") {
    const recipientId = String(data.get("recipient") || "");
    const recipient = userById(recipientId);
    if (!recipient || recipient.role !== "user" || recipient.id === userId) {
      notify("একটি বৈধ প্রাপক নির্বাচন করুন।", true);
      return;
    }
    if (availableBalance(userId) < amount) {
      notify("আপনার উপলব্ধ ব্যালেন্স যথেষ্ট নয়।", true);
      return;
    }
    const timestamp = Date.now();
    const transferId = createId();
    const saved = commit((next) => {
      const sender = next.users.find((item) => item.id === userId);
      const receiver = next.users.find((item) => item.id === recipientId);
      sender.balance -= amount;
      receiver.balance += amount;
      next.transactions.push(
        { id: `${transferId}-out`, userId, type: "send", amount, counterparty: recipient.phone, status: "approved", createdAt: timestamp },
        { id: `${transferId}-in`, userId: recipientId, type: "receive", amount, counterparty: sender.phone, status: "approved", createdAt: timestamp },
      );
    });
    if (saved) {
      currentPage = "overview";
      notify(`${money(amount)} পাঠানো হয়েছে।`);
    }
    return;
  }

  if (action === "withdraw" && availableBalance(userId) < amount) {
    notify("উপলব্ধ ব্যালেন্সের চেয়ে বেশি উত্তোলন অনুরোধ করা যাবে না।", true);
    return;
  }

  const note = action === "deposit"
    ? String(data.get("transaction") || "").trim().slice(0, 80)
    : action === "withdraw"
      ? ""
      : String(data.get("note") || "").trim().slice(0, 80);
  const saved = commit((next) => {
    next.transactions.push({
      id: createId(),
      userId,
      type: action,
      amount,
      note,
      senderNumber: action === "deposit" ? String(data.get("senderNumber") || "").trim() : undefined,
      accountNumber: action === "withdraw" ? String(data.get("accountNumber") || "").trim() : undefined,
      method: action === "withdraw" ? String(data.get("method") || "") : (action === "deposit" ? String(data.get("method") || "") : undefined),
      status: "pending",
      createdAt: Date.now(),
    });
  });
  if (saved) {
    currentPage = "history";
    notify("অনুরোধ অ্যাডমিনের অনুমোদনের জন্য জমা হয়েছে।");
  }
}

function reviewRequest(id, decision) {
  if (!isAdmin() || !["approved", "rejected"].includes(decision)) return;
  const request = db.transactions.find((tx) => tx.id === id);
  if (!request || request.status !== "pending" || !["deposit", "withdraw"].includes(request.type)) {
    notify("অনুরোধটি আর পেন্ডিং নেই।", true);
    return;
  }
  const requestUser = userById(request.userId);
  if (!requestUser) {
    notify("অনুরোধের ব্যবহারকারী পাওয়া যায়নি।", true);
    return;
  }
  if (decision === "approved" && request.type === "withdraw") {
    const otherReservations = db.transactions
      .filter((tx) => tx.userId === request.userId && tx.type === "withdraw" && tx.status === "pending" && tx.id !== id)
      .reduce((sum, tx) => sum + tx.amount, 0);
    if (requestUser.balance - otherReservations < request.amount) {
      notify("এই উত্তোলন অনুমোদনের জন্য ব্যালেন্স যথেষ্ট নয়।", true);
      return;
    }
  }
  const saved = commit((next) => {
    const item = next.transactions.find((tx) => tx.id === id);
    item.status = decision;
    if (decision === "approved") {
      const owner = next.users.find((candidate) => candidate.id === item.userId);
      owner.balance += item.type === "deposit" ? item.amount : -item.amount;
    }
  });
  if (saved) notify(decision === "approved" ? "অনুরোধ অনুমোদিত হয়েছে।" : "অনুরোধ বাতিল হয়েছে।");
}

root.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (form.id === "login-form") handleLogin(form);
  else if (form.dataset.action) handleAction(form);
});

root.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  if (button.hasAttribute("data-copy-referral")) {
    const referralInput = document.querySelector("#referral-link");
    const copyText = async () => {
      try {
        await navigator.clipboard.writeText(referralInput.value);
      } catch (_error) {
        referralInput.select();
        document.execCommand("copy");
      }
      notify("রেফার লিংক কপি হয়েছে।");
    };
    copyText();
    return;
  }

  if (button.hasAttribute("data-deposit-back")) {
    depositStep = 1;
    render();
    return;
  }

  if (button.dataset.demoLogin) {
    const account = userById(button.dataset.demoLogin);
    document.querySelector("#login-phone").value = account.phone;
    document.querySelector("#login-pin").value = account.pin;
    document.querySelector("#login-form").requestSubmit();
    return;
  }
  if (button.hasAttribute("data-logout")) {
    localStorage.removeItem(SESSION_KEY);
    currentUserId = null;
    currentPage = "overview";
    notice = null;
    render();
    return;
  }
  if (button.dataset.page) {
    if (button.dataset.page === "deposit" && currentPage !== "deposit") {
      depositStep = 1;
      selectedDepositMethod = "bKash";
      selectedDepositAmount = 1200;
    }
    currentPage = ["overview", "wallet", "vip", "account", "profile", "send", "deposit", "withdraw", "history", "gateway", "user", "1x", "ck444", "refer"].includes(button.dataset.page)
      ? button.dataset.page
      : "overview";
    if (button.dataset.page === "wallet") currentPage = "wallet";
    if (button.dataset.page === "account") currentPage = "account";
    if (["profile", "user"].includes(button.dataset.page)) currentPage = "account";
    if (["1x", "ck444"].includes(button.dataset.page)) currentPage = "overview";
    notice = null;
    render();
    return;
  }
  if (button.dataset.review) {
    reviewRequest(button.dataset.review, button.dataset.decision);
  }
});

initialize();
