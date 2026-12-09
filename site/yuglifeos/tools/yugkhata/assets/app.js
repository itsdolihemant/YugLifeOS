/* YugKhata app.js — UI wiring, every button has a handler */
(function () {
  'use strict';
  var L = window.YugKhata, DB = window.YugKhataDB;
  var state = { customers: [], entries: [], bills: [], draftItems: [], quickPending: null, restoreData: null };
  function $(id) { return document.getElementById(id); }
  function msg(t, isErr) {
    var el = document.createElement('div'); el.className = 'toast'; el.textContent = t;
    if (isErr) el.style.border = '1px solid #ff4d5a';
    $('msg').appendChild(el); setTimeout(function () { el.remove(); }, 5000);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function fmt(n) { return '₹' + Number(n || 0).toLocaleString('en-IN'); }

  function loadAll() {
    return Promise.all([DB.getAll('customers'), DB.getAll('entries'), DB.getAll('bills')]).then(function (r) {
      state.customers = r[0] || []; state.entries = r[1] || []; state.bills = r[2] || [];
      renderAll();
    }).catch(function (e) { msg('Data load fail: ' + e.message, true); });
  }

  function renderAll() { renderDash(); renderCust(); fillSelects(); renderLedger(); renderBills(); updateStorage(); }

  function renderDash() {
    $('dashCustomers').textContent = state.customers.length;
    var total = 0; state.customers.forEach(function (c) { var b = L.calcBalance(state.entries, c.id); if (b > 0) total += b; });
    $('dashTotal').textContent = fmt(total);
    var today = L.todayStr();
    var dt = L.totalsForRange(state.entries, today, today);
    $('dashTodayUdhaar').textContent = fmt(dt.udhaar); $('dashTodayPay').textContent = fmt(dt.payment);
    var d = new Date(); var m = d.getMonth() + 1, dd = d.getDate();
    var mStart = d.getFullYear() + '-' + String(m).padStart(2, '0') + '-01';
    var mEnd = d.getFullYear() + '-' + String(m).padStart(2, '0') + '-' + String(Math.max(dd, 1)).padStart(2, '0');
    var mt = L.totalsForRange(state.entries, mStart, mEnd);
    $('dashMonthUdhaar').textContent = fmt(mt.udhaar); $('dashMonthPay').textContent = fmt(mt.payment);
    var ranked = state.customers.map(function (c) { return { c: c, b: L.calcBalance(state.entries, c.id) }; }).filter(function (x) { return x.b > 0; }).sort(function (a, b) { return b.b - a.b; }).slice(0, 5);
    $('topUdhaar').innerHTML = ranked.length ? ranked.map(function (x) { return '<div class="list-item"><span>' + esc(x.c.name) + '</span><b>' + fmt(x.b) + '</b></div>'; }).join('') : 'Koi udhaar baki nahi 🎉';
  }

  function renderCust() {
    var q = ($('custSearch').value || '').toLowerCase();
    var list = state.customers.filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) !== -1 || (c.phone || '').indexOf(q) !== -1; });
    $('custList').innerHTML = list.length ? list.map(function (c) {
      var b = L.calcBalance(state.entries, c.id), st = L.balanceStatus(b);
      return '<div class="list-item"><div><b>' + esc(c.name) + '</b><div class="muted">' + esc(c.phone || '') + ' ' + esc(c.address || '') + '</div></div>' +
        '<div><span class="badge ' + st.kind + '">' + st.label + ' ' + fmt(st.amount) + '</span> <button class="secondary" data-del="' + c.id + '">Delete</button></div></div>';
    }).join('') : '<p class="muted">Koi customer nahi — pehla add karo.</p>';
    document.querySelectorAll('[data-del]').forEach(function (btn) {
      btn.addEventListener('click', function () { delCustomer(btn.getAttribute('data-del')); });
    });
  }

  function fillSelects() {
    var opts = state.customers.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.name) + '</option>'; }).join('');
    $('manualCust').innerHTML = opts || '<option value="">— pehle customer add karo —</option>';
    $('ledgerCust').innerHTML = opts || '<option value="">—</option>';
  }

  function renderLedger() {
    var cid = $('ledgerCust').value; if (!cid) { $('ledgerBalance').textContent = ''; $('ledgerList').innerHTML = ''; return; }
    var b = L.calcBalance(state.entries, cid), st = L.balanceStatus(b);
    $('ledgerBalance').innerHTML = '<span class="badge ' + st.kind + '">' + st.label + '</span> ' + fmt(Math.abs(b));
    var rows = state.entries.filter(function (e) { return e.customerId === cid; }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    $('ledgerList').innerHTML = rows.length ? rows.map(function (e) {
      return '<div class="list-item"><div><b>' + (e.type === 'udhaar' ? 'Udhaar diya' : 'Payment mila') + '</b> <span class="muted">' + esc(e.date) + ' ' + esc(e.note || '') + '</span></div><b>' + fmt(e.amount) + '</b></div>';
    }).join('') : '<p class="muted">Abhi tak koi entry nahi.</p>';
    // store last customer for reminder
    $('ledgerCust').dataset.current = cid;
  }

  function addEntry(entry) {
    var dup = L.isDuplicate(entry, state.entries);
    if (dup.duplicate) { msg(dup.reason, true); return; }
    return DB.put('entries', entry).then(function () { state.entries.push(entry); renderAll(); msg('Entry add ho gayi ✓ ' + fmt(entry.amount)); })
      .catch(function (e) { msg('Save fail: ' + e.message, true); });
  }

  function delCustomer(id) {
    var c = state.customers.find(function (x) { return x.id === id; });
    if (!c) return;
    if (!confirm('Customer "' + c.name + '" aur uski saari entries delete kar dein?')) return;
    DB.del('customers', id).then(function () {
      var prom = Promise.resolve();
      state.entries.filter(function (e) { return e.customerId === id; }).forEach(function (e) { prom = prom.then(function () { return DB.del('entries', e.id); }); });
      return prom;
    }).then(function () { loadAll(); msg('Delete ho gaya'); }).catch(function (e) { msg(e.message, true); });
  }

  function renderBills() {
    $('billNo').textContent = L.nextBillNumber(state.bills);
    var items = state.draftItems.map(function (it, i) { return '<div class="list-item"><span>' + esc(it.name) + ' ×' + it.qty + '</span><b>' + fmt(it.qty * it.price) + '</b></div>'; }).join('');
    $('itemList').innerHTML = items || '<p class="muted">Items khali</p>';
    var calc = L.calcInvoice(state.draftItems, $('gstPct').value || 0);
    $('billTotal').textContent = state.draftItems.length ? ('Subtotal ' + fmt(calc.subtotal) + ' + GST ' + calc.gstPercent + '% = ' + fmt(calc.gstAmount) + ' • Total ' + fmt(calc.total)) : '';
    $('billPreview').innerHTML = state.draftItems.length ? billHTML(calc) : 'Koi bill nahi — items add karo.';
    $('billList').innerHTML = state.bills.length ? state.bills.slice().reverse().map(function (b) {
      return '<div class="list-item"><span>' + esc(b.billNo) + ' — ' + esc(b.custName || '') + ' (' + esc(b.date) + ')</span><b>' + fmt(b.total) + '</b></div>';
    }).join('') : '<p class="muted">Koi saved bill nahi.</p>';
  }
  function billHTML(calc) {
    var rows = state.draftItems.map(function (it) { return '<tr><td>' + esc(it.name) + '</td><td>' + it.qty + '</td><td>' + fmt(it.price) + '</td><td>' + fmt(it.qty * it.price) + '</td></tr>'; }).join('');
    return '<h2>' + esc($('shopName').value || 'Meri Dukaan') + '</h2><p>' + esc($('billNo').textContent) + ' • ' + L.todayStr() + ' • Customer: ' + esc($('billCustName').value || '—') + '</p>' +
      '<table><tr><th>Item</th><th>Qty</th><th>Price</th><th>Amount</th></tr>' + rows + '</table>' +
      '<p>Subtotal ' + fmt(calc.subtotal) + '<br>GST ' + calc.gstPercent + '% ' + fmt(calc.gstAmount) + '<br><b>Total ' + fmt(calc.total) + '</b></p><p>Made by YugTools</p>';
  }

  function updateStorage() {
    var bytes = L.estimateBytes({ customers: state.customers, entries: state.entries, bills: state.bills });
    $('storageInfo').textContent = (bytes / 1024).toFixed(1) + ' KB (approx, isi device par) • ' + state.customers.length + ' customers, ' + state.entries.length + ' entries';
  }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  function init() {
    // tabs
    document.querySelectorAll('#tabs button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.remove('active'); });
        document.querySelectorAll('main section').forEach(function (s) { s.classList.remove('active'); });
        btn.classList.add('active'); $(btn.dataset.tab).classList.add('active');
      });
    });

    $('btnAddCust').addEventListener('click', function () {
      var name = $('custName').value, phone = $('custPhone').value.trim(), addr = $('custAddr').value.trim();
      if (!L.validName(name)) { msg('Naam chahiye (1+ akshar)', true); return; }
      if (!L.validPhone(phone)) { msg('Phone galat format me hai', true); return; }
      var c = { id: uid('c'), name: name.trim(), phone: phone, address: addr };
      DB.put('customers', c).then(function () { state.customers.push(c); $('custName').value = ''; $('custPhone').value = ''; $('custAddr').value = ''; renderAll(); msg('Customer add: ' + c.name); })
        .catch(function (e) { msg(e.message, true); });
    });
    $('custSearch').addEventListener('input', renderCust);

    $('btnManualAdd').addEventListener('click', function () {
      var cid = $('manualCust').value, type = $('manualType').value, amt = Number($('manualAmt').value), note = $('manualNote').value.trim();
      if (!cid) { msg('Customer select karo', true); return; }
      if (!L.validAmount(amt)) { msg('Amount >0 chahiye', true); return; }
      addEntry({ id: uid('e'), customerId: cid, type: type, amount: Math.round(amt * 100) / 100, date: L.todayStr(), note: note, ts: Date.now() });
    });

    $('ledgerCust').addEventListener('change', renderLedger);

    $('btnQuickParse').addEventListener('click', function () {
      var text = $('quickText').value;
      var r = L.parseQuickEntry(text, state.customers);
      state.quickPending = null; $('btnQuickAdd').disabled = true;
      if (!r.ok) {
        $('quickPreview').textContent = 'Samajh nahi aaya: ' + r.reason + '. Thoda saaf likho, jaise "Raju ko 500 udhaar".';
        msg(r.reason, true); return;
      }
      state.quickPending = r;
      $('quickPreview').textContent = r.customerName + ' ko ' + (r.type === 'udhaar' ? 'udhaar diya' : 'payment mila') + ' ₹' + r.amount;
      $('btnQuickAdd').disabled = false; $('btnQuickAdd').textContent = 'Confirm add karo: ₹' + r.amount;
    });
    $('btnQuickAdd').addEventListener('click', function () {
      if (!state.quickPending) return;
      var r = state.quickPending;
      addEntry({ id: uid('e'), customerId: r.customerId, type: r.type, amount: r.amount, date: r.date, note: r.note || '', ts: Date.now() });
      state.quickPending = null; $('btnQuickAdd').disabled = true; $('quickText').value = '';
    });
    $('btnMic').addEventListener('click', function () {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { msg('Is browser me mic nahi hai — likhkar type karo', true); return; }
      var rec = new SR(); rec.lang = 'hi-IN';
      rec.onresult = function (ev) { $('quickText').value = ev.results[0][0].transcript; msg('Bolna sun lia, ab "Entry samjho" dabao'); };
      rec.onerror = function (e) { msg('Mic fail: ' + e.error + ' — likhkar use karo', true); };
      rec.start(); msg('Boliye…');
    });

    $('btnUndo').addEventListener('click', function () {
      var t = L.undoTarget(state.entries);
      if (!t) { msg('Undo ke liye koi entry nahi'); return; }
      var c = state.customers.find(function (x) { return x.id === t.customerId; });
      if (!confirm('Last entry undo kar dein? ' + (c ? c.name : '') + ' ₹' + t.amount + ' (' + t.date + ')')) return;
      DB.del('entries', t.id).then(function () { loadAll(); msg('Undo ho gaya ✓'); }).catch(function (e) { msg(e.message, true); });
    });

    $('btnReminder').addEventListener('click', function () {
      var cid = $('ledgerCust').value; if (!cid) { msg('Customer select karo', true); return; }
      var c = state.customers.find(function (x) { return x.id === cid; });
      var b = L.calcBalance(state.entries, cid);
      $('reminderText').value = L.makeReminder(c, b, 'Dukaan');
    });
    $('btnCopyReminder').addEventListener('click', function () {
      var txt = $('reminderText').value; if (!txt) { msg('Pehle reminder banao', true); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(txt).then(function () { msg('Copy ho gaya ✓'); }, function () { msg('Copy fail — text select karke copy karo', true); }); }
      else { $('reminderText').select(); document.execCommand('copy'); msg('Copy ho gaya ✓'); }
    });

    $('btnAddItem').addEventListener('click', function () {
      var name = $('itemName').value.trim(), qty = Number($('itemQty').value), price = Number($('itemPrice').value);
      if (!name || !isFinite(qty) || qty <= 0 || !isFinite(price) || price < 0) { msg('Item naam, qty>0, price chahiye', true); return; }
      state.draftItems.push({ name: name, qty: qty, price: price });
      $('itemName').value = ''; $('itemQty').value = ''; $('itemPrice').value = ''; renderBills();
    });
    $('gstPct').addEventListener('input', renderBills);
    $('btnSaveBill').addEventListener('click', function () {
      var calc = L.calcInvoice(state.draftItems, $('gstPct').value || 0);
      if (!calc.valid) { msg(calc.errors.join('; ') || 'Bill valid nahi', true); return; }
      var b = { id: uid('b'), billNo: $('billNo').textContent, custName: $('billCustName').value.trim(), custPhone: $('billCustPhone').value.trim(), shopName: $('shopName').value.trim(), items: state.draftItems.slice(), subtotal: calc.subtotal, gstPercent: calc.gstPercent, gstAmount: calc.gstAmount, total: calc.total, date: L.todayStr(), ts: Date.now() };
      DB.put('bills', b).then(function () { state.bills.push(b); state.draftItems = []; renderBills(); msg('Bill save ✓ ' + b.billNo + ' ' + fmt(b.total)); }).catch(function (e) { msg(e.message, true); });
    });
    $('btnPrintBill').addEventListener('click', function () {
      if (!state.draftItems.length && !state.bills.length) { msg('Pehle bill banao', true); return; }
      window.print(); msg('Print/PDF dialog khul gaya — "Save as PDF" chun sakte ho');
    });

    $('btnCsvCust').addEventListener('click', function () { download('yugkhata-customers.csv', L.generateCustomerCSV(state.customers, state.entries), 'text/csv;charset=utf-8'); msg('Customers CSV download ✓'); });
    $('btnCsvLedger').addEventListener('click', function () {
      var byId = {}; state.customers.forEach(function (c) { byId[c.id] = c; });
      download('yugkhata-ledger.csv', L.generateLedgerCSV(state.entries, byId), 'text/csv;charset=utf-8'); msg('Ledger CSV download ✓');
    });

    $('btnBackup').addEventListener('click', function () {
      var pw = $('backupPass').value; if (!pw || pw.trim() === '') { msg('Backup password chahiye', true); return; }
      var data = { app: 'YugKhata', v: 1, exportedAt: new Date().toISOString(), customers: state.customers, entries: state.entries, bills: state.bills };
      L.encryptBackup(data, pw).then(function (r) {
        if (!r.ok) { msg(r.error, true); return; }
        download('yugkhata-backup-' + L.todayStr() + '.json', JSON.stringify(r.payload, null, 2), 'application/json;charset=utf-8');
        msg('Encrypted backup download ✓ (password sambhal ke rakho)');
      }).catch(function (e) { msg(e.message, true); });
    });
    $('btnRestore').addEventListener('click', function () {
      var file = $('restoreFile').files && $('restoreFile').files[0];
      var pw = $('restorePass').value;
      if (!file) { msg('Backup file select karo', true); return; }
      if (!pw) { msg('Restore password chahiye', true); return; }
      file.text().then(function (txt) {
        return L.decryptBackup(JSON.parse(txt), pw);
      }).then(function (r) {
        if (!r.ok) { msg(r.error, true); $('restorePreview').textContent = r.error; return; }
        var mig = L.migrateData(r.data);
        state.restoreData = mig;
        $('restorePreview').textContent = 'Preview: ' + mig.customers.length + ' customers, ' + mig.entries.length + ' entries (skip ' + mig.skipped + ') — confirm dabao to old data replace hoga.';
        $('btnRestoreConfirm').disabled = false;
      }).catch(function (e) { msg('File padh nahi pai: ' + e.message, true); });
    });
    $('btnRestoreConfirm').addEventListener('click', function () {
      if (!state.restoreData) return;
      if (!confirm('Restore confirm? Current khata is backup se replace ho jayega.')) return;
      var mig = state.restoreData;
      var p = DB.clearAll('entries').then(function () { return DB.clearAll('customers'); }).then(function () { return DB.clearAll('bills'); });
      mig.customers.forEach(function (c) { p = p.then(function () { return DB.put('customers', c); }); });
      mig.entries.forEach(function (e) { p = p.then(function () { return DB.put('entries', e); }); });
      mig.bills.forEach(function (b) { p = p.then(function () { return DB.put('bills', b); }); });
      p.then(function () { state.restoreData = null; $('btnRestoreConfirm').disabled = true; loadAll(); msg('Restore ho gaya ✓'); }).catch(function (e) { msg(e.message, true); });
    });

    $('btnClearAll').addEventListener('click', function () {
      if (!confirm('SAARA data (customers + entries + bills) delete kar dein? Backup pehle le lo!')) return;
      if (!confirm('Pakka? Ye wapas nahi aayega.')) return;
      DB.clearAll('entries').then(function () { return DB.clearAll('customers'); }).then(function () { return DB.clearAll('bills'); }).then(function () { loadAll(); msg('Saara data delete ho gaya'); }).catch(function (e) { msg(e.message, true); });
    });

    DB.migrateFromLocalStorage().then(function (r) {
      if (r.migrated) msg('Purana localStorage data migrate ho gaya ✓ (' + r.counts.entries + ' entries)');
      return loadAll();
    }).catch(function () { return loadAll(); });
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', init) : init();
})();
