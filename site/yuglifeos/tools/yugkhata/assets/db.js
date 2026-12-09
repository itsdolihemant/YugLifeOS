/* YugKhata db.js — IndexedDB wrapper with localStorage migration fallback */
(function () {
  'use strict';
  var DB_NAME = 'yugkhata-db', DB_VER = 1;
  var STORES = ['customers', 'entries', 'bills', 'meta'];

  function openDB() {
    return new Promise(function (resolve, reject) {
      if (!('indexedDB' in window)) { reject(new Error('IndexedDB not supported')); return; }
      var req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = function () {
        var db = req.result;
        STORES.forEach(function (s) { if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' }); });
      };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }
  function tx(db, store, mode) { return db.transaction(store, mode || 'readonly').objectStore(store); }
  function reqToPromise(req) {
    return new Promise(function (res, rej) { req.onsuccess = function () { res(req.result); }; req.onerror = function () { rej(req.error); }; });
  }
  function getAll(store) { return openDB().then(function (db) { return reqToPromise(tx(db, store).getAll()); }); }
  function put(store, val) { return openDB().then(function (db) { return reqToPromise(tx(db, store, 'readwrite').put(val)); }); }
  function del(store, id) { return openDB().then(function (db) { return reqToPromise(tx(db, store, 'readwrite').delete(id)); }); }
  function clearAll(store) { return openDB().then(function (db) { return reqToPromise(tx(db, store, 'readwrite').clear()); }); }

  function migrateFromLocalStorage() {
    var keys = { customers: 'yugkhata_customers', entries: 'yugkhata_entries', bills: 'yugkhata_bills' };
    var data = {};
    var hasOld = false;
    Object.keys(keys).forEach(function (k) {
      try {
        var raw = localStorage.getItem(keys[k]);
        if (raw) { hasOld = true; data[k] = JSON.parse(raw); }
      } catch (e) { /* ignore */ }
    });
    if (!hasOld) return Promise.resolve({ migrated: false });
    var L = window.YugKhata;
    var mig = L.migrateData(data);
    var done = Promise.resolve();
    mig.customers.forEach(function (c) { done = done.then(function () { return put('customers', c); }); });
    mig.entries.forEach(function (e) { done = done.then(function () { return put('entries', e); }); });
    mig.bills.forEach(function (b) { done = done.then(function () { return put('bills', b); }); });
    return done.then(function () {
      // old keys kept until verified — only mark meta, never delete here
      return put('meta', { id: 'migration', migratedAt: mig.migratedAt, skipped: mig.skipped, counts: { customers: mig.customers.length, entries: mig.entries.length } })
        .then(function () { return { migrated: true, skipped: mig.skipped, counts: { customers: mig.customers.length, entries: mig.entries.length } }; });
    });
  }

  window.YugKhataDB = { getAll: getAll, put: put, del: del, clearAll: clearAll, migrateFromLocalStorage: migrateFromLocalStorage };
})();
