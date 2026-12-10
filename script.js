const DB_KEY = "ewallet-demo-db-v1";
const SESSION_KEY = "ewallet-demo-session-v1";
const root = document.querySelector("#root");

const seedDatabase = () => ({
  version: 1,
  users: [
    { id: "demo-user", name: "ডেমো ব্যবহারকারী", phone: "01700000001", pin: "1234", role: "user", balance: 2500 },
    { id: "demo-user-2", name: "সাবিনা রহমান", phone: "01700000002", pin: "1234", role: "user", balance: 1200 },
    { id: "demo-admin", name: "ডেমো অ্যাডমিন", phone: "admin", pin: "1234", role: "admin", balance: 0 },
  ],
  transactions: [],
});

let db;
let currentUserId = null;
let currentPage = "overview";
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
      throw new Error("ডেমো ডেটার ফরম্যাট সঠিক নয়।");
    }
    if (!stored) localStorage.setItem(DB_KEY, JSON.stringify(db));
    currentUserId = localStorage.getItem(SESSION_KEY);
    if (!userById(currentUserId)) currentUserId = null;
  } catch (error) {
    console.error("Could not initialize the E-Wallet demo:", error);
    showFatalError("এই ব্রাউজারে ডেমো ডেটা পড়া বা সংরক্ষণ করা যাচ্ছে না।");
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
    notify("ডেমো ডেটা সংরক্ষণ করা যায়নি। ব্রাউজারের স্টোরেজ পরীক্ষা করুন।", true);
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
        <p class="auth-intro">ডেমো অ্যাকাউন্টে প্রবেশ করে ব্যালেন্স, Send Money, লেনদেন এবং অ্যাডমিন অনুমোদনের ফিচার দেখুন।</p>
        <form id="login-form" class="form-stack">
          <div class="field">
            <label for="login-phone">মোবাইল / অ্যাডমিন আইডি</label>
            <input id="login-phone" name="phone" autocomplete="username" required placeholder="01700000001" />
          </div>
          <div class="field">
            <label for="login-pin">ডেমো PIN</label>
            <input id="login-pin" name="pin" type="password" inputmode="numeric" autocomplete="current-password" required placeholder="••••" />
          </div>
          <p id="login-error" class="error-message" role="alert"></p>
          <button class="primary-button" type="submit">ডেমো অ্যাকাউন্টে প্রবেশ</button>
        </form>
        <div class="demo-accounts">
          <p><strong>শুধু ডেমোর জন্য:</strong> ব্যবহারকারী 01700000001 / PIN 1234 · অ্যাডমিন admin / PIN 1234</p>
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
      ["requests", "পেন্ডিং অনুরোধ"],
      ["users", "ব্যবহারকারী"],
      ["history", "সব লেনদেন"],
    ];
  }
  return [
    ["overview", "ড্যাশবোর্ড"],
    ["send", "Send Money"],
    ["deposit", "ডেমো জমা"],
    ["withdraw", "ডেমো উত্তোলন"],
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
        <div class="brand-mark">৳</div>
        <div><p class="eyebrow">৳ ওয়ালেট</p><h1>E-Wallet</h1></div>
      </div>
      <div class="header-actions">
        <span class="user-chip">${escapeHtml(user.name)} · ${isAdmin() ? "অ্যাডমিন" : "ব্যবহারকারী"}</span>
        <button type="button" class="ghost-button" data-logout>লগআউট</button>
      </div>
    </header>
    <div class="layout">
      <nav class="sidebar" aria-label="প্রধান মেনু">${nav}</nav>
      <section class="content" aria-live="polite">
        ${pageContent}
        <p class="notice danger-notice">ডেমো মাত্র: সব ব্যালেন্স ও লেনদেন কেবল এই ব্রাউজারে সংরক্ষিত। বাস্তব টাকা পাঠাবেন না; এখানে জমা/উত্তোলন বাস্তবে যাচাই হয় না।</p>
      </section>
    </div>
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
    deposit: "ডেমো জমা",
    withdraw: "ডেমো উত্তোলন",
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
    return `<tr><td class="empty-state" colspan="${adminView ? 6 : 5}">এখনো কোনো লেনদেন নেই।</td></tr>`;
  }
  return transactions.map((tx) => {
    const user = userById(tx.userId);
    const incoming = tx.type === "deposit" || tx.type === "receive";
    const person = adminView ? `<td>${escapeHtml(user?.name || "অজানা")}<br><small>${escapeHtml(user?.phone || "")}</small></td>` : "";
    const note = tx.type === "send" || tx.type === "receive"
      ? `<td>${escapeHtml(tx.counterparty || "-")}</td>`
      : `<td>${escapeHtml(tx.method || tx.note || "-")}</td>`;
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
  if (currentPage === "send") return renderTransferForm();
  if (currentPage === "deposit") return renderMoneyRequestForm("deposit");
  if (currentPage === "withdraw") return renderMoneyRequestForm("withdraw");
  if (currentPage === "history") {
    return `<section class="panel"><div class="section-heading"><h2>লেনদেনের ইতিহাস</h2><p>${transactions.length}টি রেকর্ড</p></div>${transactionTable(transactions)}</section>`;
  }
  const approved = transactions.filter((tx) => tx.status === "approved");
  const totalIn = approved.filter((tx) => tx.type === "deposit" || tx.type === "receive").reduce((sum, tx) => sum + tx.amount, 0);
  const totalOut = approved.filter((tx) => tx.type === "withdraw" || tx.type === "send").reduce((sum, tx) => sum + tx.amount, 0);
  return `
    <section class="balance-card">
      <p class="label">TOTAL WITHDRAWABLE BALANCE · DEMO</p>
      <strong>${money(user.balance)}</strong>
      <p class="demo-credit">এই ব্যালেন্স সম্পূর্ণ কাল্পনিক; বাস্তব অর্থ নয়।</p>
    </section>
    <div class="stats-grid">
      <div class="stat-card"><span>মোট ডেমো জমা / গ্রহণ</span><strong>${money(totalIn)}</strong></div>
      <div class="stat-card"><span>মোট ডেমো খরচ / পাঠানো</span><strong>${money(totalOut)}</strong></div>
      <div class="stat-card"><span>পেন্ডিং অনুরোধ</span><strong>${transactions.filter((tx) => tx.status === "pending").length.toLocaleString("bn-BD")}</strong></div>
    </div>
    <section class="panel">
      <div class="section-heading"><h2>দ্রুত কাজ</h2><p>ডেমো ফাংশন</p></div>
      <div class="action-grid">
        <button class="action-card" type="button" data-page="send">Send Money<span>অন্য ডেমো ব্যবহারকারীকে পাঠান</span></button>
        <button class="action-card" type="button" data-page="deposit">ডেমো জমা<span>অ্যাডমিন অনুমোদনের অনুরোধ</span></button>
        <button class="action-card" type="button" data-page="withdraw">ডেমো উত্তোলন<span>অ্যাডমিন অনুমোদনের অনুরোধ</span></button>
      </div>
    </section>
    <section class="panel">
      <div class="section-heading"><h2>সাম্প্রতিক লেনদেন</h2><button class="ghost-button" type="button" data-page="history">সব দেখুন</button></div>
      ${transactionTable(transactions.slice(0, 5))}
    </section>
  `;
}

function renderTransferForm() {
  const user = currentUser();
  const recipients = db.users.filter((candidate) => candidate.role === "user" && candidate.id !== user.id);
  return `
    <section class="panel">
      <h2 class="page-title">ডেমো Send Money</h2>
      <p class="notice">অন্য ডেমো অ্যাকাউন্টে ভার্চুয়াল টাকা যাবে। কোনো মোবাইল ওয়ালেট বা বাস্তব নম্বরে টাকা যাবে না।</p>
      <form class="form-stack" data-action="send" style="margin-top:18px">
        <div class="form-grid">
          <div class="field wide"><label for="recipient">প্রাপক নির্বাচন করুন</label>
            <select id="recipient" name="recipient" required>
              <option value="">ডেমো ব্যবহারকারী বাছুন</option>
              ${recipients.map((recipient) => `<option value="${escapeHtml(recipient.id)}">${escapeHtml(recipient.name)} (${escapeHtml(recipient.phone)})</option>`).join("")}
            </select>
          </div>
          <div class="field"><label for="send-amount">পরিমাণ</label><input id="send-amount" name="amount" type="number" min="1" step="1" max="${Math.floor(availableBalance(user.id))}" required /></div>
          <div class="field"><label>পাঠানোর পর উপলব্ধ থাকবে</label><input value="${money(availableBalance(user.id))}" readonly /></div>
        </div>
        <div class="form-actions"><button class="primary-button" type="submit">ডেমোতে পাঠান</button></div>
      </form>
    </section>
  `;
}

function renderMoneyRequestForm(type) {
  const isDeposit = type === "deposit";
  const title = isDeposit ? "ডেমো জমার অনুরোধ" : "ডেমো উত্তোলনের অনুরোধ";
  const button = isDeposit ? "জমার অনুরোধ পাঠান" : "উত্তোলনের অনুরোধ পাঠান";
  return `
    <section class="panel">
      <h2 class="page-title">${title}</h2>
      <p class="notice danger-notice">এটি শুধুই পরীক্ষামূলক অনুরোধ। এখানে কোনো বাস্তব পেমেন্ট হবে না এবং কোনো বিকাশ/নগদ/রকেট নম্বর ব্যবহার করা হবে না।</p>
      <form class="form-stack" data-action="${type}" style="margin-top:18px">
        <div class="form-grid">
          <div class="field"><label for="request-amount">পরিমাণ</label><input id="request-amount" name="amount" type="number" min="1" step="1" ${isDeposit ? "" : `max="${Math.floor(availableBalance(currentUserId))}"`} required /></div>
          <div class="field"><label for="request-note">নোট (ঐচ্ছিক)</label><input id="request-note" name="note" maxlength="80" placeholder="ডেমো নোট" /></div>
        </div>
        <div class="form-actions"><button class="primary-button" type="submit">${button}</button></div>
      </form>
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
  if (currentPage === "requests") {
    return `<section class="panel"><div class="section-heading"><h2>পেন্ডিং অনুরোধ</h2><p>${pending.length.toLocaleString("bn-BD")}টি অপেক্ষমাণ</p></div>${renderRequestsTable(pending)}</section>`;
  }
  if (currentPage === "users") {
    return `<section class="panel"><div class="section-heading"><h2>ব্যবহারকারী তালিকা</h2><p>${users.length.toLocaleString("bn-BD")}টি ডেমো অ্যাকাউন্ট</p></div>${renderUsersTable(users)}</section>`;
  }
  if (currentPage === "history") {
    return `<section class="panel"><div class="section-heading"><h2>সব লেনদেন</h2><p>${transactions.length.toLocaleString("bn-BD")}টি রেকর্ড</p></div>${transactionTable(transactions, true)}</section>`;
  }
  return `
    <div class="stats-grid">
      <div class="stat-card"><span>ডেমো ব্যবহারকারী</span><strong>${users.length.toLocaleString("bn-BD")}</strong></div>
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
        <td>${escapeHtml(tx.note || "-")}</td><td>${formatDate(tx.createdAt)}</td>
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
    <thead><tr><th>নাম</th><th>ডেমো অ্যাকাউন্ট</th><th>ব্যালেন্স</th><th>পেন্ডিং উত্তোলন</th></tr></thead>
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
    error.textContent = "অ্যাকাউন্ট বা PIN মিলছে না। ডেমো অ্যাকাউন্ট ব্যবহার করুন।";
    return;
  }
  try {
    localStorage.setItem(SESSION_KEY, user.id);
  } catch (storageError) {
    console.error("Could not save demo session:", storageError);
    error.textContent = "এই ব্রাউজারে ডেমো সেশন সংরক্ষণ করা যায়নি।";
    return;
  }
  currentUserId = user.id;
  currentPage = "overview";
  render();
}

function handleAction(form) {
  const action = form.dataset.action;
  const data = new FormData(form);
  const amount = Number(data.get("amount"));
  if (!Number.isSafeInteger(amount) || amount < 1) {
    notify("১ বা তার বেশি পূর্ণসংখ্যার পরিমাণ লিখুন।", true);
    return;
  }
  const userId = currentUserId;
  const user = userById(userId);

  if (action === "send") {
    const recipientId = String(data.get("recipient") || "");
    const recipient = userById(recipientId);
    if (!recipient || recipient.role !== "user" || recipient.id === userId) {
      notify("একটি বৈধ ডেমো প্রাপক নির্বাচন করুন।", true);
      return;
    }
    if (availableBalance(userId) < amount) {
      notify("আপনার উপলব্ধ ডেমো ব্যালেন্স যথেষ্ট নয়।", true);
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
      notify(`ডেমোতে ${money(amount)} পাঠানো হয়েছে।`);
    }
    return;
  }

  if (action === "withdraw" && availableBalance(userId) < amount) {
    notify("উপলব্ধ ডেমো ব্যালেন্সের চেয়ে বেশি উত্তোলন অনুরোধ করা যাবে না।", true);
    return;
  }

  const note = String(data.get("note") || "").trim().slice(0, 80);
  const saved = commit((next) => {
    next.transactions.push({
      id: createId(),
      userId,
      type: action,
      amount,
      note,
      status: "pending",
      createdAt: Date.now(),
    });
  });
  if (saved) {
    currentPage = "history";
    notify("ডেমো অনুরোধ অ্যাডমিনের অনুমোদনের জন্য জমা হয়েছে।");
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
  if (saved) notify(decision === "approved" ? "ডেমো অনুরোধ অনুমোদিত হয়েছে।" : "ডেমো অনুরোধ বাতিল হয়েছে।");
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
    currentPage = navItems().some(([page]) => page === button.dataset.page) ? button.dataset.page : "overview";
    notice = null;
    render();
    return;
  }
  if (button.dataset.review) {
    reviewRequest(button.dataset.review, button.dataset.decision);
  }
});

initialize();
