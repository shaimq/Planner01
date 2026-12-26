const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dstr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => new Date(s + 'T12:00:00');
const hm = m => `${Math.floor(m / 60)}h ${m % 60}m`;
const DEFAULTS = { stepGoal: 8000, exerciseGoal: 30, gentleGoal: 15, waterGoal: 2000, glass: 250, city: { name: 'Tripoli, Libya', lat: 32.8872, lon: 13.1913 } };
const CATEGORIES = { Cardio: ['Dancing', 'Walking'], Isometric: [], Resistance: ['Resistance training'], Stretching: ['Stretching session'], Flexibility: ['Frog pose'] };
const GENTLE = ['Stretching', 'Flexibility'];
const QUOTES = ['Small steps still move you forward.', 'You are allowed to begin again, as many times as you need.', 'Be as kind to yourself as you are to others.', 'Progress, not perfection.', 'One thing at a time is enough.', 'Your pace is a good pace.', 'Rest is part of the work.', 'You have done hard things before.', 'Today deserves a gentle start.', 'What you water grows.', 'Choose one thing and give it your heart.', 'You are becoming, little by little.', 'Softness is also strength.', 'A done little beats a perfect never.', 'Celebrate the quiet wins.', 'Your effort counts, even when unseen.', 'Make room for joy today.', 'Start where you are.', 'Breathe first, then begin.', 'Curiosity will carry you far.', 'You deserve your own patience.'];

let tab = 'today', day = dstr(new Date()), followToday = true;
const setting = async k => (await DB.get('settings', k))?.value ?? DEFAULTS[k];
const saveSetting = (k, value) => DB.put('settings', { key: k, value });
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 1800); }

function moon(date) {
  const age = (((date - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530589 + 29.530589) % 29.530589;
  const i = Math.floor(age / 29.530589 * 8 + 0.5) % 8;
  return [['🌑', 'New Moon'], ['🌒', 'Waxing Crescent'], ['🌓', 'First Quarter'], ['🌔', 'Waxing Gibbous'], ['🌕', 'Full Moon'], ['🌖', 'Waning Gibbous'], ['🌗', 'Last Quarter'], ['🌘', 'Waning Crescent']][i];
}
const WMO = c => c === 0 ? '☀️ Clear' : c <= 2 ? '🌤️ Partly cloudy' : c === 3 ? '☁️ Cloudy' : c <= 48 ? '🌫️ Fog' : c <= 67 ? '🌧️ Rain' : c <= 77 ? '❄️ Snow' : c <= 86 ? '🌦️ Showers' : '⛈️ Storm';

async function refreshWeather() {
  const city = await setting('city'), cached = await setting('weather');
  const paint = (w, old) => { const el = $('#weather'); if (el) el.innerHTML = w ? `${WMO(w.code)} <b>${Math.round(w.temp)}°C</b><br><span class="muted">${esc(city.name)}${old ? ' · saved ' + new Date(w.at).toLocaleString('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''}</span>` : 'Weather unavailable<br><span class="muted">Needs internet</span>'; };
  const same = cached && cached.lat === city.lat && cached.lon === city.lon ? cached : null;
  if (same) paint(same, Date.now() - same.at > 36e5);
  if (same && Date.now() - same.at < 18e5) return;
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code`);
    if (!r.ok) throw 0;
    const c = (await r.json()).current;
    const w = { temp: c.temperature_2m, code: c.weather_code, at: Date.now(), lat: city.lat, lon: city.lon };
    await saveSetting('weather', w); paint(w);
  } catch { paint(same, true); }
}

function ring(r, value, goal, color, track) {
  const len = 2 * Math.PI * r, p = Math.min(value / goal, 1);
  return `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${track}" stroke-width="17"/>` +
    (p > 0 ? `<circle cx="100" cy="100" r="${r}" fill="none" stroke="${color}" stroke-width="17" stroke-linecap="round" stroke-dasharray="${len * p} ${len}" transform="rotate(-90 100 100)"/>` : '');
}

let renderId = 0;
async function render() {
  const mine = ++renderId;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const html = await (tab === 'today' ? todayHTML() : settingsHTML());
  if (mine !== renderId) return;
  view.innerHTML = html;
  if (tab === 'today') refreshWeather();
}

async function todayHTML() {
  const now = new Date(), today = dstr(now);
  if (followToday) day = today;
  const h = now.getHours(), greet = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
  const d = parse(day), [mi, mn] = moon(day === today ? now : d);
  const [acts, water, stepsRec, sleep, sg, eg, gg, wg, glass] = await Promise.all([
    DB.byDate('activities', day), DB.byDate('water', day), DB.get('days', day), DB.get('sleep', day),
    ...['stepGoal', 'exerciseGoal', 'gentleGoal', 'waterGoal', 'glass'].map(setting)]);
  const steps = stepsRec?.steps || 0;
  const sum = f => acts.filter(f).reduce((a, x) => a + x.minutes, 0);
  const ex = sum(a => !GENTLE.includes(a.category)), gentle = sum(a => GENTLE.includes(a.category));
  const ml = water.reduce((a, x) => a + x.ml, 0);
  const leg = (c, n, v) => `<div class="legend"><span class="dot" style="background:${c}"></span>${n}: <b>${v}</b></div>`;
  water.sort((a, b) => a.at - b.at);
  return `
  <p class="kicker">Shosho's planner · ${d.getFullYear()}</p>
  <h1>${greet},<br>Shosho!</h1>
  <p class="quote">“${QUOTES[Math.floor((parse(today) - new Date(now.getFullYear(), 0, 1)) / 864e5) % QUOTES.length]}”</p>
  <div class="row"><button data-act="prev" aria-label="Previous day">‹</button>
    <label style="margin:0;text-align:center"><b>${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b>
    <input type="date" id="pick" value="${day}" aria-label="Choose date"></label>
    <button data-act="next" aria-label="Next day">›</button></div>
  <div class="grid" style="margin:12px 0 22px"><div class="chip" id="weather">${day === today ? 'Loading weather…' : 'Weather shows for today only'}</div>
    <div class="chip">${mi} <b>${mn}</b><br><span class="muted">Moon phase (approx.)</span></div></div>

  <section class="card"><h2>Activity</h2>
    <div class="panel"><svg class="rings" viewBox="0 0 200 200" role="img" aria-label="Activity rings">
      ${ring(88, steps, sg, '#eab8c0', '#54403f')}${ring(68, ex, eg, '#9c2745', '#54403f')}${ring(48, gentle, gg, '#e9dcb8', '#54403f')}</svg>
    ${leg('#eab8c0', 'Steps', `${steps.toLocaleString('en')} / ${sg.toLocaleString('en')}`)}
    ${leg('#9c2745', 'Exercise', `${ex} / ${eg} min`)}
    ${leg('#e9dcb8', 'Gentle movement', `${gentle} / ${gg} min`)}</div>
    <label>Steps for this day (saves automatically)<input type="number" id="steps" inputmode="numeric" min="0" value="${stepsRec ? steps : ''}" placeholder="0"></label>
    <button class="primary wide" data-act="add-activity">+ Add activity</button>
    ${acts.map(a => `<div class="entry"><div class="row"><span><b>${esc(a.type)}</b> · ${a.minutes} min<br><span class="muted">${a.category}</span></span>
      <span><button class="link" data-act="edit-activity" data-id="${a.id}">Edit</button><button class="link" data-act="del-activity" data-id="${a.id}">Delete</button></span></div>
      ${a.notes ? `<p dir="auto">${esc(a.notes)}</p>` : ''}</div>`).join('')}
  </section>

  <section class="card"><h2>Sleep</h2>
    ${sleep ? `<p class="big">${hm(sleep.minutes)}</p><p class="muted">${sleep.bed} → ${sleep.wake}</p>` : '<p class="muted">No sleep recorded for this night.</p>'}
    <div class="row" style="justify-content:flex-start;margin-top:10px"><button data-act="sleep">${sleep ? 'Edit' : '+ Add sleep'}</button>${sleep ? '<button class="link" data-act="del-sleep">Delete</button>' : ''}</div>
  </section>

  <section class="card"><h2>Water</h2>
    <div class="row"><span class="big">${(ml / 1000).toFixed(2)} L</span><span class="muted">goal ${wg / 1000} L · ${Math.round(ml / wg * 100)}%</span></div>
    <div class="bar"><i style="width:${Math.min(ml / wg * 100, 100)}%"></i></div>
    <button class="primary wide" data-act="drink">💧 Add ${glass} ml</button>
    ${water.map(w => `<div class="entry row"><span>${new Date(w.at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })} · ${w.ml} ml</span>
      <span><button class="link" data-act="edit-water" data-id="${w.id}">Edit</button><button class="link" data-act="del-water" data-id="${w.id}">Delete</button></span></div>`).join('')}
  </section>`;
}

async function loadHeadingFont() {
  const blob = await setting('headingFont'); if (!blob) return false;
  try { const f = new FontFace('Behowled', await blob.arrayBuffer()); await f.load(); document.fonts.add(f); return true; }
  catch { return false; }
}
async function addHeadingFont(input) {
  const file = input.files[0]; if (!file) return;
  try { await new FontFace('Check', await file.arrayBuffer()).load(); }
  catch { input.value = ''; return toast('That is not a font file'); }
  await saveSetting('headingFont', new Blob([await file.arrayBuffer()], { type: 'font/ttf' }));
  await loadHeadingFont(); toast('Saved'); render();
}

async function settingsHTML() {
  const [sg, eg, gg, wg, glass, city, last] = await Promise.all(['stepGoal', 'exerciseGoal', 'gentleGoal', 'waterGoal', 'glass', 'city', 'lastBackup'].map(setting));
  const num = (k, label, v) => `<label>${label}<input type="number" inputmode="numeric" min="1" data-setting="${k}" value="${v}"></label>`;
  const preset = [1000, 2000, 3000, 4000];
  const font = await setting('headingFont');
  return `<h1>Settings</h1><p class="muted" style="margin-bottom:20px">Changes save automatically.</p>
  <section class="card"><h2>Goals</h2>
    ${num('stepGoal', 'Daily steps', sg)}${num('exerciseGoal', 'Exercise minutes', eg)}${num('gentleGoal', 'Gentle movement minutes', gg)}
    <label>Water goal<select id="preset">${preset.map(v => `<option value="${v}" ${v === wg ? 'selected' : ''}>${v / 1000} L</option>`).join('')}<option value="custom" ${preset.includes(wg) ? '' : 'selected'}>Custom</option></select></label>
    ${num('waterGoal', 'Water goal in ml (custom)', wg)}${num('glass', 'Each tap adds (ml)', glass)}
  </section>
  <section class="card"><h2>Weather city</h2><p>${esc(city.name)}</p>
    <label>Search another city<input id="cityq" placeholder="City name"></label>
    <button class="wide" data-act="find-city">Search (needs internet)</button><div id="cities"></div></section>
  <section class="card"><h2>Heading font</h2>
    <p class="muted">${font ? 'Your heading font is added.' : 'Choose your font file (.ttf or .otf). It stays on this device.'}</p>
    <label>${font ? 'Change' : 'Add'} heading font<input type="file" id="fontfile" accept=".ttf,.otf,.woff,.woff2"></label></section>
  <section class="card"><h2>Backup</h2>
    <p class="muted">${last ? 'Last export: ' + new Date(last).toLocaleDateString('en-GB') : 'You have not exported a backup yet.'} Save the file in Files or iCloud Drive.</p>
    <button class="primary wide" data-act="export">Export backup (JSON)</button>
    <label>Import a backup<input type="file" id="import" accept=".json,application/json"></label>
  </section>`;
}

// One reusable bottom sheet for every form
function openSheet(title, fields, onSave) {
  sheet.innerHTML = `<form method="dialog"><h2>${title}</h2>${fields}<button class="primary wide" value="save">Save</button><button class="wide" type="button" data-act="close">Cancel</button></form>`;
  sheet.showModal();
  $('form', sheet).onsubmit = async e => {
    e.preventDefault();
    const err = await onSave(Object.fromEntries(new FormData(e.target)));
    if (err) return toast(err);
    sheet.close(); toast('Saved'); render();
  };
}

function activityForm(a = { category: 'Cardio', type: '', minutes: '', date: day, notes: '' }) {
  openSheet(a.id ? 'Edit activity' : 'New activity', `
    <label>Category<select name="category">${Object.keys(CATEGORIES).map(c => `<option ${c === a.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>Activity type<input name="type" list="types" dir="auto" value="${esc(a.type)}" placeholder="Type or choose" autocomplete="off" required></label><datalist id="types"></datalist>
    <div id="suggest" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"></div>
    <label>Duration (minutes)<input name="minutes" type="number" inputmode="numeric" min="1" max="1440" value="${a.minutes}" required></label>
    <label>Date<input name="date" type="date" value="${a.date}" required></label>
    <label>Notes (optional)<textarea name="notes" dir="auto" rows="3">${esc(a.notes)}</textarea></label>`,
    async f => {
      if (!f.type.trim()) return 'Enter an activity type';
      await DB.put('activities', { id: a.id || uid(), category: f.category, type: f.type.trim(), minutes: Math.round(+f.minutes), date: f.date, notes: f.notes });
    });
  const cat = $('[name=category]', sheet);
  const suggest = async () => {
    const used = (await DB.all('activities')).filter(x => x.category === cat.value).map(x => x.type);
    const names = [...new Set([...CATEGORIES[cat.value], ...used])];
    $('#suggest', sheet).innerHTML = names.map(n => `<button type="button" data-act="pick-type">${esc(n)}</button>`).join('');
  };
  cat.onchange = suggest; suggest();
}

async function sleepForm() {
  const date = day, s = await DB.get('sleep', date) || { bed: '23:00', wake: '07:00' };
  openSheet('Sleep (night ending this day)', `
    <label>Went to sleep<input name="bed" type="time" value="${s.bed}" required></label>
    <label>Woke up<input name="wake" type="time" value="${s.wake}" required></label>`,
    async f => {
      const mins = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
      const minutes = (mins(f.wake) - mins(f.bed) + 1440) % 1440;
      if (!minutes) return 'Times cannot be the same';
      await DB.put('sleep', { date, bed: f.bed, wake: f.wake, minutes });
    });
}

async function shareBackup() {
  const json = JSON.stringify(await DB.export());
  const name = `planner-backup-${dstr(new Date())}.json`;
  const file = new File([json], name, { type: 'application/json' });
  if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch { return; }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  await saveSetting('lastBackup', Date.now()); render();
}

async function chooseImport(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const data = JSON.parse(await f.text()); DB.validate(data);
    sheet.innerHTML = `<h2>Import backup</h2><p>Saved on ${esc(new Date(data.exportedAt).toLocaleString('en-GB'))}</p>
      <button class="primary wide" data-act="merge">Merge (keeps everything you have)</button>
      <button class="wide" data-act="replace">Replace my current data…</button>
      <button class="link wide" data-act="close">Cancel</button>`;
    sheet.showModal();
    const run = async mode => {
      try { const n = await DB.import(data, mode); sheet.close(); toast(`Imported ${n} records`); await loadHeadingFont(); render(); }
      catch (e) { alert('Import failed, nothing was changed. ' + e.message); }
    };
    $('[data-act=merge]', sheet).onclick = () => run('merge');
    $('[data-act=replace]', sheet).onclick = () => { if (confirm('WARNING: this replaces your current data with the backup. Anything not in the backup will be lost. Export a backup first if unsure. Continue?')) run('replace'); };
  } catch (e) { alert(e instanceof SyntaxError ? 'This file is not valid JSON.' : e.message); }
  input.value = '';
}

const actions = {
  prev: () => shift(-1), next: () => shift(1),
  close: () => sheet.close(),
  'pick-type': el => { $('[name=type]', sheet).value = el.textContent; },
  'add-activity': () => activityForm(),
  'edit-activity': async el => activityForm(await DB.get('activities', el.dataset.id)),
  'del-activity': el => remove('activities', el.dataset.id, 'Delete this activity?'),
  sleep: sleepForm,
  'del-sleep': () => remove('sleep', day, 'Delete this sleep record?'),
  drink: async () => { const at = parse(day); const n = new Date(); at.setHours(n.getHours(), n.getMinutes(), n.getSeconds()); await DB.put('water', { id: uid(), date: day, ml: await setting('glass'), at: at.getTime() }); render(); },
  'edit-water': async el => { const w = await DB.get('water', el.dataset.id); openSheet('Edit water', `<label>Amount (ml)<input name="ml" type="number" inputmode="numeric" min="1" max="5000" value="${w.ml}" required></label>`, async f => { await DB.put('water', { ...w, ml: Math.round(+f.ml) }); }); },
  'del-water': el => remove('water', el.dataset.id, 'Delete this water entry?'),
  export: shareBackup,
  'find-city': async () => {
    const q = $('#cityq').value.trim(), box = $('#cities'); if (!q) return toast('Type a city name');
    try {
      const list = (await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&name=${encodeURIComponent(q)}`)).json()).results || [];
      box.innerHTML = list.map(c => { const n = `${c.name}, ${c.country || ''}`; return `<button class="wide" data-act="set-city" data-name="${esc(n)}" data-lat="${c.latitude}" data-lon="${c.longitude}">${esc(n)}</button>`; }).join('') || '<p class="muted">No city found.</p>';
    } catch { box.innerHTML = '<p class="muted">No internet connection.</p>'; }
  },
  'set-city': async el => { await saveSetting('city', { name: el.dataset.name, lat: +el.dataset.lat, lon: +el.dataset.lon }); toast('Saved'); render(); }
};
function shift(n) { const d = parse(day); d.setDate(d.getDate() + n); setDay(dstr(d)); }
function setDay(d) { day = d; followToday = d === dstr(new Date()); render(); }
async function remove(s, key, msg) { if (!confirm(msg)) return; await DB.del(s, key); toast('Deleted'); render(); }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; render(); scrollTo(0, 0); return; }
  const a = e.target.closest('[data-act]'); if (a) actions[a.dataset.act]?.(a);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'pick' && el.value) setDay(el.value);
  else if (el.id === 'steps') {
    const date = day;
    if (el.value === '') await DB.del('days', date);
    else await DB.put('days', { date, steps: Math.max(0, Math.round(+el.value)) });
    toast('Saved'); render();
  } else if (el.dataset.setting) {
    const v = Math.round(+el.value); if (!(v > 0)) { toast('Enter a number above 0'); return render(); }
    await saveSetting(el.dataset.setting, v); toast('Saved'); render();
  } else if (el.id === 'preset' && el.value !== 'custom') { await saveSetting('waterGoal', +el.value); toast('Saved'); render(); }
  else if (el.id === 'import') chooseImport(el);
  else if (el.id === 'fontfile') addHeadingFont(el);
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sheet.open) render(); });
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
loadHeadingFont().finally(render);
