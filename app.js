'use strict';
/* สูตรของหม่ำ — เว็บแอปจดสูตรอาหาร เก็บข้อมูลในเครื่อง (IndexedDB) */

const VERSION = '1.3.0'; // ต้องตรงกับ sw.js และ ?v= ใน index.html
const WHATS_NEW = {
  '1.3.0': 'มีปุ่ม “สำรองข้อมูล” ชัดๆ ที่หน้าแรก และเตือนเมื่อไม่ได้สำรองเกิน 7 วัน',
  '1.2.1': 'แก้การคิดอัตราส่วนกาแฟต่อน้ำ ให้คิดเฉพาะตอนกรอกกาแฟเป็นกรัม (ไม่คิดจากจำนวนช็อต)',
  '1.2.0': 'มีแถบเมนูด้านล่าง แยกหน้า อาหาร กับ เครื่องดื่ม',
  '1.1.0': 'เพิ่มช่องจดสูตรเครื่องดื่ม: วิธีชง ร้อน/เย็น ปริมาณกาแฟ น้ำ อัตราส่วน อุณหภูมิ เวลาชง',
  '1.0.0': 'เวอร์ชันแรก: จดสูตร ใส่รูป วัตถุดิบ ขั้นตอน ค้นหา และสำรองข้อมูล'
};
const DEFAULT_CATS = ['ของคาว', 'ของหวาน', 'เครื่องดื่ม'];
const DRINK_TEMPS = ['ร้อน', 'เย็น', 'ปั่น'];
const DRINK_METHODS = ['ดริป', 'เอสเพรสโซ', 'ม็อคค่าพอท', 'เฟรนช์เพรส', 'โคลด์บรูว์', 'แอโรเพรส', 'ชงผง/ซอง', 'ชงชา'];
// ช่องข้อมูลการชง: [key, ป้าย, ตัวอย่าง]
const DRINK_FIELDS = [
  ['dose', 'กาแฟ/ชา', '18 กรัม'], ['water', 'น้ำ', '250 มล.'],
  ['waterTemp', 'อุณหภูมิน้ำ', '92°C'], ['brewTime', 'เวลาชง/สกัด', '3 นาที'],
  ['grind', 'ระดับบด', 'กลาง-ละเอียด'], ['bean', 'เมล็ด/ยี่ห้อ', 'คั่วกลาง'],
  ['milk', 'นม', 'นมสด 120 มล.'], ['sweet', 'ความหวาน', 'ไซรัป 10 มล.'],
  ['ice', 'น้ำแข็ง', '1 แก้ว'], ['cup', 'ขนาดแก้ว', '16 ออนซ์']
];
const isDrinkRecipe = (r) => isDrinkCat(r.cat) || hasDrink(r.drink);
const isDrinkCat = (c) => /เครื่องดื่ม|กาแฟ|ชา|โกโก้|ชง/.test(c || '');
const hasDrink = (dr) => !!dr && Object.keys(dr).some((k) => dr[k]);
function cleanDrink(dr) {
  const o = {};
  if (!dr) return null;
  ['temp', 'method', ...DRINK_FIELDS.map((f) => f[0])].forEach((k) => { const v = String(dr[k] || '').trim(); if (v) o[k] = v; });
  return Object.keys(o).length ? o : null;
}
function ratioText(dr) {
  // คิดเฉพาะเมื่อกาแฟเป็นกรัม และน้ำเป็น มล./กรัม/ออนซ์ (ไม่คิดจากจำนวนช็อต)
  const amount = (v, units) => {
    const m = String(v || '').replace(/,/g, '').match(new RegExp('(\\d+(?:\\.\\d+)?)\\s*(' + units + ')', 'i'));
    if (!m) return 0;
    const x = parseFloat(m[1]);
    return /ออนซ์|oz/i.test(m[2]) ? x * 29.57 : x;
  };
  const a = amount(dr.dose, 'กรัม|ก\\.|g');
  const b = amount(dr.water, 'มล\\.?|ml|กรัม|ก\\.|g|ออนซ์|oz');
  if (!a || !b) return '';
  return '1:' + (Math.round((b / a) * 10) / 10).toString();
}
const TINTS = ['#D98A4E', '#9C6B45', '#C9A15A', '#D2783A', '#6E8B4E', '#B5654A', '#8E6A9E'];

/* ---------------- ไอคอน ---------------- */
const I = {
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#6B6058" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>',
  backup: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>',
  plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  pen: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>',
  x: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
  camera: '<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="3"/><circle cx="12" cy="13" r="3.5"/><path d="M8 6l1.5-2h5L16 6"/></svg>',
  image: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 8"/></svg>',
  up: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>',
  down: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>',
  food: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12h18"/><path d="M4 12a8 8 0 0 0 16 0"/><path d="M9 8c0-1.5 1-1.5 1-3M14 8c0-1.5 1-1.5 1-3"/></svg>',
  cup: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M9 3v2M12 3v2"/></svg>',
  plate: '<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.4" aria-hidden="true"><circle cx="12" cy="13" r="7"/><path d="M5 13h14"/></svg>',
  zip: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>',
  upload: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M4 19h16"/></svg>',
  doc: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/></svg>'
};

/* ---------------- ตัวช่วย ---------------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const tintOf = (id) => { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) | 0; return TINTS[Math.abs(h) % TINTS.length]; };
const fmtDate = (t) => t ? new Date(t).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

const urlCache = new WeakMap();
function blobUrl(b) {
  if (!b) return '';
  let u = urlCache.get(b);
  if (!u) { u = URL.createObjectURL(b); urlCache.set(b, u); }
  return u;
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------------- ฐานข้อมูลในเครื่อง ---------------- */
const DB = (() => {
  let p;
  function open() {
    if (!p) p = new Promise((res, rej) => {
      const r = indexedDB.open('recipe-book', 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('recipes')) d.createObjectStore('recipes', { keyPath: 'id' });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return p;
  }
  async function tx(store, mode, fn) {
    const d = await open();
    return new Promise((res, rej) => {
      const t = d.transaction(store, mode);
      const r = fn(t.objectStore(store));
      let out;
      if (r) r.onsuccess = () => { out = r.result; };
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error);
    });
  }
  return {
    all: () => tx('recipes', 'readonly', (s) => s.getAll()),
    put: (r) => tx('recipes', 'readwrite', (s) => s.put(r)),
    del: (id) => tx('recipes', 'readwrite', (s) => s.delete(id)),
    getMeta: (k) => tx('meta', 'readonly', (s) => s.get(k)),
    setMeta: (k, v) => tx('meta', 'readwrite', (s) => s.put(v, k)),
    delMeta: (k) => tx('meta', 'readwrite', (s) => s.delete(k))
  };
})();

/* ---------------- รูปภาพ: ย่อก่อนเก็บ ---------------- */
async function resizeImage(file, max = 1280, quality = 0.82) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('อ่านรูปไม่ได้')); i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight;
    const s = Math.min(1, max / Math.max(w, h));
    w = Math.round(w * s); h = Math.round(h * s);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', quality));
    if (!blob) throw new Error('ย่อรูปไม่สำเร็จ');
    return blob;
  } finally { URL.revokeObjectURL(url); }
}

function pickFile(accept) {
  return new Promise((res) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = accept; inp.className = 'hide-file';
    inp.addEventListener('change', () => { res(inp.files[0] || null); inp.remove(); });
    document.body.appendChild(inp);
    inp.click();
  });
}

/* ---------------- สถานะแอป ---------------- */
let recipes = [];
const state = { section: localStorage.getItem('section') === 'drink' ? 'drink' : 'food', q: '', cat: 'ทั้งหมด', draft: null, draftKey: null, dirty: false, depth: 0 };

async function loadAll() {
  recipes = await DB.all();
  recipes.sort((a, b) => (b.updated || 0) - (a.updated || 0));
}
function categories() {
  const extra = JSON.parse(localStorage.getItem('cats') || '[]');
  const set = new Set([...DEFAULT_CATS, ...extra]);
  recipes.forEach((r) => r.cat && set.add(r.cat));
  return [...set];
}
function rememberCat(c) {
  if (!c || DEFAULT_CATS.includes(c)) return;
  const extra = JSON.parse(localStorage.getItem('cats') || '[]');
  if (!extra.includes(c)) { extra.push(c); localStorage.setItem('cats', JSON.stringify(extra)); }
}

/* ---------------- เส้นทางหน้า ---------------- */
function go(hash) { state.depth++; location.hash = hash; }
function goBack(fallback = '#/') {
  if (state.depth > 0) { state.depth--; history.back(); } else location.replace(fallback);
}
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [page, id] = h.split('/');
  closeOverlay();
  if (page === 'r' && id) return renderDetail(id);
  if (page === 'edit' && id) return renderEdit(id);
  if (page === 'new') return renderEdit(null);
  return renderList();
}
window.addEventListener('hashchange', route);

const app = () => $('#app');

/* ---------------- หน้ารวมเมนู ---------------- */
function matches(r, q) {
  if (!q) return true;
  const hay = [r.name, r.cat, r.note, r.drink?.method, r.drink?.temp, r.drink?.bean, ...(r.ingredients || []).map((g) => g.name)].join(' ').toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}
function cardHTML(r) {
  const n = (r.ingredients || []).length;
  const meta = (r.drink ? [r.drink.method, r.drink.temp, r.time] : [r.time, n ? `วัตถุดิบ ${n} อย่าง` : '']).filter(Boolean).join(' · ');
  const thumb = r.photo
    ? `<img class="thumb" src="${blobUrl(r.photo)}" alt="">`
    : `<div class="thumb" style="background:${tintOf(r.id)}">${esc((r.name || '?').trim().charAt(0))}</div>`;
  return `<button class="card" data-act="open" data-id="${esc(r.id)}">${thumb}
    <div class="card-body"><div class="card-name">${esc(r.name)}</div>
    ${meta ? `<div class="card-meta">${esc(meta)}</div>` : ''}
    ${r.cat ? `<div class="card-cat">${esc(r.cat)}</div>` : ''}</div></button>`;
}
function sectionRecipes() {
  const drink = state.section === 'drink';
  return recipes.filter((r) => isDrinkRecipe(r) === drink);
}
function listItemsHTML() {
  const q = state.q.trim().toLowerCase();
  const items = sectionRecipes().filter((r) => (state.cat === 'ทั้งหมด' || r.cat === state.cat) && matches(r, q));
  if (!sectionRecipes().length) return state.section === 'drink'
    ? `<div class="empty">ยังไม่มีสูตรเครื่องดื่ม<br>กดปุ่ม “เพิ่มเครื่องดื่ม” เพื่อจดสูตรแรก</div>`
    : `<div class="empty">ยังไม่มีเมนูอาหาร<br>กดปุ่ม “เพิ่มอาหาร” เพื่อจดเมนูแรก</div>`;
  if (!items.length) return `<div class="empty">ไม่พบเมนูที่ค้นหา</div>`;
  return items.map(cardHTML).join('');
}
function renderList() {
  const mine = sectionRecipes();
  const usedCats = ['ทั้งหมด', ...categories().filter((c) => mine.some((r) => r.cat === c))];
  if (!usedCats.includes(state.cat)) state.cat = 'ทั้งหมด';
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  const showTip = isIOS && !standalone && !localStorage.getItem('hideInstallTip');
  app().innerHTML = `<div class="view">
    <header class="top"><h1>${state.section === 'drink' ? 'เครื่องดื่ม' : 'อาหาร'}</h1>
      <button class="backup-btn" data-act="backup">${I.backup}<span>สำรองข้อมูล</span></button></header>
    ${backupReminderHTML()}
    ${showTip ? `<div class="tip-card"><div>เพิ่มแอปลงหน้าจอโฮม: กดปุ่ม <b>แชร์</b> ใน Safari แล้วเลือก <b>“เพิ่มไปยังหน้าจอโฮม”</b></div><button class="x-btn" data-act="hideTip" aria-label="ปิด">${I.x}</button></div>` : ''}
    <div class="searchwrap"><label class="search">${I.search}
      <input id="q" type="search" enterkeyhint="search" placeholder="${state.section === 'drink' ? 'ค้นหาเครื่องดื่มหรือวิธีชง' : 'ค้นหาเมนูหรือวัตถุดิบ'}" value="${esc(state.q)}" autocomplete="off">
      <button class="clear" data-act="clearQ" aria-label="ล้างคำค้น" ${state.q ? '' : 'hidden'}>${I.x}</button></label></div>
    ${usedCats.length > 2 ? `<div class="chips">${usedCats.map((c) => `<button class="chip ${c === state.cat ? 'on' : ''}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    <div class="scroll"><div class="list" id="list">${listItemsHTML()}</div></div>
    <button class="fab" data-act="new">${I.plus} ${state.section === 'drink' ? 'เพิ่มเครื่องดื่ม' : 'เพิ่มอาหาร'}</button>
    <nav class="tabbar">
      <button class="tb ${state.section === 'food' ? 'on' : ''}" data-act="section" data-v="food">${I.food}<span>อาหาร</span></button>
      <button class="tb ${state.section === 'drink' ? 'on' : ''}" data-act="section" data-v="drink">${I.cup}<span>เครื่องดื่ม</span></button>
    </nav>
  </div>`;
  const q = $('#q');
  q.addEventListener('input', () => {
    state.q = q.value;
    $('#list').innerHTML = listItemsHTML();
    $('[data-act="clearQ"]').hidden = !state.q;
  });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') q.blur(); });
}

function backupReminderHTML() {
  if (!recipes.length) return '';
  const last = +localStorage.getItem('lastBackup') || 0;
  const snooze = +localStorage.getItem('backupSnooze') || 0;
  const day = 86400000;
  if (Date.now() - last < 7 * day || Date.now() < snooze) return '';
  const msg = last ? `ไม่ได้สำรองข้อมูลมา ${Math.floor((Date.now() - last) / day)} วันแล้ว` : 'ยังไม่เคยสำรองข้อมูลเลย';
  return `<div class="remind"><div><b>${msg}</b><br>สำรองไว้กันข้อมูลหาย ถ้ามือถือหายหรือเผลอลบแอป</div>
    <div class="remind-row"><button class="remind-later" data-act="snoozeBackup">ไว้ทีหลัง</button><button class="remind-go" data-act="exportZip">สำรองเลย</button></div></div>`;
}

/* ---------------- หน้าดูสูตร ---------------- */
function renderDetail(id) {
  const r = recipes.find((x) => x.id === id);
  if (!r) { location.replace('#/'); return; }
  state.section = isDrinkRecipe(r) ? 'drink' : 'food'; localStorage.setItem('section', state.section);
  const ings = r.ingredients || [];
  const steps = r.steps || [];
  const meta = [r.time, r.serves ? `สำหรับ ${r.serves}` : '', `จดไว้ ${fmtDate(r.created)}`].filter(Boolean).join(' · ');
  const tab = sessionStorage.getItem('tab') === 'steps' && steps.length ? 'steps' : (ings.length ? 'ing' : 'steps');
  app().innerHTML = `<div class="view"><div class="scroll">
    <div class="hero" style="background:${tintOf(r.id)}">
      ${r.photo ? `<img src="${blobUrl(r.photo)}" alt="" data-act="zoom" data-src="main">` : I.plate}
      <button class="float-btn float" style="left:16px" data-act="back" aria-label="กลับ">${I.back}</button>
      <button class="float-btn float" style="right:16px" data-act="edit" data-id="${esc(r.id)}">${I.pen} แก้ไข</button>
    </div>
    <div class="sheet">
      <div class="stack" style="gap:6px">
        ${r.cat ? `<div class="kicker">${esc(r.cat)}</div>` : ''}
        <h1>${esc(r.name)}</h1>
        <div class="meta">${esc(meta)}</div>
      </div>
      ${drinkCardHTML(r.drink)}
      <div class="tabs">
        <button class="tab ${tab === 'ing' ? 'on' : ''}" data-act="tab" data-v="ing">วัตถุดิบ (${ings.length})</button>
        <button class="tab ${tab === 'steps' ? 'on' : ''}" data-act="tab" data-v="steps">วิธีทำ (${steps.length} ขั้น)</button>
      </div>
      <div class="panel stack" data-panel="ing" ${tab === 'ing' ? '' : 'hidden'}>
        ${ings.length ? `<div class="ing-list">${ings.map((g) => `<button class="ing" data-act="tick">
          <span class="box">${I.check}</span><span class="ing-name">${esc(g.name)}</span><span class="ing-qty">${esc(g.qty)}</span></button>`).join('')}</div>
          <div class="hint">แตะเพื่อติ๊กของที่เตรียมแล้ว</div>` : '<div class="hint">ยังไม่ได้ใส่วัตถุดิบ</div>'}
      </div>
      <div class="panel stack" data-panel="steps" ${tab === 'steps' ? '' : 'hidden'}>
        ${steps.length ? steps.map((s, i) => `<div class="step"><div class="num">${i + 1}</div><div class="step-body">
          ${s.text ? `<div class="step-text">${esc(s.text)}</div>` : ''}
          ${s.photo ? `<img class="step-img" src="${blobUrl(s.photo)}" alt="รูปขั้นที่ ${i + 1}" data-act="zoom" data-src="${i}">` : ''}
          ${s.tip ? `<div class="tipbox">เคล็ดลับ: ${esc(s.tip)}</div>` : ''}
        </div></div>`).join('') : '<div class="hint">ยังไม่ได้ใส่ขั้นตอน</div>'}
      </div>
      ${r.note ? `<div class="stack" style="gap:8px"><div class="label">โน้ต</div><div class="note">${esc(r.note)}</div></div>` : ''}
      <button class="danger-btn" data-act="delete" data-id="${esc(r.id)}">ลบเมนูนี้</button>
    </div></div></div>`;
}

function drinkCardHTML(dr) {
  if (!hasDrink(dr)) return '';
  const tags = [dr.temp, dr.method].filter(Boolean);
  const ratio = ratioText(dr);
  const rows = DRINK_FIELDS.filter(([k]) => dr[k]).map(([k, label]) => [label, dr[k]]);
  if (ratio) rows.splice(Math.min(2, rows.length), 0, ['อัตราส่วน', ratio]);
  return `<div class="brew"><div class="brew-head"><span class="display">สูตรชง</span>${tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
    ${rows.length ? `<div class="brew-grid">${rows.map(([l, v]) => `<div class="brew-cell"><div class="brew-l">${esc(l)}</div><div class="brew-v">${esc(v)}</div></div>`).join('')}</div>` : ''}</div>`;
}

/* ---------------- หน้าเพิ่ม/แก้เมนู ---------------- */
function blankRecipe() {
  return { id: uid(), name: '', cat: '', time: '', serves: '', note: '', photo: null,
    ingredients: [{ name: '', qty: '' }, { name: '', qty: '' }, { name: '', qty: '' }],
    steps: [{ text: '', tip: '', photo: null }], drink: {}, created: 0, updated: 0 };
}
function cloneRecipe(r) {
  return { ...r, drink: { ...(r.drink || {}) }, ingredients: (r.ingredients || []).map((g) => ({ ...g })), steps: (r.steps || []).map((s) => ({ ...s })) };
}
async function renderEdit(id) {
  const key = id || 'new';
  if (state.draftKey !== key || !state.draft) {
    const saved = await DB.getMeta('draft').catch(() => null);
    if (saved && saved.key === key) {
      state.draft = saved.d; state.dirty = true;
      setTimeout(() => toast('กู้ข้อมูลที่ยังไม่ได้บันทึกกลับมาแล้ว'), 300);
    } else if (id) {
      const r = recipes.find((x) => x.id === id);
      if (!r) { location.replace('#/'); return; }
      state.draft = cloneRecipe(r); state.dirty = false;
    } else { state.draft = blankRecipe(); if (state.section === 'drink') state.draft.cat = 'เครื่องดื่ม'; state.dirty = false; }
    state.draftKey = key;
  }
  drawEdit();
}
function drawEdit(focusSel) {
  const d = state.draft;
  const scrollTop = $('.form-scroll')?.scrollTop || 0;
  const cats = categories();
  const customCat = d.cat && !cats.includes(d.cat) ? d.cat : '';
  app().innerHTML = `<div class="view">
    <div class="bar"><button class="text-btn" data-act="cancel">ยกเลิก</button>
      <h1>${state.draftKey === 'new' ? 'เมนูใหม่' : 'แก้ไขเมนู'}</h1>
      <button class="pill-btn" data-act="save">บันทึก</button></div>
    <div class="scroll form-scroll"><div class="form" id="form">
      <button class="photo-pick ${d.photo ? 'has' : ''}" data-act="mainPhoto">
        ${d.photo ? `<img src="${blobUrl(d.photo)}" alt="">` : `${I.camera}<span>ถ่ายรูป หรือเลือกจากอัลบั้ม</span>`}
      </button>
      ${d.photo ? `<div class="photo-actions"><button class="small-btn" data-act="mainPhoto">${I.image} เปลี่ยนรูป</button><button class="small-btn" data-act="delMainPhoto">${I.x} ลบรูป</button></div>` : ''}
      <label class="field"><span>ชื่อเมนู</span><input class="inp" id="f-name" placeholder="เช่น แกงเขียวหวานไก่" value="${esc(d.name)}" enterkeyhint="next"></label>
      <div class="field"><span>หมวด</span>
        <div class="chips wrap">${cats.map((c) => `<button class="chip ${c === d.cat ? 'on' : ''}" data-act="pickCat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div>
        <input class="inp" id="f-newcat" placeholder="หรือพิมพ์หมวดใหม่" value="${esc(customCat)}">
      </div>
      <div class="grid2">
        <label class="field"><span>เวลาที่ใช้</span><input class="inp" id="f-time" placeholder="30 นาที" value="${esc(d.time)}"></label>
        <label class="field"><span>สำหรับกี่ที่</span><input class="inp" id="f-serves" placeholder="2 ที่" value="${esc(d.serves)}"></label>
      </div>
      ${drinkEditHTML(d)}
      <div class="stack" style="gap:8px">
        <h2 class="sec-title">วัตถุดิบ</h2>
        ${d.ingredients.map((g, i) => `<div class="ing-row" data-i="${i}">
          <input class="inp n" aria-label="ชื่อวัตถุดิบ" placeholder="ชื่อวัตถุดิบ" value="${esc(g.name)}" enterkeyhint="next">
          <input class="inp q" aria-label="ปริมาณ" placeholder="ปริมาณ" value="${esc(g.qty)}" enterkeyhint="next">
          <button class="x-btn" data-act="delIng" data-i="${i}" aria-label="ลบวัตถุดิบ">${I.x}</button></div>`).join('')}
        <button class="add-btn" data-act="addIng">+ เพิ่มวัตถุดิบ</button>
      </div>
      <div class="stack" style="gap:10px">
        <h2 class="sec-title">วิธีทำ</h2>
        ${d.steps.map((s, i) => `<div class="step-card" data-i="${i}">
          <div class="step-head"><span class="display">ขั้นที่ ${i + 1}</span>
            <div class="step-tools">
              ${i > 0 ? `<button class="x-btn" data-act="stepUp" data-i="${i}" aria-label="เลื่อนขึ้น">${I.up}</button>` : ''}
              ${i < d.steps.length - 1 ? `<button class="x-btn" data-act="stepDown" data-i="${i}" aria-label="เลื่อนลง">${I.down}</button>` : ''}
              <button class="x-btn" data-act="delStep" data-i="${i}" aria-label="ลบขั้นตอน">${I.x}</button></div></div>
          <textarea class="ta st" rows="3" aria-label="รายละเอียดขั้นที่ ${i + 1}" placeholder="อธิบายขั้นนี้ให้ละเอียด เช่น ใช้ไฟแรงแค่ไหน นานกี่นาที">${esc(s.text)}</textarea>
          ${s.photo ? `<div class="step-photo"><img src="${blobUrl(s.photo)}" alt=""><button class="x-btn" data-act="delStepPhoto" data-i="${i}" aria-label="ลบรูป">${I.x}</button></div>` : ''}
          ${(s.tip || s.showTip) ? `<input class="inp tip-inp tp" placeholder="เคล็ดลับของขั้นนี้" value="${esc(s.tip)}">` : ''}
          <div class="row">
            <button class="small-btn" data-act="stepPhoto" data-i="${i}">${I.image} ${s.photo ? 'เปลี่ยนรูป' : 'ใส่รูป'}</button>
            ${!(s.tip || s.showTip) ? `<button class="small-btn" data-act="addTip" data-i="${i}">+ เคล็ดลับ</button>` : ''}
          </div></div>`).join('')}
        <button class="add-btn" data-act="addStep">+ เพิ่มขั้นตอน</button>
      </div>
      <label class="field"><span>โน้ตเพิ่มเติม</span><textarea class="ta" id="f-note" rows="2" placeholder="เช่น ได้สูตรมาจากแม่ / ครั้งหน้าลดน้ำตาลลง">${esc(d.note)}</textarea></label>
    </div></div></div>`;
  $('.form-scroll').scrollTop = scrollTop;
  $$('textarea').forEach(autoGrow);
  if (focusSel) { const el = $(focusSel); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } }
}
function drinkEditHTML(d) {
  d.drink = d.drink || {};
  const dr = d.drink;
  const show = isDrinkCat(d.cat) || hasDrink(dr) || d.showDrink;
  if (!show) return `<button class="small-btn" style="align-self:flex-start" data-act="showDrink">+ ข้อมูลการชงเครื่องดื่ม</button>`;
  const customMethod = dr.method && !DRINK_METHODS.includes(dr.method) ? dr.method : '';
  const ratio = ratioText(dr);
  return `<div class="brew-edit stack" style="gap:12px">
    <h2 class="sec-title">สูตรชง</h2>
    <div class="field"><span>เสิร์ฟแบบ</span><div class="chips wrap">${DRINK_TEMPS.map((t) => `<button class="chip ${dr.temp === t ? 'on' : ''}" data-act="pickDrink" data-k="temp" data-v="${t}">${t}</button>`).join('')}</div></div>
    <div class="field"><span>วิธีชง</span><div class="chips wrap">${DRINK_METHODS.map((t) => `<button class="chip ${dr.method === t ? 'on' : ''}" data-act="pickDrink" data-k="method" data-v="${esc(t)}">${esc(t)}</button>`).join('')}</div>
      <input class="inp" id="f-d-method" placeholder="หรือพิมพ์วิธีชงเอง" value="${esc(customMethod)}"></div>
    <div class="grid2">${DRINK_FIELDS.map(([k, label, ph]) => `<label class="field"><span>${label}</span><input class="inp" id="f-d-${k}" placeholder="${ph}" value="${esc(dr[k] || '')}"></label>`).join('')}</div>
    <div class="info" id="ratio">${ratio ? `อัตราส่วนกาแฟต่อน้ำ ${ratio}` : 'ใส่ปริมาณกาแฟและน้ำ แอปจะคิดอัตราส่วนให้'}</div>
  </div>`;
}
function autoGrow(t) { t.style.height = 'auto'; t.style.height = Math.max(80, t.scrollHeight + 2) + 'px'; }

function syncDraft() {
  const d = state.draft;
  if (!d || !$('#form')) return;
  d.name = $('#f-name').value;
  d.time = $('#f-time').value;
  d.serves = $('#f-serves').value;
  d.note = $('#f-note').value;
  if ($('#f-d-dose')) {
    d.drink = d.drink || {};
    DRINK_FIELDS.forEach(([k]) => { d.drink[k] = $('#f-d-' + k).value; });
    const m = $('#f-d-method').value.trim();
    if (m) d.drink.method = m; else if (d.drink.method && !DRINK_METHODS.includes(d.drink.method)) d.drink.method = '';
  }
  const nc = $('#f-newcat').value.trim();
  if (nc) d.cat = nc;
  else if (d.cat && !categories().includes(d.cat)) d.cat = '';
  $$('.ing-row').forEach((row) => {
    const g = d.ingredients[+row.dataset.i];
    if (g) { g.name = $('.n', row).value; g.qty = $('.q', row).value; }
  });
  $$('.step-card').forEach((card) => {
    const s = d.steps[+card.dataset.i];
    if (!s) return;
    s.text = $('.st', card).value;
    const tp = $('.tp', card);
    if (tp) s.tip = tp.value;
  });
}
let draftTimer;
function saveDraftSoon() {
  state.dirty = true;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraftNow, 500);
}
function saveDraftNow() {
  clearTimeout(draftTimer);
  if (!state.draft) return;
  syncDraft();
  DB.setMeta('draft', { key: state.draftKey, d: state.draft }).catch(() => {});
}
async function clearDraft() {
  clearTimeout(draftTimer);
  state.draft = null; state.draftKey = null; state.dirty = false;
  await DB.delMeta('draft').catch(() => {});
}

async function saveRecipe() {
  syncDraft();
  const d = state.draft;
  d.name = d.name.trim();
  if (!d.name) { toast('ใส่ชื่อเมนูก่อนนะ'); $('#f-name').focus(); return; }
  const now = Date.now();
  const r = {
    id: d.id, name: d.name, cat: (d.cat || '').trim(), time: d.time.trim(), serves: d.serves.trim(), note: d.note.trim(),
    photo: d.photo || null,
    drink: cleanDrink(d.drink),
    ingredients: d.ingredients.map((g) => ({ name: g.name.trim(), qty: g.qty.trim() })).filter((g) => g.name || g.qty),
    steps: d.steps.map((s) => ({ text: (s.text || '').trim(), tip: (s.tip || '').trim(), photo: s.photo || null })).filter((s) => s.text || s.photo || s.tip),
    created: d.created || now, updated: now
  };
  try {
    await DB.put(r);
  } catch (e) {
    toast('บันทึกไม่สำเร็จ: ' + (e && e.message || 'พื้นที่ในเครื่องอาจเต็ม')); return;
  }
  rememberCat(r.cat);
  const wasNew = state.draftKey === 'new';
  await clearDraft();
  await loadAll();
  toast('บันทึกแล้ว');
  if (wasNew) location.replace('#/r/' + r.id);
  else goBack('#/r/' + r.id);
}

/* ---------------- หน้าต่างซ้อน (ยืนยัน / สำรอง / ดูรูป) ---------------- */
function openOverlay(html) { const o = $('#overlay'); o.innerHTML = html; o.classList.add('show'); }
function closeOverlay() { const o = $('#overlay'); o.classList.remove('show'); o.innerHTML = ''; }
function confirmSheet(msg, okLabel = 'ตกลง', danger = false) {
  return new Promise((res) => {
    openOverlay(`<div class="dim" data-c="0"></div><div class="bottom-sheet"><h2>${esc(msg)}</h2>
      <div class="confirm-row"><button class="btn-ghost" data-c="0">ยกเลิก</button><button class="${danger ? 'btn-danger' : 'btn-main'}" data-c="1">${esc(okLabel)}</button></div></div>`);
    const o = $('#overlay');
    const h = (e) => { const b = e.target.closest('[data-c]'); if (!b) return; o.removeEventListener('click', h); closeOverlay(); res(b.dataset.c === '1'); };
    o.addEventListener('click', h);
  });
}
function openBackup() {
  const last = localStorage.getItem('lastBackup');
  openOverlay(`<div class="dim" data-act="close"></div><div class="bottom-sheet">
    <h2>สำรองข้อมูล</h2>
    <div class="info">ตอนนี้มี ${recipes.length} เมนู · สำรองล่าสุด: ${last ? fmtDate(+last) : 'ยังไม่เคย'}</div>
    <button class="sheet-btn primary" data-act="exportZip">${I.zip}<span>สำรองข้อมูลทั้งหมด (พร้อมรูป)<small>ได้ไฟล์ .zip เลือก “บันทึกไปยังไฟล์” หรือส่งเข้า LINE ตัวเอง</small></span></button>
    <button class="sheet-btn" data-act="exportJson">${I.doc}<span>สำรองเป็นไฟล์เดียว (.json)<small>รวมรูปไว้ในไฟล์ ใช้แทน .zip ได้</small></span></button>
    <button class="sheet-btn" data-act="import">${I.upload}<span>นำเข้าจากไฟล์สำรอง<small>เลือกไฟล์ .zip หรือ .json เมนูที่มีอยู่แล้วจะไม่ซ้ำ</small></span></button>
    <div class="warn">ข้อมูลเก็บอยู่ในเครื่องนี้เท่านั้น ถ้าลบไอคอนแอปออกจากหน้าจอโฮม ข้อมูลจะหายหมด ควรสำรองไว้เป็นระยะ และสำรองก่อนลบไอคอนทุกครั้ง</div>
    <div class="info" style="text-align:center">สูตรของหม่ำ เวอร์ชัน ${VERSION}</div>
  </div>`);
}
function openViewer(blob) {
  openOverlay(`<div class="viewer" data-act="close"><img src="${blobUrl(blob)}" alt=""><button class="float-btn" data-act="close" aria-label="ปิด">${I.x}</button></div>`);
}

/* ---------------- สำรองข้อมูล: zip แบบไม่บีบอัด ---------------- */
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_TABLE[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function makeZip(files) {
  const enc = new TextEncoder();
  const chunks = []; const central = []; let offset = 0;
  const d = new Date();
  const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const dosDate = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  for (const f of files) {
    const name = enc.encode(f.name); const data = f.data; const crc = crc32(data);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
    lh.setUint16(10, dosTime, true); lh.setUint16(12, dosDate, true); lh.setUint32(14, crc, true);
    lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    chunks.push(new Uint8Array(lh.buffer), name, data);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
    ch.setUint16(12, dosTime, true); ch.setUint16(14, dosDate, true); ch.setUint32(16, crc, true);
    ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
    ch.setUint32(42, offset, true);
    central.push(new Uint8Array(ch.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cdSize = central.reduce((s, c) => s + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
  end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(end.buffer)], { type: 'application/zip' });
}
async function readZip(buf) {
  const u8 = new Uint8Array(buf); const dv = new DataView(buf); const dec = new TextDecoder();
  let e = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('ไม่ใช่ไฟล์ zip');
  const count = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
  const out = {};
  for (let k = 0; k < count; k++) {
    const method = dv.getUint16(p + 10, true); const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true); const xlen = dv.getUint16(p + 30, true); const clen = dv.getUint16(p + 32, true);
    const loc = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    const start = loc + 30 + dv.getUint16(loc + 26, true) + dv.getUint16(loc + 28, true);
    let data = u8.slice(start, start + csize);
    if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('เครื่องนี้เปิด zip แบบบีบอัดไม่ได้');
      data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    } else if (method !== 0) throw new Error('zip แบบนี้ยังไม่รองรับ');
    out[name.replace(/^.*?recipes\.json$/, 'recipes.json')] = data;
    if (/\/images\//.test(name)) out[name.slice(name.indexOf('images/'))] = data;
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
const blobToDataURL = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });
const dataURLToBlob = async (u) => (await fetch(u)).blob();
function stamp() { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }

async function buildExport(asZip) {
  const files = [];
  const list = [];
  for (const r of recipes) {
    const o = { ...r, ingredients: r.ingredients || [], steps: [] };
    if (r.photo) {
      if (asZip) { const n = `images/${r.id}.jpg`; files.push({ name: n, data: new Uint8Array(await r.photo.arrayBuffer()) }); o.photo = n; }
      else o.photo = await blobToDataURL(r.photo);
    } else o.photo = null;
    for (let i = 0; i < (r.steps || []).length; i++) {
      const s = r.steps[i]; const so = { text: s.text || '', tip: s.tip || '', photo: null };
      if (s.photo) {
        if (asZip) { const n = `images/${r.id}-step${i + 1}.jpg`; files.push({ name: n, data: new Uint8Array(await s.photo.arrayBuffer()) }); so.photo = n; }
        else so.photo = await blobToDataURL(s.photo);
      }
      o.steps.push(so);
    }
    list.push(o);
  }
  const json = JSON.stringify({ app: 'recipe-book', format: 1, version: VERSION, exportedAt: new Date().toISOString(),
    categories: JSON.parse(localStorage.getItem('cats') || '[]'), recipes: list }, null, asZip ? 2 : 0);
  if (!asZip) return new Blob([json], { type: 'application/json' });
  files.unshift({ name: 'recipes.json', data: new TextEncoder().encode(json) });
  return makeZip(files);
}
async function saveFile(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
  return true;
}
async function doExport(asZip) {
  if (!recipes.length) { toast('ยังไม่มีเมนูให้สำรอง'); return; }
  toast('กำลังเตรียมไฟล์…');
  try {
    const blob = await buildExport(asZip);
    const ok = await saveFile(blob, `recipes-backup-${stamp()}.${asZip ? 'zip' : 'json'}`);
    if (ok) { localStorage.setItem('lastBackup', String(Date.now())); closeOverlay(); $('.remind')?.remove(); toast('สำรองข้อมูลแล้ว'); }
  } catch (e) { toast('สำรองไม่สำเร็จ: ' + (e.message || e)); }
}
async function doImport() {
  const f = await pickFile('.zip,.json,application/zip,application/json');
  if (!f) return;
  try {
    const buf = await f.arrayBuffer();
    const u8 = new Uint8Array(buf);
    let zip = null; let data;
    if (u8[0] === 0x50 && u8[1] === 0x4B) {
      zip = await readZip(buf);
      if (!zip['recipes.json']) throw new Error('ในไฟล์ไม่มี recipes.json');
      data = JSON.parse(new TextDecoder().decode(zip['recipes.json']));
    } else data = JSON.parse(new TextDecoder().decode(u8));
    const list = Array.isArray(data) ? data : data.recipes;
    if (!Array.isArray(list)) throw new Error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของแอปนี้');
    const toBlob = async (v) => {
      if (!v || typeof v !== 'string') return null;
      if (v.startsWith('data:')) return dataURLToBlob(v);
      if (zip && zip[v]) return new Blob([zip[v]], { type: 'image/jpeg' });
      return null;
    };
    let added = 0, updated = 0, skipped = 0;
    for (const x of list) {
      if (!x || !x.name) continue;
      const id = x.id || uid();
      const cur = recipes.find((r) => r.id === id);
      if (cur && (cur.updated || 0) >= (x.updated || 0)) { skipped++; continue; }
      const r = {
        id, name: String(x.name), cat: x.cat || '', time: x.time || '', serves: x.serves || '', note: x.note || '',
        photo: await toBlob(x.photo),
        ingredients: (x.ingredients || []).map((g) => ({ name: String(g.name || ''), qty: String(g.qty || '') })),
        drink: cleanDrink(x.drink),
        steps: [], created: x.created || Date.now(), updated: x.updated || Date.now()
      };
      for (const s of x.steps || []) r.steps.push({ text: String(s.text || ''), tip: String(s.tip || ''), photo: await toBlob(s.photo) });
      await DB.put(r);
      rememberCat(r.cat);
      cur ? updated++ : added++;
    }
    (data.categories || []).forEach(rememberCat);
    await loadAll();
    closeOverlay();
    route();
    toast(`นำเข้าแล้ว: ใหม่ ${added} · อัปเดต ${updated} · ซ้ำ ${skipped}`);
  } catch (e) { toast('นำเข้าไม่สำเร็จ: ' + (e.message || e)); }
}

/* ---------------- ปุ่มต่างๆ ---------------- */
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const i = +el.dataset.i;
  const d = state.draft;
  switch (act) {
    case 'new': go('#/new'); break;
    case 'section':
      if (state.section !== el.dataset.v) {
        state.section = el.dataset.v; state.cat = 'ทั้งหมด'; state.q = '';
        localStorage.setItem('section', state.section); renderList();
      }
      break;
    case 'open': go('#/r/' + el.dataset.id); break;
    case 'back': goBack('#/'); break;
    case 'edit': go('#/edit/' + el.dataset.id); break;
    case 'backup': openBackup(); break;
    case 'close': closeOverlay(); break;
    case 'snoozeBackup': localStorage.setItem('backupSnooze', String(Date.now() + 3 * 86400000)); el.closest('.remind').remove(); break;
    case 'hideTip': localStorage.setItem('hideInstallTip', '1'); el.closest('.tip-card').remove(); break;
    case 'clearQ': e.preventDefault(); state.q = ''; renderList(); break;
    case 'cat': state.cat = el.dataset.v; $$('.chip').forEach((c) => c.classList.toggle('on', c === el)); $('#list').innerHTML = listItemsHTML(); break;
    case 'tab':
      sessionStorage.setItem('tab', el.dataset.v);
      $$('.tab').forEach((t) => t.classList.toggle('on', t === el));
      $$('.panel').forEach((p) => { p.hidden = p.dataset.panel !== el.dataset.v; });
      break;
    case 'tick': el.classList.toggle('done'); break;
    case 'zoom': {
      const r = recipes.find((x) => location.hash.endsWith(x.id));
      if (!r) break;
      const b = el.dataset.src === 'main' ? r.photo : r.steps[+el.dataset.src]?.photo;
      if (b) openViewer(b);
      break;
    }
    case 'delete': {
      const r = recipes.find((x) => x.id === el.dataset.id);
      if (r && await confirmSheet(`ลบ “${r.name}” ใช่ไหม? ลบแล้วกู้คืนไม่ได้`, 'ลบเมนู', true)) {
        await DB.del(r.id); await loadAll(); toast('ลบแล้ว'); goBack('#/');
      }
      break;
    }
    case 'exportZip': doExport(true); break;
    case 'exportJson': doExport(false); break;
    case 'import': doImport(); break;
    /* หน้าแก้ไข */
    case 'save': saveRecipe(); break;
    case 'cancel':
      syncDraft();
      if (!state.dirty || await confirmSheet('ทิ้งที่จดไว้ใช่ไหม?', 'ทิ้ง', true)) { await clearDraft(); goBack('#/'); }
      break;
    case 'pickCat': syncDraft(); d.cat = d.cat === el.dataset.v ? '' : el.dataset.v; $('#f-newcat').value = ''; drawEdit(); saveDraftSoon(); break;
    case 'mainPhoto':
    case 'stepPhoto': {
      e.preventDefault();
      const f = await pickFile('image/*');
      if (!f) break;
      try {
        const blob = await resizeImage(f, act === 'mainPhoto' ? 1400 : 1100);
        syncDraft();
        if (act === 'mainPhoto') d.photo = blob; else d.steps[i].photo = blob;
        drawEdit(); saveDraftSoon(); saveDraftNow();
      } catch (err) { toast(err.message || 'ใส่รูปไม่สำเร็จ'); }
      break;
    }
    case 'delMainPhoto': syncDraft(); d.photo = null; drawEdit(); saveDraftSoon(); break;
    case 'delStepPhoto': syncDraft(); d.steps[i].photo = null; drawEdit(); saveDraftSoon(); break;
    case 'addIng': syncDraft(); d.ingredients.push({ name: '', qty: '' }); drawEdit(`.ing-row[data-i="${d.ingredients.length - 1}"] .n`); saveDraftSoon(); break;
    case 'delIng': syncDraft(); d.ingredients.splice(i, 1); drawEdit(); saveDraftSoon(); break;
    case 'addStep': syncDraft(); d.steps.push({ text: '', tip: '', photo: null }); drawEdit(`.step-card[data-i="${d.steps.length - 1}"] .st`); saveDraftSoon(); break;
    case 'delStep': {
      syncDraft();
      const s = d.steps[i];
      if ((s.text || s.photo) && !(await confirmSheet(`ลบขั้นที่ ${i + 1} ใช่ไหม?`, 'ลบ', true))) break;
      d.steps.splice(i, 1); drawEdit(); saveDraftSoon(); break;
    }
    case 'stepUp': case 'stepDown': {
      syncDraft();
      const j = act === 'stepUp' ? i - 1 : i + 1;
      [d.steps[i], d.steps[j]] = [d.steps[j], d.steps[i]];
      drawEdit(); saveDraftSoon(); break;
    }
    case 'showDrink': syncDraft(); d.showDrink = true; drawEdit('#f-d-dose'); saveDraftSoon(); break;
    case 'pickDrink': {
      syncDraft();
      const k = el.dataset.k;
      d.drink[k] = d.drink[k] === el.dataset.v ? '' : el.dataset.v;
      drawEdit(); saveDraftSoon(); break;
    }
    case 'addTip': syncDraft(); d.steps[i].showTip = true; drawEdit(`.step-card[data-i="${i}"] .tp`); saveDraftSoon(); break;
  }
});
document.addEventListener('input', (e) => {
  if (!$('#form') || !e.target.closest('#form')) return;
  if (e.target.tagName === 'TEXTAREA') autoGrow(e.target);
  if (e.target.id === 'f-newcat' && e.target.value.trim()) $$('[data-act="pickCat"]').forEach((c) => c.classList.remove('on'));
  if (e.target.id === 'f-d-method' && e.target.value.trim()) $$('[data-k="method"]').forEach((c) => c.classList.remove('on'));
  if ((e.target.id === 'f-d-dose' || e.target.id === 'f-d-water') && $('#ratio')) {
    const r = ratioText({ dose: $('#f-d-dose').value, water: $('#f-d-water').value });
    $('#ratio').textContent = r ? `อัตราส่วนกาแฟต่อน้ำ ${r}` : 'ใส่ปริมาณกาแฟและน้ำ แอปจะคิดอัตราส่วนให้';
  }
  saveDraftSoon();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.closest('.ing-row')) return;
  e.preventDefault();
  const row = e.target.closest('.ing-row');
  if (e.target.classList.contains('n')) { $('.q', row).focus(); return; }
  const next = row.nextElementSibling;
  if (next && next.classList.contains('ing-row')) $('.n', next).focus();
  else { syncDraft(); state.draft.ingredients.push({ name: '', qty: '' }); drawEdit(`.ing-row[data-i="${state.draft.ingredients.length - 1}"] .n`); saveDraftSoon(); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && state.draft && $('#form')) saveDraftNow(); });

/* ---------------- อัปเดตเวอร์ชัน ---------------- */
function showBanner(html) { const b = $('#banner'); const div = document.createElement('div'); div.className = 'banner'; div.innerHTML = html; b.appendChild(div); return div; }
function setupUpdates() {
  const seen = localStorage.getItem('seenVersion');
  if (seen && seen !== VERSION) {
    const div = showBanner(`<div><b>อัปเดตแล้ว (เวอร์ชัน ${VERSION})</b><br>${esc(WHATS_NEW[VERSION] || '')}</div><button class="close" aria-label="ปิด">${I.x}</button>`);
    div.querySelector('button').onclick = () => div.remove();
    setTimeout(() => div.remove(), 9000);
  }
  localStorage.setItem('seenVersion', VERSION);
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  let refreshing = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadController || refreshing) return; refreshing = true; location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
    const offer = (w) => {
      if (!w || $('#upd')) return;
      const div = showBanner(`<div id="upd">มีเวอร์ชันใหม่ของแอป</div><button>อัปเดต</button>`);
      div.querySelector('button').onclick = () => { if (state.draft && $('#form')) saveDraftNow(); w.postMessage('skipWaiting'); };
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}

/* ---------------- เริ่มแอป ---------------- */
(async function start() {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  try { await loadAll(); } catch (e) { app().innerHTML = '<div class="empty">เปิดที่เก็บข้อมูลในเครื่องไม่ได้<br>ลองปิดโหมดส่วนตัวของ Safari แล้วเปิดใหม่</div>'; return; }
  // หน้าที่ซ้อนอยู่ตอนเปิดแอป ให้กดกลับไปหน้ารวมได้
  if (location.hash && location.hash !== '#/') {
    const h = location.hash; history.replaceState(null, '', '#/'); history.pushState(null, '', h); state.depth = 1;
  }
  route();
  setupUpdates();
})();
