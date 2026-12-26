// Data layer. RULE FOR UPDATES: only ADD migrations. Never delete or clear a store in a migration.
const DB_NAME = 'shosho-planner';
const MIGRATIONS = [
  db => { // v1
    db.createObjectStore('settings', { keyPath: 'key' });
    db.createObjectStore('days', { keyPath: 'date' });   // steps
    db.createObjectStore('sleep', { keyPath: 'date' });
    db.createObjectStore('activities', { keyPath: 'id' }).createIndex('date', 'date');
    db.createObjectStore('water', { keyPath: 'id' }).createIndex('date', 'date');
  }
];
const DB_VERSION = MIGRATIONS.length;
let dbPromise;
function openDB() {
  return dbPromise ||= new Promise((res, rej) => {
    const r = indexedDB.open(DB_NAME, DB_VERSION);
    r.onupgradeneeded = e => { for (let v = e.oldVersion; v < DB_VERSION; v++) MIGRATIONS[v](r.result, r.transaction); };
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); location.reload(); }; res(r.result); };
    r.onerror = () => rej(r.error);
  });
}
const done = tx => new Promise((res, rej) => { tx.oncomplete = () => res(); tx.onabort = tx.onerror = () => rej(tx.error); });
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const store = async name => (await openDB()).transaction(name).objectStore(name);
const DB = {
  get: async (s, k) => req((await store(s)).get(k)),
  all: async s => req((await store(s)).getAll()),
  byDate: async (s, d) => req((await store(s)).index('date').getAll(d)),
  async put(s, v) { const tx = (await openDB()).transaction(s, 'readwrite'); tx.objectStore(s).put(v); await done(tx); },
  async del(s, k) { const tx = (await openDB()).transaction(s, 'readwrite'); tx.objectStore(s).delete(k); await done(tx); },

  // Backup: every store is included automatically; Blobs (photos/audio) become data URLs.
  async export() {
    const db = await openDB(), data = {};
    for (const s of db.objectStoreNames) {
      data[s] = await Promise.all((await this.all(s)).map(async rec => {
        const out = { ...rec };
        for (const [k, v] of Object.entries(out))
          if (v instanceof Blob) out[k] = { __blob: await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(v); }) };
        return out;
      }));
    }
    return { app: DB_NAME, version: DB_VERSION, exportedAt: new Date().toISOString(), data };
  },
  // mode "merge": only add records that don't exist. mode "replace": stores in the file replace current ones.
  async import(file, mode) {
    this.validate(file);
    const db = await openDB();
    const names = [...db.objectStoreNames].filter(s => Array.isArray(file.data[s]));
    const decoded = {};
    for (const s of names) decoded[s] = await Promise.all(file.data[s].map(async rec => {
      const out = { ...rec };
      for (const [k, v] of Object.entries(out)) if (v && v.__blob) out[k] = await (await fetch(v.__blob)).blob();
      return out;
    }));
    const tx = db.transaction(names, 'readwrite'); // one transaction: all or nothing
    let added = 0;
    try {
      for (const s of names) {
        const os = tx.objectStore(s);
        if (mode === 'replace') os.clear();
        for (const rec of decoded[s]) {
          if (mode === 'replace') { os.put(rec); added++; continue; }
          const g = os.get(rec[os.keyPath]);
          g.onsuccess = () => { if (g.result === undefined) { os.put(rec); added++; } };
        }
      }
    } catch (e) { tx.abort(); throw e; }
    await done(tx);
    return added;
  },
  validate(file) {
    if (!file || file.app !== DB_NAME || typeof file.data !== 'object') throw new Error('This is not a planner backup file.');
    if (file.version > DB_VERSION) throw new Error('This backup is from a newer version. Update the app first.');
  }
};
