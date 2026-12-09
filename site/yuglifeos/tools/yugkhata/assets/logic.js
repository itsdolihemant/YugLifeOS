/* YugKhata logic.js — pure testable logic, no DOM. Works in browser + Node. */
(function (root) {
  'use strict';
  var PBKDF2_ITER = 100000;

  function toText(v) { return v == null ? '' : String(v); }
  function trim(v) { return toText(v).replace(/\s+/g, ' ').trim(); }

  function devanagariToEnglishDigits(s) {
    var map = { '०': '0', '१': '1', '२': '2', '३': '3', '४': '4', '५': '5', '६': '6', '७': '7', '८': '8', '९': '9' };
    return toText(s).replace(/[०-९]/g, function (ch) { return map[ch] || ch; });
  }

  function extractAmount(text) {
    var t = devanagariToEnglishDigits(text).replace(/,/g, '');
    var m = t.match(/(\d+(?:\.\d{1,2})?)/);
    if (!m) return null;
    var n = Number(m[1]);
    return isFinite(n) ? n : null;
  }

  function validAmount(n) {
    return typeof n === 'number' && isFinite(n) && n > 0 && n <= 999999999;
  }

  function validName(name) {
    var n = trim(name);
    return n.length >= 1 && n.length <= 80;
  }

  function validPhone(phone) {
    var p = trim(phone);
    if (p === '') return true;
    if (!/^[+0-9][0-9 \-\(\)]{5,18}$/.test(p)) return false;
    var digits = p.replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15;
  }

  function calcBalance(entries, customerId) {
    var bal = 0;
    (entries || []).forEach(function (e) {
      if (customerId && e.customerId !== customerId) return;
      if (!validAmount(e.amount)) return;
      if (e.type === 'udhaar') bal += e.amount;
      else if (e.type === 'payment') bal -= e.amount;
    });
    return Math.round(bal * 100) / 100;
  }

  function balanceStatus(balance) {
    if (balance > 0.005) return { label: 'Udhaar baki', kind: 'udhaar', amount: balance };
    if (balance < -0.005) return { label: 'Advance (zyada jama)', kind: 'advance', amount: -balance };
    return { label: 'Hisab barabar (clear)', kind: 'clear', amount: 0 };
  }

  function undoTarget(entries) {
    if (!entries || entries.length === 0) return null;
    var sorted = entries.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    return sorted[0] || null;
  }

  function isDuplicate(newEntry, entries) {
    var list = (entries || []).slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.customerId === newEntry.customerId && e.type === newEntry.type &&
          Math.abs(e.amount - newEntry.amount) < 0.005 &&
          e.date === newEntry.date) {
        var diff = Math.abs((newEntry.ts || Date.now()) - (e.ts || 0));
        if (diff <= 60000) return { duplicate: true, reason: 'Same customer+amount+type+date within 60s — duplicate guard', existingId: e.id || null };
      }
    }
    return { duplicate: false, reason: '' };
  }

  function findCustomerInText(text, customers) {
    var t = trim(devanagariToEnglishDigits(text)).toLowerCase();
    var best = null;
    (customers || []).forEach(function (c) {
      var n = trim(c.name).toLowerCase();
      if (!n) return;
      if (t.indexOf(n) !== -1) {
        if (!best || n.length > trim(best.name).length) best = c;
      }
    });
    return best;
  }

  function detectType(text) {
    var t = devanagariToEnglishDigits(text).toLowerCase();
    var paymentWords = ['mila', 'mile', 'payment', 'jama', 'vasool', 'wapas', 'paid', 'मिला', 'जमा', 'वसूल', 'वापस'];
    var udhaarWords = ['udhaar', 'udhar', 'diya', 'diye', 'diy', 'liya', 'उधार', 'दिया'];
    var hasPayment = paymentWords.some(function (w) { return t.indexOf(w) !== -1; });
    var hasUdhaar = udhaarWords.some(function (w) { return t.indexOf(w) !== -1; });
    if (hasPayment && !hasUdhaar) return 'payment';
    if (hasUdhaar && !hasPayment) return 'udhaar';
    if (t.indexOf(' se ') !== -1 || t.indexOf('से') !== -1) return 'payment';
    if (t.indexOf(' ko ') !== -1 || t.indexOf('को') !== -1) return 'udhaar';
    return null;
  }

  function parseQuickEntry(text, customers) {
    var raw = toText(text);
    if (trim(raw) === '') return { ok: false, needsConfirm: true, reason: 'Empty text' };
    var amount = extractAmount(raw);
    if (!validAmount(amount)) return { ok: false, needsConfirm: true, reason: 'Amount not found or invalid (number >0 chahiye)' };
    var cust = findCustomerInText(raw, customers);
    if (!cust) return { ok: false, needsConfirm: true, reason: 'Customer not found — pehle customer add karo ya sahi naam likho', amount: amount };
    var type = detectType(raw);
    if (!type) return { ok: false, needsConfirm: true, reason: 'Udhaar ya payment samajh nahi aaya — \"ko udhaar\" ya \"se mila\" likho', customerId: cust.id, customerName: cust.name, amount: amount };
    // note: remove customer name and amount token-ish, keep rest trimmed
    var note = trim(raw.replace(cust.name, '').replace(String(amount), '').replace(/udhaar|udhar|mila|mile|diya|diye|ko|se|रुपये|rupees/gi, ' '));
    return { ok: true, needsConfirm: false, customerId: cust.id, customerName: cust.name, amount: Math.round(amount * 100) / 100, type: type, note: note, date: todayStr() };
  }

  function todayStr(d) {
    var now = d ? new Date(d) : new Date();
    var y = now.getFullYear(), m = String(now.getMonth() + 1).padStart(2, '0'), dd = String(now.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + dd;
  }

  function calcInvoice(items, gstPercent) {
    var list = items || [];
    var subtotal = 0, valid = true, errors = [];
    list.forEach(function (it, idx) {
      var qty = Number(it.qty), price = Number(it.price);
      if (!trim(it.name)) { valid = false; errors.push('Item ' + (idx + 1) + ': naam chahiye'); return; }
      if (!isFinite(qty) || qty <= 0) { valid = false; errors.push('Item ' + (idx + 1) + ': qty >0 chahiye'); return; }
      if (!isFinite(price) || price < 0) { valid = false; errors.push('Item ' + (idx + 1) + ': price >=0 chahiye'); return; }
      subtotal += qty * price;
    });
    var gst = isFinite(Number(gstPercent)) ? Number(gstPercent) : 0;
    if (gst < 0 || gst > 100) { valid = false; errors.push('GST 0-100% ke andar hona chahiye'); gst = 0; }
    var gstAmt = Math.round(subtotal * gst) / 100;
    var total = Math.round((subtotal + gstAmt) * 100) / 100;
    return { valid: valid && list.length > 0, errors: errors, subtotal: Math.round(subtotal * 100) / 100, gstPercent: gst, gstAmount: Math.round(gstAmt * 100) / 100, total: total };
  }

  function nextBillNumber(bills) {
    var max = 0;
    (bills || []).forEach(function (b) {
      var m = toText(b.billNo || b.number || '').match(/(\d+)/);
      if (m) { var n = parseInt(m[1], 10); if (n > max) max = n; }
    });
    return 'YK-' + String(max + 1).padStart(4, '0');
  }

  function makeReminderFixed(customer, balance, shopName) {
    var name = trim(customer && customer.name) || 'Customer';
    var shop = trim(shopName) || 'YugTools';
    var st = balanceStatus(balance);
    if (st.kind === 'udhaar') return 'Namaste ' + name + ', ' + shop + ' se — aapka Rs. ' + st.amount + ' ka udhaar baki hai. Kripya jaldi bhugtan karein. Dhanyavaad!';
    if (st.kind === 'advance') return 'Namaste ' + name + ', ' + shop + ' se — aapke Rs. ' + st.amount + ' advance me hain, agle hisab me adjust kar denge. Dhanyavaad!';
    return 'Namaste ' + name + ', ' + shop + ' se — aapka hisab barabar (clear) hai. Dhanyavaad!';
  }

  function totalsForRange(entries, startDate, endDate) {
    var udhaar = 0, payment = 0;
    (entries || []).forEach(function (e) {
      if (startDate && e.date < startDate) return;
      if (endDate && e.date > endDate) return;
      if (!validAmount(e.amount)) return;
      if (e.type === 'udhaar') udhaar += e.amount;
      else if (e.type === 'payment') payment += e.amount;
    });
    return { udhaar: Math.round(udhaar * 100) / 100, payment: Math.round(payment * 100) / 100 };
  }

  function toCSV(headers, rows) {
    function esc(v) {
      var s = v == null ? '' : String(v);
      if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
      return s;
    }
    var out = [headers.join(',')];
    rows.forEach(function (r) { out.push(r.map(esc).join(',')); });
    return out.join('\n');
  }

  function generateCustomerCSV(customers, entries) {
    var rows = (customers || []).map(function (c) {
      var b = calcBalance(entries, c.id);
      var st = balanceStatus(b);
      return [c.name || '', c.phone || '', c.address || '', b, st.label];
    });
    return toCSV(['name', 'phone', 'address', 'balance', 'status'], rows);
  }

  function generateLedgerCSV(entries, customersById) {
    var rows = (entries || []).slice().sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : 1; }).map(function (e) {
      var c = customersById && customersById[e.customerId] ? customersById[e.customerId].name : e.customerId;
      return [c || '', e.date || '', e.type || '', e.amount || '', e.note || ''];
    });
    return toCSV(['customer', 'date', 'type', 'amount', 'note'], rows);
  }

  function estimateBytes(obj) {
    try { return new Blob([JSON.stringify(obj || {})]).size; } catch (e) { return JSON.stringify(obj || {}).length; }
  }

  function migrateData(oldData) {
    if (!oldData) return { customers: [], entries: [], bills: [], skipped: 0 };
    var seenC = {}, seenE = {};
    var customers = [], entries = [], bills = [], skipped = 0;
    (oldData.customers || []).forEach(function (c) {
      if (!c || !c.id || !validName(c.name)) { skipped++; return; }
      if (seenC[c.id]) { skipped++; return; }
      seenC[c.id] = 1;
      customers.push({ id: c.id, name: trim(c.name), phone: c.phone || '', address: c.address || '' });
    });
    (oldData.entries || []).forEach(function (e) {
      if (!e || !e.id || !seenC[e.customerId] || !validAmount(e.amount) || (e.type !== 'udhaar' && e.type !== 'payment')) { skipped++; return; }
      if (seenE[e.id]) { skipped++; return; }
      seenE[e.id] = 1;
      entries.push({ id: e.id, customerId: e.customerId, type: e.type, amount: e.amount, date: e.date || todayStr(), note: e.note || '', ts: e.ts || Date.now() });
    });
    (oldData.bills || []).forEach(function (b) { if (b && b.billNo) bills.push(b); });
    return { customers: customers, entries: entries, bills: bills, skipped: skipped, migratedAt: new Date().toISOString() };
  }

  // --- Backup AES-GCM (Web Crypto) ---
  function getCrypto() {
    if (typeof crypto !== 'undefined' && crypto.subtle) return crypto;
    if (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.subtle) return globalThis.crypto;
    var nc = require('crypto').webcrypto;
    return nc;
  }
  function b64encode(buf) {
    var bytes = new Uint8Array(buf);
    if (typeof btoa === 'function') { var s = ''; bytes.forEach(function (b) { s += String.fromCharCode(b); }); return btoa(s); }
    return Buffer.from(bytes).toString('base64');
  }
  function b64decode(str) {
    if (typeof atob === 'function') { var bin = atob(str); var arr = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return arr.buffer; }
    return Buffer.from(str, 'base64').buffer;
  }
  function deriveKey(password, salt, iter) {
    var c = getCrypto();
    var enc = new TextEncoder();
    return c.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']).then(function (base) {
      return c.subtle.deriveKey({ name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    });
  }
  function encryptBackup(data, password) {
    if (!trim(password)) return Promise.resolve({ ok: false, error: 'Password chahiye' });
    var c = getCrypto();
    var salt = c.getRandomValues(new Uint8Array(16));
    var iv = c.getRandomValues(new Uint8Array(12));
    var enc = new TextEncoder();
    return deriveKey(password, salt, PBKDF2_ITER).then(function (key) {
      return c.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, enc.encode(JSON.stringify(data)));
    }).then(function (ct) {
      return { ok: true, payload: { v: 1, algo: 'AES-256-GCM-PBKDF2', iter: PBKDF2_ITER, salt: b64encode(salt), iv: b64encode(iv), ct: b64encode(ct) } };
    }).catch(function (err) { return { ok: false, error: String(err && err.message || err) }; });
  }
  function decryptBackup(payload, password) {
    if (!trim(password)) return Promise.resolve({ ok: false, error: 'Password chahiye' });
    var p = typeof payload === 'string' ? JSON.parse(payload) : payload;
    if (!p || !p.salt || !p.iv || !p.ct) return Promise.resolve({ ok: false, error: 'Invalid backup format' });
    var c = getCrypto();
    var salt = b64decode(p.salt), iv = b64decode(p.iv), ct = b64decode(p.ct);
    return deriveKey(password, salt, p.iter || PBKDF2_ITER).then(function (key) {
      return c.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, ct);
    }).then(function (pt) {
      var data = JSON.parse(new TextDecoder().decode(pt));
      return { ok: true, data: data };
    }).catch(function () { return { ok: false, error: 'Wrong password ya backup tampered hai' }; });
  }

  var api = {
    validAmount: validAmount, validName: validName, validPhone: validPhone,
    calcBalance: calcBalance, balanceStatus: balanceStatus, undoTarget: undoTarget,
    isDuplicate: isDuplicate, findCustomerInText: findCustomerInText, detectType: detectType,
    parseQuickEntry: parseQuickEntry, todayStr: todayStr, extractAmount: extractAmount,
    calcInvoice: calcInvoice, nextBillNumber: nextBillNumber,
    makeReminder: makeReminderFixed, totalsForRange: totalsForRange,
    toCSV: toCSV, generateCustomerCSV: generateCustomerCSV, generateLedgerCSV: generateLedgerCSV,
    estimateBytes: estimateBytes, migrateData: migrateData,
    encryptBackup: encryptBackup, decryptBackup: decryptBackup,
    devanagariToEnglishDigits: devanagariToEnglishDigits
  };
  root.YugKhata = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
