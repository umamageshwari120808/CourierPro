// CourierPro – Courier Management System (frontend only, no database)
// Data lives in JavaScript arrays and is saved to localStorage.

const STATUSES = ["pending", "in-transit", "out-for-delivery", "delivered", "cancelled"];
const LABEL = s => s.replace(/-/g, " ").replace(/^./, c => c.toUpperCase());

// ---------- Sample data ----------
const defaults = {
  bookings: [
    { id: 1, tracking_number: "CR-2026-001", sender: "John Smith", receiver: "Sarah Johnson", weight: "2.5 kg", status: "in-transit", amount: 250, date: "2026-06-25" },
    { id: 2, tracking_number: "CR-2026-002", sender: "Amazon", receiver: "Rajesh Kumar", weight: "1.2 kg", status: "delivered", amount: 150, date: "2026-06-24" },
    { id: 3, tracking_number: "CR-2026-003", sender: "Priya Nair", receiver: "Arjun Mehta", weight: "4 kg", status: "pending", amount: 320, date: "2026-06-26" }
  ],
  personnel: [
    { id: 1, name: "Rahul Sharma", contact: "+91 9876543210", vehicle: "KA-01-AB-1234", assigned_routes: "Route A", status: "Active" }
  ],
  routes: [
    { id: 1, name: "Route A", stops: "T. Nagar, Adyar, Velachery", assigned_personnel: "Rahul Sharma", status: "Active" }
  ],
  invoices: [],
  customers: [
    { id: 1, name: "Sarah Johnson", email: "sarah@mail.com", phone: "9000011111", address: "Chennai", preferences: "Evening delivery" }
  ],
  users: [{ name: "Admin", email: "admin@courierpro.in", password: "1234" }]
};

let db = load();
let currentUser = JSON.parse(localStorage.getItem("cp_user") || "null");

function load() {
  try { return JSON.parse(localStorage.getItem("cp_db")) || structuredClone(defaults); }
  catch { return structuredClone(defaults); }
}
function save() { localStorage.setItem("cp_db", JSON.stringify(db)); }
const $ = id => document.getElementById(id);
const nextId = arr => arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1;
const money = n => "₹" + Number(n).toLocaleString("en-IN");
const badge = s => `<span class="badge ${s}">${LABEL(s)}</span>`;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 2000); }

// Keep one invoice per booking
function syncInvoices() {
  db.bookings.forEach(b => {
    if (!db.invoices.find(i => i.booking_id === b.id))
      db.invoices.push({ id: nextId(db.invoices), booking_id: b.id, amount: b.amount, status: b.status === "delivered" ? "Paid" : "Unpaid", date: b.date });
  });
  db.invoices = db.invoices.filter(i => db.bookings.find(b => b.id === i.booking_id));
}

// ---------- Auth (simulated) ----------
let registering = false;
$("authSwitch").onclick = e => {
  e.preventDefault(); registering = !registering;
  $("authName").classList.toggle("hidden", !registering);
  $("authName").required = registering;
  $("authBtn").textContent = registering ? "Create account" : "Sign in";
  $("authSwitch").textContent = registering ? "Have an account? Sign in" : "New here? Create an account";
};
$("authForm").onsubmit = e => {
  e.preventDefault();
  const email = $("authEmail").value.trim(), pass = $("authPass").value;
  if (registering) {
    if (db.users.find(u => u.email === email)) return toast("That email is already registered");
    db.users.push({ name: $("authName").value.trim(), email, password: pass }); save();
  }
  const user = db.users.find(u => u.email === email && u.password === pass);
  if (!user) return toast("Wrong email or password");
  currentUser = user; localStorage.setItem("cp_user", JSON.stringify(user)); startApp();
};
$("logoutBtn").onclick = () => { localStorage.removeItem("cp_user"); location.reload(); };

// ---------- Navigation ----------
function showPage() {
  const id = location.hash.slice(1) || "dashboard";
  document.querySelectorAll(".page").forEach(p => p.classList.toggle("active", p.id === id));
  document.querySelectorAll(".nav-links a").forEach(a => a.classList.toggle("active", a.hash === "#" + id));
  const link = document.querySelector(`.nav-links a[href="#${id}"]`);
  $("pageTitle").textContent = link ? link.textContent.trim() : "Dashboard";
  $("sidebar").classList.remove("open");
}
window.addEventListener("hashchange", showPage);
$("menuBtn").onclick = () => $("sidebar").classList.toggle("open");
$("themeBtn").onclick = () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("cp_dark", document.body.classList.contains("dark"));
};

// ---------- Dashboard ----------
function renderDashboard() {
  const b = db.bookings, revenue = b.filter(x => x.status !== "cancelled").reduce((s, x) => s + +x.amount, 0);
  $("stats").innerHTML = [
    ["Total shipments", b.length],
    ["In transit", b.filter(x => x.status === "in-transit" || x.status === "out-for-delivery").length],
    ["Delivered", b.filter(x => x.status === "delivered").length],
    ["Revenue", money(revenue)]
  ].map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  $("recentTable").innerHTML = "<tr><th>Tracking no.</th><th>Receiver</th><th>Status</th><th>Date</th></tr>" +
    [...b].reverse().slice(0, 5).map(x => `<tr><td>${x.tracking_number}</td><td>${x.receiver}</td><td>${badge(x.status)}</td><td>${x.date}</td></tr>`).join("");
}

// ---------- Bookings (CRUD) ----------
$("bStatus").innerHTML = STATUSES.map(s => `<option value="${s}">${LABEL(s)}</option>`).join("");
function renderBookings() {
  const q = $("bSearch").value.toLowerCase();
  const rows = db.bookings.filter(x => (x.tracking_number + x.sender + x.receiver).toLowerCase().includes(q));
  $("bookingTable").innerHTML = "<tr><th>Tracking no.</th><th>Sender</th><th>Receiver</th><th>Weight</th><th>Amount</th><th>Status</th><th>Actions</th></tr>" +
    (rows.length ? rows.map(x => `<tr><td>${x.tracking_number}</td><td>${x.sender}</td><td>${x.receiver}</td><td>${x.weight}</td><td>${money(x.amount)}</td><td>${badge(x.status)}</td>
      <td><button class="btn btn-sm btn-light" onclick="editBooking(${x.id})">Edit</button><button class="btn btn-sm" onclick="deleteBooking(${x.id})">Delete</button></td></tr>`).join("")
      : `<tr><td colspan="7">No bookings match. Create one above.</td></tr>`);
}
$("bSearch").oninput = renderBookings;
$("bookingForm").onsubmit = e => {
  e.preventDefault();
  const data = { sender: $("bSender").value.trim(), receiver: $("bReceiver").value.trim(), weight: $("bWeight").value + " kg", amount: +$("bAmount").value, status: $("bStatus").value };
  const id = +$("bId").value;
  if (id) {
    Object.assign(db.bookings.find(x => x.id === id), data);
    const inv = db.invoices.find(i => i.booking_id === id); if (inv) inv.amount = data.amount;
    toast("Booking updated");
  } else {
    const nid = nextId(db.bookings);
    db.bookings.push({ id: nid, tracking_number: "CR-2026-" + String(nid).padStart(3, "0"), date: new Date().toISOString().slice(0, 10), ...data });
    toast("Booking created");
  }
  e.target.reset(); $("bId").value = ""; $("bSave").textContent = "Create booking";
  refresh();
};
window.editBooking = id => {
  const x = db.bookings.find(b => b.id === id);
  $("bId").value = x.id; $("bSender").value = x.sender; $("bReceiver").value = x.receiver;
  $("bWeight").value = parseFloat(x.weight); $("bAmount").value = x.amount; $("bStatus").value = x.status;
  $("bSave").textContent = "Save changes"; $("bSender").focus();
};
window.deleteBooking = id => { db.bookings = db.bookings.filter(b => b.id !== id); toast("Booking deleted"); refresh(); };

// ---------- Tracking ----------
$("trackForm").onsubmit = e => {
  e.preventDefault();
  const x = db.bookings.find(b => b.tracking_number.toLowerCase() === $("trackInput").value.trim().toLowerCase());
  if (!x) { $("trackResult").innerHTML = "<h3>No shipment found. Check the tracking number and try again.</h3>"; return; }
  const steps = STATUSES.slice(0, 4), idx = steps.indexOf(x.status);
  $("trackResult").innerHTML = `<h3>${x.tracking_number} ${badge(x.status)}</h3><p>${x.sender} → ${x.receiver} · ${x.weight} · Booked ${x.date}</p>` +
    (x.status === "cancelled" ? "<p>This booking was cancelled.</p>" :
      `<ul class="timeline">${steps.map((s, i) => `<li class="${i <= idx ? "done" : ""}">${LABEL(s)}</li>`).join("")}</ul>`);
};

// ---------- Personnel ----------
function renderPersonnel() {
  $("pRoute").innerHTML = db.routes.map(r => `<option>${r.name}</option>`).join("") || "<option>Unassigned</option>";
  $("personTable").innerHTML = "<tr><th>Name</th><th>Contact</th><th>Vehicle</th><th>Route</th><th>Status</th><th></th></tr>" +
    db.personnel.map(p => `<tr><td>${p.name}</td><td>${p.contact}</td><td>${p.vehicle}</td><td>${p.assigned_routes}</td><td>${p.status}</td>
      <td><button class="btn btn-sm" onclick="removeItem('personnel',${p.id})">Remove</button></td></tr>`).join("");
}
$("personForm").onsubmit = e => {
  e.preventDefault();
  db.personnel.push({ id: nextId(db.personnel), name: $("pName").value, contact: $("pContact").value, vehicle: $("pVehicle").value, assigned_routes: $("pRoute").value, status: "Active" });
  e.target.reset(); toast("Staff added"); refresh();
};

// ---------- Routes ----------
function renderRoutes() {
  $("routeTable").innerHTML = "<tr><th>Route</th><th>Stops</th><th>Assigned staff</th><th>Status</th><th></th></tr>" +
    db.routes.map(r => {
      const staff = db.personnel.filter(p => p.assigned_routes === r.name).map(p => p.name).join(", ") || "—";
      return `<tr><td>${r.name}</td><td>${r.stops}</td><td>${staff}</td><td>${r.status}</td><td><button class="btn btn-sm" onclick="removeItem('routes',${r.id})">Remove</button></td></tr>`;
    }).join("");
}
$("routeForm").onsubmit = e => {
  e.preventDefault();
  db.routes.push({ id: nextId(db.routes), name: $("rName").value, stops: $("rStops").value, assigned_personnel: "", status: "Active" });
  e.target.reset(); toast("Route added"); refresh();
};

// ---------- Billing ----------
function renderBilling() {
  $("invoiceTable").innerHTML = "<tr><th>Invoice</th><th>Booking</th><th>Amount</th><th>Date</th><th>Status</th><th></th></tr>" +
    db.invoices.map(i => {
      const b = db.bookings.find(x => x.id === i.booking_id);
      return `<tr><td>INV-${String(i.id).padStart(4, "0")}</td><td>${b.tracking_number}</td><td>${money(i.amount)}</td><td>${i.date}</td><td>${i.status}</td>
        <td>${i.status === "Unpaid" ? `<button class="btn btn-sm" onclick="payInvoice(${i.id})">Mark paid</button>` : ""}</td></tr>`;
    }).join("");
}
window.payInvoice = id => { db.invoices.find(i => i.id === id).status = "Paid"; toast("Payment recorded"); refresh(); };

// ---------- Customers ----------
function renderCustomers() {
  $("customerTable").innerHTML = "<tr><th>Name</th><th>Email</th><th>Phone</th><th>Address</th><th>Deliveries</th><th></th></tr>" +
    db.customers.map(c => `<tr><td>${c.name}</td><td>${c.email}</td><td>${c.phone}</td><td>${c.address}</td>
      <td>${db.bookings.filter(b => b.receiver === c.name || b.sender === c.name).length}</td>
      <td><button class="btn btn-sm" onclick="removeItem('customers',${c.id})">Remove</button></td></tr>`).join("");
}
$("customerForm").onsubmit = e => {
  e.preventDefault();
  db.customers.push({ id: nextId(db.customers), name: $("cName").value, email: $("cEmail").value, phone: $("cPhone").value, address: $("cAddress").value, preferences: "" });
  e.target.reset(); toast("Customer added"); refresh();
};

// ---------- Reports ----------
function renderReports() {
  const paid = db.invoices.filter(i => i.status === "Paid").reduce((s, i) => s + i.amount, 0);
  const due = db.invoices.filter(i => i.status === "Unpaid").reduce((s, i) => s + i.amount, 0);
  $("reportStats").innerHTML = [["Collected", money(paid)], ["Outstanding", money(due)], ["Delivery staff", db.personnel.length], ["Customers", db.customers.length]]
    .map(([l, v]) => `<div class="stat"><b>${v}</b><span>${l}</span></div>`).join("");
  const max = Math.max(1, ...STATUSES.map(s => db.bookings.filter(b => b.status === s).length));
  $("statusBars").innerHTML = STATUSES.map(s => {
    const n = db.bookings.filter(b => b.status === s).length;
    return `<div class="bar-row"><span>${LABEL(s)}</span><div class="bar" style="width:${(n / max) * 100}%"></div><b>${n}</b></div>`;
  }).join("");
}
$("exportBtn").onclick = () => {
  const head = Object.keys(db.bookings[0] || {}).join(",");
  const csv = [head, ...db.bookings.map(b => Object.values(b).map(v => `"${v}"`).join(","))].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "courierpro-bookings.csv"; a.click();
};

// ---------- Shared ----------
window.removeItem = (key, id) => { db[key] = db[key].filter(x => x.id !== id); toast("Removed"); refresh(); };
function refresh() {
  syncInvoices(); save();
  renderDashboard(); renderBookings(); renderPersonnel(); renderRoutes(); renderBilling(); renderCustomers(); renderReports();
}
function startApp() {
  $("auth").classList.add("hidden");
  $("userName").textContent = "Hi, " + currentUser.name;
  refresh(); showPage();
}
if (localStorage.getItem("cp_dark") === "true") document.body.classList.add("dark");
if (currentUser) startApp();
