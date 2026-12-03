// ===== ที่เก็บคะแนน (mockup) =====
// ตอนนี้เก็บใน localStorage ของเบราว์เซอร์ → เห็นคะแนนเฉพาะเครื่องที่โหวต
// ถ้าจะใช้จริงหลายเครื่อง ให้เปลี่ยน 3 ฟังก์ชันนี้ไปเรียก backend (เช่น Google Sheets / Firebase)

const STORE_KEY = "costumeVote_v1";

function loadDB() {
  try {
    const db = JSON.parse(localStorage.getItem(STORE_KEY));
    if (db && db.public && db.judges) return db;
  } catch (e) {}
  return { public: {}, judges: {} };
}

function saveDB(db) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(db)); return true; }
  catch (e) { return false; }
}

function resetDB() {
  try { localStorage.removeItem(STORE_KEY); } catch (e) {}
}

// ---------- สถานะเปิด/ปิดโหวต ----------
const SETTINGS_KEY = "costumeVoteSettings_v1";
function loadSettings() {
  try { return { open: true, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) }; }
  catch (e) { return { open: true }; }
}
function saveSettings(s) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) {}
}
const isOpen = () => loadSettings().open !== false;

// ---------- ผู้เข้าประกวด (แอดมินแก้ได้ ถ้ายังไม่แก้ใช้ค่าจาก config.js) ----------
const CONTESTANTS_KEY = "costumeContestants_v1";
function contestants() {
  try {
    const list = JSON.parse(localStorage.getItem(CONTESTANTS_KEY));
    if (Array.isArray(list) && list.length) return list;
  } catch (e) {}
  return CONTESTANTS;
}
function saveContestants(list) {
  try { localStorage.setItem(CONTESTANTS_KEY, JSON.stringify(list)); return true; }
  catch (e) { return false; } // เต็ม (รูปใหญ่เกิน)
}
function resetContestants() {
  try { localStorage.removeItem(CONTESTANTS_KEY); } catch (e) {}
}

// ---------- พนักงาน (แอดมินนำเข้า/แก้ได้ ถ้ายังไม่แก้ใช้ค่าจาก config.js) ----------
const EMPLOYEES_KEY = "costumeEmployees_v1";
const normEmp = (e) => ({
  id: String(e.id ?? "").trim(), th: String(e.th ?? "").trim(), en: String(e.en ?? "").trim(),
  dept: String(e.dept ?? "").trim(), active: e.active !== false, contestant: !!e.contestant,
});
function employees() {
  try {
    const l = JSON.parse(localStorage.getItem(EMPLOYEES_KEY));
    if (Array.isArray(l)) return l.map(normEmp);
  } catch (e) {}
  return EMPLOYEES.map(normEmp);
}
function saveEmployees(list) {
  try { localStorage.setItem(EMPLOYEES_KEY, JSON.stringify(list.map(normEmp))); return true; }
  catch (e) { return false; }
}
// ผู้มีสิทธิ์โหวตมหาชน = Active และไม่ได้เป็นผู้ประกวด
const canVote = (e) => e.active && !e.contestant;
const voters = () => employees().filter(canVote);

// ---------- ตัวเลือกผู้ประกวด (ใช้ร่วมกันหน้ามหาชน/กรรมการ) ----------
const SEARCH_FROM = 7; // มีผู้ประกวดตั้งแต่กี่คนขึ้นไปถึงแสดงช่องค้นหา

// คืนรายชื่อพร้อมเบอร์ (ลำดับ 1, 2, 3…) กรองด้วยชื่อหรือเบอร์
function numberedContestants(term) {
  const all = contestants().map((c, i) => ({ ...c, no: i + 1 }));
  const t = norm(term);
  return t ? all.filter((c) => norm(c.name).includes(t) || String(c.no) === t) : all;
}

function pickCardsHTML(list, selectedId, attrs = "") {
  if (!list.length) return '<p class="empty" style="grid-column:1/-1">ไม่พบผู้ประกวด</p>';
  return list.map((c) => `
    <button class="pick ${selectedId === c.id ? "sel" : ""}" data-c="${c.id}" ${attrs}>
      <span class="no">${c.no}</span>
      <img src="${c.photo}" alt="${esc(c.name)}" loading="lazy">
      <div class="nm">${esc(c.name)}</div>
    </button>`).join("");
}

function selInfoHTML(id, emptyText) {
  const all = numberedContestants("");
  const c = all.find((x) => x.id === id);
  return c
    ? `<img src="${c.photo}" alt=""><span><small>เลือกแล้ว</small><b>เบอร์ ${c.no} · ${esc(c.name)}</b></span>`
    : `<span class="muted">${emptyText}</span>`;
}

// ---------- helpers ----------
const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ").trim();
const contestantById = (id) => contestants().find((c) => c.id === id);
const esc = (s) => String(s).replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
const timeTH = (t) => new Date(t).toLocaleString("th-TH", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });

function show(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
}

// ---------- tally ----------
function tally() {
  const db = loadDB();
  const rows = contestants().map((c) => ({ ...c, pub: 0, judge: 0, byCrit: Object.fromEntries(CRITERIA.map((k) => [k.key, 0])) }));
  const map = Object.fromEntries(rows.map((r) => [r.id, r]));
  // นับเฉพาะโหวตของคนที่ยังมีสิทธิ์ (ถ้าเปลี่ยนเป็น Inactive/ผู้ประกวด โหวตจะไม่ถูกนับ)
  const eligible = new Set(voters().map((e) => e.id));
  let pubCount = 0;
  Object.entries(db.public).forEach(([id, v]) => {
    if (eligible.has(id) && map[v.contestant]) { map[v.contestant].pub++; pubCount++; }
  });
  Object.values(db.judges).forEach((j) => {
    CRITERIA.forEach((k) => {
      const r = map[j.picks[k.key]];
      if (r) { r.judge++; r.byCrit[k.key]++; }
    });
  });
  // คะแนนรวม = (% มหาชน × น้ำหนัก) + (% กรรมการ × น้ำหนัก) → เต็ม 100
  const sumPub = rows.reduce((t, r) => t + r.pub, 0);
  const sumJudge = rows.reduce((t, r) => t + r.judge, 0);
  rows.forEach((r) => {
    r.total = r.pub + r.judge; // จำนวนคะแนนดิบ (ใช้เช็กว่ามีคะแนนหรือยัง)
    r.pubPct = sumPub ? (r.pub / sumPub) * 100 : 0;
    r.judgePct = sumJudge ? (r.judge / sumJudge) * 100 : 0;
    r.pubPart = r.pubPct * PUBLIC_WEIGHT;
    r.judgePart = r.judgePct * JUDGE_WEIGHT;
    r.score = r.pubPart + r.judgePart;
  });
  // เรียงคะแนนรวม → เสมอกันให้คนที่ได้คะแนนกรรมการมากกว่าอยู่ก่อน
  rows.sort((a, b) => b.score - a.score || b.judge - a.judge);
  return { db, rows, pubCount, eligible };
}
