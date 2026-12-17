/* =========================================================
   MÓJ GARAŻ – elektroniczny dziennik serwisowy pojazdów
   Dane: IndexedDB (offline, trwale w przeglądarce)
   ========================================================= */
'use strict';
const APP_VERSION = '1.4.0';
const DB_NAME = 'mojGarazDB';
const DB_VERSION = 1;          // zwiększ przy zmianie schematu (onupgradeneeded)
const BACKUP_SCHEMA = 1;

/* ---------- Słowniki ---------- */
const CATEGORIES = [
  ['olej','Olej silnikowy','#f59e0b','OL'], ['filtr_oleju','Filtr oleju','#eab308','FO'],
  ['filtr_powietrza','Filtr powietrza','#84cc16','FP'], ['filtr_kabinowy','Filtr kabinowy','#22c55e','FK'],
  ['filtr_paliwa','Filtr paliwa','#10b981','FPa'], ['rozrzad','Rozrząd','#ef4444','RZ'],
  ['pasek','Pasek osprzętu','#f97316','PO'], ['klocki','Klocki hamulcowe','#dc2626','KH'],
  ['tarcze','Tarcze hamulcowe','#b91c1c','TH'], ['plyn_ham','Płyn hamulcowy','#e11d48','PH'],
  ['plyn_chl','Płyn chłodniczy','#06b6d4','PC'], ['sprzeglo','Sprzęgło','#8b5cf6','SP'],
  ['zawieszenie','Zawieszenie','#6366f1','ZW'], ['kierownicze','Układ kierowniczy','#3b82f6','UK'],
  ['opony','Opony','#64748b','OP'], ['akumulator','Akumulator','#0ea5e9','AK'],
  ['swiece','Świece zapłonowe / żarowe','#a855f7','ŚW'], ['wydech','Układ wydechowy','#78716c','WY'],
  ['klima','Klimatyzacja','#38bdf8','KL'], ['silnik','Naprawy silnika','#f43f5e','SI'],
  ['skrzynia','Naprawy skrzyni biegów','#d946ef','SB'], ['inne','Inne','#94a3b8','IN'],
].map(([id,name,color,abbr]) => ({id,name,color,abbr}));
const CAT = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
const catName = id => (CAT[id] || CAT.inne).name;
const catColor = id => (CAT[id] || CAT.inne).color;
const FUELS = ['Benzyna','Diesel','Benzyna + LPG','Benzyna + CNG','Hybryda','Hybryda plug-in','Elektryczny','Inny'];

const REMINDER_TEMPLATES = [
  {key:'olej', name:'Olej silnikowy + filtr oleju', category:'olej', intervalKm:10000, intervalMonths:12},
  {key:'fp', name:'Filtr powietrza', category:'filtr_powietrza', intervalKm:15000, intervalMonths:12},
  {key:'fk', name:'Filtr kabinowy', category:'filtr_kabinowy', intervalKm:15000, intervalMonths:12},
  {key:'fpal', name:'Filtr paliwa', category:'filtr_paliwa', intervalKm:30000, intervalMonths:24},
  {key:'rozrzad', name:'Rozrząd (wg zaleceń producenta)', category:'rozrzad', intervalKm:120000, intervalMonths:60},
  {key:'ph', name:'Płyn hamulcowy', category:'plyn_ham', intervalKm:null, intervalMonths:24},
  {key:'pc', name:'Płyn chłodniczy', category:'plyn_chl', intervalKm:null, intervalMonths:60},
  {key:'hamulce', name:'Kontrola klocków i tarcz', category:'klocki', intervalKm:20000, intervalMonths:12},
  {key:'swiece', name:'Świece zapłonowe', category:'swiece', intervalKm:30000, intervalMonths:36},
  {key:'klima', name:'Serwis klimatyzacji', category:'klima', intervalKm:null, intervalMonths:12},
  {key:'lpg', name:'Filtry LPG', category:'inne', matchText:'LPG', intervalKm:15000, intervalMonths:12},
];

/* ---------- Ikony (SVG) ---------- */
const ICONS = {
  home:'<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  car:'<path d="M5 16H3v-3.5l2-5A2 2 0 0 1 6.9 6h10.2a2 2 0 0 1 1.9 1.5l2 5V16h-2"/><path d="M3 12.5h18"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/><path d="M9.5 16.5h5"/>',
  wrench:'<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  bell:'<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  chart:'<path d="M3 3v18h18"/><rect x="7" y="12" width="3" height="6"/><rect x="12" y="8" width="3" height="10"/><rect x="17" y="5" width="3" height="13"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
  upload:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash:'<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  x:'<path d="M18 6 6 18M6 6l12 12"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  calendar:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  gauge:'<path d="M12 14l4-4"/><path d="M3.3 19a10 10 0 1 1 17.4 0"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',
  alert:'<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  wallet:'<path d="M20 12V8H6a2 2 0 0 1 0-4h12v4"/><path d="M4 6v12a2 2 0 0 0 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  pdf:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M9 15h6M9 18h4M9 12h2"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>',
  table:'<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18"/>',
  db:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  paperclip:'<path d="m21.4 11-9.2 9.2a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5"/>',
  history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/>',
  info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
};
const ic = (n, cls='') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]||''}</svg>`;
const CAR_SVG = `<svg viewBox="0 0 240 110" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 78h-6V60l14-6 26-22a20 20 0 0 1 13-5h78a20 20 0 0 1 14 6l22 21 40 7a12 12 0 0 1 10 12v5h-12"/><path d="M76 78h88"/><circle cx="56" cy="80" r="15"/><circle cx="184" cy="80" r="15"/><path d="M60 54h126M114 30v24"/></svg>`;

/* ---------- Narzędzia ---------- */
const $ = (s, el=document) => el.querySelector(s);
const $$ = (s, el=document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const fmtDate = iso => { if (!iso) return '—'; const [y,m,d] = iso.split('-'); return `${d}.${m}.${y}`; };
function parseDatePL(s){
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(String(s||'').trim());
  if (!m) return null;
  const d=+m[1], mo=+m[2], y=+m[3]; const dt = new Date(y, mo-1, d);
  if (dt.getFullYear()!==y || dt.getMonth()!==mo-1 || dt.getDate()!==d) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}
const PLN = new Intl.NumberFormat('pl-PL', {style:'currency', currency:'PLN', useGrouping:'always'});
const fmtPLN = n => PLN.format(+n || 0);
const NUM = new Intl.NumberFormat('pl-PL', {useGrouping:'always'});
const fmtNum = n => NUM.format(Math.round(+n||0));
const fmtKm = n => (n==null || n==='' || isNaN(n)) ? '—' : NUM.format(Math.round(n)) + ' km';
function parseNum(s){ if (s===''||s==null) return null; const v = parseFloat(String(s).replace(/[\s ]/g,'').replace(',', '.')); return isNaN(v) ? NaN : v; }
const numStr = n => (n==null || n==='') ? '' : String(n).replace('.', ',');
function addMonths(iso, n){ const [y,m,d] = iso.split('-').map(Number); const dt = new Date(y, m-1+n, 1); const last = new Date(dt.getFullYear(), dt.getMonth()+1, 0).getDate(); dt.setDate(Math.min(d, last)); return toISO(dt); }
const daysBetween = (a, b) => Math.round((new Date(b+'T00:00:00') - new Date(a+'T00:00:00')) / 86400000);
const round2 = n => Math.round((+n||0)*100)/100;
const MONTHS = ['Sty','Lut','Mar','Kwi','Maj','Cze','Lip','Sie','Wrz','Paź','Lis','Gru'];
const MONTHS_FULL = ['styczeń','luty','marzec','kwiecień','maj','czerwiec','lipiec','sierpień','wrzesień','październik','listopad','grudzień'];
const plural = (n, a, b, c) => n===1 ? a : (n%10>=2 && n%10<=4 && (n%100<10 || n%100>=20)) ? b : c;
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/ł/g,'l').replace(/Ł/g,'L').replace(/[^a-zA-Z0-9]+/g,'_').replace(/^_|_$/g,'');
const vName = v => v ? `${v.make} ${v.model}` : '—';
const vLabel = v => v ? `${v.make} ${v.model} (${v.year})` : '—';
const placeName = e => e.place === 'warsztat' ? 'Warsztat' : 'Własny garaż';
async function downloadBlob(blob, name){
  // iPhone/iPad (szczególnie aplikacja z ekranu początkowego): arkusz „Udostępnij” → „Zachowaj w Plikach”
  const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (iOS && navigator.canShare) {
    try { const file = new File([blob], name, {type: blob.type || 'application/octet-stream'});
      if (navigator.canShare({files:[file]})) { await navigator.share({files:[file], title:name}); return; } }
    catch (err) { if (err && err.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const stamp = () => { const d=new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`; };

/* ---------- Baza danych (IndexedDB) ---------- */
let db;
function openDB(){
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = () => {
      const d = r.result;
      if (!d.objectStoreNames.contains('vehicles')) d.createObjectStore('vehicles', {keyPath:'id'});
      if (!d.objectStoreNames.contains('entries')) d.createObjectStore('entries', {keyPath:'id'}).createIndex('vehicleId','vehicleId');
      if (!d.objectStoreNames.contains('reminders')) d.createObjectStore('reminders', {keyPath:'id'}).createIndex('vehicleId','vehicleId');
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', {keyPath:'key'});
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.onblocked = () => rej(new Error('Baza zablokowana – zamknij inne karty z aplikacją.'));
  });
}
const STORES = ['vehicles','entries','reminders','meta'];
function reqP(r){ return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
function txDone(t){ return new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('Transakcja przerwana')); }); }
const store = {
  all: s => reqP(db.transaction(s).objectStore(s).getAll()),
  async put(s, obj){ const t = db.transaction(s, 'readwrite'); t.objectStore(s).put(obj); await txDone(t); },
  async putMany(s, arr){ const t = db.transaction(s, 'readwrite'); const o = t.objectStore(s); arr.forEach(x => o.put(x)); await txDone(t); },
  async del(s, id){ const t = db.transaction(s, 'readwrite'); t.objectStore(s).delete(id); await txDone(t); },
  async delMany(s, ids){ const t = db.transaction(s, 'readwrite'); const o = t.objectStore(s); ids.forEach(id => o.delete(id)); await txDone(t); },
  async replaceAll(data){
    const t = db.transaction(STORES, 'readwrite');
    STORES.forEach(s => t.objectStore(s).clear());
    STORES.forEach(s => (data[s]||[]).forEach(x => t.objectStore(s).put(x)));
    await txDone(t);
  },
};
const state = { vehicles:[], entries:[], reminders:[], meta:{} };
async function loadAll(){
  const [v, e, r, m] = await Promise.all(STORES.map(s => store.all(s)));
  state.vehicles = v.sort((a,b) => (a.createdAt||'').localeCompare(b.createdAt||''));
  state.entries = e; state.reminders = r;
  state.meta = Object.fromEntries(m.map(x => [x.key, x.value]));
}
const setMeta = (key, value) => { state.meta[key] = value; return store.put('meta', {key, value}); };
const getV = id => state.vehicles.find(v => v.id === id);
const entriesFor = (vid, from, to) => state.entries.filter(e => (!vid || e.vehicleId === vid) && (!from || e.date >= from) && (!to || e.date <= to));
const sortAsc = (a, b) => a.date.localeCompare(b.date) || (a.km - b.km) || (a.createdAt||'').localeCompare(b.createdAt||'');
const sortDesc = (a, b) => -sortAsc(a, b);
const sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
const partsCost = e => round2((+e.qty||0) * (+e.partPrice||0));
const entryTotal = e => round2(partsCost(e) + (+e.labor||0));

/* ---------- Przypomnienia – logika ---------- */
/* Średni przebieg pojazdu (km/dzień) z historii z ostatnich 3 lat – podstawa prognoz */
function kmDateOf(v){
  if (v.kmDate) return v.kmDate;
  const last = state.entries.filter(e => e.vehicleId === v.id).sort(sortDesc)[0];
  return last && +last.km >= +v.km ? last.date : todayISO();
}
function kmRate(vid){
  const v = getV(vid); if (!v) return null;
  const ref = { d: kmDateOf(v), km: +v.km || 0 };
  const cutoff = addMonths(ref.d, -36);
  const pts = state.entries.filter(e => e.vehicleId === vid && e.date >= cutoff && e.date < ref.d && +e.km < ref.km).map(e => ({ d:e.date, km:+e.km }));
  if (v.purchaseDate && v.purchaseKm != null && v.purchaseDate >= cutoff && v.purchaseDate < ref.d) pts.push({ d:v.purchaseDate, km:+v.purchaseKm });
  if (!pts.length) return null;
  const first = pts.sort((a,b) => a.d.localeCompare(b.d) || a.km - b.km)[0];
  const days = daysBetween(first.d, ref.d), dk = ref.km - first.km;
  if (days < 30 || dk <= 0) return null;
  return { perDay: dk / days, perMonth: dk / days * 30.44, perYear: dk / days * 365.25, refDate: ref.d, refKm: ref.km, since: first.d };
}
const addDays = (iso, n) => { const [y,m,d] = iso.split('-').map(Number); return toISO(new Date(y, m-1, d + Math.round(n))); };
function reminderInfo(r){
  const v = getV(r.vehicleId); const curKm = v ? +v.km || 0 : 0;
  const match = state.entries.filter(e => e.vehicleId === r.vehicleId && r.category && e.category === r.category &&
    (!r.matchText || (`${e.name} ${e.description||''}`).toLowerCase().includes(r.matchText.toLowerCase())));
  const lastE = match.sort(sortDesc)[0];
  let baseDate = r.lastDate || null, baseKm = r.lastKm ?? null, source = baseDate || baseKm!=null ? 'ręcznie' : null;
  if (lastE && (!baseDate || lastE.date >= baseDate)) { baseDate = lastE.date; baseKm = lastE.km; source = 'historia'; }
  const nextKm = r.nextKm != null ? +r.nextKm : (baseKm != null && r.intervalKm ? +baseKm + +r.intervalKm : null);
  const nextDate = r.nextDate || (baseDate && r.intervalMonths ? addMonths(baseDate, +r.intervalMonths) : null);
  const kmLeft = nextKm != null ? nextKm - curKm : null;
  const daysLeft = nextDate ? daysBetween(todayISO(), nextDate) : null;
  const warnKm = r.warnKm ?? 1000, warnDays = r.warnDays ?? 30;
  // prognoza: kiedy pojazd osiągnie przebieg kolejnej wymiany (przy średnim tempie jazdy)
  let forecastDate = null, forecastDays = null; const rate = v ? kmRate(v.id) : null;
  if (rate && kmLeft != null && kmLeft > 0) { const fd = addDays(rate.refDate, kmLeft / rate.perDay); const dd = daysBetween(todayISO(), fd); if (dd < 365 * 15) { forecastDate = fd; forecastDays = dd; } }
  let status = 'ok';
  if (nextKm == null && !nextDate) status = 'none';
  else if ((kmLeft != null && kmLeft <= 0) || (daysLeft != null && daysLeft < 0)) status = 'overdue';
  else if ((kmLeft != null && kmLeft <= warnKm) || (daysLeft != null && daysLeft <= warnDays) || (forecastDays != null && forecastDays <= warnDays)) status = 'soon';
  // postęp (0..1) do paska
  const pKm = (nextKm != null && baseKm != null && nextKm > baseKm) ? Math.min(1, Math.max(0, (curKm - baseKm) / (nextKm - baseKm))) : null;
  const pT = (nextDate && baseDate && nextDate > baseDate) ? Math.min(1, Math.max(0, daysBetween(baseDate, todayISO()) / daysBetween(baseDate, nextDate))) : null;
  const urgency = status === 'overdue' ? 0 : status === 'soon' ? 1 : status === 'ok' ? 2 : 3;
  const sortKey = urgency * 1e6 + Math.min(daysLeft ?? 99999, forecastDays ?? (kmLeft != null ? kmLeft / 40 : 99999));
  const expectedDate = [nextDate, forecastDate].filter(Boolean).sort()[0] || null;
  return { v, baseDate, baseKm, source, nextKm, nextDate, kmLeft, daysLeft, status, pKm, pT, sortKey, lastE, forecastDate, forecastDays, rate, expectedDate };
}
const STATUS_TXT = { ok:'OK', soon:'Zbliża się termin', overdue:'Po terminie', none:'Brak danych' };
const statusHTML = s => `<span class="status ${s}">${ic(s==='ok'?'check':s==='none'?'info':'alert')}${STATUS_TXT[s]}</span>`;
function leftText(i){
  const parts = [];
  if (i.kmLeft != null) parts.push(i.kmLeft >= 0 ? `za ${fmtKm(i.kmLeft)}` : `${fmtKm(-i.kmLeft)} po terminie`);
  if (i.daysLeft != null) parts.push(i.daysLeft >= 0 ? `za ${i.daysLeft} ${plural(i.daysLeft,'dzień','dni','dni')}` : `${-i.daysLeft} ${plural(-i.daysLeft,'dzień','dni','dni')} po terminie`);
  return parts.join(' / ') || '—';
}
function remindersCount(){
  let overdue = 0, soon = 0;
  state.reminders.forEach(r => { if (!getV(r.vehicleId)) return; const s = reminderInfo(r).status; if (s==='overdue') overdue++; else if (s==='soon') soon++; });
  allDocs().forEach(x => { if (x.i.status === 'overdue') overdue++; else if (x.i.status === 'soon') soon++; });
  return {overdue, soon};
}

/* ---------- Terminy formalne (przegląd, OC/AC, legalizacja LPG, inne) ---------- */
const DOC_TYPES = {
  przeglad: { name:'Badanie techniczne', abbr:'BT', color:'#0ea5e9', months:12, warn:30, numLabel:'Nr zaświadczenia / wpis w dowodzie', compLabel:'Stacja kontroli pojazdów' },
  oc:       { name:'Ubezpieczenie OC', abbr:'OC', color:'#22c55e', months:12, warn:30, numLabel:'Nr polisy', compLabel:'Ubezpieczyciel' },
  ac:       { name:'Ubezpieczenie AC / Assistance', abbr:'AC', color:'#14b8a6', months:12, warn:30, numLabel:'Nr polisy', compLabel:'Ubezpieczyciel' },
  lpg:      { name:'Legalizacja butli LPG', abbr:'LPG', color:'#f59e0b', months:120, warn:90, numLabel:'Nr fabryczny butli', compLabel:'Producent butli / instalacji' },
  inne:     { name:'Inny termin', abbr:'TM', color:'#94a3b8', months:12, warn:30, numLabel:'Numer / identyfikator', compLabel:'Firma / instytucja' },
};
const docType = d => DOC_TYPES[d.type] || DOC_TYPES.inne;
function docInfo(d){
  const daysLeft = d.validUntil ? daysBetween(todayISO(), d.validUntil) : null;
  const warn = d.warnDays ?? docType(d).warn;
  const status = daysLeft == null ? 'none' : daysLeft < 0 ? 'overdue' : daysLeft <= warn ? 'soon' : 'ok';
  return { daysLeft, status };
}
const allDocs = (vid) => state.vehicles.filter(v => !vid || v.id === vid).flatMap(v => (v.docs || []).map(d => ({ v, d, i: docInfo(d) }))).sort((a, b) => (a.i.daysLeft ?? 1e9) - (b.i.daysLeft ?? 1e9));
function countdown(days){
  if (days == null) return { big:'—', unit:'', txt:'' };
  const a = Math.abs(days);
  const big = a < 100 ? a : a < 730 ? Math.round(a / 30.44) : Math.floor(a / 365.25);
  const unit = a < 100 ? plural(a,'dzień','dni','dni') : a < 730 ? 'mies.' : plural(big,'rok','lata','lat');
  return { big: days === 0 ? 'dziś' : (days < 0 ? '−' : '') + big, unit: days === 0 ? '' : unit, txt: days === 0 ? 'upływa dziś' : days > 0 ? `za ${big} ${unit}` : `${big} ${unit} po terminie` };
}
const DOC_STATUS_TXT = { ok:'Ważne', soon:'Wkrótce upływa', overdue:'Wygasło', none:'Brak daty' };
const docStatusHTML = s => `<span class="status ${s}">${ic(s==='ok'?'check':'alert')}${DOC_STATUS_TXT[s]}</span>`;
function docCard(x, showVehicle){
  const {v, d, i} = x; const t = docType(d); const c = countdown(i.daysLeft);
  return `<div class="dcard ${i.status}">
    <div class="dtop"><div class="cat-ico" style="background:${t.color}">${t.abbr}</div><div class="dname"><b>${esc(d.name || t.name)}</b><small>${showVehicle ? esc(vName(v)) + (v.plate ? ' · ' + esc(v.plate) : '') : esc(t.name)}</small></div>${docStatusHTML(i.status)}</div>
    <div class="dcount"><span class="big">${c.big}</span><span class="unit">${c.unit}</span><span class="when">${i.daysLeft == null ? '' : i.daysLeft < 0 ? 'po terminie' : i.daysLeft === 0 ? '' : 'do końca'}<br>ważne do <b>${fmtDate(d.validUntil)}</b></span></div>
    ${d.number || d.company || d.cost ? `<div class="small muted">${[d.company, d.number ? 'nr ' + d.number : '', d.cost ? fmtPLN(d.cost) : ''].filter(Boolean).map(esc).join(' · ')}</div>` : ''}
    ${d.notes ? `<div class="small faint">${esc(d.notes)}</div>` : ''}
    <div class="acts"><button class="btn sm" data-action="renew-doc" data-vehicle="${v.id}" data-id="${d.id}">${ic('check')}Odnów</button><button class="btn sm icon" data-action="edit-doc" data-vehicle="${v.id}" data-id="${d.id}" aria-label="Edytuj">${ic('edit')}</button><button class="btn sm icon danger" data-action="del-doc" data-vehicle="${v.id}" data-id="${d.id}" aria-label="Usuń">${ic('trash')}</button>${(d.history||[]).length ? `<span class="faint small" style="margin-left:auto">historia: ${d.history.length}</span>` : ''}</div>
  </div>`;
}
function docForm(vehicleId, d, {renew=false, type} = {}){
  if (!state.vehicles.length) { toast('Najpierw dodaj pojazd.', 'warn'); return; }
  const isNew = !d; const prev = d;
  const v = getV(vehicleId) || state.vehicles[0];
  const t0 = DOC_TYPES[type || d?.type] || DOC_TYPES.przeglad;
  d = d ? {...d} : { type: type || 'przeglad', name:'', validUntil:'', warnDays: t0.warn };
  if (renew) { d.validUntil = d.validUntil ? addMonths(d.validUntil, docType(d).months) : ''; d.number = ''; d.cost = null; }
  const m = openModal({ title: renew ? `Odnowienie: ${esc(d.name || docType(d).name)}` : isNew ? 'Nowy termin formalny' : 'Edycja terminu', wide:true,
    body:`<form id="df" class="form-grid" novalidate>
      ${fSelect('vehicleId','Pojazd', vehicleOptions(false), v.id, {req:true})}
      ${fSelect('type','Rodzaj', Object.entries(DOC_TYPES).map(([k, t]) => ({value:k, label:t.name})), d.type, {req:true})}
      ${fText('name','Nazwa (opcjonalnie)', d.name, {ph: docType(d).name})}
      ${fDate('validUntil','Ważne do', d.validUntil, {req:true, hint: renew ? 'Zaproponowano datę po przedłużeniu – popraw, jeśli trzeba.' : ''})}
      ${fText('number', docType(d).numLabel, d.number)}${fText('company', docType(d).compLabel, d.company, {list:'dlComp'})}
      ${fText('cost','Koszt [zł]', numStr(d.cost), {mode:'decimal', ph:'0,00'})}${fText('warnDays','Ostrzegaj ile dni wcześniej', d.warnDays ?? docType(d).warn, {mode:'numeric'})}
      ${fArea('notes','Uwagi', d.notes, {ph:'np. zakres polisy, uwagi diagnosty, termin raty…'})}
      ${renew && prev?.validUntil ? `<div class="full hint">Poprzedni okres (do ${fmtDate(prev.validUntil)}) zostanie zapisany w historii tego terminu.</div>` : ''}
      ${(d.history||[]).length && !renew ? `<div class="full"><div class="small muted" style="margin-bottom:6px">Historia</div><table class="tbl"><thead><tr><th>Ważne do</th><th>Numer</th><th>Firma</th><th class="num">Koszt</th></tr></thead><tbody>${[...d.history].reverse().map(h => `<tr><td>${fmtDate(h.validUntil)}</td><td>${esc(h.number||'—')}</td><td>${esc(h.company||'—')}</td><td class="num">${h.cost?fmtPLN(h.cost):'—'}</td></tr>`).join('')}</tbody></table></div>` : ''}
      <datalist id="dlComp">${[...new Set(state.vehicles.flatMap(x => (x.docs||[]).map(y => y.company)).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    </form>`,
    foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="dSave">${ic('check')}${renew ? 'Zapisz odnowienie' : 'Zapisz'}</button>`,
    onMount(el){
      wireDates(el); const form = $('#df', el); const F = n => form.querySelector(`[name="${n}"]`);
      F('type').onchange = () => { const t = DOC_TYPES[F('type').value]; F('name').placeholder = t.name; F('number').closest('.field').querySelector('label').textContent = t.numLabel; F('company').closest('.field').querySelector('label').textContent = t.compLabel; F('warnDays').value = t.warn; };
      $('#dSave', el).onclick = async () => {
        const f = formData(form); const errs = {};
        const vu = parseDatePL(f.validUntil); if (!vu) errs.validUntil = 'Podaj datę DD.MM.RRRR.';
        const cost = parseNum(f.cost); if (f.cost && (isNaN(cost) || cost < 0)) errs.cost = 'Nieprawidłowa kwota.';
        const wd = parseNum(f.warnDays); if (f.warnDays && (isNaN(wd) || wd < 0)) errs.warnDays = 'Nieprawidłowa liczba.';
        if (renew && vu && prev?.validUntil && vu <= prev.validUntil) errs.validUntil = 'Nowa data musi być późniejsza niż poprzednia.';
        if (!showErrors(form, errs)) return;
        const obj = { ...d, id: d.id || uid(), type: f.type, name: f.name, validUntil: vu, number: f.number, company: f.company, cost: f.cost ? round2(cost) : null, warnDays: f.warnDays === '' ? docType({type:f.type}).warn : Math.round(wd), notes: f.notes, updatedAt: new Date().toISOString() };
        if (renew && prev) obj.history = [...(prev.history || []), { validUntil: prev.validUntil, number: prev.number || '', company: prev.company || '', cost: prev.cost ?? null, renewedAt: todayISO() }];
        const target = getV(f.vehicleId);
        if (!isNew && target.id !== v.id) await store.put('vehicles', {...v, docs: (v.docs||[]).filter(x => x.id !== obj.id)});
        await loadAll(); const fresh = getV(target.id); const docs = (fresh.docs || []).filter(x => x.id !== obj.id); docs.push(obj);
        await store.put('vehicles', {...fresh, docs}); m.close(); await refresh(); toast(renew ? 'Zapisano odnowienie.' : 'Zapisano termin.');
      };
    }});
}

/* ---------- UI: toast, modal, confirm ---------- */
function toast(msg, type='ok', action){
  const el = document.createElement('div'); el.className = `toast ${type}`;
  el.innerHTML = `<span>${esc(msg)}</span>`;
  if (action) { const b = document.createElement('button'); b.textContent = action.label; b.onclick = () => { action.fn(); el.remove(); }; el.appendChild(b); }
  $('#toastRoot').appendChild(el); setTimeout(() => el.remove(), action ? 7000 : 3200);
}
let modalStack = [];
function openModal({title, body, foot, wide, onMount, guard=true}){
  const back = document.createElement('div'); back.className = 'modal-back';
  back.innerHTML = `<div class="modal ${wide?'wide':''}" role="dialog" aria-modal="true"><div class="modal-head"><h3>${title}</h3><button class="btn icon ghost" data-close aria-label="Zamknij">${ic('x')}</button></div><div class="modal-body">${body}</div>${foot?`<div class="modal-foot">${foot}</div>`:''}</div>`;
  const m = { el: back, dirty:false, guard };
  const tryClose = async () => {
    if (m.guard && m.dirty && !(await confirmDialog('Masz niezapisane zmiany. Czy na pewno zamknąć formularz bez zapisywania?', {okText:'Zamknij bez zapisu', danger:true}))) return;
    m.close();
  };
  m.close = () => { back.remove(); modalStack = modalStack.filter(x => x !== m); };
  m.tryClose = tryClose;
  back.addEventListener('mousedown', e => { if (e.target === back) m._downOnBack = true; else m._downOnBack = false; });
  back.addEventListener('click', e => { if (e.target === back && m._downOnBack) tryClose(); });
  back.querySelector('[data-close]').onclick = tryClose;
  back.addEventListener('input', () => m.dirty = true);
  back.addEventListener('change', () => m.dirty = true);
  $$('[data-cancel]', back).forEach(b => b.onclick = tryClose);
  $('#modalRoot').appendChild(back); modalStack.push(m);
  onMount && onMount(back, m);
  const f = back.querySelector('input:not([type=hidden]):not([type=file]):not(.date-native),select,textarea');
  if (f && window.innerWidth > 900) setTimeout(() => f.focus(), 30);
  return m;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && modalStack.length) modalStack[modalStack.length-1].tryClose(); });
window.addEventListener('beforeunload', e => { if (modalStack.some(m => m.dirty && m.guard)) { e.preventDefault(); e.returnValue = ''; } });

function confirmDialog(msg, {okText='Potwierdź', danger=false, requireText=null, title='Potwierdzenie'} = {}){
  return new Promise(res => {
    const m = openModal({ title, guard:false,
      body: `<p style="margin:0 0 6px">${msg}</p>${requireText ? `<div class="field mt"><label>Aby potwierdzić, wpisz <b>${esc(requireText)}</b></label><input class="input" id="cfTxt" autocomplete="off"></div>` : ''}`,
      foot: `<button class="btn" data-no>Anuluj</button><button class="btn ${danger?'danger solid':'primary'}" data-yes ${requireText?'disabled':''}>${esc(okText)}</button>`,
      onMount(el){
        const yes = $('[data-yes]', el);
        if (requireText) $('#cfTxt', el).oninput = e => yes.disabled = e.target.value.trim().toUpperCase() !== requireText.toUpperCase();
        yes.onclick = () => { m.close(); res(true); };
        $('[data-no]', el).onclick = () => { m.close(); res(false); };
        el.querySelector('[data-close]').onclick = () => { m.close(); res(false); };
      }});
    m.tryClose = () => { m.close(); res(false); };
  });
}

/* ---------- Pola formularzy ---------- */
const fText = (name, label, val='', {req, ph='', hint='', full, mode='text', max, list}={}) =>
  `<div class="field ${full?'full':''}"><label for="f_${name}">${label}${req?' <span class="req">*</span>':''}</label><input class="input" id="f_${name}" name="${name}" value="${esc(val)}" placeholder="${esc(ph)}" ${mode!=='text'?`inputmode="${mode}"`:''} ${max?`maxlength="${max}"`:''} ${list?`list="${list}"`:''} autocomplete="off"><div class="ferr" data-err="${name}"></div>${hint?`<div class="hint">${hint}</div>`:''}</div>`;
const fDate = (name, label, iso='', {req, hint='', full}={}) =>
  `<div class="field ${full?'full':''}"><label for="f_${name}">${label}${req?' <span class="req">*</span>':''}</label><div class="date-field"><input class="input" id="f_${name}" name="${name}" data-date value="${iso?fmtDate(iso):''}" placeholder="DD.MM.RRRR" inputmode="numeric" maxlength="10" autocomplete="off"><button type="button" class="date-btn" data-datepick aria-label="Wybierz datę">${ic('calendar')}</button><input type="date" class="date-native" tabindex="-1" aria-hidden="true"></div><div class="ferr" data-err="${name}"></div>${hint?`<div class="hint">${hint}</div>`:''}</div>`;
const fSelect = (name, label, options, val='', {req, full, hint=''}={}) =>
  `<div class="field ${full?'full':''}"><label for="f_${name}">${label}${req?' <span class="req">*</span>':''}</label><select class="input" id="f_${name}" name="${name}">${options.map(o => `<option value="${esc(o.value)}" ${String(o.value)===String(val)?'selected':''}>${esc(o.label)}</option>`).join('')}</select><div class="ferr" data-err="${name}"></div>${hint?`<div class="hint">${hint}</div>`:''}</div>`;
const fArea = (name, label, val='', {ph='', full=true}={}) =>
  `<div class="field ${full?'full':''}"><label for="f_${name}">${label}</label><textarea class="input" id="f_${name}" name="${name}" placeholder="${esc(ph)}">${esc(val)}</textarea></div>`;
const vehicleOptions = (withAll, allLabel='Wszystkie pojazdy') => [...(withAll?[{value:'',label:allLabel}]:[]), ...state.vehicles.map(v => ({value:v.id, label:`${vName(v)} · ${v.plate||''}`}))];
const catOptions = (withAll) => [...(withAll?[{value:'',label:'Wszystkie kategorie'}]:[]), ...CATEGORIES.map(c => ({value:c.id, label:c.name}))];

function wireDates(root){
  $$('input[data-date]', root).forEach(inp => {
    inp.addEventListener('input', () => {
      let d = inp.value.replace(/\D/g,'').slice(0,8);
      if (d.length > 4) d = d.slice(0,2)+'.'+d.slice(2,4)+'.'+d.slice(4); else if (d.length > 2) d = d.slice(0,2)+'.'+d.slice(2);
      inp.value = d;
    });
    const wrap = inp.parentElement, nat = $('.date-native', wrap);
    $('[data-datepick]', wrap).onclick = () => {
      nat.value = parseDatePL(inp.value) || todayISO();
      try { nat.showPicker(); } catch { nat.focus(); nat.click(); }
    };
    nat.addEventListener('change', () => { if (nat.value) { inp.value = fmtDate(nat.value); inp.dispatchEvent(new Event('input', {bubbles:true})); } });
  });
}
function formData(form){ const o = {}; new FormData(form).forEach((v, k) => { if (typeof v === 'string') o[k] = v.trim(); }); return o; }
function showErrors(form, errs){
  $$('.ferr', form).forEach(e => e.textContent = ''); $$('.input.err', form).forEach(e => e.classList.remove('err'));
  Object.entries(errs).forEach(([k, msg]) => { const el = $(`[data-err="${k}"]`, form); if (el) el.textContent = msg; const inp = form.querySelector(`[name="${k}"]`); if (inp) inp.classList.add('err'); });
  const first = Object.keys(errs)[0]; if (first) { const inp = form.querySelector(`[name="${first}"]`); inp && inp.focus(); toast('Popraw zaznaczone pola formularza.', 'err'); }
  return !Object.keys(errs).length;
}

/* ---------- Pliki / zdjęcia ---------- */
const MAX_FILE = 15 * 1024 * 1024;
function readAsDataURL(file){ return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsDataURL(file); }); }
function loadImg(src){ return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
async function compressImage(file, max=1600, q=0.82){
  const src = await readAsDataURL(file); const img = await loadImg(src);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas'); c.width = Math.round(img.width*k); c.height = Math.round(img.height*k);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0,0,c.width,c.height); g.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
async function fileToAttachment(file, kind){
  if (file.size > MAX_FILE) throw new Error(`Plik „${file.name}” jest za duży (maks. 15 MB).`);
  const isImg = file.type.startsWith('image/');
  const data = isImg ? await compressImage(file) : await readAsDataURL(file);
  return { id: uid(), kind, name: file.name, type: isImg ? 'image/jpeg' : (file.type || 'application/octet-stream'), data, addedAt: new Date().toISOString() };
}
function dataURLtoBlob(u){ const [h, b] = u.split(','); const mime = /:(.*?);/.exec(h)[1]; const bin = atob(b); const arr = new Uint8Array(bin.length); for (let i=0;i<bin.length;i++) arr[i]=bin.charCodeAt(i); return new Blob([arr], {type:mime}); }
function openAttachment(a){
  if (a.type.startsWith('image/')) { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = `<img src="${a.data}" alt="">`; lb.onclick = () => lb.remove(); document.body.appendChild(lb); }
  else { const url = URL.createObjectURL(dataURLtoBlob(a.data)); const w = window.open(url, '_blank'); if (!w) downloadBlob(dataURLtoBlob(a.data), a.name); }
}
const attThumb = (a, removable) => a.type.startsWith('image/')
  ? `<div class="att" data-att="${a.id}"><img src="${a.data}" alt="">${removable?`<button type="button" class="x" data-rm="${a.id}" aria-label="Usuń">${ic('x')}</button>`:''}</div>`
  : `<div class="att file" data-att="${a.id}">${ic('file')}<span>${esc(a.name)}</span>${removable?`<button type="button" class="x" data-rm="${a.id}" aria-label="Usuń">${ic('x')}</button>`:''}</div>`;

/* ---------- Nawigacja ---------- */
const NAV = [
  {id:'pulpit', label:'Pulpit', short:'Pulpit', icon:'home'},
  {id:'pojazdy', label:'Pojazdy', short:'Auta', icon:'car'},
  {id:'historia', label:'Historia serwisowa', short:'Historia', icon:'history'},
  {id:'przypomnienia', label:'Przypomnienia', short:'Terminy', icon:'bell'},
  {id:'koszty', label:'Analiza kosztów', short:'Koszty', icon:'chart'},
  {id:'eksport', label:'Eksport i kopia', short:'Eksport', icon:'download'},
  {id:'ustawienia', label:'Ustawienia', short:'Ustaw.', icon:'settings', desktopOnly:true},
];
function renderNav(active){
  const {overdue, soon} = remindersCount();
  const badge = id => id === 'przypomnienia' && (overdue || soon) ? `<span class="badge ${overdue?'':'warn'}">${overdue || soon}</span>` : '';
  $('#nav').innerHTML = NAV.map(n => `<a href="#/${n.id}" class="${n.id===active?'active':''}">${ic(n.icon)}<span>${n.label}</span>${badge(n.id)}</a>`).join('');
  $('#bottomnav').innerHTML = NAV.filter(n => !n.desktopOnly).map(n => `<a href="#/${n.id}" class="${n.id===active?'active':''}">${ic(n.icon)}<span>${n.short}</span>${badge(n.id)}</a>`).join('');
}
let charts = [];
const destroyCharts = () => { charts.forEach(c => c.destroy()); charts = []; };
const ROUTES = {};
const TITLES = {pulpit:'Pulpit', pojazdy:'Moje pojazdy', pojazd:'Pojazd', historia:'Historia serwisowa', przypomnienia:'Przypomnienia i terminy', koszty:'Analiza kosztów', eksport:'Eksport danych i kopia zapasowa', ustawienia:'Ustawienia'};
function route(){
  const parts = location.hash.replace(/^#\/?/, '').split('/');
  let name = parts[0] || 'pulpit'; if (!ROUTES[name]) name = 'pulpit';
  destroyCharts();
  renderNav(name === 'pojazd' ? 'pojazdy' : name);
  $('#pageTitle').textContent = TITLES[name];
  const view = $('#view'); view.innerHTML = '';
  ROUTES[name](view, decodeURIComponent(parts[1] || ''));
  stats.view(name);
  window.scrollTo(0, 0);
}
const refresh = async () => { await loadAll(); const y = window.scrollY; route(); window.scrollTo(0, y); };
window.addEventListener('hashchange', route);

/* ---------- Kolory wykresów ---------- */
const cssVar = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
function chartDefaults(){
  if (!window.Chart) return;
  Chart.defaults.color = cssVar('--muted'); Chart.defaults.borderColor = cssVar('--border');
  Chart.defaults.font.family = cssVar('--font'); Chart.defaults.plugins.legend.labels.boxWidth = 12;
  Chart.defaults.maintainAspectRatio = false;
}
const moneyTooltip = { callbacks: { label: c => ` ${c.dataset.label ? c.dataset.label + ': ' : (c.label ? c.label + ': ' : '')}${fmtPLN(c.parsed.y ?? c.parsed)}` } };
const VEH_COLORS = ['#ff5a1f','#3b82f6','#22c55e','#a855f7','#eab308','#06b6d4','#ef4444','#64748b'];

/* =========================================================
   WIDOKI
   ========================================================= */
/* ---------- Pulpit ---------- */
ROUTES.pulpit = (view) => {
  const y = new Date().getFullYear();
  const yearEntries = state.entries.filter(e => e.date.startsWith(String(y)) && getV(e.vehicleId));
  const allEntries = state.entries.filter(e => getV(e.vehicleId));
  const {overdue, soon} = remindersCount();
  const rems = state.reminders.filter(r => getV(r.vehicleId)).map(r => ({r, i: reminderInfo(r)})).sort((a,b) => a.i.sortKey - b.i.sortKey).slice(0, 7);
  const recent = [...allEntries].sort(sortDesc).slice(0, 7);
  const lastBackup = state.meta.lastBackup;
  const backupOld = state.entries.length && (!lastBackup || daysBetween(lastBackup.slice(0,10), todayISO()) > 30);
  const years = [...new Set(allEntries.map(e => +e.date.slice(0,4)))].sort((a,b) => b-a); if (!years.includes(y)) years.unshift(y);

  view.innerHTML = `
    ${backupOld ? `<div class="notice" style="margin-bottom:16px">${ic('db')}<div class="grow"><b>Zrób kopię zapasową danych.</b> <span class="muted">${lastBackup ? `Ostatnia kopia: ${fmtDate(lastBackup.slice(0,10))}.` : 'Nie wykonano jeszcze żadnej kopii.'} Dane są przechowywane tylko w tej przeglądarce.</span></div><button class="btn sm primary" data-action="backup">${ic('download')}Utwórz kopię</button></div>` : ''}
    <div class="grid g4">
      <div class="tile"><div class="lbl">${ic('car')}Pojazdy</div><div class="val">${state.vehicles.length}</div><div class="sub">w garażu</div></div>
      <div class="tile accent"><div class="lbl">${ic('wallet')}Wydatki ${y}</div><div class="val">${fmtPLN(sum(yearEntries, entryTotal))}</div><div class="sub">${yearEntries.length} ${plural(yearEntries.length,'wpis','wpisy','wpisów')} w tym roku</div></div>
      <div class="tile"><div class="lbl">${ic('chart')}Wydatki łącznie</div><div class="val">${fmtPLN(sum(allEntries, entryTotal))}</div><div class="sub">${allEntries.length} ${plural(allEntries.length,'wpis','wpisy','wpisów')} w historii</div></div>
      <div class="tile"><div class="lbl">${ic('bell')}Terminy</div><div class="val" style="color:${overdue?'var(--bad)':soon?'var(--warn)':'var(--ok)'}">${overdue ? overdue + ' po terminie' : soon ? soon + ' wkrótce' : 'Wszystko OK'}</div><div class="sub">${overdue && soon ? soon + ' zbliża się' : state.reminders.length + ' aktywnych przypomnień'}</div></div>
    </div>
    <div class="card-head mt2"><h2>${ic('calendar')}Terminy formalne</h2><span class="spacer"></span><a class="btn sm ghost" href="#/przypomnienia">Wszystkie</a><button class="btn sm" data-action="add-doc">${ic('plus')}Dodaj termin</button></div>
    ${(() => { const ds = allDocs().slice(0, 6); return ds.length ? `<div class="dstrip">${ds.map(x => { const c = countdown(x.i.daysLeft); const t = docType(x.d); return `<div class="dmini ${x.i.status}" data-action="edit-doc" data-vehicle="${x.v.id}" data-id="${x.d.id}"><div class="dm-top"><span class="cat-ico" style="background:${t.color}">${t.abbr}</span><span class="dm-name"><b>${esc(x.d.name || t.name)}</b><small>${esc(vName(x.v))}${x.v.plate?' · '+esc(x.v.plate):''}</small></span></div><div class="dm-count"><span class="big">${c.big}</span> <span class="unit">${c.unit}</span></div><div class="small muted">${x.i.daysLeft < 0 ? 'wygasło ' : 'ważne do '}${fmtDate(x.d.validUntil)}</div></div>`; }).join('')}</div>` : `<div class="card empty" style="padding:22px">${ic('calendar')}<div>Dodaj datę przeglądu, OC lub legalizacji butli LPG – aplikacja będzie odliczać dni do terminu.</div><button class="btn primary mt" data-action="add-doc">${ic('plus')}Dodaj termin</button></div>`; })()}
    <div class="card-head mt2"><h2>${ic('car')}Twoje pojazdy</h2><span class="spacer"></span><button class="btn sm" data-action="add-vehicle">${ic('plus')}Dodaj pojazd</button></div>
    <div class="vgrid">${state.vehicles.map(vehicleCard).join('') || `<button class="add-card" data-action="add-vehicle">${ic('plus')}Dodaj pierwszy pojazd</button>`}</div>
    <div class="grid g2 mt2">
      <div class="card"><div class="card-head"><h2>${ic('bell')}Najbliższe wymiany</h2><span class="spacer"></span><a class="btn sm ghost" href="#/przypomnienia">Wszystkie</a></div>
        <div class="mini-list">${rems.map(({r, i}) => `<div class="row" data-action="edit-reminder" data-id="${r.id}"><div class="cat-ico" style="background:${catColor(r.category)}">${CAT[r.category]?.abbr||'IN'}</div><div class="grow"><b>${esc(r.name)}</b><small>${esc(vName(i.v))} · ${i.nextDate?fmtDate(i.nextDate):''}${i.nextDate&&i.nextKm!=null?' / ':''}${i.nextKm!=null?fmtKm(i.nextKm):''} · ${leftText(i)}${i.forecastDate && (!i.nextDate || i.forecastDate < i.nextDate)?` · prognoza ~${fmtDate(i.forecastDate)}`:''}</small></div>${statusHTML(i.status)}</div>`).join('') || `<div class="empty">Brak przypomnień</div>`}</div></div>
      <div class="card"><div class="card-head"><h2>${ic('wrench')}Ostatnie naprawy</h2><span class="spacer"></span><button class="btn sm" data-action="receipt">${ic('camera')}Z paragonu</button><a class="btn sm ghost" href="#/historia">Historia</a></div>
        <div class="mini-list">${recent.map(e => `<div class="row" data-action="view-entry" data-id="${e.id}"><div class="cat-ico" style="background:${catColor(e.category)}">${CAT[e.category]?.abbr||'IN'}</div><div class="grow"><b>${esc(e.name)}</b><small>${fmtDate(e.date)} · ${fmtKm(e.km)} · ${esc(vName(getV(e.vehicleId)))}</small></div><b class="nowrap">${fmtPLN(entryTotal(e))}</b></div>`).join('') || `<div class="empty">Brak wpisów</div>`}</div></div>
    </div>
    <div class="card mt2"><div class="card-head"><h2>${ic('chart')}Koszty serwisowania w roku</h2><span class="spacer"></span><select class="input" id="dashYear" style="width:auto;min-height:38px">${years.map(x => `<option ${x===y?'selected':''}>${x}</option>`).join('')}</select></div>
      <div class="chart-box sm"><canvas id="dashChart"></canvas></div><div id="dashYearSum" class="muted small mt"></div></div>`;
  const draw = () => {
    destroyCharts(); const yy = $('#dashYear').value;
    const ds = state.vehicles.map((v, k) => ({ label: vName(v), backgroundColor: VEH_COLORS[k % VEH_COLORS.length], borderRadius:6,
      data: MONTHS.map((_, m) => round2(sum(state.entries.filter(e => e.vehicleId===v.id && e.date.startsWith(`${yy}-${pad(m+1)}`)), entryTotal))) }));
    charts.push(new Chart($('#dashChart'), { type:'bar', data:{ labels: MONTHS, datasets: ds }, options:{ plugins:{ tooltip: moneyTooltip }, scales:{ x:{stacked:true, grid:{display:false}}, y:{stacked:true, ticks:{ callback: v => fmtNum(v) + ' zł' }}}}}));
    $('#dashYearSum').innerHTML = state.vehicles.map(v => `${esc(vName(v))}: <b>${fmtPLN(sum(state.entries.filter(e => e.vehicleId===v.id && e.date.startsWith(yy)), entryTotal))}</b>`).join(' &nbsp;·&nbsp; ');
  };
  $('#dashYear').onchange = draw; draw();
};
function vehicleCard(v){
  const es = state.entries.filter(e => e.vehicleId === v.id); const y = String(new Date().getFullYear());
  const rs = [...state.reminders.filter(r => r.vehicleId === v.id).map(reminderInfo), ...allDocs(v.id).map(x => x.i)];
  const worst = rs.some(i => i.status==='overdue') ? 'overdue' : rs.some(i => i.status==='soon') ? 'soon' : rs.length ? 'ok' : null;
  return `<div class="vcard" data-action="open-vehicle" data-id="${v.id}">
    <div class="vphoto">${v.photo ? `<img src="${v.photo}" alt="">` : `<div class="ph">${CAR_SVG}</div>`}${v.plate?`<div class="plate"><span>${esc(v.plate)}</span></div>`:''}</div>
    <div class="vbody"><div style="display:flex;gap:8px;align-items:center"><div class="name">${esc(vName(v))}</div><span class="spacer" style="flex:1"></span>${worst?statusHTML(worst):''}</div>
    <div class="vmeta"><span>${esc(v.year)}</span><span>${esc([v.engine, v.capacity?v.capacity+' cm³':'', v.power?v.power+' KM':''].filter(Boolean).join(' · '))}</span><span>${esc(v.fuel||'')}</span></div>
    <div class="vstats"><div><small>Przebieg</small><b>${fmtKm(v.km)}</b></div><div><small>Koszty łącznie</small><b>${fmtPLN(sum(es, entryTotal))}</b></div><div><small>W tym roku</small><b>${fmtPLN(sum(es.filter(e => e.date.startsWith(y)), entryTotal))}</b></div><div><small>Wpisy</small><b>${es.length}</b></div></div></div></div>`;
}

/* ---------- Pojazdy ---------- */
ROUTES.pojazdy = (view) => {
  view.innerHTML = `<div class="card-head"><p class="muted" style="margin:0">Każdy pojazd ma osobną historię serwisową, przypomnienia i statystyki.</p><span class="spacer"></span><button class="btn" data-action="add-vehicle-ocr">${ic('camera')}Ze zdjęcia dowodu</button><button class="btn primary" data-action="add-vehicle">${ic('plus')}Dodaj pojazd</button></div>
  <div class="vgrid">${state.vehicles.map(vehicleCard).join('')}<button class="add-card" data-action="add-vehicle"><div style="display:grid;place-items:center;gap:8px">${ic('plus')}Dodaj pojazd</div></button></div>`;
};
ROUTES.pojazd = (view, id) => {
  const v = getV(id); if (!v) { location.hash = '#/pojazdy'; return; }
  $('#pageTitle').textContent = vName(v);
  const es = state.entries.filter(e => e.vehicleId === id);
  const parts = sum(es, partsCost), labor = sum(es, e => e.labor);
  const rems = state.reminders.filter(r => r.vehicleId === id).map(r => ({r, i:reminderInfo(r)})).sort((a,b) => a.i.sortKey - b.i.sortKey);
  const kms = es.map(e => +e.km).concat(+v.km).filter(n => !isNaN(n)); const kmRange = Math.max(...kms) - Math.min(...kms);
  view.innerHTML = `
  <div class="vhero">
    <div class="vphoto">${v.photo ? `<img src="${v.photo}" alt="">` : `<div class="ph">${CAR_SVG}</div>`}${v.plate?`<div class="plate"><span>${esc(v.plate)}</span></div>`:''}</div>
    <div>
      <div class="btn-row" style="margin-bottom:14px"><button class="btn primary" data-action="add-entry" data-vehicle="${v.id}">${ic('plus')}Nowy wpis</button><button class="btn" data-action="receipt" data-vehicle="${v.id}">${ic('camera')}Z paragonu</button><button class="btn" data-action="km-vehicle" data-id="${v.id}">${ic('gauge')}Aktualizuj przebieg</button><button class="btn" data-action="edit-vehicle" data-id="${v.id}">${ic('edit')}Edytuj</button><button class="btn" data-action="export-pdf" data-id="${v.id}">${ic('pdf')}PDF</button><button class="btn danger" data-action="del-vehicle" data-id="${v.id}">${ic('trash')}Usuń</button></div>
      <div class="spec">
        <div><small>Marka i model</small><b>${esc(vName(v))}</b></div><div><small>Rok produkcji</small><b>${esc(v.year)}</b></div>
        <div><small>Silnik</small><b>${esc(v.engine||'—')}</b></div><div><small>Pojemność / moc</small><b>${v.capacity?esc(v.capacity)+' cm³':'—'} / ${v.power?esc(v.power)+' KM':'—'}</b></div>
        <div><small>Paliwo</small><b>${esc(v.fuel||'—')}</b></div><div><small>Nr rejestracyjny</small><b>${esc(v.plate||'—')}</b></div>
        <div><small>VIN</small><b class="mono">${esc(v.vin||'—')}</b></div><div><small>Aktualny przebieg</small><b>${fmtKm(v.km)}</b></div>
        <div><small>Data zakupu</small><b>${fmtDate(v.purchaseDate)}</b></div><div><small>Przebieg przy zakupie</small><b>${v.purchaseKm!=null?fmtKm(v.purchaseKm):'—'}</b></div>
        <div><small>Średni przebieg</small><b>${(() => { const r = kmRate(v.id); return r ? `${fmtNum(r.perMonth)} km/mies. · ${fmtNum(r.perYear)} km/rok` : '— (za mało danych)'; })()}</b></div><div><small>Przebieg aktualny na dzień</small><b>${fmtDate(kmDateOf(v))}</b></div>
      </div>
      ${v.notes ? `<p class="muted small" style="white-space:pre-wrap;margin:12px 0 0">${esc(v.notes)}</p>` : ''}
    </div>
  </div>
  <div class="grid g4 mt2">
    <div class="tile accent"><div class="lbl">Całkowity koszt</div><div class="val">${fmtPLN(parts+labor)}</div><div class="sub">${es.length} ${plural(es.length,'wpis','wpisy','wpisów')}</div></div>
    <div class="tile"><div class="lbl">Części</div><div class="val">${fmtPLN(parts)}</div></div>
    <div class="tile"><div class="lbl">Robocizna</div><div class="val">${fmtPLN(labor)}</div></div>
    <div class="tile"><div class="lbl">Koszt na 1000 km</div><div class="val">${kmRange>0?fmtPLN((parts+labor)/kmRange*1000):'—'}</div><div class="sub">w zakresie przebiegów historii</div></div>
  </div>
  <div class="card-head mt2"><h2>${ic('calendar')}Terminy formalne</h2><span class="spacer"></span><button class="btn sm" data-action="add-doc" data-vehicle="${v.id}">${ic('plus')}Dodaj termin</button></div>
  <div class="rgrid">${allDocs(v.id).map(x => docCard(x, false)).join('') || `<div class="card empty">Brak terminów. Dodaj przegląd techniczny, OC${/LPG/.test(v.fuel||'') ? ' i legalizację butli LPG' : ''}.</div>`}</div>
  <div class="card-head mt2"><h2>${ic('bell')}Przypomnienia</h2><span class="spacer"></span><button class="btn sm" data-action="add-reminder" data-vehicle="${v.id}">${ic('plus')}Dodaj przypomnienie</button></div>
  <div class="rgrid">${rems.map(x => reminderCard(x.r, x.i)).join('') || `<div class="card empty">Brak przypomnień dla tego pojazdu.</div>`}</div>
  <div class="card-head mt2"><h2>${ic('history')}Pełna historia serwisowa</h2></div>
  <div id="histMount"></div>`;
  historyComponent($('#histMount'), id);
};

/* ---------- Historia ---------- */
const hist = { vehicle:'', q:'', cat:'', from:'', to:'', kmFrom:'', kmTo:'', place:'', sort:'date_desc' };
ROUTES.historia = (view) => historyComponent(view, null);
const adv = h => h.replace('<div class="field', '<div class="field adv');
function historyComponent(root, fixedVehicle){
  const f = fixedVehicle ? { ...hist, vehicle: fixedVehicle, q:'', cat:'', from:'', to:'', kmFrom:'', kmTo:'', place:'' } : hist;
  root.innerHTML = `
    <div class="card"><div class="filters" id="hf">
      ${fixedVehicle ? '' : fSelect('vehicle','Pojazd', vehicleOptions(true), f.vehicle)}
      <div class="field" style="grid-column:span 2"><label for="f_q">Szukaj części / usługi</label><div style="position:relative"><input class="input" id="f_q" name="q" value="${esc(f.q)}" placeholder="np. filtr, Castrol, 15400-PLM…" style="padding-left:40px" autocomplete="off"><span style="position:absolute;left:12px;top:13px;color:var(--faint)">${ic('search')}</span></div></div>
      <div class="field adv-toggle"><button type="button" class="btn" id="hfMore">${ic('search')}Więcej filtrów<span id="hfCnt"></span></button></div>
      ${adv(fSelect('cat','Kategoria', catOptions(true), f.cat))}
      ${adv(fDate('from','Data od', f.from))}${adv(fDate('to','Data do', f.to))}
      ${adv(fText('kmFrom','Przebieg od [km]', f.kmFrom, {mode:'numeric'}))}${adv(fText('kmTo','Przebieg do [km]', f.kmTo, {mode:'numeric'}))}
      ${adv(fSelect('place','Miejsce', [{value:'',label:'Wszystkie'},{value:'garaz',label:'Własny garaż'},{value:'warsztat',label:'Warsztat'}], f.place))}
      ${adv(fSelect('sort','Sortowanie', [{value:'date_desc',label:'Najnowsze najpierw'},{value:'date_asc',label:'Najstarsze najpierw'},{value:'km_desc',label:'Przebieg malejąco'},{value:'cost_desc',label:'Najdroższe najpierw'}], f.sort))}
      <div class="field adv"><button class="btn" id="hfReset">${ic('x')}Wyczyść filtry</button></div>
    </div></div>
    <div class="card-head mt"><div id="hSummary" class="muted"></div><span class="spacer"></span><button class="btn sm" data-action="receipt" data-vehicle="${fixedVehicle||''}">${ic('camera')}Z paragonu</button>${fixedVehicle?`<button class="btn sm" data-action="add-entry" data-vehicle="${fixedVehicle}">${ic('plus')}Nowy wpis</button>`:`<button class="btn sm primary" data-action="add-entry">${ic('plus')}Nowy wpis</button>`}</div>
    <div class="elist" id="hList"></div>`;
  wireDates(root);
  const read = () => {
    Object.assign(f, wrapForm($('#hf', root))._o); if (fixedVehicle) f.vehicle = fixedVehicle;
    draw();
  };
  const draw = () => {
    const from = parseDatePL(f.from), to = parseDatePL(f.to), kf = parseNum(f.kmFrom), kt = parseNum(f.kmTo); const q = (f.q||'').toLowerCase();
    let list = state.entries.filter(e => getV(e.vehicleId) && (!f.vehicle || e.vehicleId === f.vehicle) && (!f.cat || e.category === f.cat) && (!f.place || e.place === f.place)
      && (!from || e.date >= from) && (!to || e.date <= to) && (kf==null || isNaN(kf) || e.km >= kf) && (kt==null || isNaN(kt) || e.km <= kt)
      && (!q || [e.name, e.manufacturer, e.partNo, e.description, e.workshop, catName(e.category)].join(' ').toLowerCase().includes(q)));
    const sorters = { date_desc: sortDesc, date_asc: sortAsc, km_desc: (a,b) => b.km - a.km, cost_desc: (a,b) => entryTotal(b) - entryTotal(a) };
    list.sort(sorters[f.sort] || sortDesc);
    $('#hSummary', root).innerHTML = `Znaleziono <b>${list.length}</b> ${plural(list.length,'wpis','wpisy','wpisów')} · razem <b>${fmtPLN(sum(list, entryTotal))}</b> (części ${fmtPLN(sum(list, partsCost))}, robocizna ${fmtPLN(sum(list, e => e.labor))})`;
    const nAdv = ['cat','from','to','kmFrom','kmTo','place'].filter(k => f[k]).length; $('#hfCnt', root).innerHTML = nAdv ? ` <span class="badge warn">${nAdv}</span>` : '';
    $('#hList', root).innerHTML = list.map(e => entryRow(e, !fixedVehicle)).join('') || `<div class="card empty">${ic('search')}<div>Brak wpisów spełniających kryteria.</div></div>`;
  };
  let t; $('#hf', root).addEventListener('input', () => { clearTimeout(t); t = setTimeout(read, 120); });
  $('#hf', root).addEventListener('change', read);
  $('#hfMore', root).onclick = () => $('#hf', root).classList.toggle('show-adv');
  if (['cat','from','to','kmFrom','kmTo','place'].some(k => f[k])) $('#hf', root).classList.add('show-adv');
  $('#hfReset', root).onclick = () => { Object.assign(f, {q:'', cat:'', from:'', to:'', kmFrom:'', kmTo:'', place:'', sort:'date_desc', vehicle: fixedVehicle || ''}); historyComponent(root, fixedVehicle); };
  draw();
}
function wrapForm(div){ const o = {}; $$('input[name],select[name]', div).forEach(i => o[i.name] = i.value.trim()); return { _o:o }; }
function entryRow(e, showVehicle){
  const v = getV(e.vehicleId); const atts = (e.attachments||[]).length;
  return `<div class="erow" style="--cat:${catColor(e.category)}" data-action="view-entry" data-id="${e.id}">
    <div class="d"><b>${fmtDate(e.date)}</b><small>${esc(placeName(e))}</small></div>
    <div class="k"><b>${fmtKm(e.km)}</b>${showVehicle?`<small style="display:block">${esc(vName(v))}</small>`:''}</div>
    <div class="t"><b>${esc(e.name)}</b><div class="sub"><span class="chip"><span class="dot" style="background:${catColor(e.category)}"></span>${esc(catName(e.category))}</span>${e.manufacturer?`<span>${esc(e.manufacturer)}</span>`:''}${e.partNo?`<span class="mono">${esc(e.partNo)}</span>`:''}${atts?`<span title="Załączniki">${ic('paperclip')}${atts}</span>`:''}</div></div>
    <div class="c">${fmtPLN(entryTotal(e))}<small>${+e.labor?`w tym robocizna ${fmtPLN(e.labor)}`:'części'}</small></div>
    <div class="acts"><button class="btn icon sm ghost" data-action="edit-entry" data-id="${e.id}" title="Edytuj" aria-label="Edytuj">${ic('edit')}</button><button class="btn icon sm ghost" data-action="del-entry" data-id="${e.id}" title="Usuń" aria-label="Usuń" style="color:var(--bad)">${ic('trash')}</button></div>
  </div>`;
}

/* ---------- Przypomnienia ---------- */
let remVehicle = '';
ROUTES.przypomnienia = (view) => {
  const list = state.reminders.filter(r => getV(r.vehicleId) && (!remVehicle || r.vehicleId === remVehicle)).map(r => ({r, i:reminderInfo(r)})).sort((a,b) => a.i.sortKey - b.i.sortKey);
  const dl = allDocs(remVehicle || null); const c = s => list.filter(x => x.i.status === s).length + dl.filter(x => x.i.status === s).length;
  view.innerHTML = `
    <div class="card-head"><select class="input" id="remV" style="width:auto;min-width:220px">${vehicleOptions(true).map(o => `<option value="${o.value}" ${o.value===remVehicle?'selected':''}>${esc(o.label)}</option>`).join('')}</select>
      <span class="status overdue">${c('overdue')} po terminie</span><span class="status soon">${c('soon')} wkrótce</span><span class="status ok">${c('ok')} OK</span>
      <span class="spacer"></span><button class="btn primary" data-action="add-reminder" data-vehicle="${remVehicle}">${ic('plus')}Dodaj przypomnienie</button></div>
    <p class="muted small" style="margin:0 0 14px">Ostatnia wymiana jest ustalana automatycznie na podstawie historii (wpis z tą samą kategorią). Interwały, terminy i progi ostrzeżeń możesz dowolnie edytować dla każdego pojazdu.</p>
    <div class="card-head"><h2>${ic('calendar')}Terminy formalne</h2><span class="spacer"></span><button class="btn sm" data-action="add-doc" data-vehicle="${remVehicle}">${ic('plus')}Dodaj termin</button></div>
    <div class="rgrid">${allDocs(remVehicle || null).map(x => docCard(x, true)).join('') || `<div class="card empty">${ic('calendar')}<div>Brak terminów formalnych (przegląd, OC, legalizacja LPG).</div></div>`}</div>
    <div class="card-head mt2"><h2>${ic('wrench')}Wymiany eksploatacyjne</h2></div>
    <div class="rgrid">${list.map(x => reminderCard(x.r, x.i, true)).join('') || `<div class="card empty">${ic('bell')}<div>Brak przypomnień. Dodaj pierwsze, aby kontrolować terminy wymian.</div></div>`}</div>`;
  $('#remV').onchange = e => { remVehicle = e.target.value; route(); };
};
function reminderCard(r, i, showVehicle){
  const bar = (lbl, p, txt) => p == null ? '' : `<div class="rbar"><small><span>${lbl}</span><span>${txt}</span></small><div class="bar"><i style="width:${Math.round(p*100)}%"></i></div></div>`;
  return `<div class="rcard ${i.status}">
    <div class="top"><div class="cat-ico" style="background:${catColor(r.category)}">${CAT[r.category]?.abbr||'IN'}</div><div><b>${esc(r.name)}</b><small>${showVehicle?esc(vName(i.v))+' · ':''}${[r.intervalKm?'co '+fmtKm(r.intervalKm):'', r.intervalMonths?'co '+r.intervalMonths+' mies.':''].filter(Boolean).join(' lub ') || 'termin ręczny'}</small></div>${statusHTML(i.status)}</div>
    <div class="small muted">Ostatnio: <b style="color:var(--text)">${i.baseDate?fmtDate(i.baseDate):'—'}${i.baseKm!=null?' · '+fmtKm(i.baseKm):''}</b>${i.source?` <span class="faint">(${i.source})</span>`:''}<br>Następna: <b style="color:var(--text)">${i.nextDate?fmtDate(i.nextDate):'—'}${i.nextKm!=null?' · '+fmtKm(i.nextKm):''}</b> · ${leftText(i)}${i.forecastDate && (!i.nextDate || i.forecastDate < i.nextDate)?`<br>${ic('gauge','sm-ic')} Prognoza wg przebiegu: <b style="color:var(--text)">ok. ${fmtDate(i.forecastDate)}</b> <span class="faint">(śr. ${fmtNum(i.rate.perMonth)} km/mies.)</span>`:''}</div>
    <div class="rbars">${bar('Przebieg', i.pKm, i.nextKm!=null?`${fmtKm(i.v?.km)} / ${fmtKm(i.nextKm)}`:'')}${bar('Czas', i.pT, i.nextDate?`do ${fmtDate(i.nextDate)}`:'')}</div>
    ${i.status==='none'?`<div class="small faint">Brak danych o ostatniej wymianie – dodaj wpis z kategorią „${esc(catName(r.category))}” lub ustaw datę ostatniej wymiany w edycji.</div>`:''}
    ${r.notes?`<div class="small faint">${esc(r.notes)}</div>`:''}
    <div class="acts"><button class="btn sm" data-action="add-entry" data-vehicle="${r.vehicleId}" data-cat="${r.category}" data-name="${esc(r.name)}">${ic('plus')}Dodaj wpis</button><button class="btn sm" data-action="done-reminder" data-id="${r.id}">${ic('check')}Wykonano</button><button class="btn sm icon" data-action="edit-reminder" data-id="${r.id}" aria-label="Edytuj">${ic('edit')}</button><button class="btn sm icon danger" data-action="del-reminder" data-id="${r.id}" aria-label="Usuń">${ic('trash')}</button></div>
  </div>`;
}

/* ---------- Koszty ---------- */
const costF = { vehicle:'', year:'' };
ROUTES.koszty = (view) => {
  const base = state.entries.filter(e => getV(e.vehicleId) && (!costF.vehicle || e.vehicleId === costF.vehicle));
  const years = [...new Set(state.entries.map(e => e.date.slice(0,4)))].sort().reverse();
  const list = base.filter(e => !costF.year || e.date.startsWith(costF.year));
  const parts = sum(list, partsCost), labor = sum(list, e => e.labor), total = parts + labor;
  const byCat = CATEGORIES.map(c => ({c, items: list.filter(e => e.category === c.id)})).map(x => ({...x, parts: sum(x.items, partsCost), labor: sum(x.items, e => e.labor)})).map(x => ({...x, total: x.parts + x.labor})).filter(x => x.items.length).sort((a,b) => b.total - a.total);
  view.innerHTML = `
    <div class="card"><div class="filters">
      ${fSelect('cv','Pojazd', vehicleOptions(true), costF.vehicle)}
      ${fSelect('cy','Okres', [{value:'',label:'Cały okres'}, ...years.map(y => ({value:y, label:'Rok '+y}))], costF.year)}
    </div></div>
    <div class="grid g4 mt">
      <div class="tile accent"><div class="lbl">Całkowity koszt utrzymania</div><div class="val">${fmtPLN(total)}</div><div class="sub">${list.length} ${plural(list.length,'wpis','wpisy','wpisów')}</div></div>
      <div class="tile"><div class="lbl">Części</div><div class="val">${fmtPLN(parts)}</div><div class="sub">${total?Math.round(parts/total*100):0}% kosztów</div></div>
      <div class="tile"><div class="lbl">Robocizna</div><div class="val">${fmtPLN(labor)}</div><div class="sub">${total?Math.round(labor/total*100):0}% kosztów</div></div>
      <div class="tile"><div class="lbl">Średnio na wpis</div><div class="val">${fmtPLN(list.length?total/list.length:0)}</div><div class="sub">najdroższa kategoria: ${byCat[0]?esc(byCat[0].c.name):'—'}</div></div>
    </div>
    <div class="grid g2 mt">
      <div class="card"><h2>${ic('chart')}${costF.year?'Koszty według miesięcy '+costF.year:'Koszty według lat'}</h2><div class="chart-box"><canvas id="chTime"></canvas></div></div>
      <div class="card"><h2>${ic('chart')}Koszty według kategorii</h2><div class="chart-box"><canvas id="chCat"></canvas></div></div>
      <div class="card"><h2>${ic('wallet')}Części a robocizna</h2><div class="chart-box"><canvas id="chPL"></canvas></div></div>
      <div class="card"><h2>${ic('car')}Porównanie pojazdów${costF.year?' ('+costF.year+')':''}</h2><div class="chart-box"><canvas id="chVeh"></canvas></div></div>
    </div>
    ${!costF.year ? `<div class="card mt"><h2>${ic('calendar')}Koszty według miesięcy (wszystkie lata)</h2><div class="chart-box"><canvas id="chMonths"></canvas></div></div>` : ''}
    <div class="card mt"><h2>${ic('table')}Zestawienie według kategorii</h2><div style="overflow:auto"><table class="tbl"><thead><tr><th>Kategoria</th><th class="num">Wpisy</th><th class="num">Części</th><th class="num">Robocizna</th><th class="num">Razem</th><th class="num">Udział</th></tr></thead>
      <tbody>${byCat.map(x => `<tr><td><span class="chip"><span class="dot" style="background:${x.c.color}"></span>${esc(x.c.name)}</span></td><td class="num">${x.items.length}</td><td class="num">${fmtPLN(x.parts)}</td><td class="num">${fmtPLN(x.labor)}</td><td class="num"><b>${fmtPLN(x.total)}</b></td><td class="num">${total?(x.total/total*100).toFixed(1).replace('.',','):0}%</td></tr>`).join('') || `<tr><td colspan="6" class="muted">Brak danych</td></tr>`}</tbody>
      <tfoot><tr><td>Razem</td><td class="num">${list.length}</td><td class="num">${fmtPLN(parts)}</td><td class="num">${fmtPLN(labor)}</td><td class="num">${fmtPLN(total)}</td><td class="num">100%</td></tr></tfoot></table></div></div>`;
  $('#f_cv').onchange = e => { costF.vehicle = e.target.value; route(); };
  $('#f_cy').onchange = e => { costF.year = e.target.value; route(); };
  const yTicks = { ticks: { callback: v => fmtNum(v) + ' zł' } };
  // czas
  let labels, pData, lData;
  if (costF.year) { labels = MONTHS; const m = k => list.filter(e => +e.date.slice(5,7) === k+1); pData = labels.map((_,k) => round2(sum(m(k), partsCost))); lData = labels.map((_,k) => round2(sum(m(k), e => e.labor))); }
  else { labels = [...years].reverse(); pData = labels.map(y => round2(sum(list.filter(e => e.date.startsWith(y)), partsCost))); lData = labels.map(y => round2(sum(list.filter(e => e.date.startsWith(y)), e => e.labor))); }
  charts.push(new Chart($('#chTime'), { type:'bar', data:{ labels, datasets:[{label:'Części', data:pData, backgroundColor:'#ff5a1f', borderRadius:6},{label:'Robocizna', data:lData, backgroundColor:'#3b82f6', borderRadius:6}] }, options:{ plugins:{tooltip:moneyTooltip}, scales:{ x:{stacked:true, grid:{display:false}}, y:{stacked:true, ...yTicks} } } }));
  const top = byCat.slice(0, 7), rest = byCat.slice(7); const dl = [...top.map(x => ({n:x.c.name, t:x.total, col:x.c.color})), ...(rest.length ? [{n:`Pozostałe (${rest.length})`, t:sum(rest, x => x.total), col:'#475569'}] : [])];
  charts.push(new Chart($('#chCat'), { type:'doughnut', data:{ labels: dl.map(x => x.n), datasets:[{ data: dl.map(x => round2(x.t)), backgroundColor: dl.map(x => x.col), borderColor: cssVar('--surface'), borderWidth:2 }] }, options:{ cutout:'58%', plugins:{ legend:{position: window.innerWidth < 600 ? 'bottom' : 'right'}, tooltip:{ callbacks:{ label: c => ` ${c.label}: ${fmtPLN(c.parsed)}` } } } } }));
  charts.push(new Chart($('#chPL'), { type:'doughnut', data:{ labels:['Części','Robocizna'], datasets:[{ data:[round2(parts), round2(labor)], backgroundColor:['#ff5a1f','#3b82f6'], borderColor: cssVar('--surface'), borderWidth:2 }] }, options:{ cutout:'62%', plugins:{ tooltip:{ callbacks:{ label: c => ` ${c.label}: ${fmtPLN(c.parsed)}` } } } } }));
  const vlist = state.vehicles; const ve = v => state.entries.filter(e => e.vehicleId === v.id && (!costF.year || e.date.startsWith(costF.year)));
  charts.push(new Chart($('#chVeh'), { type:'bar', data:{ labels: vlist.map(vName), datasets:[{label:'Części', data: vlist.map(v => round2(sum(ve(v), partsCost))), backgroundColor:'#ff5a1f', borderRadius:6},{label:'Robocizna', data: vlist.map(v => round2(sum(ve(v), e => e.labor))), backgroundColor:'#3b82f6', borderRadius:6}] }, options:{ indexAxis:'y', plugins:{tooltip:{ callbacks:{ label: c => ` ${c.dataset.label}: ${fmtPLN(c.parsed.x)}` } }}, scales:{ x:{stacked:true, ticks:{ callback: v => fmtNum(v) + ' zł' }}, y:{stacked:true, grid:{display:false}} } } }));
  if (!costF.year && $('#chMonths')) {
    const allM = [...new Set(list.map(e => e.date.slice(0,7)))].sort();
    if (allM.length) { const ms = []; let [y, m] = allM[0].split('-').map(Number); const [ly, lm] = allM[allM.length-1].split('-').map(Number); while (y < ly || (y === ly && m <= lm)) { ms.push(`${y}-${pad(m)}`); m++; if (m > 12) { m = 1; y++; } }
      charts.push(new Chart($('#chMonths'), { type:'line', data:{ labels: ms.map(x => `${MONTHS[+x.slice(5)-1]} ${x.slice(2,4)}`), datasets:[{ label:'Koszt w miesiącu', data: ms.map(x => round2(sum(list.filter(e => e.date.startsWith(x)), entryTotal))), borderColor:'#ff5a1f', backgroundColor:'rgba(255,90,31,.15)', fill:true, tension:.3, pointRadius:3 }] }, options:{ plugins:{ legend:{display:false}, tooltip:moneyTooltip }, scales:{ y: yTicks, x:{ grid:{display:false} } } } })); }
  }
};

/* ---------- Eksport ---------- */
const expF = { vehicle:'', from:'', to:'' };
ROUTES.eksport = (view) => {
  if (!expF.vehicle && state.vehicles[0]) expF.vehicle = state.vehicles[0].id;
  const lb = state.meta.lastBackup;
  view.innerHTML = `
    <div class="card"><h2>${ic('car')}Zakres eksportu książki serwisowej (PDF / PNG)</h2>
      <div class="filters" id="ef">
        ${fSelect('vehicle','Pojazd', vehicleOptions(false), expF.vehicle)}
        ${fDate('from','Od daty', expF.from)}${fDate('to','Do daty', expF.to)}
        <div class="field"><span class="lbl">Szybki wybór</span><div class="btn-row"><button class="btn sm" data-q="all">Całość</button><button class="btn sm" data-q="year">Ten rok</button><button class="btn sm" data-q="12m">12 mies.</button></div></div>
      </div><div class="hint mt">Puste daty = cała historia pojazdu.</div></div>
    <div class="grid g3 mt">
      <div class="card exp-card"><div class="ico" style="background:#dc2626">${ic('pdf')}</div><h2 style="margin:0">Książka serwisowa PDF</h2><p>Profesjonalny dokument A4: dane pojazdu, chronologiczna lista napraw z datami i przebiegami, wykaz części, koszty, podsumowanie wydatków oraz miejsce na zdjęcia i uwagi.</p><button class="btn primary" id="bPdf">${ic('download')}Pobierz PDF</button></div>
      <div class="card exp-card"><div class="ico" style="background:#7c3aed">${ic('image')}</div><h2 style="margin:0">Grafika PNG</h2><p>Estetyczna grafika z historią serwisową wybranego okresu: czytelna tabela, kafelki z kosztami i podział na kategorie. Idealna do wysłania lub ogłoszenia sprzedaży.</p><button class="btn primary" id="bPng">${ic('download')}Pobierz PNG</button></div>
      <div class="card exp-card"><div class="ico" style="background:#16a34a">${ic('table')}</div><h2 style="margin:0">Excel XLSX / CSV</h2><p>Cała historia w XLSX: arkusz podsumowania kosztów, osobny arkusz dla każdego pojazdu (z formułami), zestawienia według kategorii i lat, przypomnienia. CSV – wybrany pojazd lub wszystko.</p><div class="btn-row" style="margin-top:auto"><button class="btn primary" id="bXlsx">${ic('download')}XLSX</button><button class="btn" id="bCsv">${ic('download')}CSV</button></div></div>
    </div>
    <div class="card mt2"><h2>${ic('upload')}Import historii z Excela / CSV</h2>
      <p class="muted" style="margin-top:0">Wczytaj stare zapiski z arkusza (.xlsx, .xls, .csv). Aplikacja sama rozpozna kolumny (data, przebieg, część, koszty…), a Ty sprawdzisz podgląd przed zapisaniem. Działa też z plikami wyeksportowanymi z MÓJ GARAŻ.</p>
      <div class="btn-row"><label class="btn primary">${ic('upload')}Wybierz plik do importu…<input type="file" id="importFile" accept=".xlsx,.xls,.csv,.txt,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" hidden></label><button class="btn" id="bTpl">${ic('table')}Pobierz szablon XLSX</button></div></div>
    <div class="card mt2"><h2>${ic('db')}Kopia zapasowa całej bazy</h2>
      <p class="muted" style="margin-top:0">Plik .json zawiera wszystkie pojazdy, wpisy, przypomnienia, zdjęcia i faktury. Przechowuj go na dysku, w chmurze lub na pendrivie. ${lb ? `Ostatnia kopia: <b>${fmtDate(lb.slice(0,10))} ${lb.slice(11,16)}</b>.` : '<b>Nie wykonano jeszcze kopii.</b>'}</p>
      <div class="btn-row"><button class="btn primary" data-action="backup">${ic('download')}Utwórz kopię zapasową</button><label class="btn">${ic('upload')}Przywróć z kopii…<input type="file" id="restoreFile" accept=".json,application/json" hidden></label></div>
      <div class="hint mt">Przed przywróceniem aplikacja automatycznie pobierze kopię bieżących danych, więc niczego nie stracisz.</div></div>`;
  wireDates(view);
  const readF = () => { const o = wrapForm($('#ef'))._o; expF.vehicle = o.vehicle; expF.from = o.from; expF.to = o.to; };
  $('#ef').addEventListener('input', readF); $('#ef').addEventListener('change', readF);
  $$('[data-q]', view).forEach(b => b.onclick = () => { const q = b.dataset.q; const t = todayISO();
    expF.from = q === 'all' ? '' : q === 'year' ? fmtDate(`${t.slice(0,4)}-01-01`) : fmtDate(addMonths(t, -12)); expF.to = q === 'all' ? '' : fmtDate(t); route(); });
  const range = () => { readF(); const from = expF.from ? parseDatePL(expF.from) : null, to = expF.to ? parseDatePL(expF.to) : null;
    if ((expF.from && !from) || (expF.to && !to)) { toast('Nieprawidłowa data – użyj formatu DD.MM.RRRR.', 'err'); return null; }
    if (from && to && from > to) { toast('Data „od” jest późniejsza niż „do”.', 'err'); return null; }
    if (!expF.vehicle) { toast('Najpierw dodaj pojazd.', 'err'); return null; } return {from, to}; };
  $('#bPdf').onclick = () => { const r = range(); if (r) runBusy($('#bPdf'), () => exportPDF(expF.vehicle, r.from, r.to)); };
  $('#bPng').onclick = () => { const r = range(); if (r) runBusy($('#bPng'), () => exportPNG(expF.vehicle, r.from, r.to)); };
  $('#bXlsx').onclick = () => runBusy($('#bXlsx'), exportXLSX);
  $('#bCsv').onclick = () => exportCSVDialog();
  $('#importFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) importDialog(f); };
  $('#bTpl').onclick = () => downloadImportTemplate();
  $('#restoreFile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) restoreBackup(f); };
};
async function runBusy(btn, fn){
  const html = btn.innerHTML; btn.disabled = true; btn.innerHTML = 'Generowanie…';
  try { await fn(); } catch (err) { console.error(err); toast('Błąd eksportu: ' + err.message, 'err'); }
  finally { btn.disabled = false; btn.innerHTML = html; }
}

/* ---------- Ustawienia ---------- */
ROUTES.ustawienia = async (view) => {
  const theme = document.documentElement.dataset.theme;
  const hasSample = state.vehicles.some(v => v.sample);
  view.innerHTML = `
    <div class="grid g2">
      <div class="card"><h2>${ic('sun')}Wygląd</h2><div class="seg"><label><input type="radio" name="th" value="dark" ${theme==='dark'?'checked':''}>${ic('moon')}Ciemny</label><label><input type="radio" name="th" value="light" ${theme==='light'?'checked':''}>${ic('sun')}Jasny</label></div></div>
      <div class="card"><h2>${ic('db')}Pamięć danych</h2><div id="stInfo" class="muted small">Sprawdzanie…</div></div>
      <div class="card"><h2>${ic('chart')}Statystyki odwiedzin strony</h2>${stats.code() ? `<p class="small muted" style="margin-top:0">Włączone (GoatCounter: <b>${esc(stats.code())}</b>). Liczone są tylko wejścia i otwierane ekrany – bez ciasteczek i bez danych o pojazdach.</p><div class="btn-row"><a class="btn" href="https://${esc(stats.code())}.goatcounter.com" target="_blank" rel="noopener">${ic('chart')}Otwórz statystyki</a></div><label class="check mt"><input type="checkbox" id="noStats" ${stats.optedOut() ? 'checked' : ''}>Nie licz moich wejść na tym urządzeniu</label>` : `<p class="small muted" style="margin:0">Wyłączone. Aby włączyć, wpisz swój kod GoatCounter w pliku <b>js/config.js</b> w repozytorium na GitHubie (instrukcja jest w tym pliku).</p>`}</div>
      <div class="card"><h2>${ic('car')}Dane przykładowe</h2><p class="muted small" style="margin-top:0">Honda Accord 2006 2.0 benzyna + LPG oraz Renault Trafic 2004 2.5 dCi z przykładowymi wpisami i przypomnieniami.</p>
        <div class="btn-row">${hasSample ? `<button class="btn danger" id="rmSample">${ic('trash')}Usuń dane przykładowe</button>` : `<button class="btn" id="addSample">${ic('plus')}Wczytaj dane przykładowe</button>`}</div></div>
      <div class="card"><h2>${ic('alert')}Strefa niebezpieczna</h2><p class="muted small" style="margin-top:0">Usuwa wszystkie pojazdy, wpisy i przypomnienia. Przed usunięciem zostanie pobrana kopia zapasowa.</p><button class="btn danger" id="wipe">${ic('trash')}Usuń wszystkie dane</button></div>
      <div class="card about" style="grid-column:1/-1"><img class="about-logo" src="${LOGO_DATA}" alt="PM MIKER STUDIO"><div><h2>${ic('info')}O aplikacji</h2><p style="margin:0 0 8px"><b>MÓJ GARAŻ v${APP_VERSION}</b> · autor: <b>PM MIKER STUDIO</b> – „Pomysły zmieniam w kod”.</p><p class="muted small" style="margin:0">MÓJ GARAŻ v${APP_VERSION} · działa w 100% offline, dane zapisywane są trwale w bazie IndexedDB tej przeglądarki na tym urządzeniu. Bez kont, abonamentów i serwerów. Aby przenieść dane na inne urządzenie, użyj kopii zapasowej (.json) w zakładce Eksport.</p><p class="muted small" style="margin:8px 0 0" id="pwaInfo"></p></div></div>
    </div>`;
  $$('input[name=th]', view).forEach(r => r.onchange = () => setTheme(r.value));
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('#pwaInfo').textContent = location.protocol === 'file:' ? 'Tryb: plik lokalny (otwarty z dysku).' : standalone ? 'Tryb: aplikacja zainstalowana – działa także bez internetu.' : 'Wskazówka: dodaj aplikację do ekranu początkowego (Safari: Udostępnij → Do ekranu początkowego; Chrome: menu → Zainstaluj aplikację), aby działała jak zwykła aplikacja i offline.';
  $('#addSample')?.addEventListener('click', async () => { await seedSample(); await refresh(); toast('Dodano dane przykładowe.'); });
  $('#rmSample')?.addEventListener('click', async () => {
    if (!await confirmDialog('Usunąć pojazdy przykładowe wraz z ich historią i przypomnieniami? Twoje własne pojazdy pozostaną bez zmian.', {okText:'Usuń', danger:true})) return;
    const ids = state.vehicles.filter(v => v.sample).map(v => v.id);
    await store.delMany('entries', state.entries.filter(e => ids.includes(e.vehicleId)).map(e => e.id));
    await store.delMany('reminders', state.reminders.filter(r => ids.includes(r.vehicleId)).map(r => r.id));
    await store.delMany('vehicles', ids); await refresh(); toast('Usunięto dane przykładowe.');
  });
  $('#wipe').onclick = async () => {
    if (!await confirmDialog('Zostaną usunięte <b>wszystkie dane</b> aplikacji. Najpierw zostanie pobrana kopia zapasowa.', {okText:'Usuń wszystko', danger:true, requireText:'USUŃ'})) return;
    await backup('przed-usunieciem'); await store.replaceAll({meta:[{key:'seeded', value:true}]}); await refresh(); toast('Wszystkie dane zostały usunięte.');
  };
  $('#noStats')?.addEventListener('change', e => { stats.setOptOut(e.target.checked); toast(e.target.checked ? 'Twoje wejścia nie będą liczone na tym urządzeniu.' : 'Wejścia z tego urządzenia będą liczone.'); });
  try {
    const est = navigator.storage?.estimate ? await navigator.storage.estimate() : null;
    const pers = navigator.storage?.persisted ? await navigator.storage.persisted() : false;
    $('#stInfo').innerHTML = `${est ? `Zajęte: <b>${(est.usage/1048576).toFixed(1).replace('.',',')} MB</b> z dostępnych ~${Math.round(est.quota/1048576/1024)} GB.<br>` : ''}Trwały zapis: <b>${pers ? 'włączony (przeglądarka nie usunie danych automatycznie)' : 'standardowy'}</b>.<br>Pojazdy: ${state.vehicles.length}, wpisy: ${state.entries.length}, przypomnienia: ${state.reminders.length}.`;
  } catch { $('#stInfo').textContent = '—'; }
};
function setTheme(t){ document.documentElement.dataset.theme = t; try { localStorage.setItem('mg-theme', t); } catch {} setMeta('theme', t); $('#themeBtn').innerHTML = ic(t === 'dark' ? 'sun' : 'moon'); chartDefaults(); if (!modalStack.length) route(); }

/* =========================================================
   FORMULARZE
   ========================================================= */
/* ---------- Pojazd ---------- */
function vehicleForm(v, {ocr=false} = {}){
  const isNew = !v; v = v || { fuel:'Benzyna' };
  let photo = v.photo || null;
  const m = openModal({ title: isNew ? 'Nowy pojazd' : `Edycja: ${esc(vName(v))}`, wide:true,
    body: `<form id="vf" class="form-grid" novalidate>
      ${isNew ? `<div class="full ocr-box"><div class="grow"><b>${ic('camera')} Wypełnij ze zdjęcia dowodu rejestracyjnego</b><div class="hint">Zrób zdjęcie strony z danymi pojazdu (pola A, B, D.1, D.3, E, P.1–P.3). Tekst jest odczytywany na tym urządzeniu – zdjęcie nie jest nigdzie wysyłane ani zapisywane.</div></div><label class="btn primary">${ic('camera')}Zdjęcie dowodu<input type="file" accept="image/*" id="vOcrIn" class="vh"></label><div class="full" id="vOcrOut"></div></div>` : ''}
      <div class="form-sec">Podstawowe dane</div>
      ${fText('make','Marka', v.make, {req:true, ph:'np. Honda', list:'dlMakes'})}${fText('model','Model', v.model, {req:true, ph:'np. Accord'})}
      ${fText('year','Rok produkcji', v.year, {req:true, mode:'numeric', max:4, ph:'np. 2006'})}${fSelect('fuel','Rodzaj paliwa', FUELS.map(f => ({value:f,label:f})), v.fuel)}
      ${fText('engine','Silnik (oznaczenie / wersja)', v.engine, {ph:'np. 2.0 i-VTEC, 2.5 dCi'})}
      <div class="grid g2" style="gap:14px">${fText('capacity','Pojemność [cm³]', v.capacity, {mode:'numeric', ph:'1998'})}${fText('power','Moc [KM]', v.power, {mode:'numeric', ph:'155'})}</div>
      ${fText('plate','Numer rejestracyjny', v.plate, {req:true, ph:'np. WE 12345', max:12})}${fText('vin','Numer VIN (opcjonalnie)', v.vin, {ph:'17 znaków', max:17})}
      <div class="form-sec">Przebieg i zakup</div>
      ${fText('km','Aktualny przebieg [km]', v.km!=null?v.km:'', {req:true, mode:'numeric', ph:'np. 287450'})}${fDate('purchaseDate','Data zakupu', v.purchaseDate)}
      ${fText('purchaseKm','Przebieg przy zakupie [km]', v.purchaseKm!=null?v.purchaseKm:'', {mode:'numeric'})}
      <div class="field"><span class="lbl">Zdjęcie samochodu</span><div style="display:flex;gap:10px;align-items:center"><div class="attach" id="vPhoto"></div><label class="upl">${ic('camera')}Wybierz zdjęcie<input type="file" accept="image/*" id="vPhotoIn"></label></div></div>
      ${fArea('notes','Dodatkowe informacje', v.notes, {ph:'np. kolor, wyposażenie, numer polisy OC, kod radia…'})}
      ${isNew ? `<div class="form-sec">Terminy formalne (opcjonalnie)</div>${fDate('doc_przeglad','Badanie techniczne ważne do', '')}${fDate('doc_oc','OC ważne do', '')}<div class="full" id="lpgWrap">${fDate('doc_lpg','Legalizacja butli LPG ważna do', '', {hint:'Dotyczy aut z instalacją LPG.'})}</div>` : ''}
      ${isNew ? `<div class="form-sec">Przypomnienia startowe (możesz je później edytować)</div><div class="full tpl-list">${REMINDER_TEMPLATES.map(t => `<label class="check"><input type="checkbox" name="tpl_${t.key}" ${['olej','fp','fk','ph','hamulce'].includes(t.key)?'checked':''}>${esc(t.name)} <span class="faint small">${[t.intervalKm?fmtKm(t.intervalKm):'', t.intervalMonths?t.intervalMonths+' mies.':''].filter(Boolean).join(' / ')}</span></label>`).join('')}</div>` : ''}
      <datalist id="dlMakes">${['Alfa Romeo','Audi','BMW','Citroën','Dacia','Fiat','Ford','Honda','Hyundai','Kia','Mazda','Mercedes-Benz','Mitsubishi','Nissan','Opel','Peugeot','Renault','Seat','Škoda','Subaru','Suzuki','Toyota','Volkswagen','Volvo'].map(x => `<option value="${x}">`).join('')}</datalist>
    </form>`,
    foot: `<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="vSave">${ic('check')}Zapisz pojazd</button>`,
    onMount(el){
      wireDates(el);
      const lpgSync = () => { const w = $('#lpgWrap', el); if (w) w.style.display = /LPG/.test($('[name=fuel]', el).value) ? '' : 'none'; };
      $('[name=fuel]', el).addEventListener('change', lpgSync); lpgSync();
      const ocrIn = $('#vOcrIn', el);
      if (ocrIn) {
        ocrIn.onchange = async () => { const f = ocrIn.files[0]; ocrIn.value = ''; if (!f) return;
          const out = $('#vOcrOut', el);
          try {
            const text = await OCR.recognize(f, ocrProgress(out));
            const r = OCR.parseRegistration(text); const form = $('#vf', el); const set = (n, val) => { if (val == null || val === '') return; const i = form.querySelector(`[name="${n}"]`); i.value = val; i.classList.add('ocr-filled'); };
            set('make', niceName(r.make)); set('model', niceName(r.model)); set('year', r.year); set('plate', r.plate); set('vin', r.vin);
            set('capacity', r.capacity); set('power', r.power); if (r.fuel && FUELS.includes(r.fuel)) set('fuel', r.fuel);
            if (r.firstReg && !form.querySelector('[name=notes]').value) form.querySelector('[name=notes]').value = `Pierwsza rejestracja: ${fmtDate(r.firstReg)}${r.powerKw ? ` · moc z dowodu: ${r.powerKw} kW` : ''}`;
            lpgSync(); m.dirty = true;
            out.innerHTML = `<div class="notice ${r.found >= 4 ? 'ok-n' : ''}">${ic(r.found >= 4 ? 'check' : 'alert')}<div class="grow"><b>Odczytano ${r.found} z 8 pól.</b> Pola wypełnione automatycznie są podświetlone – sprawdź je i popraw, jeśli coś odczytano błędnie. ${r.found < 4 ? 'Spróbuj zrobić ostrzejsze zdjęcie, przy dobrym świetle, bez odblasków.' : ''}</div></div><details class="mt"><summary class="small muted">Pokaż odczytany tekst</summary><pre class="ocr-raw">${esc(text)}</pre></details>`;
          } catch (err) { console.error(err); out.innerHTML = `<div class="notice">${ic('alert')}<div class="grow">${esc(err.message)}</div></div>`; }
        };
        if (ocr) ocrIn.click();
      }
      const drawPhoto = () => { $('#vPhoto', el).innerHTML = photo ? attThumb({id:'p', type:'image/jpeg', data:photo}, true) : ''; };
      drawPhoto();
      $('#vPhoto', el).onclick = e => { if (e.target.closest('[data-rm]')) { photo = null; m.dirty = true; drawPhoto(); } };
      $('#vPhotoIn', el).onchange = async e => { const f = e.target.files[0]; if (!f) return; try { if (!f.type.startsWith('image/')) throw new Error('Wybierz plik graficzny.'); photo = await compressImage(f, 1400); drawPhoto(); } catch (err) { toast(err.message, 'err'); } };
      $('#vSave', el).onclick = async () => {
        const form = $('#vf', el); const d = formData(form); const errs = {}; const cy = new Date().getFullYear();
        if (!d.make) errs.make = 'Podaj markę.'; if (!d.model) errs.model = 'Podaj model.';
        const year = parseNum(d.year); if (!year || isNaN(year) || year < 1900 || year > cy + 1 || !Number.isInteger(year)) errs.year = `Rok musi być liczbą 1900–${cy+1}.`;
        if (!d.plate) errs.plate = 'Podaj numer rejestracyjny.';
        const vin = d.vin.toUpperCase().replace(/\s/g,''); if (vin && !/^[A-HJ-NPR-Z0-9]{17}$/.test(vin)) errs.vin = 'VIN ma 17 znaków (bez liter I, O, Q).';
        const km = parseNum(d.km); if (km == null || isNaN(km) || km < 0) errs.km = 'Podaj przebieg (liczba ≥ 0).';
        const pd = d.purchaseDate ? parseDatePL(d.purchaseDate) : null; if (d.purchaseDate && !pd) errs.purchaseDate = 'Format DD.MM.RRRR.'; else if (pd && pd > todayISO()) errs.purchaseDate = 'Data zakupu nie może być z przyszłości.';
        const pkm = parseNum(d.purchaseKm); if (d.purchaseKm && (isNaN(pkm) || pkm < 0)) errs.purchaseKm = 'Nieprawidłowa liczba.'; else if (pkm != null && km != null && pkm > km) errs.purchaseKm = 'Większy niż aktualny przebieg.';
        for (const k of ['capacity','power']) { const n = parseNum(d[k]); if (d[k] && (isNaN(n) || n <= 0)) errs[k] = 'Nieprawidłowa liczba.'; }
        const quickDocs = []; if (isNew) for (const k of ['przeglad','oc','lpg']) { const val = d['doc_' + k]; if (!val || (k === 'lpg' && !/LPG/.test(d.fuel))) continue; const iso = parseDatePL(val); if (!iso) errs['doc_' + k] = 'Format DD.MM.RRRR.'; else quickDocs.push({ id:uid(), type:k, name:'', validUntil:iso, warnDays:DOC_TYPES[k].warn, createdAt:new Date().toISOString() }); }
        if (!showErrors(form, errs)) return;
        const obj = { ...(isNew ? { id: uid(), createdAt: new Date().toISOString() } : v), make:d.make, model:d.model, year, fuel:d.fuel, engine:d.engine, capacity: d.capacity ? parseNum(d.capacity) : null, power: d.power ? parseNum(d.power) : null,
          plate: d.plate.toUpperCase(), vin, docs: isNew ? quickDocs : (v.docs || []), km: Math.round(km), kmDate: (isNew || Math.round(km) !== +v.km) ? todayISO() : (v.kmDate || null), purchaseDate: pd, purchaseKm: pkm != null ? Math.round(pkm) : null, photo, notes:d.notes, updatedAt: new Date().toISOString() };
        try {
          await store.put('vehicles', obj);
          if (isNew) { const rs = REMINDER_TEMPLATES.filter(t => d['tpl_'+t.key] === 'on').map(t => ({ id:uid(), vehicleId:obj.id, name:t.name, category:t.category, matchText:t.matchText||'', intervalKm:t.intervalKm, intervalMonths:t.intervalMonths, warnKm:1000, warnDays:30, createdAt:new Date().toISOString() })); if (rs.length) await store.putMany('reminders', rs); }
          m.close(); await loadAll(); toast(isNew ? 'Dodano pojazd.' : 'Zapisano zmiany.');
          if (isNew) location.hash = '#/pojazd/' + obj.id; else route();
        } catch (err) { toast('Nie udało się zapisać: ' + err.message, 'err'); }
      };
    }});
}
function kmDialog(v){
  const m = openModal({ title:`Aktualny przebieg – ${esc(vName(v))}`, body:`<form id="kf" novalidate>${fText('km','Nowy przebieg [km]', v.km, {req:true, mode:'numeric', hint:`Obecnie: ${fmtKm(v.km)}`})}</form>`,
    foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="kSave">Zapisz</button>`,
    onMount(el){
      const save = async () => { const form = $('#kf', el); const km = parseNum(formData(form).km); const errs = {};
        if (km == null || isNaN(km) || km < 0) errs.km = 'Podaj liczbę ≥ 0.';
        if (!showErrors(form, errs)) return;
        if (km < v.km && !await confirmDialog(`Nowy przebieg (${fmtKm(km)}) jest mniejszy niż zapisany (${fmtKm(v.km)}). Zapisać mimo to?`, {okText:'Zapisz'})) return;
        await store.put('vehicles', {...v, km: Math.round(km), kmDate: todayISO(), updatedAt:new Date().toISOString()}); m.close(); await refresh(); toast('Zaktualizowano przebieg.'); };
      $('#kSave', el).onclick = save; $('#kf', el).onsubmit = e => { e.preventDefault(); save(); };
    }});
}

/* ---------- Wpis serwisowy ---------- */
function entryForm(e, preset={}){
  if (!state.vehicles.length) { toast('Najpierw dodaj pojazd.', 'warn'); vehicleForm(); return; }
  const isNew = !e;
  const defV = preset.vehicle || (location.hash.startsWith('#/pojazd/') ? location.hash.split('/')[2] : '') || hist.vehicle || state.vehicles[0].id;
  e = e || { vehicleId: defV, date: todayISO(), km: getV(defV)?.km ?? '', category: preset.cat || 'olej', name: preset.name || '', qty: 1, partPrice: '', labor: 0, place:'garaz' };
  let atts = [...(e.attachments || [])];
  const mm = openModal({ title: isNew ? 'Nowy wpis serwisowy' : 'Edycja wpisu serwisowego', wide:true,
    body: `<form id="ef2" class="form-grid" novalidate>
      ${isNew ? `<div class="full ocr-box"><div class="grow"><b>${ic('camera')} Masz paragon lub fakturę?</b><div class="hint">Zrób zdjęcie – aplikacja odczyta datę, pozycje i kwoty.</div></div><button type="button" class="btn" id="toReceipt">${ic('camera')}Z paragonu</button></div>` : ''}
      ${fSelect('vehicleId','Pojazd', vehicleOptions(false), e.vehicleId, {req:true})}${fSelect('category','Kategoria czynności', catOptions(false), e.category, {req:true})}
      ${fDate('date','Data wykonania', e.date, {req:true})}${fText('km','Przebieg w momencie wykonania [km]', e.km, {req:true, mode:'numeric', hint:'<span id="kmHint"></span>'})}
      ${fText('name','Wymieniona część / wykonana usługa', e.name, {req:true, full:true, ph:'np. Olej silnikowy 5W-30, 4,5 l', list:'dlNames'})}
      ${fText('manufacturer','Producent części', e.manufacturer, {ph:'np. Castrol, Bosch, MANN', list:'dlMan'})}${fText('partNo','Numer katalogowy', e.partNo, {ph:'np. 15400-PLM-A02'})}
      <div class="form-sec">Koszty (PLN)</div>
      ${fText('qty','Ilość sztuk', numStr(e.qty), {req:true, mode:'decimal'})}${fText('partPrice','Cena części (za 1 szt.) [zł]', numStr(e.partPrice), {mode:'decimal', ph:'0,00'})}
      ${fText('labor','Koszt robocizny [zł]', numStr(e.labor), {mode:'decimal', ph:'0,00'})}
      <div class="field"><span class="lbl">Łączny koszt</span><div class="total-box"><span class="muted small" id="tBreak"></span><b id="tVal">0,00 zł</b></div></div>
      <div class="form-sec">Miejsce wykonania</div>
      <div class="field"><span class="lbl">Gdzie wykonano?</span><div class="seg"><label><input type="radio" name="place" value="garaz" ${e.place!=='warsztat'?'checked':''}>${ic('home')}Własny garaż</label><label><input type="radio" name="place" value="warsztat" ${e.place==='warsztat'?'checked':''}>${ic('wrench')}Warsztat</label></div></div>
      ${fText('workshop','Nazwa warsztatu', e.workshop, {ph:'np. Auto-Serwis Kowalski', list:'dlWs'})}
      ${fArea('description','Opis dodatkowy', e.description, {ph:'Szczegóły, obserwacje, zalecenia mechanika…'})}
      <div class="form-sec">Zdjęcia i dokumenty</div>
      <div class="full"><div class="btn-row" style="margin-bottom:10px"><label class="upl">${ic('camera')}Dodaj zdjęcia<input type="file" accept="image/*" multiple data-kind="photo"></label><label class="upl">${ic('file')}Dodaj fakturę / rachunek<input type="file" accept="image/*,application/pdf" multiple data-kind="invoice"></label></div><div class="attach" id="attList"></div><div class="hint">Zdjęcia są automatycznie zmniejszane. Faktury: PDF lub zdjęcie (maks. 15 MB).</div></div>
      <datalist id="dlNames">${[...new Set(state.entries.map(x => x.name))].slice(0,200).map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <datalist id="dlMan">${[...new Set(state.entries.map(x => x.manufacturer).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <datalist id="dlWs">${[...new Set(state.entries.map(x => x.workshop).filter(Boolean))].map(x => `<option value="${esc(x)}">`).join('')}</datalist>
    </form>`,
    foot: `${!isNew ? `<button class="btn danger" id="eDel" style="margin-right:auto">${ic('trash')}Usuń</button>` : ''}<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="eSave">${ic('check')}Zapisz wpis</button>`,
    onMount(el){
      wireDates(el); const form = $('#ef2', el); const F = n => form.querySelector(`[name="${n}"]`);
      $('#toReceipt', el)?.addEventListener('click', () => { const vid = F('vehicleId').value; mm.close(); receiptFlow(vid, true); });
      const calc = () => { const d = formData(form); const q = parseNum(d.qty) || 0, p = parseNum(d.partPrice) || 0, l = parseNum(d.labor) || 0;
        const pc = isNaN(q*p) ? 0 : q*p; $('#tVal', el).textContent = fmtPLN(pc + (isNaN(l)?0:l)); $('#tBreak', el).textContent = `części ${fmtPLN(pc)} + robocizna ${fmtPLN(isNaN(l)?0:l)}`; };
      const placeSync = () => { const ws = form.querySelector('[name=workshop]'); const isW = form.querySelector('[name=place]:checked').value === 'warsztat'; ws.disabled = !isW; ws.closest('.field').style.opacity = isW ? 1 : .5; };
      const kmHint = () => { const v = getV(F('vehicleId').value); $('#kmHint', el).textContent = v ? `Aktualny przebieg pojazdu: ${fmtKm(v.km)}` : ''; };
      form.addEventListener('input', calc); form.addEventListener('change', () => { calc(); placeSync(); kmHint(); });
      F('vehicleId').addEventListener('change', () => { if (isNew) { const v = getV(F('vehicleId').value); if (v) F('km').value = v.km; } });
      calc(); placeSync(); kmHint();
      const drawAtt = () => { $('#attList', el).innerHTML = atts.map(a => attThumb(a, true)).join(''); };
      drawAtt();
      $('#attList', el).onclick = ev => { const rm = ev.target.closest('[data-rm]'); if (rm) { atts = atts.filter(a => a.id !== rm.dataset.rm); mm.dirty = true; drawAtt(); return; } const t = ev.target.closest('[data-att]'); if (t) openAttachment(atts.find(a => a.id === t.dataset.att)); };
      $$('input[type=file]', el).forEach(inp => inp.onchange = async () => {
        for (const f of inp.files) { try { atts.push(await fileToAttachment(f, inp.dataset.kind)); } catch (err) { toast(err.message, 'err'); } }
        inp.value = ''; drawAtt();
      });
      $('#eDel', el)?.addEventListener('click', async () => { mm.dirty = false; mm.close(); await deleteEntry(e.id); });
      $('#eSave', el).onclick = async () => {
        const d = formData(form); const errs = {};
        if (!getV(d.vehicleId)) errs.vehicleId = 'Wybierz pojazd.';
        const date = parseDatePL(d.date); if (!date) errs.date = 'Podaj poprawną datę DD.MM.RRRR.'; else if (date > todayISO()) errs.date = 'Data nie może być z przyszłości.';
        const km = parseNum(d.km); if (km == null || isNaN(km) || km < 0) errs.km = 'Podaj przebieg (liczba ≥ 0).'; else if (km > 3000000) errs.km = 'Zbyt duży przebieg.';
        if (!d.name) errs.name = 'Podaj nazwę części lub usługi.';
        const qty = parseNum(d.qty); if (qty == null || isNaN(qty) || qty <= 0) errs.qty = 'Ilość musi być > 0.';
        const pp = parseNum(d.partPrice); if (d.partPrice && (isNaN(pp) || pp < 0)) errs.partPrice = 'Nieprawidłowa kwota.';
        const lab = parseNum(d.labor); if (d.labor && (isNaN(lab) || lab < 0)) errs.labor = 'Nieprawidłowa kwota.';
        if (d.place === 'warsztat' && !d.workshop) errs.workshop = 'Podaj nazwę warsztatu.';
        if (!showErrors(form, errs)) return;
        // spójność przebiegu z historią
        const others = state.entries.filter(x => x.vehicleId === d.vehicleId && x.id !== e.id);
        const conflict = others.find(x => (x.date < date && x.km > km) || (x.date > date && x.km < km));
        if (conflict && !await confirmDialog(`Przebieg ${fmtKm(km)} z dnia ${fmtDate(date)} nie pasuje do wpisu „${esc(conflict.name)}” (${fmtDate(conflict.date)}, ${fmtKm(conflict.km)}). Czy na pewno zapisać?`, {okText:'Zapisz mimo to'})) return;
        const obj = { ...(isNew ? { id:uid(), createdAt:new Date().toISOString() } : e), vehicleId:d.vehicleId, date, km:Math.round(km), category:d.category, name:d.name, manufacturer:d.manufacturer, partNo:d.partNo,
          qty: round2(qty), partPrice: round2(pp || 0), labor: round2(lab || 0), place:d.place, workshop: d.place === 'warsztat' ? d.workshop : '', description:d.description, attachments: atts, updatedAt:new Date().toISOString() };
        obj.partsCost = partsCost(obj); obj.total = entryTotal(obj);
        try {
          await store.put('entries', obj);
          const v = getV(obj.vehicleId); let kmMsg = '';
          if (v && obj.km > (+v.km || 0)) { await store.put('vehicles', {...v, km: obj.km, kmDate: obj.date, updatedAt:new Date().toISOString()}); kmMsg = ' Przebieg pojazdu zaktualizowano.'; }
          mm.close(); await refresh(); toast((isNew ? 'Dodano wpis.' : 'Zapisano zmiany.') + kmMsg);
        } catch (err) { toast('Nie udało się zapisać: ' + err.message, 'err'); }
      };
    }});
}
async function deleteEntry(id){
  const e = state.entries.find(x => x.id === id); if (!e) return;
  if (!await confirmDialog(`Usunąć wpis <b>${esc(e.name)}</b> z dnia ${fmtDate(e.date)}?`, {okText:'Usuń wpis', danger:true})) return;
  await store.del('entries', id); await refresh();
  toast('Usunięto wpis.', 'warn', { label:'Cofnij', fn: async () => { await store.put('entries', e); await refresh(); toast('Przywrócono wpis.'); } });
}
function entryView(id){
  const e = state.entries.find(x => x.id === id); if (!e) return; const v = getV(e.vehicleId);
  const photos = (e.attachments||[]).filter(a => a.kind === 'photo'), inv = (e.attachments||[]).filter(a => a.kind !== 'photo');
  const m = openModal({ title: esc(e.name), wide:true, guard:false,
    body: `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px"><span class="chip"><span class="dot" style="background:${catColor(e.category)}"></span>${esc(catName(e.category))}</span><span class="chip">${esc(vLabel(v))}</span><span class="chip">${esc(placeName(e))}${e.workshop?': '+esc(e.workshop):''}</span></div>
      <div class="detail-grid">
        <div><small>Data</small><b>${fmtDate(e.date)}</b></div><div><small>Przebieg</small><b>${fmtKm(e.km)}</b></div><div><small>Producent</small><b>${esc(e.manufacturer||'—')}</b></div>
        <div><small>Nr katalogowy</small><b class="mono">${esc(e.partNo||'—')}</b></div><div><small>Ilość</small><b>${numStr(e.qty)} szt.</b></div><div><small>Cena części</small><b>${fmtPLN(e.partPrice)} / szt.</b></div>
        <div><small>Części razem</small><b>${fmtPLN(partsCost(e))}</b></div><div><small>Robocizna</small><b>${fmtPLN(e.labor)}</b></div><div style="background:var(--accent-soft)"><small>Łączny koszt</small><b style="color:var(--accent);font-size:18px">${fmtPLN(entryTotal(e))}</b></div>
      </div>
      ${e.description ? `<h3 class="mt" style="margin-bottom:6px;font-size:14px">Opis</h3><p style="white-space:pre-wrap;margin:0" class="muted">${esc(e.description)}</p>` : ''}
      ${photos.length ? `<h3 class="mt" style="margin-bottom:8px;font-size:14px">Zdjęcia</h3><div class="attach" data-attview>${photos.map(a => attThumb(a)).join('')}</div>` : ''}
      ${inv.length ? `<h3 class="mt" style="margin-bottom:8px;font-size:14px">Faktury / rachunki</h3><div class="attach" data-attview>${inv.map(a => attThumb(a)).join('')}</div>` : ''}`,
    foot: `<button class="btn danger" id="vDel" style="margin-right:auto">${ic('trash')}Usuń</button><button class="btn" data-cancel>Zamknij</button><button class="btn primary" id="vEdit">${ic('edit')}Edytuj</button>`,
    onMount(el){
      $$('[data-attview]', el).forEach(c => c.onclick = ev => { const t = ev.target.closest('[data-att]'); if (t) openAttachment(e.attachments.find(a => a.id === t.dataset.att)); });
      $('#vEdit', el).onclick = () => { m.close(); entryForm(e); };
      $('#vDel', el).onclick = () => { m.close(); deleteEntry(e.id); };
    }});
}

/* ---------- Przypomnienie ---------- */
function reminderForm(r, preset={}){
  if (!state.vehicles.length) { toast('Najpierw dodaj pojazd.', 'warn'); return; }
  const isNew = !r; r = r || { vehicleId: preset.vehicle || state.vehicles[0].id, category:'olej', name:'', intervalKm:10000, intervalMonths:12, warnKm:1000, warnDays:30 };
  const m = openModal({ title: isNew ? 'Nowe przypomnienie' : 'Edycja przypomnienia', wide:true,
    body: `<form id="rf" class="form-grid" novalidate>
      ${fSelect('vehicleId','Pojazd', vehicleOptions(false), r.vehicleId, {req:true})}
      ${fSelect('tpl','Szablon (opcjonalnie)', [{value:'',label:'— wybierz, aby wypełnić —'}, ...REMINDER_TEMPLATES.map(t => ({value:t.key, label:t.name}))], '')}
      ${fText('name','Nazwa przypomnienia', r.name, {req:true, ph:'np. Wymiana oleju'})}
      ${fSelect('category','Kategoria powiązana z historią', catOptions(false), r.category, {hint:'Wpis z tą kategorią automatycznie „resetuje” licznik.'})}
      ${fText('matchText','Słowo kluczowe w nazwie wpisu (opcjonalnie)', r.matchText, {ph:'np. LPG', hint:'Zawęża dopasowanie, przydatne dla kategorii „Inne”.'})}
      <div></div>
      <div class="form-sec">Interwał (zostaw puste, jeśli nie dotyczy)</div>
      ${fText('intervalKm','Co ile kilometrów', r.intervalKm ?? '', {mode:'numeric', ph:'np. 10000'})}${fText('intervalMonths','Co ile miesięcy', r.intervalMonths ?? '', {mode:'numeric', ph:'np. 12'})}
      <div class="form-sec">Ostatnie wykonanie (jeśli brak go w historii)</div>
      ${fDate('lastDate','Data ostatniej wymiany', r.lastDate)}${fText('lastKm','Przebieg ostatniej wymiany [km]', r.lastKm ?? '', {mode:'numeric'})}
      <div class="form-sec">Ręczne ustawienie kolejnego terminu (nadpisuje wyliczenie)</div>
      ${fDate('nextDate','Data kolejnej wymiany', r.nextDate)}${fText('nextKm','Przewidywany przebieg kolejnej wymiany [km]', r.nextKm ?? '', {mode:'numeric'})}
      <div class="form-sec">Ostrzeżenie „zbliża się termin”</div>
      ${fText('warnKm','Ile km przed terminem', r.warnKm ?? 1000, {mode:'numeric'})}${fText('warnDays','Ile dni przed terminem', r.warnDays ?? 30, {mode:'numeric'})}
      ${fArea('notes','Uwagi', r.notes, {ph:'np. zalecenia producenta, specyfikacja oleju…'})}
    </form>`,
    foot: `<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="rSave">${ic('check')}Zapisz</button>`,
    onMount(el){
      wireDates(el); const form = $('#rf', el); const F = n => form.querySelector(`[name="${n}"]`);
      F('tpl').onchange = () => { const t = REMINDER_TEMPLATES.find(x => x.key === F('tpl').value); if (!t) return; F('name').value = t.name; F('category').value = t.category; F('matchText').value = t.matchText || ''; F('intervalKm').value = t.intervalKm ?? ''; F('intervalMonths').value = t.intervalMonths ?? ''; };
      $('#rSave', el).onclick = async () => {
        const d = formData(form); const errs = {}; const n = k => d[k] === '' ? null : parseNum(d[k]);
        if (!d.name) errs.name = 'Podaj nazwę.';
        for (const k of ['intervalKm','intervalMonths','lastKm','nextKm','warnKm','warnDays']) { const x = n(k); if (x != null && (isNaN(x) || x < 0)) errs[k] = 'Nieprawidłowa liczba.'; }
        for (const k of ['lastDate','nextDate']) if (d[k] && !parseDatePL(d[k])) errs[k] = 'Format DD.MM.RRRR.';
        if (!n('intervalKm') && !n('intervalMonths') && !d.nextDate && n('nextKm') == null) errs.intervalKm = 'Podaj interwał (km lub miesiące) albo ręczny termin.';
        if (!showErrors(form, errs)) return;
        const obj = { ...(isNew ? { id:uid(), createdAt:new Date().toISOString() } : r), vehicleId:d.vehicleId, name:d.name, category:d.category, matchText:d.matchText,
          intervalKm: n('intervalKm') || null, intervalMonths: n('intervalMonths') || null, lastDate: parseDatePL(d.lastDate), lastKm: n('lastKm'),
          nextDate: parseDatePL(d.nextDate), nextKm: n('nextKm'), warnKm: n('warnKm') ?? 1000, warnDays: n('warnDays') ?? 30, notes:d.notes, updatedAt:new Date().toISOString() };
        await store.put('reminders', obj); m.close(); await refresh(); toast('Zapisano przypomnienie.');
      };
    }});
}

/* ---------- Kopia zapasowa ---------- */
async function backup(tag=''){
  await loadAll();
  const data = { app:'MojGaraz', schema:BACKUP_SCHEMA, version:APP_VERSION, exportedAt:new Date().toISOString(),
    vehicles: state.vehicles, entries: state.entries, reminders: state.reminders, meta: Object.entries(state.meta).filter(([k]) => k !== 'lastBackup').map(([key, value]) => ({key, value})) };
  downloadBlob(new Blob([JSON.stringify(data)], {type:'application/json'}), `MojGaraz_kopia${tag?'_'+tag:''}_${stamp()}.json`);
  await setMeta('lastBackup', new Date().toISOString());
}
async function restoreBackup(file){
  let data;
  try { data = JSON.parse(await file.text()); } catch { toast('To nie jest prawidłowy plik kopii (JSON).', 'err'); return; }
  if (data.app !== 'MojGaraz' || !Array.isArray(data.vehicles) || !Array.isArray(data.entries)) { toast('Plik nie jest kopią aplikacji MÓJ GARAŻ.', 'err'); return; }
  if ((data.schema || 1) > BACKUP_SCHEMA) { toast('Kopia pochodzi z nowszej wersji aplikacji.', 'err'); return; }
  const bad = data.entries.filter(e => !e.id || !e.vehicleId || !/^\d{4}-\d{2}-\d{2}$/.test(e.date||'')); if (bad.length) { toast(`Kopia zawiera ${bad.length} uszkodzonych wpisów – przerwano.`, 'err'); return; }
  const m = openModal({ title:'Przywracanie kopii zapasowej', guard:false,
    body:`<p style="margin-top:0">Plik: <b>${esc(file.name)}</b><br>Utworzony: <b>${data.exportedAt?fmtDate(data.exportedAt.slice(0,10))+' '+data.exportedAt.slice(11,16):'—'}</b><br>Zawiera: <b>${data.vehicles.length}</b> pojazdów, <b>${data.entries.length}</b> wpisów, <b>${(data.reminders||[]).length}</b> przypomnień.</p>
      <div class="seg" style="flex-direction:column"><label><input type="radio" name="rmode" value="replace" checked>Zastąp obecne dane kopią</label><label><input type="radio" name="rmode" value="merge">Scal – dodaj/aktualizuj rekordy z kopii, zachowaj pozostałe</label></div>
      <p class="hint">Przed operacją automatycznie pobierzemy kopię obecnych danych.</p>`,
    foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="doRestore">${ic('upload')}Przywróć</button>`,
    onMount(el){ $('#doRestore', el).onclick = async () => {
      const mode = $('input[name=rmode]:checked', el).value;
      try {
        if (state.vehicles.length || state.entries.length) await backup('przed-przywroceniem');
        const meta = [...(data.meta||[]).filter(x => x.key !== 'lastBackup'), {key:'seeded', value:true}, {key:'lastBackup', value:new Date().toISOString()}];
        if (mode === 'replace') await store.replaceAll({ vehicles:data.vehicles, entries:data.entries, reminders:data.reminders||[], meta });
        else { await store.putMany('vehicles', data.vehicles); await store.putMany('entries', data.entries); await store.putMany('reminders', data.reminders||[]); }
        m.close(); await refresh(); toast(`Przywrócono kopię (${data.entries.length} wpisów).`);
      } catch (err) { toast('Błąd przywracania: ' + err.message, 'err'); }
    }; }});
}

/* =========================================================
   EKSPORT: PDF / PNG / XLSX / CSV
   ========================================================= */
function registerFonts(doc){
  doc.addFileToVFS('DejaVuSans.ttf', FONT_REGULAR); doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal');
  doc.addFileToVFS('DejaVuSans-Bold.ttf', FONT_BOLD); doc.addFont('DejaVuSans-Bold.ttf', 'DejaVu', 'bold');
  doc.setFont('DejaVu', 'normal');
}
const periodText = (from, to) => !from && !to ? 'cała historia' : `${from?fmtDate(from):'początek'} – ${to?fmtDate(to):fmtDate(todayISO())}`;
const imgFmt = u => /^data:image\/png/.test(u) ? 'PNG' : 'JPEG';
const pdfMoney = n => fmtPLN(n).replace(/ /g, ' ');
const pdfKm = n => fmtKm(n).replace(/ /g, ' ');

async function exportPDF(vid, from, to){
  const v = getV(vid); const list = entriesFor(vid, from, to).sort(sortAsc);
  const { jsPDF } = window.jspdf; const doc = new jsPDF({ unit:'mm', format:'a4', compress:true });
  registerFonts(doc);
  const W = 210, H = 297, M = 14; const ACC = [232, 72, 15], DARK = [24, 27, 33], GREY = [110, 116, 126];
  const parts = sum(list, partsCost), labor = sum(list, e => e.labor), total = parts + labor;
  // Nagłówek
  doc.setFillColor(...DARK); doc.rect(0, 0, W, 40, 'F'); doc.setFillColor(...ACC); doc.rect(0, 40, W, 1.8, 'F');
  doc.setFont('DejaVu','bold'); doc.setFontSize(21); doc.setTextColor(255); doc.text('KSIĄŻKA SERWISOWA', M, 17);
  doc.setFont('DejaVu','normal'); doc.setFontSize(9); doc.setTextColor(190); doc.text('MÓJ GARAŻ · elektroniczny dziennik serwisowy pojazdu', M, 23.5);
  doc.setFont('DejaVu','bold'); doc.setFontSize(14); doc.setTextColor(255); doc.text(doc.splitTextToSize(`${v.make} ${v.model}  ·  ${v.year}`, 82)[0], M, 34);
  try { doc.addImage(LOGO_DATA, 'JPEG', W-M-48, 4, 48, 32); } catch {}
  if (v.plate) { const px = W-M-48-6-42, py = 25; doc.setFillColor(255,255,255); doc.roundedRect(px, py, 42, 11, 1.2, 1.2, 'F'); doc.setFillColor(10,61,145); doc.rect(px, py, 6, 11, 'F');
    doc.setFontSize(5.5); doc.setTextColor(255,210,0); doc.text('PL', px+3, py+9.5, {align:'center'}); doc.setFontSize(11); doc.setTextColor(20); doc.text(v.plate, px+24, py+7.6, {align:'center'}); }
  // Zdjęcie + dane
  let y = 50; const phW = 72, phH = 50;
  if (v.photo) { try { const im = await loadImg(v.photo); const k = Math.min(phW/im.width, phH/im.height); const w = im.width*k, h = im.height*k; doc.addImage(v.photo, imgFmt(v.photo), M + (phW-w)/2, y + (phH-h)/2, w, h); } catch {} }
  else { doc.setFillColor(238,240,243); doc.roundedRect(M, y, phW, phH, 2, 2, 'F'); doc.setTextColor(...GREY); doc.setFont('DejaVu','normal'); doc.setFontSize(9); doc.text('Miejsce na zdjęcie pojazdu', M+phW/2, y+phH/2+1, {align:'center'}); }
  const spec = [['Marka i model', vName(v)], ['Rok produkcji', String(v.year)], ['Silnik', [v.engine, v.capacity?v.capacity+' cm³':'', v.power?v.power+' KM':''].filter(Boolean).join(', ') || '—'], ['Rodzaj paliwa', v.fuel||'—'],
    ['Nr rejestracyjny', v.plate||'—'], ['VIN', v.vin||'—'], ['Aktualny przebieg', pdfKm(v.km)], ['Data zakupu', v.purchaseDate ? fmtDate(v.purchaseDate) + (v.purchaseKm!=null?` (${pdfKm(v.purchaseKm)})`:'') : '—']];
  doc.autoTable({ startY: y - 1, margin:{left: M + phW + 6, right: M}, theme:'plain', body: spec, styles:{font:'DejaVu', fontSize:9, cellPadding:{top:1.3,bottom:1.3,left:2,right:2}, textColor:[30,30,30]},
    columnStyles:{0:{textColor:GREY, cellWidth:34}, 1:{fontStyle:'bold'}}, didParseCell: d => { if (d.column.index === 1) d.cell.styles.font = 'DejaVu'; } });
  y = Math.max(y + phH, doc.lastAutoTable.finalY) + 8;
  // Kafelki
  const tiles = [['Liczba wpisów', String(list.length)], ['Części', pdfMoney(parts)], ['Robocizna', pdfMoney(labor)], ['Razem', pdfMoney(total)]];
  const tw = (W - 2*M - 9) / 4;
  tiles.forEach(([l, val], k) => { const x = M + k*(tw+3); const last = k === 3; doc.setFillColor(...(last ? ACC : [244,245,247])); doc.roundedRect(x, y, tw, 17, 2, 2, 'F');
    doc.setFont('DejaVu','normal'); doc.setFontSize(8); doc.setTextColor(...(last ? [255,255,255] : GREY)); doc.text(l.toUpperCase(), x+4, y+6);
    doc.setFont('DejaVu','bold'); doc.setFontSize(12.5); doc.setTextColor(...(last ? [255,255,255] : [20,20,20])); doc.text(val, x+4, y+13.2); });
  y += 24;
  doc.setFont('DejaVu','normal'); doc.setFontSize(9); doc.setTextColor(...GREY); doc.text(`Okres: ${periodText(from, to)}  ·  Wygenerowano: ${fmtDate(todayISO())}`, M, y); y += 5;
  // Historia
  doc.setFont('DejaVu','bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text('Chronologiczna historia napraw i wymian', M, y + 4); y += 7;
  const body = list.map((e, i) => [i+1, fmtDate(e.date), pdfKm(e.km), e.name, [e.manufacturer, e.partNo].filter(Boolean).join('\n') || '—', numStr(e.qty), pdfMoney(partsCost(e)), pdfMoney(e.labor), pdfMoney(entryTotal(e))]);
  const subLine = e => `${catName(e.category)} · ${e.place === 'warsztat' ? (e.workshop || 'Warsztat') : 'Własny garaż'}${e.description ? '\n' + e.description : ''}`;
  doc.autoTable({ startY:y, margin:{left:M, right:M, top:16, bottom:16}, head:[['Lp.','Data','Przebieg','Czynność / część  ·  kategoria, miejsce, opis','Producent / nr kat.','Ilość','Części','Robocizna','Razem']],
    body: body.length ? body : [[{content:'Brak wpisów w wybranym okresie.', colSpan:9, styles:{halign:'center', textColor:GREY}}]],
    foot: body.length ? [[{content:'RAZEM', colSpan:6, styles:{halign:'right'}}, pdfMoney(parts), pdfMoney(labor), pdfMoney(total)]] : undefined,
    styles:{font:'DejaVu', fontSize:7.5, cellPadding:1.7, valign:'top', lineColor:[225,228,233], lineWidth:0.15, overflow:'linebreak'},
    headStyles:{fillColor:DARK, textColor:255, fontStyle:'bold', fontSize:7}, footStyles:{fillColor:[244,245,247], textColor:20, fontStyle:'bold'},
    alternateRowStyles:{fillColor:[250,250,251]},
    columnStyles:{0:{cellWidth:7, halign:'center'}, 1:{cellWidth:19}, 2:{cellWidth:20, halign:'right'}, 3:{cellWidth:'auto', fontStyle:'bold'}, 4:{cellWidth:25}, 5:{cellWidth:9, halign:'center'}, 6:{cellWidth:20, halign:'right'}, 7:{cellWidth:19.5, halign:'right'}, 8:{cellWidth:21, halign:'right', fontStyle:'bold'}},
    didParseCell: d => { if (d.section === 'body' && d.column.index === 3 && list[d.row.index]) { const extra = doc.splitTextToSize(subLine(list[d.row.index]), d.column.width ? d.column.width - 3.4 : 38); d.cell.text = [...d.cell.text, ...extra.map(() => ' ')]; d.cell._sub = subLine(list[d.row.index]); } },
    didDrawCell: d => { if (d.section === 'body' && d.column.index === 3 && d.cell._sub) { const nameLines = doc.splitTextToSize(list[d.row.index].name, d.cell.width - 3.4).length; doc.setFont('DejaVu','normal'); doc.setFontSize(6.6); doc.setTextColor(...GREY);
      doc.text(doc.splitTextToSize(d.cell._sub, d.cell.width - 3.4), d.cell.x + 1.7, d.cell.y + 1.7 + nameLines * 3.05 + 2.4); } } });
  // Wykaz części
  const partsList = list.filter(e => e.manufacturer || e.partNo || +e.partPrice > 0);
  let ny = doc.lastAutoTable.finalY + 10; if (ny > H - 60) { doc.addPage(); ny = 20; }
  doc.setFont('DejaVu','bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text('Wykaz wymienionych części', M, ny);
  doc.autoTable({ startY: ny + 3, margin:{left:M, right:M, top:16, bottom:16}, head:[['Część','Producent','Nr katalogowy','Ilość','Cena jedn.','Data','Przebieg']],
    body: partsList.length ? partsList.map(e => [e.name, e.manufacturer||'—', e.partNo||'—', numStr(e.qty), pdfMoney(e.partPrice), fmtDate(e.date), pdfKm(e.km)]) : [[{content:'Brak części w wybranym okresie.', colSpan:7, styles:{halign:'center', textColor:GREY}}]],
    styles:{font:'DejaVu', fontSize:7.5, cellPadding:1.6, lineColor:[225,228,233], lineWidth:0.15}, headStyles:{fillColor:[60,66,78], textColor:255, fontStyle:'bold'},
    columnStyles:{3:{halign:'center', cellWidth:11}, 4:{halign:'right', cellWidth:22}, 5:{cellWidth:19}, 6:{halign:'right', cellWidth:21}} });
  // Podsumowanie wydatków
  ny = doc.lastAutoTable.finalY + 10; if (ny > H - 70) { doc.addPage(); ny = 20; }
  doc.setFont('DejaVu','bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text('Podsumowanie wydatków', M, ny);
  const byCat = CATEGORIES.map(c => ({c, it: list.filter(e => e.category === c.id)})).filter(x => x.it.length).map(x => ({...x, p: sum(x.it, partsCost), l: sum(x.it, e => e.labor)})).sort((a,b) => (b.p+b.l) - (a.p+a.l));
  const sumStartPage = doc.getNumberOfPages();
  doc.autoTable({ startY: ny + 3, margin:{left:M, right: W/2 + 2}, head:[['Kategoria','Wpisy','Kwota']], body: byCat.map(x => [x.c.name, x.it.length, pdfMoney(x.p + x.l)]),
    foot:[['Razem', list.length, pdfMoney(total)]], styles:{font:'DejaVu', fontSize:8, cellPadding:1.6}, headStyles:{fillColor:ACC, textColor:255, fontStyle:'bold'}, footStyles:{fillColor:[244,245,247], textColor:20, fontStyle:'bold'},
    columnStyles:{1:{halign:'center', cellWidth:14}, 2:{halign:'right', cellWidth:28}}, didDrawCell: d => { if (d.section === 'body' && d.column.index === 0) { const c = byCat[d.row.index].c.color; doc.setFillColor(c); doc.rect(d.cell.x, d.cell.y, 1.2, d.cell.height, 'F'); } } });
  const leftEnd = doc.lastAutoTable.finalY; const leftEndPage = doc.getNumberOfPages();
  doc.setPage(sumStartPage);
  const years = [...new Set(list.map(e => e.date.slice(0,4)))].sort();
  doc.autoTable({ startY: ny + 3, margin:{left: W/2 + 4, right: M}, head:[['Rok','Części','Robocizna','Razem']], body: years.map(y => { const it = list.filter(e => e.date.startsWith(y)); return [y, pdfMoney(sum(it, partsCost)), pdfMoney(sum(it, e => e.labor)), pdfMoney(sum(it, entryTotal))]; }),
    foot:[['Razem', pdfMoney(parts), pdfMoney(labor), pdfMoney(total)]], styles:{font:'DejaVu', fontSize:8, cellPadding:1.6}, headStyles:{fillColor:DARK, textColor:255, fontStyle:'bold'}, footStyles:{fillColor:[244,245,247], textColor:20, fontStyle:'bold'},
    columnStyles:{1:{halign:'right'}, 2:{halign:'right'}, 3:{halign:'right'}} });
  const sameEnd = doc.getNumberOfPages() === leftEndPage && leftEndPage === sumStartPage; doc.setPage(doc.getNumberOfPages());
  let sy = (sameEnd ? Math.max(leftEnd, doc.lastAutoTable.finalY) : doc.lastAutoTable.finalY) + 6;
  if (sy < H - 40) { doc.setFont('DejaVu','normal'); doc.setFontSize(8.5); doc.setTextColor(...GREY);
    const kms = list.map(e => e.km); const kr = kms.length > 1 ? Math.max(...kms) - Math.min(...kms) : 0;
    doc.text(`Udział części: ${total?Math.round(parts/total*100):0}%  ·  udział robocizny: ${total?Math.round(labor/total*100):0}%${kr>0?`  ·  koszt na 1000 km: ${pdfMoney(total/kr*1000)}`:''}`, M, sy); }
  // Terminy formalne
  const vdocs = allDocs(v.id);
  if (vdocs.length) {
    let ty = sy + 12; if (ty > H - 50) { doc.addPage(); ty = 20; }
    doc.setFont('DejaVu','bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text('Terminy formalne', M, ty);
    doc.autoTable({ startY: ty + 3, margin:{left:M, right:M, top:16, bottom:16}, head:[['Rodzaj','Ważne do','Status','Numer','Firma','Koszt']],
      body: vdocs.map(x => [x.d.name || docType(x.d).name, fmtDate(x.d.validUntil), `${DOC_STATUS_TXT[x.i.status]} (${countdown(x.i.daysLeft).txt})`, x.d.number || '—', x.d.company || '—', x.d.cost ? pdfMoney(x.d.cost) : '—']),
      styles:{font:'DejaVu', fontSize:8, cellPadding:1.6, lineColor:[225,228,233], lineWidth:0.15}, headStyles:{fillColor:[60,66,78], textColor:255, fontStyle:'bold'},
      columnStyles:{1:{cellWidth:20}, 5:{halign:'right', cellWidth:22}},
      didParseCell: dd => { if (dd.section === 'body' && dd.column.index === 2) { const st = vdocs[dd.row.index].i.status; dd.cell.styles.textColor = st === 'overdue' ? [220,38,38] : st === 'soon' ? [217,119,6] : [22,163,74]; } } });
  }
  // Zdjęcia i uwagi
  doc.addPage(); let py = 20;
  doc.setFont('DejaVu','bold'); doc.setFontSize(13); doc.setTextColor(20); doc.text('Zdjęcia i uwagi', M, py); py += 6;
  const photos = list.flatMap(e => (e.attachments||[]).filter(a => a.type.startsWith('image/')).map(a => ({a, e}))).slice(0, 9);
  const cw = (W - 2*M - 8) / 3, ch = 44;
  const slots = photos.length ? photos : Array.from({length:3}, () => null);
  for (let k = 0; k < slots.length; k++) {
    const x = M + (k % 3) * (cw + 4), yy = py + Math.floor(k / 3) * (ch + 12);
    doc.setDrawColor(210,214,220); doc.setLineWidth(0.3); doc.roundedRect(x, yy, cw, ch, 1.5, 1.5, 'S');
    const s = slots[k];
    if (s) { try { const im = await loadImg(s.a.data); const kk = Math.min((cw-2)/im.width, (ch-2)/im.height); const w = im.width*kk, h = im.height*kk; doc.addImage(s.a.data, imgFmt(s.a.data), x + (cw-w)/2, yy + (ch-h)/2, w, h); } catch {}
      doc.setFont('DejaVu','normal'); doc.setFontSize(7); doc.setTextColor(...GREY); doc.text(doc.splitTextToSize(`${fmtDate(s.e.date)} · ${s.e.name}`, cw)[0], x, yy + ch + 4); }
    else { doc.setFont('DejaVu','normal'); doc.setFontSize(8); doc.setTextColor(170); doc.text('Miejsce na zdjęcie', x + cw/2, yy + ch/2, {align:'center'}); }
  }
  py += Math.ceil(slots.length / 3) * (ch + 12) + 4;
  if (v.notes) { doc.setFont('DejaVu','bold'); doc.setFontSize(10); doc.setTextColor(20); doc.text('Informacje o pojeździe', M, py); py += 5; doc.setFont('DejaVu','normal'); doc.setFontSize(8.5); doc.setTextColor(60); const lines = doc.splitTextToSize(v.notes, W - 2*M); doc.text(lines, M, py); py += lines.length * 4 + 4; }
  doc.setFont('DejaVu','bold'); doc.setFontSize(10); doc.setTextColor(20); doc.text('Uwagi', M, py); py += 3;
  doc.setDrawColor(215,218,224); doc.setLineWidth(0.25); for (let ly = py + 8; ly < H - 40; ly += 8) doc.line(M, ly, W - M, ly);
  doc.setFontSize(8.5); doc.setFont('DejaVu','normal'); doc.setTextColor(...GREY); doc.text('Data i podpis: ..............................................', M, H - 24); doc.text('Pieczątka warsztatu:', W/2 + 10, H - 24);
  // Stopki
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) { doc.setPage(p); doc.setDrawColor(...ACC); doc.setLineWidth(0.5); doc.line(M, H - 12, W - M, H - 12);
    doc.setFont('DejaVu','normal'); doc.setFontSize(7.5); doc.setTextColor(...GREY); doc.text(`${vName(v)} · ${v.plate||''}${v.vin?' · VIN '+v.vin:''}`, M, H - 7.5);
    doc.text('MÓJ GARAŻ · PM MIKER STUDIO', W/2 + 8, H - 7.5, {align:'center'}); doc.text(`Strona ${p} z ${n}`, W - M, H - 7.5, {align:'right'}); }
  doc.save(`Ksiazka_serwisowa_${slug(vName(v))}_${slug(v.plate||'')}_${todayISO()}.pdf`);
  toast('Wygenerowano książkę serwisową PDF.');
}

async function exportPNG(vid, from, to){
  const v = getV(vid); const list = entriesFor(vid, from, to).sort(sortAsc);
  const parts = sum(list, partsCost), labor = sum(list, e => e.labor), total = parts + labor;
  const byCat = CATEGORIES.map(c => ({c, t: sum(list.filter(e => e.category === c.id), entryTotal)})).filter(x => x.t > 0).sort((a,b) => b.t - a.t);
  const maxC = byCat[0]?.t || 1;
  const stage = $('#renderStage');
  stage.innerHTML = `<div id="pngCard" style="width:1240px;padding:48px;background:#0f1115;color:#eceef1;font-family:'Segoe UI',system-ui,Roboto,Arial,sans-serif;box-sizing:border-box">
    <div style="display:flex;align-items:center;gap:28px;padding-bottom:26px;border-bottom:3px solid #ff5a1f">
      ${v.photo ? `<img src="${v.photo}" style="width:230px;height:150px;object-fit:cover;border-radius:14px">` : `<div style="width:230px;height:150px;border-radius:14px;background:linear-gradient(135deg,#262b35,#1a1e25);display:flex;align-items:center;justify-content:center;color:#5c6470"><div style="width:150px;height:70px">${CAR_SVG.replace('<svg ','<svg width="150" height="69" ')}</div></div>`}
      <div style="flex:1"><div style="font-size:14px;letter-spacing:.25em;color:#ff7a3f;font-weight:800">HISTORIA SERWISOWA</div>
        <div style="font-size:42px;font-weight:800;margin:6px 0 4px">${esc(vName(v))} <span style="color:#98a2b0;font-weight:600">${esc(v.year)}</span></div>
        <div style="font-size:17px;color:#98a2b0">${esc([v.engine, v.capacity?v.capacity+' cm³':'', v.power?v.power+' KM':'', v.fuel].filter(Boolean).join(' · '))}</div>
        <div style="font-size:15px;color:#6b7480;margin-top:6px">${v.vin?'VIN '+esc(v.vin)+' · ':''}Przebieg ${fmtKm(v.km)} · Okres: ${periodText(from,to)}</div></div>
      ${v.plate?`<div style="display:flex;border:2px solid #111;border-radius:7px;overflow:hidden;background:#fff;color:#111;font:800 26px/1 Consolas,monospace;letter-spacing:.08em"><div style="background:#0a3d91;color:#ffd200;font-size:12px;padding:6px 6px;display:flex;align-items:flex-end">PL</div><div style="padding:12px 14px">${esc(v.plate)}</div></div>`:''}
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin:26px 0">
      ${[['Wpisy', String(list.length)], ['Części', fmtPLN(parts)], ['Robocizna', fmtPLN(labor)], ['Razem', fmtPLN(total)]].map(([l, val], k) => `<div style="background:${k===3?'linear-gradient(135deg,#ff5a1f,#ff8a3d)':'#181b21'};border:1px solid ${k===3?'transparent':'#2b313c'};border-radius:16px;padding:18px 20px"><div style="font-size:13px;text-transform:uppercase;letter-spacing:.1em;color:${k===3?'#fff':'#98a2b0'};font-weight:700">${l}</div><div style="font-size:30px;font-weight:800;margin-top:6px">${val}</div></div>`).join('')}
    </div>
    <table style="width:100%;border-collapse:collapse;font-size:15px">
      <thead><tr style="background:#1e222a;color:#98a2b0;text-transform:uppercase;font-size:12px;letter-spacing:.06em">${['Data','Przebieg','Kategoria','Czynność / część','Producent / nr','Koszt'].map((h,k) => `<th style="padding:12px 12px;text-align:${k===1||k===5?'right':'left'}">${h}</th>`).join('')}</tr></thead>
      <tbody>${list.map((e, k) => `<tr style="background:${k%2?'#14171c':'#111318'};border-bottom:1px solid #22262e"><td style="padding:11px 12px;white-space:nowrap">${fmtDate(e.date)}</td><td style="padding:11px 12px;text-align:right;white-space:nowrap">${fmtKm(e.km)}</td><td style="padding:11px 12px;white-space:nowrap"><span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${catColor(e.category)};margin-right:8px"></span>${esc(catName(e.category))}</td><td style="padding:11px 12px;font-weight:650">${esc(e.name)}${e.place==='warsztat'&&e.workshop?`<div style="font-size:12.5px;color:#6b7480;font-weight:400">${esc(e.workshop)}</div>`:''}</td><td style="padding:11px 12px;color:#98a2b0;font-size:13.5px">${esc([e.manufacturer, e.partNo].filter(Boolean).join(' · ') || '—')}</td><td style="padding:11px 12px;text-align:right;font-weight:800;white-space:nowrap">${fmtPLN(entryTotal(e))}</td></tr>`).join('') || `<tr><td colspan="6" style="padding:30px;text-align:center;color:#98a2b0">Brak wpisów w wybranym okresie</td></tr>`}</tbody>
    </table>
    ${byCat.length ? `<div style="margin-top:30px"><div style="font-size:18px;font-weight:800;margin-bottom:14px">Koszty według kategorii</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px 40px">${byCat.map(x => `<div><div style="display:flex;justify-content:space-between;font-size:14px;margin-bottom:5px"><span>${esc(x.c.name)}</span><b>${fmtPLN(x.t)}</b></div><div style="height:9px;border-radius:9px;background:#22262e"><div style="height:9px;border-radius:9px;width:${Math.max(2, x.t/maxC*100)}%;background:${x.c.color}"></div></div></div>`).join('')}</div></div>` : ''}
    <div style="display:flex;justify-content:space-between;margin-top:34px;padding-top:16px;border-top:1px solid #2b313c;color:#6b7480;font-size:13px"><span style="display:flex;align-items:center;gap:14px"><img src="${LOGO_DATA}" style="height:58px;border-radius:8px"><span><b style="color:#ff7a3f">MÓJ GARAŻ</b> · elektroniczny dziennik serwisowy<br>PM MIKER STUDIO · Pomysły zmieniam w kod</span></span><span style="align-self:flex-end">Wygenerowano ${fmtDate(todayISO())}</span></div>
  </div>`;
  const el = $('#pngCard'); await Promise.all($$('img', el).map(i => i.complete ? 1 : new Promise(r => { i.onload = i.onerror = r; })));
  const canvas = await html2canvas(el, { backgroundColor:'#0f1115', scale: 1.5, logging:false, useCORS:true });
  stage.innerHTML = '';
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  downloadBlob(blob, `Historia_serwisowa_${slug(vName(v))}_${from||'start'}_${to||todayISO()}.png`);
  toast('Wygenerowano grafikę PNG.');
}

const XL_MONEY = '#,##0.00 "zł"';
const xlSerial = iso => { const [y,m,d] = iso.split('-').map(Number); return (Date.UTC(y, m-1, d) - Date.UTC(1899, 11, 30)) / 86400000; };
function exportXLSX(){
  const wb = XLSX.utils.book_new(); const used = new Set();
  const sheetName = base => { let s = base.replace(/[\[\]:*?\/\\]/g, '').slice(0, 28) || 'Arkusz'; let n = s, k = 2; while (used.has(n.toLowerCase())) n = `${s.slice(0,26)} ${k++}`; used.add(n.toLowerCase()); return n; };
  const qn = n => `'${n.replace(/'/g, "''")}'`;
  const head = ['Lp.','Data','Przebieg [km]','Kategoria','Czynność / część','Producent','Nr katalogowy','Ilość','Cena jedn. [zł]','Części [zł]','Robocizna [zł]','Razem [zł]','Miejsce','Warsztat','Opis'];
  const sumName = sheetName('Podsumowanie');
  const vSheets = [];
  for (const v of state.vehicles) {
    const list = entriesFor(v.id).sort(sortAsc); const name = sheetName(`${vName(v)} ${v.plate||''}`.trim());
    const aoa = [head, ...list.map((e, i) => [i+1, null, e.km, catName(e.category), e.name, e.manufacturer||'', e.partNo||'', e.qty, e.partPrice, null, e.labor, null, placeName(e), e.workshop||'', e.description||''])];
    aoa.push(['', 'RAZEM', '', '', '', '', '', '', '', null, null, null]);
    const ws = XLSX.utils.aoa_to_sheet(aoa); const n = list.length, tr = n + 2;
    list.forEach((e, i) => { const r = i + 2;
      ws['B'+r] = { t:'n', v:xlSerial(e.date), z:'dd.mm.yyyy' }; ws['C'+r].z = '#,##0';
      ws['I'+r].z = XL_MONEY; ws['K'+r].z = XL_MONEY;
      ws['J'+r] = { t:'n', v:partsCost(e), f:`H${r}*I${r}`, z:XL_MONEY }; ws['L'+r] = { t:'n', v:entryTotal(e), f:`J${r}+K${r}`, z:XL_MONEY }; });
    const P = sum(list, partsCost), L = sum(list, e => e.labor);
    ws['J'+tr] = n ? { t:'n', v:round2(P), f:`SUM(J2:J${tr-1})`, z:XL_MONEY } : { t:'n', v:0, z:XL_MONEY };
    ws['K'+tr] = n ? { t:'n', v:round2(L), f:`SUM(K2:K${tr-1})`, z:XL_MONEY } : { t:'n', v:0, z:XL_MONEY };
    ws['L'+tr] = n ? { t:'n', v:round2(P+L), f:`SUM(L2:L${tr-1})`, z:XL_MONEY } : { t:'n', v:0, z:XL_MONEY };
    ws['!ref'] = XLSX.utils.encode_range({s:{r:0,c:0}, e:{r:tr-1, c:14}});
    ws['!cols'] = [5,11,12,20,38,16,18,7,13,13,13,13,13,22,40].map(w => ({wch:w}));
    ws['!autofilter'] = { ref: `A1:O${Math.max(1, tr-1)}` };
    vSheets.push({ v, ws, name, tr, n, P, L });
  }
  // Podsumowanie
  const sAoa = [['MÓJ GARAŻ – podsumowanie kosztów'], [`Wygenerowano: ${fmtDate(todayISO())}`], [],
    ['Pojazd','Rok','Nr rejestracyjny','VIN','Paliwo','Przebieg [km]','Liczba wpisów','Części [zł]','Robocizna [zł]','Razem [zł]']];
  vSheets.forEach(s => sAoa.push([vName(s.v), s.v.year, s.v.plate||'', s.v.vin||'', s.v.fuel||'', s.v.km, s.n, null, null, null]));
  const totRow = sAoa.length + 1; sAoa.push(['RAZEM', '', '', '', '', '', null, null, null, null]);
  const wsS = XLSX.utils.aoa_to_sheet(sAoa);
  vSheets.forEach((s, k) => { const r = 5 + k; wsS['F'+r].z = '#,##0';
    wsS['H'+r] = { t:'n', v:round2(s.P), f:`${qn(s.name)}!J${s.tr}`, z:XL_MONEY }; wsS['I'+r] = { t:'n', v:round2(s.L), f:`${qn(s.name)}!K${s.tr}`, z:XL_MONEY }; wsS['J'+r] = { t:'n', v:round2(s.P+s.L), f:`H${r}+I${r}`, z:XL_MONEY }; });
  const lastV = 4 + vSheets.length; const allP = sum(vSheets, s => s.P), allL = sum(vSheets, s => s.L);
  wsS['G'+totRow] = { t:'n', v:sum(vSheets, s => s.n), f: vSheets.length ? `SUM(G5:G${lastV})` : undefined };
  wsS['H'+totRow] = { t:'n', v:round2(allP), f: vSheets.length ? `SUM(H5:H${lastV})` : undefined, z:XL_MONEY };
  wsS['I'+totRow] = { t:'n', v:round2(allL), f: vSheets.length ? `SUM(I5:I${lastV})` : undefined, z:XL_MONEY };
  wsS['J'+totRow] = { t:'n', v:round2(allP+allL), f: vSheets.length ? `SUM(J5:J${lastV})` : undefined, z:XL_MONEY };
  // Kategorie × pojazdy
  let r0 = totRow + 3; const all = state.entries.filter(e => getV(e.vehicleId));
  XLSX.utils.sheet_add_aoa(wsS, [['Koszty według kategorii [zł]'], ['Kategoria', ...vSheets.map(s => vName(s.v)), 'Razem']], {origin:`A${r0}`});
  const cats = CATEGORIES.filter(c => all.some(e => e.category === c.id));
  cats.forEach((c, i) => { const row = [c.name, ...vSheets.map(s => round2(sum(all.filter(e => e.vehicleId === s.v.id && e.category === c.id), entryTotal))), round2(sum(all.filter(e => e.category === c.id), entryTotal))];
    XLSX.utils.sheet_add_aoa(wsS, [row], {origin:`A${r0 + 2 + i}`}); for (let k = 1; k < row.length; k++) wsS[XLSX.utils.encode_cell({r:r0 + 1 + i, c:k})].z = XL_MONEY; });
  // Lata × pojazdy
  r0 = r0 + 2 + cats.length + 2; const yrs = [...new Set(all.map(e => e.date.slice(0,4)))].sort();
  XLSX.utils.sheet_add_aoa(wsS, [['Koszty według lat [zł]'], ['Rok', ...vSheets.map(s => vName(s.v)), 'Razem']], {origin:`A${r0}`});
  yrs.forEach((y, i) => { const row = [+y, ...vSheets.map(s => round2(sum(all.filter(e => e.vehicleId === s.v.id && e.date.startsWith(y)), entryTotal))), round2(sum(all.filter(e => e.date.startsWith(y)), entryTotal))];
    XLSX.utils.sheet_add_aoa(wsS, [row], {origin:`A${r0 + 2 + i}`}); for (let k = 1; k < row.length; k++) wsS[XLSX.utils.encode_cell({r:r0 + 1 + i, c:k})].z = XL_MONEY; });
  wsS['!cols'] = [26,14,16,20,16,14,14,16,16,16].map(w => ({wch:w}));
  wsS['!merges'] = [{s:{r:0,c:0}, e:{r:0,c:5}}];
  XLSX.utils.book_append_sheet(wb, wsS, sumName);
  vSheets.forEach(s => XLSX.utils.book_append_sheet(wb, s.ws, s.name));
  // Wszystkie wpisy (płaska tabela)
  const flat = [['Pojazd','Nr rej.','Data','Przebieg [km]','Kategoria','Czynność / część','Producent','Nr katalogowy','Ilość','Cena jedn. [zł]','Części [zł]','Robocizna [zł]','Razem [zł]','Miejsce','Warsztat','Opis']];
  const allSorted = [...all].sort(sortAsc);
  allSorted.forEach(e => { const v = getV(e.vehicleId); flat.push([vName(v), v.plate||'', null, e.km, catName(e.category), e.name, e.manufacturer||'', e.partNo||'', e.qty, e.partPrice, partsCost(e), e.labor, entryTotal(e), placeName(e), e.workshop||'', e.description||'']); });
  const wsF = XLSX.utils.aoa_to_sheet(flat);
  allSorted.forEach((e, i) => { const r = i + 2; wsF['C'+r] = { t:'n', v:xlSerial(e.date), z:'dd.mm.yyyy' }; wsF['D'+r].z = '#,##0'; ['J','K','L','M'].forEach(c => wsF[c+r].z = XL_MONEY); });
  wsF['!ref'] = XLSX.utils.encode_range({s:{r:0,c:0}, e:{r:Math.max(0, allSorted.length), c:15}});
  wsF['!cols'] = [22,12,11,12,20,38,16,18,7,13,13,13,13,13,22,40].map(w => ({wch:w})); wsF['!autofilter'] = { ref:`A1:P${allSorted.length + 1}` };
  XLSX.utils.book_append_sheet(wb, wsF, sheetName('Wszystkie wpisy'));
  // Przypomnienia
  const dAoa = [['Pojazd','Nr rej.','Rodzaj','Nazwa','Ważne do','Dni do terminu','Status','Numer','Firma','Koszt [zł]','Uwagi','Poprzednie okresy']];
  allDocs().forEach(x => dAoa.push([vName(x.v), x.v.plate || '', docType(x.d).name, x.d.name || '', fmtDate(x.d.validUntil), x.i.daysLeft, DOC_STATUS_TXT[x.i.status], x.d.number || '', x.d.company || '', x.d.cost ?? '', x.d.notes || '', (x.d.history || []).map(h => `do ${fmtDate(h.validUntil)}${h.cost ? ' (' + fmtPLN(h.cost) + ')' : ''}`).join('; ')]));
  const wsD = XLSX.utils.aoa_to_sheet(dAoa); wsD['!cols'] = [20,12,26,22,12,14,16,22,22,12,30,40].map(w => ({wch:w}));
  XLSX.utils.book_append_sheet(wb, wsD, sheetName('Terminy formalne'));
  const rAoa = [['Pojazd','Przypomnienie','Kategoria','Interwał [km]','Interwał [mies.]','Ostatnio – data','Ostatnio – przebieg','Następna – data','Następna – przebieg','Prognoza wg przebiegu','Status']];
  state.reminders.filter(r => getV(r.vehicleId)).forEach(r => { const i = reminderInfo(r); rAoa.push([vName(i.v), r.name, catName(r.category), r.intervalKm || '', r.intervalMonths || '', i.baseDate ? fmtDate(i.baseDate) : '', i.baseKm ?? '', i.nextDate ? fmtDate(i.nextDate) : '', i.nextKm ?? '', i.forecastDate ? fmtDate(i.forecastDate) : '', STATUS_TXT[i.status]]); });
  const wsR = XLSX.utils.aoa_to_sheet(rAoa); wsR['!cols'] = [22,32,20,13,13,14,15,14,15,18,18].map(w => ({wch:w}));
  XLSX.utils.book_append_sheet(wb, wsR, sheetName('Przypomnienia'));
  XLSX.writeFile(wb, `MojGaraz_historia_${todayISO()}.xlsx`, { compression:true });
  toast('Wygenerowano plik XLSX.');
}
function exportCSVDialog(){
  const m = openModal({ title:'Eksport CSV', guard:false, body:`<form id="cf">${fSelect('vehicle','Zakres', vehicleOptions(true, 'Wszystkie pojazdy'), expF.vehicle)}</form><p class="hint">Separator: średnik, przecinek dziesiętny, kodowanie UTF-8 – plik otworzy się poprawnie w polskim Excelu.</p>`,
    foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="cGo">${ic('download')}Pobierz CSV</button>`,
    onMount(el){ $('#cGo', el).onclick = () => { exportCSV(formData($('#cf', el)).vehicle); m.close(); }; }});
}
function exportCSV(vid){
  const list = state.entries.filter(e => getV(e.vehicleId) && (!vid || e.vehicleId === vid)).sort(sortAsc);
  const q = s => { s = String(s ?? ''); return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const n2 = n => (round2(n)).toFixed(2).replace('.', ',');
  const rows = [['Pojazd','Nr rejestracyjny','Data','Przebieg [km]','Kategoria','Czynność / część','Producent','Nr katalogowy','Ilość','Cena jedn. [zł]','Części [zł]','Robocizna [zł]','Razem [zł]','Miejsce','Warsztat','Opis'],
    ...list.map(e => { const v = getV(e.vehicleId); return [vName(v), v.plate, fmtDate(e.date), e.km, catName(e.category), e.name, e.manufacturer, e.partNo, numStr(e.qty), n2(e.partPrice), n2(partsCost(e)), n2(e.labor), n2(entryTotal(e)), placeName(e), e.workshop, e.description]; })];
  const csv = '﻿' + rows.map(r => r.map(q).join(';')).join('\r\n');
  const v = getV(vid);
  downloadBlob(new Blob([csv], {type:'text/csv;charset=utf-8'}), `MojGaraz_${v ? slug(vName(v)) : 'wszystkie'}_${todayISO()}.csv`);
  toast('Wygenerowano plik CSV.');
}

/* =========================================================
   IMPORT HISTORII (XLSX / XLS / CSV)
   ========================================================= */
const IMPORT_FIELDS = [
  {key:'date', label:'Data *', syn:['data','data wykonania','data naprawy','date','dzień','dzien']},
  {key:'km', label:'Przebieg [km] *', syn:['przebieg','przebieg [km]','km','licznik','stan licznika','mileage','odometer']},
  {key:'name', label:'Część / usługa *', syn:['czynność / część','czynnosc / czesc','część','czesc','usługa','usluga','nazwa','opis czynności','czynność','naprawa','wykonano','część / usługa']},
  {key:'category', label:'Kategoria', syn:['kategoria','rodzaj','typ','category']},
  {key:'manufacturer', label:'Producent', syn:['producent','marka części','firma','manufacturer','brand']},
  {key:'partNo', label:'Nr katalogowy', syn:['nr katalogowy','numer katalogowy','nr kat.','nr części','numer części','indeks','part number','oe']},
  {key:'qty', label:'Ilość', syn:['ilość','ilosc','szt','szt.','ilość szt.','qty']},
  {key:'partPrice', label:'Cena jedn. części', syn:['cena jedn. [zł]','cena jedn.','cena jednostkowa','cena za szt.','cena części','cena czesci','cena']},
  {key:'partsTotal', label:'Części razem', syn:['części [zł]','części razem','koszt części','czesci']},
  {key:'labor', label:'Robocizna', syn:['robocizna [zł]','robocizna','koszt robocizny','usługa [zł]','labor']},
  {key:'total', label:'Razem (łącznie)', syn:['razem [zł]','razem','łącznie','lacznie','koszt','kwota','suma','total','koszt całkowity']},
  {key:'place', label:'Miejsce', syn:['miejsce','gdzie','miejsce wykonania']},
  {key:'workshop', label:'Warsztat', syn:['warsztat','nazwa warsztatu','serwis','mechanik']},
  {key:'description', label:'Opis / uwagi', syn:['opis','uwagi','notatki','komentarz','opis dodatkowy']},
  {key:'vehicle', label:'Pojazd / nr rej.', syn:['nr rej.','nr rejestracyjny','numer rejestracyjny','rejestracja','pojazd','samochód','samochod','auto']},
];
const normH = s => String(s ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
function parseCSV(text){
  const first = text.split(/\r?\n/).find(l => l.trim()) || '';
  const cnt = ch => (first.match(new RegExp('\\' + ch, 'g')) || []).length;
  const FS = [';', '\t', ',', '|'].map(c => [c, cnt(c)]).sort((a,b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i+1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === FS) { row.push(cur); cur = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i+1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
async function readImportFile(file){
  const buf = await file.arrayBuffer(); const isCSV = /\.(csv|txt)$/i.test(file.name) || /text\/csv/.test(file.type);
  if (isCSV) {
    let text; try { text = new TextDecoder('utf-8', {fatal:true}).decode(buf); } catch { text = new TextDecoder('windows-1250').decode(buf); }
    return [{ name: file.name, rows: parseCSV(text.replace(/^\ufeff/, '')) }];
  }
  const wb = XLSX.read(buf, {type:'array'});
  return wb.SheetNames.map(n => ({ name:n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], {header:1, raw:true, defval:''}).filter(r => r.some(x => String(x).trim() !== '')) }));
}
function detectHeader(rows){
  let best = {row:0, score:-1, map:{}};
  for (let r = 0; r < Math.min(rows.length, 12); r++) {
    const map = {}; let score = 0;
    rows[r].forEach((h, c) => { const n = normH(h); if (!n) return;
      const f = IMPORT_FIELDS.find(f => !(f.key in map) && f.syn.some(sy => n === sy)) || IMPORT_FIELDS.find(f => !(f.key in map) && f.syn.some(sy => sy.length > 3 && n.startsWith(sy)));
      if (f) { map[f.key] = c; score++; } });
    if (score > best.score) best = {row:r, score, map};
  }
  return best;
}
function parseImpDate(v){
  if (v === '' || v == null) return null;
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}-${pad(d.getUTCDate())}`; }
  const s = String(v).trim(); let m;
  if ((m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s))) return parseDatePL(`${pad(m[3])}.${pad(m[2])}.${m[1]}`);
  if ((m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4})/.exec(s))) return parseDatePL(`${pad(m[1])}.${pad(m[2])}.${m[3]}`);
  if ((m = /^(\d{1,2})[-./](\d{1,2})[-./](\d{2})$/.exec(s))) return parseDatePL(`${pad(m[1])}.${pad(m[2])}.20${m[3]}`);
  return null;
}
function parseImpNum(v){
  if (v === '' || v == null) return null; if (typeof v === 'number') return v;
  let s = String(v).replace(/[^\d,.\-]/g, ''); if (!s || s === '-') return null;
  if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (s.includes(',')) s = s.replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s); return isNaN(n) ? null : n;
}
const CAT_HINTS = [[/filtr\w* oleju|filtr oleju/,'filtr_oleju'],[/filtr\w* powietrz/,'filtr_powietrza'],[/kabin/,'filtr_kabinowy'],[/filtr\w* paliw/,'filtr_paliwa'],[/rozrz/,'rozrzad'],[/pasek|osprz/,'pasek'],[/klock/,'klocki'],[/tarcz/,'tarcze'],[/płyn\w* ham|plyn\w* ham|dot ?4|dot ?5/,'plyn_ham'],[/chłodn|chlodn|płyn\w* chł|g1[23]/,'plyn_chl'],[/sprzęg|sprzeg|dwumas/,'sprzeglo'],[/amortyz|wahacz|łącznik|lacznik|tuleje|sprężyn|sprezyn|zawiesz|sworz/,'zawieszenie'],[/kierow|maglown|drążek|drazek|końcówk|koncowk|wspomag/,'kierownicze'],[/opon|koła|kola|wyważ|wywaz|felg/,'opony'],[/akumul/,'akumulator'],[/świec|swiec/,'swiece'],[/wydech|tłumik|tlumik|dpf|katalizat/,'wydech'],[/klima/,'klima'],[/skrzyn/,'skrzynia'],[/silnik|uszczelk|egr|turbo|wtrysk|głowic|glowic/,'silnik'],[/olej/,'olej']];
function guessCategory(catText, name){
  const c = normH(catText);
  if (c) { const byName = CATEGORIES.find(x => normH(x.name) === c || x.id === c); if (byName) return byName.id; const part = CATEGORIES.find(x => c.length > 3 && normH(x.name).startsWith(c)); if (part) return part.id; }
  const t = normH(`${catText} ${name}`); const h = CAT_HINTS.find(([re]) => re.test(t)); return h ? h[1] : 'inne';
}
const normPlate = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
function matchVehicle(val){
  const p = normPlate(val); if (p) { const v = state.vehicles.find(v => normPlate(v.plate) === p); if (v) return v; }
  const n = normH(val); return n ? state.vehicles.find(v => normH(vName(v)) === n || normH(`${vName(v)} ${v.plate}`) === n) : null;
}
function buildImportRows(sheet, hdr, map, opts){
  const out = [];
  sheet.rows.slice(hdr + 1).forEach((r, idx) => {
    const g = k => map[k] != null && map[k] !== '' ? r[map[k]] : '';
    const rowNo = hdr + idx + 2; const errs = [];
    const date = parseImpDate(g('date')); const km = parseImpNum(g('km')); const name = String(g('name') ?? '').trim();
    if (!date) errs.push('brak/zła data'); else if (date > todayISO()) errs.push('data z przyszłości');
    if (km == null || km < 0) errs.push('brak przebiegu'); if (!name) errs.push('brak nazwy');
    let v = opts.mode === 'column' ? (matchVehicle(g('vehicle')) || getV(opts.fallback)) : getV(opts.vehicle);
    if (!v) errs.push(`nie dopasowano pojazdu${String(g('vehicle')).trim() ? ' „' + String(g('vehicle')).trim() + '”' : ''}`);
    const qty = parseImpNum(g('qty')) || 1; const labor = parseImpNum(g('labor')) || 0;
    let pp = parseImpNum(g('partPrice')); const pt = parseImpNum(g('partsTotal')), tot = parseImpNum(g('total'));
    if (pp == null && pt != null) pp = pt / qty; if (pp == null && tot != null) pp = Math.max(0, tot - labor) / qty; pp = pp || 0;
    const ws = String(g('workshop') ?? '').trim(); const plc = normH(g('place'));
    const e = { vehicleId: v?.id, date, km: km != null ? Math.round(km) : null, name, category: guessCategory(g('category'), name),
      manufacturer: String(g('manufacturer') ?? '').trim(), partNo: String(g('partNo') ?? '').trim(), qty: round2(qty), partPrice: round2(pp), labor: round2(labor),
      place: (plc.includes('warszt') || plc.includes('serwis') || (ws && !plc.includes('gara'))) ? 'warsztat' : 'garaz', workshop: ws, description: String(g('description') ?? '').trim() };
    const same = x => x.vehicleId === e.vehicleId && x.date === e.date && +x.km === e.km && normH(x.name) === normH(e.name);
    if (!errs.length && state.entries.some(same)) errs.push('już jest w historii');
    else if (!errs.length && out.some(o => !o.errs.length && same(o.e))) errs.push('powtórzony w pliku');
    out.push({ rowNo, e, errs });
  });
  return out;
}
function importDialog(file){
  if (!state.vehicles.length) { toast('Najpierw dodaj pojazd, do którego zaimportujesz historię.', 'warn'); return; }
  readImportFile(file).then(sheets => {
    sheets = sheets.filter(s => s.rows.length > 1); if (!sheets.length) { toast('Plik jest pusty lub nie zawiera tabeli.', 'err'); return; }
    // wybierz arkusz z najlepiej rozpoznanymi nagłówkami
    let si = 0, bestScore = -1; sheets.forEach((s, k) => { const d = detectHeader(s.rows); if (d.score > bestScore && s.rows.length > 1) { bestScore = d.score; si = k; } });
    let det = detectHeader(sheets[si].rows), map = {...det.map}, hdr = det.row;
    const vDef = expF.vehicle || state.vehicles[0].id;
    const m = openModal({ title:`Import: ${esc(file.name)}`, wide:true, guard:false,
      body:`<div class="form-grid">
        ${sheets.length > 1 ? fSelect('sheet','Arkusz', sheets.map((s,k) => ({value:k, label:`${s.name} (${s.rows.length} wierszy)`})), si, {full:true}) : ''}
        ${fSelect('mode','Przypisz wpisy do pojazdu', [{value:'one',label:'Wszystkie do wybranego pojazdu'},{value:'column',label:'Według kolumny „Pojazd / nr rej.”'}], map.vehicle != null ? 'column' : 'one')}
        ${fSelect('vehicle','Pojazd', vehicleOptions(false), vDef)}
        ${fSelect('fallback','Gdy w kolumnie nie rozpoznano pojazdu', [{value:'',label:'— pomiń taki wiersz —'}, ...vehicleOptions(false)], '')}
        <div class="form-sec">Dopasowanie kolumn (sprawdź i popraw w razie potrzeby)</div>
        <div class="full map-grid" id="mapGrid"></div>
        <div class="form-sec">Podgląd</div>
        <div class="full" id="impSum"></div>
        <div class="full" style="overflow:auto;max-height:340px" id="impPrev"></div>
      </div>`,
      foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="impGo">${ic('upload')}Importuj</button>`,
      onMount(el){
        const F = n => $(`[name="${n}"]`, el);
        const drawMap = () => { const head = sheets[si].rows[hdr] || [];
          $('#mapGrid', el).innerHTML = IMPORT_FIELDS.map(f => `<div class="field"><label>${f.label}</label><select class="input" data-map="${f.key}"><option value="">— brak —</option>${head.map((h, c) => `<option value="${c}" ${map[f.key]===c?'selected':''}>${esc(String(h).trim() || 'Kolumna ' + (c+1))}</option>`).join('')}</select></div>`).join(''); };
        let rows = [];
        const preview = () => {
          const col = F('mode').value === 'column'; F('vehicle').closest('.field').style.display = col ? 'none' : ''; F('fallback').closest('.field').style.display = col ? '' : 'none';
          rows = buildImportRows(sheets[si], hdr, map, { mode: F('mode').value, vehicle: F('vehicle').value, fallback: F('fallback').value });
          const ok = rows.filter(r => !r.errs.length), dup = rows.filter(r => r.errs.includes('już jest w historii'));
          $('#impSum', el).innerHTML = `<div class="notice" style="background:var(--surface2);border-color:var(--border)">${ic('info')}<div class="grow">Wiersze z danymi: <b>${rows.length}</b> · do importu: <b style="color:var(--ok)">${ok.length}</b> · pominięte: <b style="color:${rows.length-ok.length?'var(--warn)':'inherit'}">${rows.length - ok.length}</b>${dup.length?` (w tym ${dup.length} duplikatów)`:''} · suma kosztów: <b>${fmtPLN(sum(ok, r => entryTotal(r.e)))}</b></div></div>`;
          $('#impPrev', el).innerHTML = `<table class="tbl"><thead><tr><th>Wiersz</th><th>Data</th><th class="num">Przebieg</th><th>Część / usługa</th><th>Kategoria</th><th>Pojazd</th><th class="num">Razem</th><th>Status</th></tr></thead><tbody>${rows.slice(0, 60).map(r => `<tr><td>${r.rowNo}</td><td class="nowrap">${r.e.date?fmtDate(r.e.date):'—'}</td><td class="num">${r.e.km!=null?fmtKm(r.e.km):'—'}</td><td>${esc(r.e.name||'—')}</td><td>${esc(catName(r.e.category))}</td><td class="nowrap">${esc(vName(getV(r.e.vehicleId)))}</td><td class="num">${fmtPLN(entryTotal(r.e))}</td><td>${r.errs.length?`<span class="status overdue">${esc(r.errs.join(', '))}</span>`:'<span class="status ok">OK</span>'}</td></tr>`).join('')}</tbody></table>${rows.length > 60 ? `<p class="hint">Pokazano 60 z ${rows.length} wierszy.</p>` : ''}`;
          $('#impGo', el).disabled = !ok.length; $('#impGo', el).innerHTML = `${ic('upload')}Importuj ${ok.length} ${plural(ok.length,'wpis','wpisy','wpisów')}`;
        };
        drawMap(); preview();
        $('#mapGrid', el).addEventListener('change', e => { const k = e.target.dataset.map; if (k) { map[k] = e.target.value === '' ? null : +e.target.value; preview(); } });
        F('mode').onchange = preview; F('vehicle').onchange = preview; F('fallback').onchange = preview;
        F('sheet')?.addEventListener('change', () => { si = +F('sheet').value; det = detectHeader(sheets[si].rows); map = {...det.map}; hdr = det.row; drawMap(); preview(); });
        $('#impGo', el).onclick = async () => {
          const ok = rows.filter(r => !r.errs.length); if (!ok.length) return;
          const batch = 'imp-' + uid(); const now = new Date().toISOString();
          const ents = ok.map(r => { const e = { ...r.e, id: uid() + Math.random().toString(36).slice(2,5), importBatch: batch, attachments: [], createdAt: now, updatedAt: now }; e.partsCost = partsCost(e); e.total = entryTotal(e); return e; });
          try {
            await store.putMany('entries', ents);
            const vids = [...new Set(ents.map(e => e.vehicleId))];
            for (const id of vids) { const v = getV(id); const top = ents.filter(e => e.vehicleId === id).sort((a,b) => b.km - a.km)[0]; if (top && top.km > (+v.km || 0)) await store.put('vehicles', {...v, km: top.km, kmDate: top.date, updatedAt: now}); }
            m.close(); await refresh();
            toast(`Zaimportowano ${ents.length} ${plural(ents.length,'wpis','wpisy','wpisów')}.`, 'ok', { label:'Cofnij', fn: async () => { await store.delMany('entries', ents.map(e => e.id)); await refresh(); toast('Cofnięto import.'); } });
          } catch (err) { toast('Błąd importu: ' + err.message, 'err'); }
        };
      }});
  }).catch(err => { console.error(err); toast('Nie udało się odczytać pliku: ' + err.message, 'err'); });
}
function downloadImportTemplate(){
  const aoa = [['Data','Przebieg [km]','Kategoria','Czynność / część','Producent','Nr katalogowy','Ilość','Cena jedn. [zł]','Robocizna [zł]','Miejsce','Warsztat','Opis','Nr rej.'],
    ['15.03.2024', 150200, 'Olej silnikowy', 'Olej 5W-30 4,5 l', 'Castrol', 'EDGE 5W-30', 5, '39,90', 0, 'Własny garaż', '', 'Przykładowy wiersz – usuń go', ''],
    ['02.06.2024', 152800, 'Klocki hamulcowe', 'Klocki hamulcowe przód', 'TRW', 'GDB1234', 1, '180,00', '120,00', 'Warsztat', 'Auto-Serwis', 'Przykładowy wiersz – usuń go', '']];
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!cols'] = [12,14,22,34,16,18,8,14,14,14,20,34,12].map(w => ({wch:w}));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Historia');
  XLSX.writeFile(wb, 'MojGaraz_szablon_importu.xlsx');
}

/* =========================================================
   STATYSTYKI ODWIEDZIN (GoatCounter)
   ========================================================= */
const stats = (() => {
  const code = () => (typeof APP_CONFIG !== 'undefined' && APP_CONFIG && String(APP_CONFIG.goatcounter || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '')) || '';
  const optedOut = () => { try { return localStorage.getItem('mg-nostats') === '1'; } catch { return false; } };
  const enabled = () => code() && location.protocol.startsWith('http') && !optedOut();
  let pending = [];
  return {
    code, optedOut,
    setOptOut(v){ try { v ? localStorage.setItem('mg-nostats', '1') : localStorage.removeItem('mg-nostats'); } catch {} },
    init(){
      if (!enabled()) return;
      window.goatcounter = { no_onload: false };
      const sc = document.createElement('script'); sc.async = true; sc.src = 'https://gc.zgo.at/count.js';
      sc.dataset.goatcounter = `https://${code()}.goatcounter.com/count`;
      sc.onload = () => { const q = pending; pending = []; q.forEach(n => this.view(n)); };
      document.head.appendChild(sc);
    },
    view(name){
      if (!enabled()) return;
      if (!window.goatcounter?.count) { pending.push(name); return; }
      try { window.goatcounter.count({ path: 'ekran-' + name, title: TITLES[name] || name, event: true }); } catch {}
    },
  };
})();

/* =========================================================
   ODCZYT ZDJĘĆ: wspólne elementy
   ========================================================= */
const niceName = s => String(s || '').trim().split(/\s+/).map(w => w.length <= 3 && /^[A-Z0-9]+$/.test(w) ? w : w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
function ocrProgress(box){
  const STAGES = { 'loading tesseract core':'Wczytywanie silnika odczytu…', 'initializing tesseract':'Uruchamianie…', 'loading language traineddata':'Wczytywanie języka polskiego…', 'initializing api':'Uruchamianie…', 'recognizing text':'Odczytywanie tekstu…', 'przygotowanie zdjęcia':'Przygotowanie zdjęcia…' };
  box.innerHTML = `<div class="ocr-prog"><div class="bar"><i style="width:3%"></i></div><span>Przygotowanie… (za pierwszym razem pobierane jest ok. 7 MB – potem działa także offline)</span></div>`;
  return m => { const t = STAGES[m.status]; if (!t) return; const pct = m.status === 'recognizing text' ? 40 + m.progress * 60 : Math.min(40, 5 + (m.progress || 0) * 35);
    const bar = $('.ocr-prog i', box), lab = $('.ocr-prog span', box); if (bar) bar.style.width = Math.round(pct) + '%'; if (lab) lab.textContent = t; };
}
const BRANDS = ['Castrol','Mobil','Shell','Elf','Total','TotalEnergies','Liqui Moly','Motul','Valvoline','Orlen','Platinum','Lotos','Fuchs','Bosch','Filtron','MANN','Mann-Filter','Mahle','Knecht','Purflux','Hengst','UFI','Febi','Lemförder','Lemforder','TRW','ATE','Brembo','Ferodo','Textar','Jurid','Zimmermann','Sachs','Monroe','KYB','Bilstein','Valeo','LuK','Gates','Contitech','Dayco','SKF','INA','NGK','Denso','Champion','Beru','Varta','Exide','Bosch','Osram','Philips','Hella','Michelin','Continental','Goodyear','Dębica','Debica','Hankook','Pirelli','Bridgestone','Nokian','Kleber','Moje Auto','K2','Prestone','Delphi','Magneti Marelli','Meyle','Sidem','Moog','Ruville','Febest','Nissens','Behr','Walker','Bosal','Polmo'];
const findBrand = name => { const n = ' ' + String(name).toLowerCase() + ' '; return BRANDS.find(b => n.includes(' ' + b.toLowerCase() + ' ') || n.includes(' ' + b.toLowerCase())) || ''; };

/* ---------- wpis serwisowy z paragonu ---------- */
function receiptFlow(vehicleId, openPicker){
  if (!state.vehicles.length) { toast('Najpierw dodaj pojazd.', 'warn'); return; }
  const vid0 = getV(vehicleId) ? vehicleId : (hist.vehicle && getV(hist.vehicle) ? hist.vehicle : state.vehicles[0].id);
  let photoFile = null, parsed = null, items = [];
  const m = openModal({ title:'Wpis serwisowy z paragonu', wide:true, guard:true,
    body:`<div id="rcStep1" class="form-grid">
        ${fSelect('rcVehicle','Którego samochodu dotyczy paragon?', vehicleOptions(false), vid0, {req:true, full:true})}
        <div class="full"><label class="upl big-upl">${ic('camera')}<span><b>Zrób zdjęcie paragonu lub faktury</b><br><span class="small muted">albo wybierz zdjęcie z galerii</span></span><input type="file" accept="image/*" id="rcIn"></label>
        <div class="hint mt">Wskazówki: połóż paragon płasko, fotografuj z góry przy dobrym świetle, cały paragon w kadrze. Odczyt odbywa się na tym urządzeniu.</div></div>
        <div class="full" id="rcProg"></div>
      </div><div id="rcStep2"></div>`,
    foot:`<button class="btn" data-cancel>Anuluj</button><button class="btn primary" id="rcSave" disabled>${ic('check')}Zapisz w historii</button>`,
    onMount(el){
      const input = $('#rcIn', el);
      input.onchange = async () => { const f = input.files[0]; input.value = ''; if (!f) return;
        photoFile = f; m.dirty = true;
        try {
          const text = await OCR.recognize(f, ocrProgress($('#rcProg', el)));
          parsed = OCR.parseReceipt(text);
          $('#rcProg', el).innerHTML = '';
          renderReview(el, text);
        } catch (err) { console.error(err); $('#rcProg', el).innerHTML = `<div class="notice">${ic('alert')}<div class="grow">${esc(err.message)}</div></div>`; }
      };
      if (openPicker) input.click();
    }});

  function renderReview(el, text){
    const v = getV($('[name=rcVehicle]', el).value);
    const p = parsed;
    const shopIsWorkshop = /serwis|warsztat|mechani|wulkaniz|auto-?serwis|stacja kontroli|diagnost/i.test(p.shop);
    items = (p.items.length ? p.items : [{ name: '', qty: 1, unit: p.total || 0, value: p.total || 0 }]).map(it => ({ inc: true, name: it.name, qty: it.qty || 1, unit: round2(it.unit ?? it.value ?? 0), category: guessCategory('', it.name), manufacturer: findBrand(it.name), labor: false }));
    const found = [p.date && 'data', p.total != null && 'suma', p.items.length && `${p.items.length} ${plural(p.items.length,'pozycja','pozycje','pozycji')}`, p.shop && 'sprzedawca'].filter(Boolean);
    $('#rcStep2', el).innerHTML = `
      <div class="notice ${found.length >= 3 ? 'ok-n' : ''} mt">${ic(found.length >= 3 ? 'check' : 'alert')}<div class="grow"><b>Odczytano: ${found.join(', ') || 'niewiele danych'}.</b> Sprawdź i popraw wszystko poniżej – nic nie zostanie zapisane, dopóki nie klikniesz „Zapisz w historii”.</div></div>
      <div class="rc-photo mt"><img src="${URL.createObjectURL(photoFile)}" alt="Paragon"></div>
      <form id="rcForm" class="form-grid mt" novalidate>
        ${fDate('date','Data', p.date || todayISO(), {req:true})}${fText('km','Przebieg [km]', v.km, {req:true, mode:'numeric', hint:`Aktualny przebieg: ${fmtKm(v.km)} – na paragonie go nie ma, popraw jeśli trzeba.`})}
        ${fText('shop','Sprzedawca / warsztat', p.shop, {})}
        <div class="field"><span class="lbl">Gdzie wykonano?</span><div class="seg"><label><input type="radio" name="place" value="garaz" ${!shopIsWorkshop?'checked':''}>${ic('home')}Własny garaż</label><label><input type="radio" name="place" value="warsztat" ${shopIsWorkshop?'checked':''}>${ic('wrench')}Warsztat</label></div></div>
        <div class="field full"><span class="lbl">Jak zapisać?</span><div class="seg"><label><input type="radio" name="mode" value="items" ${items.length > 1 ? 'checked' : ''}>Osobny wpis dla każdej pozycji</label><label><input type="radio" name="mode" value="one" ${items.length <= 1 ? 'checked' : ''}>Jeden wpis (cały paragon)</label></div></div>
        <div class="full"><div class="lbl small muted" style="margin-bottom:6px">Pozycje z paragonu – kolejno: nazwa, ilość, cena za szt. [zł], kategoria, producent. Popraw wszystko, co odczytano błędnie.</div><div id="rcItems"></div>
          <button type="button" class="btn sm mt" id="rcAdd">${ic('plus')}Dodaj pozycję</button></div>
        <div class="full" id="rcOne"></div>
        <div class="full total-box"><span class="small" id="rcCheck"></span><b id="rcTotal"></b></div>
        ${fArea('description','Opis dodatkowy', [p.shop && `Paragon: ${p.shop}`, p.nip && `NIP: ${p.nip}`].filter(Boolean).join(' · '))}
        <label class="check full"><input type="checkbox" name="attach" checked>Dołącz zdjęcie paragonu do wpisu (jako dokument)</label>
      </form>
      <details class="mt"><summary class="small muted">Pokaż odczytany tekst paragonu</summary><pre class="ocr-raw">${esc(text)}</pre></details>`;
    wireDates(el);
    const form = $('#rcForm', el);
    const catSel = (val, attrs) => `<select ${attrs}>${CATEGORIES.map(c => `<option value="${c.id}" ${c.id===val?'selected':''}>${esc(c.name)}</option>`).join('')}</select>`;
    const drawItems = () => {
      $('#rcItems', el).innerHTML = items.map((it, k) => `<div class="rc-item ${it.inc ? '' : 'off'}" data-k="${k}">
        <label class="check rc-inc" title="Uwzględnij"><input type="checkbox" data-f="inc" ${it.inc?'checked':''}></label>
        <input class="input rc-name" data-f="name" value="${esc(it.name)}" placeholder="Nazwa części / usługi">
        <input class="input rc-qty" data-f="qty" value="${numStr(it.qty)}" inputmode="decimal" aria-label="Ilość" placeholder="Ilość" title="Ilość">
        <input class="input rc-unit" data-f="unit" value="${numStr(it.unit)}" inputmode="decimal" aria-label="Cena za szt." placeholder="Cena/szt." title="Cena za szt. [zł]">
        ${catSel(it.category, 'data-f="category" class="input rc-cat"')}
        <input class="input rc-man" data-f="manufacturer" value="${esc(it.manufacturer)}" placeholder="Producent">
        <label class="check rc-lab" title="To usługa (robocizna)"><input type="checkbox" data-f="labor" ${it.labor?'checked':''}><span class="small">usługa</span></label>
        <button type="button" class="btn icon sm ghost rc-del" data-del="${k}" aria-label="Usuń pozycję">${ic('trash')}</button></div>`).join('') || '<div class="muted small">Brak pozycji – dodaj ręcznie.</div>';
    };
    const oneHTML = () => { const inc = items.filter(i => i.inc); const first = inc[0] || {};
      return `<div class="form-grid">${fText('oneName','Nazwa wpisu', inc.length > 1 ? `${first.name} + ${inc.length - 1} ${plural(inc.length - 1,'pozycja','pozycje','pozycji')}` : (first.name || ''), {req:true})}${fSelect('oneCat','Kategoria', catOptions(false), first.category || 'inne')}</div>`; };
    const calc = () => {
      const inc = items.filter(i => i.inc); const sumAll = round2(sum(inc, i => (parseNum(numStr(i.qty)) || 0) * (parseNum(numStr(i.unit)) || 0)));
      $('#rcTotal', el).textContent = fmtPLN(sumAll);
      const diff = p.total != null ? round2(p.total - sumAll) : null;
      $('#rcCheck', el).innerHTML = p.total == null ? 'Suma pozycji' : Math.abs(diff) < 0.01 ? `${ic('check','sm-ic')} Zgodne z sumą na paragonie (${fmtPLN(p.total)})` : `<span style="color:var(--warn)">${ic('alert','sm-ic')} Suma na paragonie: ${fmtPLN(p.total)} (różnica ${fmtPLN(diff)}) – sprawdź pozycje</span>`;
      $('#rcSave', el).disabled = !inc.length;
    };
    const modeSync = () => { const one = form.querySelector('[name=mode]:checked').value === 'one'; $('#rcOne', el).innerHTML = one ? oneHTML() : ''; };
    drawItems(); modeSync(); calc();
    $('#rcItems', el).addEventListener('input', e => { const row = e.target.closest('.rc-item'); if (!row) return; const it = items[+row.dataset.k]; const f = e.target.dataset.f;
      if (f === 'inc' || f === 'labor') it[f] = e.target.checked; else if (f === 'qty' || f === 'unit') it[f] = e.target.value; else it[f] = e.target.value;
      if (f === 'name' && !it._catTouched) { it.category = guessCategory('', it.name); const cs = row.querySelector('[data-f=category]'); cs.value = it.category; if (!it._manTouched) { it.manufacturer = findBrand(it.name); row.querySelector('[data-f=manufacturer]').value = it.manufacturer; } }
      if (f === 'category') it._catTouched = true; if (f === 'manufacturer') it._manTouched = true;
      row.classList.toggle('off', !it.inc); calc(); });
    $('#rcItems', el).addEventListener('change', e => { const row = e.target.closest('.rc-item'); if (row && e.target.dataset.f === 'category') { items[+row.dataset.k].category = e.target.value; items[+row.dataset.k]._catTouched = true; } });
    $('#rcItems', el).addEventListener('click', e => { const d = e.target.closest('[data-del]'); if (d) { items.splice(+d.dataset.del, 1); drawItems(); calc(); } });
    $('#rcAdd', el).onclick = () => { items.push({ inc:true, name:'', qty:1, unit:0, category:'inne', manufacturer:'', labor:false }); drawItems(); calc(); $$('.rc-name', el).pop().focus(); };
    form.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', modeSync));
    $('[name=rcVehicle]', el).onchange = () => { const nv = getV($('[name=rcVehicle]', el).value); form.querySelector('[name=km]').value = nv.km; };
    $('#rcSave', el).onclick = () => save(el);
  }

  async function save(el){
    const form = $('#rcForm', el); const d = formData(form); const errs = {};
    const v = getV($('[name=rcVehicle]', el).value);
    const date = parseDatePL(d.date); if (!date) errs.date = 'Podaj poprawną datę DD.MM.RRRR.'; else if (date > todayISO()) errs.date = 'Data nie może być z przyszłości.';
    const km = parseNum(d.km); if (km == null || isNaN(km) || km < 0) errs.km = 'Podaj przebieg.';
    const inc = items.filter(i => i.inc).map(i => ({ ...i, qty: parseNum(numStr(i.qty)), unit: parseNum(numStr(i.unit)) }));
    const bad = inc.find(i => !String(i.name).trim() || !(i.qty > 0) || i.unit == null || isNaN(i.unit) || i.unit < 0);
    const one = d.mode === 'one';
    if (one && !d.oneName) errs.oneName = 'Podaj nazwę wpisu.';
    if (!showErrors(form, errs)) return;
    if (!one && bad) { toast('Uzupełnij nazwę, ilość i cenę w każdej zaznaczonej pozycji.', 'err'); return; }
    if (one && inc.some(i => i.qty == null || isNaN(i.qty) || i.unit == null || isNaN(i.unit))) { toast('Popraw ilości i ceny w pozycjach.', 'err'); return; }
    const now = new Date().toISOString(); const batch = 'rc-' + uid();
    let att = null; if (d.attach === 'on' && photoFile) { try { att = await fileToAttachment(photoFile, 'invoice'); att.name = `Paragon ${fmtDate(date)}.jpg`; } catch (err) { toast(err.message, 'warn'); } }
    const base = { vehicleId: v.id, date, km: Math.round(km), place: d.place, workshop: d.place === 'warsztat' ? d.shop : '', description: d.description, receiptBatch: batch, createdAt: now, updatedAt: now };
    let ents;
    if (one) {
      const parts = round2(sum(inc.filter(i => !i.labor), i => i.qty * i.unit)), labor = round2(sum(inc.filter(i => i.labor), i => i.qty * i.unit));
      const listTxt = inc.map(i => `• ${i.name} – ${numStr(i.qty)} × ${fmtPLN(i.unit)}`).join('\n');
      ents = [{ ...base, id: uid(), name: d.oneName, category: d.oneCat, manufacturer: inc.length === 1 ? inc[0].manufacturer : '', partNo: '', qty: 1, partPrice: parts, labor, description: [d.description, inc.length > 1 ? listTxt : ''].filter(Boolean).join('\n'), attachments: att ? [att] : [] }];
    } else {
      ents = inc.map((i, k) => ({ ...base, id: uid() + k, name: i.name.trim(), category: i.category, manufacturer: i.manufacturer, partNo: '', qty: i.labor ? 1 : round2(i.qty), partPrice: i.labor ? 0 : round2(i.unit), labor: i.labor ? round2(i.qty * i.unit) : 0, attachments: att && k === 0 ? [att] : [] }));
    }
    ents.forEach(e => { e.partsCost = partsCost(e); e.total = entryTotal(e); });
    try {
      await store.putMany('entries', ents);
      if (Math.round(km) > (+v.km || 0)) await store.put('vehicles', {...v, km: Math.round(km), kmDate: date, updatedAt: now});
      m.dirty = false; m.close(); hist.vehicle = ''; await refresh();
      toast(`Dodano ${ents.length} ${plural(ents.length,'wpis','wpisy','wpisów')} z paragonu (${fmtPLN(sum(ents, entryTotal))}).`, 'ok', { label:'Cofnij', fn: async () => { await store.delMany('entries', ents.map(e => e.id)); await refresh(); toast('Usunięto wpisy z paragonu.'); } });
    } catch (err) { toast('Nie udało się zapisać: ' + err.message, 'err'); }
  }
}

/* =========================================================
   DANE PRZYKŁADOWE
   ========================================================= */
function sampleDocs(vid){
  const t = todayISO(), now = new Date().toISOString();
  const D = (type, validUntil, extra={}) => ({ id:'sd-' + uid(), sample:true, type, name:'', validUntil, warnDays: DOC_TYPES[type].warn, createdAt: now, ...extra });
  return vid === 'sample-honda'
    ? [D('przeglad', addMonths(t, 5), {company:'SKP Okręgowa Stacja Kontroli', cost:162, history:[{validUntil:addMonths(t, -7), cost:162, company:'SKP Okręgowa Stacja Kontroli', number:'', renewedAt:addMonths(t, -7)}]}),
       D('oc', addDays(t, 19), {company:'Przykładowe TU S.A.', number:'PL-OC-0000001', cost:690}),
       D('lpg', '2031-03-01', {number:'BRC-55L-000000', company:'Butla toroidalna 55 l', notes:'Data legalizacji z tabliczki znamionowej butli.'})]
    : [D('przeglad', addDays(t, 11), {company:'SKP Diagnostyka', cost:199}),
       D('oc', addMonths(t, 8), {company:'Przykładowe TU S.A.', number:'PL-OC-0000002', cost:1180}),
       D('ac', addMonths(t, 8), {name:'Assistance', company:'Przykładowe TU S.A.', cost:140})];
}
async function seedSample(){
  const now = new Date().toISOString();
  const honda = { id:'sample-honda', sample:true, createdAt:'2020-01-01T00:00:00Z', make:'Honda', model:'Accord', year:2006, fuel:'Benzyna + LPG', engine:'2.0 i-VTEC (K20Z2)', capacity:1998, power:155,
    plate:'PO 7H21K', vin:'JHMCL96806C204517', km:287450, purchaseDate:'2015-05-20', purchaseKm:168300, photo:null, notes:'Instalacja LPG: BRC Sequent 24, zbiornik toroidalny 55 l (legalizacja do 2031). Olej: 5W-30, 4,2 l z filtrem.' };
  const trafic = { id:'sample-trafic', sample:true, createdAt:'2020-01-02T00:00:00Z', make:'Renault', model:'Trafic', year:2004, fuel:'Diesel', engine:'2.5 dCi (G9U)', capacity:2464, power:135,
    plate:'WX 5281A', vin:'VF1FLBHB64V203381', km:398700, purchaseDate:'2018-09-01', purchaseKm:318500, photo:null, notes:'Wersja Long, 9-osobowa. Pasek rozrządu: wymiana co 120 000 km lub 5 lat.' };
  const E = (vehicleId, date, km, category, name, manufacturer, partNo, qty, partPrice, labor, place, workshop='', description='') => ({ id:'s-'+uid(), sample:true, vehicleId, date, km, category, name, manufacturer, partNo, qty, partPrice, labor, place, workshop, description, attachments:[], createdAt:now });
  const H = 'sample-honda', T = 'sample-trafic';
  const entries = [
    E(H,'2024-03-12',271200,'olej','Olej silnikowy 5W-30','Castrol','EDGE 5W-30 LL',5,39.9,0,'garaz','','4,2 l do silnika, reszta na dolewki.'),
    E(H,'2024-03-12',271200,'filtr_oleju','Filtr oleju','Honda','15400-PLM-A02',1,42,0,'garaz'),
    E(H,'2024-03-12',271200,'filtr_powietrza','Filtr powietrza','MANN-FILTER','C 2829',1,68,0,'garaz'),
    E(H,'2024-06-20',275800,'klocki','Klocki hamulcowe przód','TRW','GDB3332',1,185,0,'warsztat','Auto-Serwis Kowalski','Wymiana razem z tarczami, smarowanie prowadnic zacisków.'),
    E(H,'2024-06-20',275800,'tarcze','Tarcze hamulcowe przód (komplet)','Brembo','09.A532.11',2,189,160,'warsztat','Auto-Serwis Kowalski'),
    E(H,'2024-11-15',279300,'akumulator','Akumulator 70 Ah 630 A','Varta','Blue Dynamic E43',1,459,0,'garaz','','Stary akumulator oddany w sklepie (kaucja zwrócona).'),
    E(H,'2025-03-18',281900,'olej','Olej silnikowy 5W-30','Castrol','EDGE 5W-30 LL',5,41.5,0,'garaz'),
    E(H,'2025-03-18',281900,'filtr_oleju','Filtr oleju','Honda','15400-PLM-A02',1,44,0,'garaz'),
    E(H,'2025-04-05',282300,'opony','Wymiana opon zimowe → letnie + wyważenie','—','',1,0,120,'warsztat','Opony Max'),
    E(H,'2025-08-30',283900,'plyn_ham','Wymiana płynu hamulcowego DOT 4','ATE','SL.6 DOT4 1 l',1,52,120,'warsztat','Auto-Serwis Kowalski'),
    E(H,'2025-10-14',284500,'zawieszenie','Łączniki stabilizatora przód','Lemförder','36870 01',2,79,90,'warsztat','Auto-Serwis Kowalski','Stukanie na nierównościach – usunięte.'),
    E(H,'2026-01-10',284800,'inne','Filtry LPG (faza lotna + ciekła)','BRC','09SQ99020003',1,95,60,'warsztat','LPG-Tech Gaz','Kontrola szczelności instalacji, regulacja mapy.'),
    E(H,'2026-03-10',286100,'olej','Olej silnikowy 5W-30','Mobil','Super 3000 5W-30',5,42,0,'garaz'),
    E(H,'2026-03-10',286100,'filtr_oleju','Filtr oleju','Honda','15400-PLM-A02',1,46,0,'garaz'),
    E(H,'2026-03-10',286100,'filtr_kabinowy','Filtr kabinowy węglowy','Bosch','1 987 432 097',1,59,0,'garaz'),
    E(H,'2026-03-10',286100,'filtr_powietrza','Filtr powietrza','MANN-FILTER','C 2829',1,72,0,'garaz'),
    E(H,'2026-06-15',286900,'klima','Serwis klimatyzacji + odgrzybianie','—','',1,0,250,'warsztat','Klima-Serwis Poznań','Uzupełniono 450 g czynnika R134a.'),
    E(H,'2026-09-22',287300,'swiece','Świece zapłonowe irydowe','NGK','IZFR6K13',4,48,0,'garaz','','Elektrody poprzednich świec mocno zużyte (LPG).'),
    E(T,'2023-04-14',372000,'rozrzad','Zestaw rozrządu z pompą wody','INA','530 0197 30',1,1150,900,'warsztat','Diesel-Serwis Nowak','Pasek, rolki, pompa wody, płyn chłodniczy G12.'),
    E(T,'2023-04-14',372000,'pasek','Pasek osprzętu + napinacz','Gates','6PK1795',1,210,0,'warsztat','Diesel-Serwis Nowak'),
    E(T,'2023-11-08',378400,'swiece','Świece żarowe','Bosch','0 250 202 142',4,62,120,'warsztat','Diesel-Serwis Nowak'),
    E(T,'2024-02-20',381100,'olej','Olej silnikowy 5W-40','Elf','Evolution 900 SXR 5W-40',8,38,0,'garaz'),
    E(T,'2024-02-20',381100,'filtr_oleju','Filtr oleju','Purflux','L358A',1,39,0,'garaz'),
    E(T,'2024-02-20',381100,'filtr_paliwa','Filtr paliwa','MANN-FILTER','WK 939/2',1,115,0,'garaz','','Odpowietrzenie układu pompką ręczną.'),
    E(T,'2024-07-03',384900,'sprzeglo','Sprzęgło – zestaw + koło dwumasowe','LuK','600 0016 00',1,2390,1100,'warsztat','Diesel-Serwis Nowak','Ślizganie sprzęgła na 4. i 5. biegu.'),
    E(T,'2024-10-28',387600,'opony','Opony całoroczne 205/65 R16C','Michelin','Agilis CrossClimate',4,610,160,'warsztat','Opony Max'),
    E(T,'2025-03-12',390200,'zawieszenie','Amortyzatory tył','Monroe','V1206',2,265,180,'warsztat','Diesel-Serwis Nowak'),
    E(T,'2025-11-05',392000,'olej','Olej silnikowy 5W-40','Elf','Evolution 900 SXR 5W-40',8,41,0,'garaz'),
    E(T,'2025-11-05',392000,'filtr_oleju','Filtr oleju','Purflux','L358A',1,42,0,'garaz'),
    E(T,'2025-11-05',392000,'filtr_powietrza','Filtr powietrza','MANN-FILTER','C 3698/3-2',1,85,0,'garaz'),
    E(T,'2025-11-05',392000,'filtr_paliwa','Filtr paliwa','MANN-FILTER','WK 939/2',1,119,0,'garaz'),
    E(T,'2026-05-19',396300,'silnik','Czyszczenie zaworu EGR i kolektora ssącego','—','',1,0,450,'warsztat','Diesel-Serwis Nowak','Spadek mocy, błąd P0400 – po czyszczeniu OK.'),
    E(T,'2026-08-27',397900,'klocki','Klocki hamulcowe przód','Bosch','0 986 494 041',1,215,120,'warsztat','Diesel-Serwis Nowak'),
  ];
  entries.forEach(e => { e.partsCost = partsCost(e); e.total = entryTotal(e); });
  const R = (vehicleId, name, category, intervalKm, intervalMonths, extra={}) => ({ id:'sr-'+uid(), sample:true, vehicleId, name, category, intervalKm, intervalMonths, warnKm:1000, warnDays:30, matchText:'', createdAt:now, ...extra });
  const reminders = [
    R(H,'Olej silnikowy + filtr oleju','olej',10000,12), R(H,'Filtr powietrza','filtr_powietrza',15000,24), R(H,'Filtr kabinowy','filtr_kabinowy',15000,12),
    R(H,'Filtry LPG','inne',15000,12,{matchText:'LPG', warnDays:30}), R(H,'Płyn hamulcowy','plyn_ham',null,24), R(H,'Kontrola klocków i tarcz','klocki',20000,null),
    R(H,'Łańcuch rozrządu – kontrola','rozrzad',null,null,{nextKm:300000, notes:'Silnik K20 ma łańcuch – kontrola napinacza i ewentualna wymiana ok. 300 tys. km.'}),
    R(T,'Olej silnikowy + filtr oleju','olej',15000,12), R(T,'Rozrząd (pasek + pompa wody)','rozrzad',120000,60,{notes:'Zalecenie: 120 000 km lub 5 lat.'}),
    R(T,'Filtr paliwa','filtr_paliwa',30000,24), R(T,'Płyn hamulcowy','plyn_ham',null,24,{lastDate:'2024-12-10', lastKm:388300}),
    R(T,'Filtr powietrza','filtr_powietrza',30000,24),
  ];
  honda.docs = sampleDocs('sample-honda'); trafic.docs = sampleDocs('sample-trafic');
  await store.putMany('vehicles', [honda, trafic]); await store.putMany('entries', entries); await store.putMany('reminders', reminders);
  await setMeta('seeded', true);
}

/* =========================================================
   AKCJE GLOBALNE + START
   ========================================================= */
document.addEventListener('click', async ev => {
  const b = ev.target.closest('[data-action]'); if (!b) return;
  // przycisk wewnątrz wiersza ma pierwszeństwo przed kliknięciem w wiersz
  ev.preventDefault(); ev.stopPropagation();
  const {action, id, vehicle, cat, name} = b.dataset;
  switch (action) {
    case 'add-vehicle': return vehicleForm();
    case 'add-vehicle-ocr': return vehicleForm(null, {ocr:true});
    case 'receipt': return receiptFlow(vehicle || (location.hash.startsWith('#/pojazd/') ? location.hash.split('/')[2] : ''), true);
    case 'edit-vehicle': return vehicleForm(getV(id));
    case 'open-vehicle': location.hash = '#/pojazd/' + id; return;
    case 'km-vehicle': return kmDialog(getV(id));
    case 'del-vehicle': {
      const v = getV(id); const n = state.entries.filter(e => e.vehicleId === id).length;
      if (!await confirmDialog(`Usunąć pojazd <b>${esc(vName(v))}</b> (${esc(v.plate||'')}) wraz z całą historią serwisową (${n} ${plural(n,'wpis','wpisy','wpisów')}) i przypomnieniami? Przed usunięciem zostanie pobrana kopia zapasowa.`, {okText:'Usuń pojazd', danger:true, requireText:'USUŃ'})) return;
      await backup('przed-usunieciem-pojazdu');
      await store.delMany('entries', state.entries.filter(e => e.vehicleId === id).map(e => e.id));
      await store.delMany('reminders', state.reminders.filter(r => r.vehicleId === id).map(r => r.id));
      await store.del('vehicles', id); await loadAll(); location.hash = '#/pojazdy'; route(); toast('Usunięto pojazd.'); return;
    }
    case 'add-entry': return entryForm(null, {vehicle, cat, name});
    case 'edit-entry': return entryForm(state.entries.find(e => e.id === id));
    case 'view-entry': return entryView(id);
    case 'del-entry': return deleteEntry(id);
    case 'add-reminder': return reminderForm(null, {vehicle});
    case 'edit-reminder': return reminderForm(state.reminders.find(r => r.id === id));
    case 'del-reminder': { const r = state.reminders.find(x => x.id === id); if (!await confirmDialog(`Usunąć przypomnienie <b>${esc(r.name)}</b>?`, {okText:'Usuń', danger:true})) return; await store.del('reminders', id); await refresh(); toast('Usunięto przypomnienie.', 'warn', {label:'Cofnij', fn: async () => { await store.put('reminders', r); await refresh(); }}); return; }
    case 'done-reminder': { const r = state.reminders.find(x => x.id === id); const v = getV(r.vehicleId);
      if (!await confirmDialog(`Oznaczyć „${esc(r.name)}” jako wykonane dziś (${fmtDate(todayISO())}) przy przebiegu ${fmtKm(v.km)}?<br><span class="hint">Wskazówka: lepiej dodać wpis serwisowy – wtedy koszt trafi do historii.</span>`, {okText:'Oznacz jako wykonane'})) return;
      await store.put('reminders', {...r, lastDate:todayISO(), lastKm:v.km, nextDate:null, nextKm:null}); await refresh(); toast('Zaktualizowano przypomnienie.'); return; }
    case 'add-doc': return docForm(vehicle || (location.hash.startsWith('#/pojazd/') ? location.hash.split('/')[2] : ''), null);
    case 'edit-doc': case 'renew-doc': { const v = getV(vehicle); const d = (v?.docs || []).find(x => x.id === id); if (d) docForm(v.id, d, {renew: action === 'renew-doc'}); return; }
    case 'del-doc': { const v = getV(vehicle); const d = (v?.docs || []).find(x => x.id === id); if (!d) return;
      if (!await confirmDialog(`Usunąć termin <b>${esc(d.name || docType(d).name)}</b> (${esc(vName(v))})?`, {okText:'Usuń', danger:true})) return;
      await store.put('vehicles', {...v, docs: v.docs.filter(x => x.id !== id)}); await refresh();
      toast('Usunięto termin.', 'warn', {label:'Cofnij', fn: async () => { const vv = getV(v.id); await store.put('vehicles', {...vv, docs:[...(vv.docs||[]), d]}); await refresh(); }}); return; }
    case 'export-pdf': return runBusy(b, () => exportPDF(id, null, null));
    case 'backup': await backup(); toast('Pobrano kopię zapasową.'); if (!modalStack.length) refresh(); return;
  }
});

async function init(){
  try { const t = localStorage.getItem('mg-theme'); if (t) document.documentElement.dataset.theme = t; } catch {}
  $('#themeBtn').innerHTML = ic(document.documentElement.dataset.theme === 'dark' ? 'sun' : 'moon');
  $('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  $('#addEntryTop').innerHTML = ic('plus') + 'Nowy wpis'; $('#addEntryTop').onclick = () => entryForm();
  $('#setBtn').innerHTML = ic('settings'); $('#fab').innerHTML = ic('plus'); $('#fab').onclick = () => entryForm();
  $$('[data-logo]').forEach(i => i.src = LOGO_DATA);
  stats.init();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(err => console.warn('SW:', err));
  chartDefaults();
  try { db = await openDB(); } catch (err) { $('#view').innerHTML = `<div class="card empty">${ic('alert')}<h3>Nie można otworzyć bazy danych</h3><p>${esc(err.message)}</p><p class="muted">Upewnij się, że przeglądarka nie działa w trybie prywatnym z blokadą pamięci.</p></div>`; return; }
  await loadAll();
  if (!state.meta.seeded) { await seedSample(); await loadAll(); }
  // migracja v1.3: przykładowe terminy formalne dla istniejących danych przykładowych
  if (!state.meta.docsMigrated) {
    for (const v of state.vehicles.filter(v => v.sample && !(v.docs || []).length)) await store.put('vehicles', {...v, docs: sampleDocs(v.id)});
    await setMeta('docsMigrated', true); await loadAll();
  }
  try { if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch {}
  route();
}
init();
