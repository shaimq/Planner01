// Data layer. RULE FOR UPDATES: only ADD migrations. Never delete or clear a store in a migration.
const DB_NAME = 'shosho-planner';
const MIGRATIONS = [
  db => { // v1
    db.createObjectStore('settings', { keyPath: 'key' });
    db.createObjectStore('days', { keyPath: 'date' });   // steps
    db.createObjectStore('sleep', { keyPath: 'date' });
    db.createObjectStore('activities', { keyPath: 'id' }).createIndex('date', 'date');
    db.createObjectStore('water', { keyPath: 'id' }).createIndex('date', 'date');
  },
  db => { // v2: adds only, existing stores are untouched
    db.createObjectStore('cycles', { keyPath: 'id' });
    db.createObjectStore('journal', { keyPath: 'id' }).createIndex('date', 'date');
  },
  db => { // v3: adds only
    db.createObjectStore('routine', { keyPath: 'date' });
    db.createObjectStore('muscles', { keyPath: 'date' });
    for (const s of ['meals', 'money', 'events']) db.createObjectStore(s, { keyPath: 'id' }).createIndex('date', 'date');
    db.createObjectStore('goals', { keyPath: 'id' });
  },
  db => { // v4: adds only
    db.createObjectStore('media', { keyPath: 'id' }); // movies, series, books, manga
  }
];
// Photos, audio and files can sit inside arrays, so encode and decode at any depth.
async function encodeBlobs(v) {
  if (v instanceof Blob) return { __blob: await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(v); }) };
  if (Array.isArray(v)) return Promise.all(v.map(encodeBlobs));
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await encodeBlobs(x); return o; }
  return v;
}
async function decodeBlobs(v) {
  if (Array.isArray(v)) return Promise.all(v.map(decodeBlobs));
  if (v && typeof v === 'object') {
    if (v.__blob) return (await fetch(v.__blob)).blob();
    const o = {}; for (const [k, x] of Object.entries(v)) o[k] = await decodeBlobs(x); return o;
  }
  return v;
}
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
      data[s] = await encodeBlobs(await this.all(s));
    }
    return { app: DB_NAME, version: DB_VERSION, exportedAt: new Date().toISOString(), data };
  },
  // mode "merge": only add records that don't exist. mode "replace": stores in the file replace current ones.
  async import(file, mode) {
    this.validate(file);
    const db = await openDB();
    const names = [...db.objectStoreNames].filter(s => Array.isArray(file.data[s]));
    const decoded = {};
    for (const s of names) decoded[s] = await decodeBlobs(file.data[s]);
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
