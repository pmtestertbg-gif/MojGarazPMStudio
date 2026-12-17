/* =========================================================
   MÓJ GARAŻ – odczyt tekstu ze zdjęć (OCR) – działa lokalnie,
   zdjęcia NIE są nigdzie wysyłane. Silnik: Tesseract.js (WASM).
   ========================================================= */
'use strict';
const OCR = (() => {
  const BASE = 'js/vendor/tesseract/';
  const abs = p => new URL(p, location.href).href;
  let workerP = null, progressCb = null;

  function loadScript(src){
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Nie udało się wczytać silnika OCR.')); document.head.appendChild(s); });
  }
  async function getWorker(){
    if (location.protocol === 'file:') throw new Error('Odczyt zdjęć działa w wersji online (GitHub Pages) lub w aplikacji dodanej do ekranu początkowego – nie w pliku otwartym z dysku.');
    if (!workerP) workerP = (async () => {
      if (!window.Tesseract) await loadScript(abs(BASE + 'tesseract.min.js'));
      return Tesseract.createWorker('pol', 1, {
        workerPath: abs(BASE + 'worker.min.js'), corePath: abs(BASE + 'core/'), langPath: abs(BASE + 'lang/'),
        workerBlobURL: false, gzip: true, logger: m => progressCb && progressCb(m),
      });
    })().catch(err => { workerP = null; throw err; });
    return workerP;
  }
  /* przygotowanie zdjęcia: odpowiedni rozmiar, skala szarości, wzmocnienie kontrastu */
  async function prepare(file){
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Nie można odczytać zdjęcia.')); i.src = url; });
      const longSide = Math.max(img.width, img.height);
      const k = longSide > 2400 ? 2400 / longSide : longSide < 1400 ? 1400 / longSide : 1;
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
      const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
      let min = 255, max = 0; const gray = new Uint8ClampedArray(p.length / 4);
      for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = 0.299 * p[i] + 0.587 * p[i+1] + 0.114 * p[i+2]; gray[j] = v; }
      const hist = new Uint32Array(256); gray.forEach(v => hist[v]++);
      let acc = 0, n = gray.length; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.02) { min = v; break; } }
      acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.02) { max = v; break; } }
      const range = Math.max(30, max - min);
      for (let i = 0, j = 0; i < p.length; i += 4, j++) { const v = Math.max(0, Math.min(255, (gray[j] - min) * 255 / range)); p[i] = p[i+1] = p[i+2] = v; }
      g.putImageData(d, 0, 0);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }
  async function recognize(file, onProgress){
    progressCb = onProgress || null;
    onProgress && onProgress({ status: 'przygotowanie zdjęcia', progress: 0 });
    const [worker, canvas] = await Promise.all([getWorker(), prepare(file)]);
    const { data } = await worker.recognize(canvas);
    return data.text || '';
  }

  /* ---------- pomocnicze ---------- */
  const lines = t => t.split(/\r?\n/).map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const toISO = (d, m, y) => { if (y < 100) y += 2000; const dt = new Date(y, m - 1, d); return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d ? `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}` : null; };
  function findDates(text){
    const out = []; let m;
    const re1 = /(\d{4})[-./ ](\d{1,2})[-./ ](\d{1,2})/g, re2 = /(\d{1,2})[-./ ](\d{1,2})[-./ ](\d{4})/g;
    while ((m = re1.exec(text))) { const iso = toISO(+m[3], +m[2], +m[1]); if (iso) out.push({ iso, idx: m.index }); }
    while ((m = re2.exec(text))) { const iso = toISO(+m[1], +m[2], +m[3]); if (iso) out.push({ iso, idx: m.index }); }
    return out.sort((a, b) => a.idx - b.idx);
  }
  const money = s => { if (s == null) return null; const v = parseFloat(String(s).replace(/\s/g, '').replace(/[oO]/g, '0').replace(',', '.')); return isNaN(v) ? null : Math.round(v * 100) / 100; };
  const fixVin = s => s.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/[OQ]/g, '0').replace(/I/g, '1');

  /* ---------- dowód rejestracyjny ---------- */
  function parseRegistration(text){
    const T = text.toUpperCase().replace(/[|]/g, 'I');
    const L = lines(T);
    // szuka wartości po kodzie pola (np. "D.1 HONDA") – w tej samej lub następnej linii
    const field = (codeRe, valRe) => {
      for (let i = 0; i < L.length; i++) {
        const m = new RegExp('^\\W*' + codeRe + '[\\s.:)\\]-]+(.*)$').exec(L[i]);
        if (m) { const v = (m[1] || '').trim(); const mm = valRe ? valRe.exec(v) : null; if (valRe ? mm : v) return valRe ? (mm[1] || mm[0]).trim() : v;
          if (L[i+1]) { const n = valRe ? valRe.exec(L[i+1]) : null; if (valRe ? n : true) return valRe ? (n[1] || n[0]).trim() : L[i+1]; } }
      }
      return '';
    };
    const r = { raw: text };
    // VIN – 17 znaków
    const vinLabel = field('E', /([A-Z0-9 ]{17,22})/);
    const cands = [vinLabel, ...T.split(/[\s:]+/)].map(fixVin).filter(x => x.length === 17 && /[A-Z]/.test(x) && /\d/.test(x));
    r.vin = cands[0] || '';
    // numer rejestracyjny
    let plate = field('A', /([A-Z]{1,3}\s?[0-9A-Z]{3,5})\b/);
    if (!plate) { const m = /\b([A-Z]{2,3})\s?([0-9][0-9A-Z]{2,4}|[0-9A-Z]{2,4}[0-9])\b/.exec(L.slice(0, 12).join(' ')); if (m) plate = m[1] + ' ' + m[2]; }
    r.plate = plate.replace(/\s+/g, ' ').trim();
    r.make = field('D\\s?\\.?\\s?1', /([A-Z][A-Z0-9\- ]{1,25})/).replace(/\s+\S{0,2}$/, '').trim();
    r.model = field('D\\s?\\.?\\s?3', /([A-Z0-9][A-Z0-9\-. ]{0,30})/).trim();
    const cap = field('P\\s?\\.?\\s?1', /(\d[\d ]{2,5})(?:[.,]\d+)?/); r.capacity = cap ? parseInt(cap.replace(/\s/g, ''), 10) : null;
    const kw = field('P\\s?\\.?\\s?2', /(\d{2,3})(?:[.,]\d+)?/); r.powerKw = kw ? parseInt(kw, 10) : null; r.power = r.powerKw ? Math.round(r.powerKw * 1.35962) : null;
    const fuel = field('P\\s?\\.?\\s?3', /([A-ZĄĘÓŁŚŻŹĆŃ/ \-]{1,30})/);
    r.fuelRaw = fuel;
    const f = ' ' + fuel + ' ';
    const lpg = /LPG|GAZ|\bG\b/.test(f), cng = /CNG/.test(f);
    if (/ELEKTR|\bEE\b/.test(f) && !/P|D/.test(f.replace(/ELEKTR\S*/g, ''))) r.fuel = 'Elektryczny';
    else if (/HYBR/.test(f)) r.fuel = 'Hybryda';
    else if (/OLEJ|NAP|\bON\b|\bD\b|DIESEL/.test(f)) r.fuel = 'Diesel';
    else if (/BENZ|\bP\b|PB/.test(f) || lpg || cng) r.fuel = lpg ? 'Benzyna + LPG' : cng ? 'Benzyna + CNG' : 'Benzyna';
    else r.fuel = '';
    const firstReg = field('B', /(\d{1,2}[.\-/]\d{1,2}[.\-/]\d{4}|\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2})/);
    r.firstReg = firstReg ? (findDates(firstReg)[0] || {}).iso || '' : '';
    const ym = /ROK\s*PRODUKCJI\D{0,5}((?:19|20)\d{2})/.exec(T);
    r.year = ym ? +ym[1] : r.firstReg ? +r.firstReg.slice(0, 4) : null;
    r.found = ['vin', 'plate', 'make', 'model', 'capacity', 'power', 'fuel', 'year'].filter(k => r[k]).length;
    return r;
  }

  /* ---------- paragon / faktura ---------- */
  const SKIP = /(SUMA|RAZEM|PTU|VAT|SPRZEDA[ŻZ]|OPODATK|GOT[ÓO]WK|KART|RESZTA|WYDR|NIP|PARAGON|FISKALN|KASA|KASJER|DO ZAP[ŁL]AT|NALE[ŻZ]|RABAT|PLN\s*$|ROZLICZ|TERMINAL|TRANSAKC|BLIK|NR\s|#)/i;
  function parseReceipt(text){
    const L = lines(text);
    const r = { raw: text, items: [] };
    // data
    const ds = findDates(text).filter(d => d.iso <= new Date().toISOString().slice(0, 10) && d.iso >= '2000-01-01');
    r.date = ds[0]?.iso || '';
    // NIP i sklep
    const nip = /NIP[\s:.-]*((?:\d[\s-]?){10})/i.exec(text); r.nip = nip ? nip[1].replace(/\D/g, '') : '';
    r.shop = (L.find(l => l.length > 3 && /[A-Za-zĄĘÓŁŚŻŹĆŃąęółśżźćń]{3}/.test(l) && !SKIP.test(l) && !/^(ul\.|al\.)/i.test(l) && !/\d{2}-\d{3}/.test(l)) || '').slice(0, 60);
    // suma
    const sumLine = L.find(l => /(SUMA\s*(PLN|ZŁ|ZL)?|DO\s*ZAP[ŁL]ATY|RAZEM|NALE[ŻZ]NO[ŚS][ĆC])\s*[:.]?\s*\d/i.test(l) && !/PTU|VAT/i.test(l));
    const sm = sumLine ? /(\d[\d ]*[.,]\d{2})(?!.*\d[.,]\d{2})/.exec(sumLine) : null;
    r.total = sm ? money(sm[1]) : null;
    // pozycje: "nazwa ... ilość x cena wartość[A-G]" (także w 2 liniach)
    const qtyRe = /(\d+(?:[.,]\d+)?)\s*(?:szt\.?|l|kpl\.?)?\s*[x×*]\s*(\d[\d ]*[.,]\d{2})\s+(-?\d[\d ]*[.,]\d{2})\s*[A-ZĄĆĘ]?\s*$/i;
    const priceEnd = /^(.*?[A-Za-zĄĘÓŁŚŻŹĆŃąęółśżźćń].*?)\s+(\d[\d ]*[.,]\d{2})\s*[A-ZĄĆĘ]?\s*$/;
    for (let i = 0; i < L.length; i++) {
      const l = L[i]; if (SKIP.test(l) && !qtyRe.test(l)) continue;
      let m = qtyRe.exec(l);
      if (m) {
        let name = l.slice(0, m.index).trim();
        if (!/[A-Za-zĄĘÓŁŚŻŹĆŃąęółśżźćń]{2}/.test(name) && i > 0 && !SKIP.test(L[i-1]) && !qtyRe.test(L[i-1])) name = L[i-1];
        if (!/[A-Za-z]/.test(name)) continue;
        const qty = money(m[1]) || 1, unit = money(m[2]), val = money(m[3]);
        r.items.push({ name: name.replace(/\s+\d+[.,]\d{2}\s*[A-ZĄĆĘ]?$/, '').trim(), qty, unit: unit ?? (val / qty), value: val });
        continue;
      }
      m = priceEnd.exec(l);
      if (m && !SKIP.test(m[1]) && !(L[i+1] && qtyRe.test(L[i+1]))) {
        const val = money(m[2]); if (val != null && val > 0) r.items.push({ name: m[1].trim(), qty: 1, unit: val, value: val });
      }
    }
    // usuń pozycje = suma (np. „Karta 252,49”) i powtórzenia
    r.items = r.items.filter(it => it.name.length >= 3 && !(r.total != null && it.value === r.total && r.items.length > 1 && /kart|got|płat|plat/i.test(it.name)));
    r.itemsSum = Math.round(r.items.reduce((s, it) => s + (it.value || 0), 0) * 100) / 100;
    if (r.total == null && r.items.length) r.total = r.itemsSum;
    return r;
  }

  return { recognize, parseRegistration, parseReceipt };
})();
