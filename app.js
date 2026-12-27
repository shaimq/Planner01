const $ = (s, el = document) => el.querySelector(s);
const view = $('#view'), sheet = $('#sheet');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const dstr = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = s => new Date(s + 'T12:00:00');
const hm = m => `${Math.floor(m / 60)}h ${m % 60}m`;
const DEFAULTS = { stepGoal: 8000, exerciseGoal: 30, gentleGoal: 15, waterGoal: 2000, glass: 250, cycleLength: 28, periodLength: 5, city: { name: 'Tripoli, Libya', lat: 32.8872, lon: 13.1913 } };
const CATS = ['Cardio', 'Isometric', 'Resistance', 'Knee exercises', 'Hip exercises'];
const normCat = c => (c === 'Stretching' || c === 'Flexibility') ? 'Stretch & Flexibility' : c;
const detail = a => [
  a.steps ? `${a.steps.toLocaleString('en')} steps` : '',
  a.seconds ? `${a.seconds}s` : '',
  a.reps ? `${a.reps} reps × ${a.sets} sets` : '',
  a.minutes && !a.seconds ? `${a.minutes} min` : ''].filter(Boolean).join(' · ');
// Accept Arabic digits typed from an Arabic keyboard
const num = s => { const t = String(s ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/٫/g, '.').replace(/[,٬\s]/g, ''); const n = t === '' ? NaN : Number(t); return Number.isFinite(n) && n >= 0 ? n : NaN; };
const numField = (name, label, val = '', req = 'required') => `<label>${label}<input name="${name}" type="text" inputmode="decimal" value="${val ?? ''}" ${req}></label>`;
const PHASES = {
  Menstrual: ['Rest and be gentle with yourself', 'Energy is often lower. Light stretching, warmth, water and iron-rich foods may help.'],
  Follicular: ['Start something new', 'Many people feel energy rising. A good time for planning, learning and strength work.'],
  Ovulation: ['Connect and move', 'Energy is often high. Enjoy social plans and livelier movement.'],
  Luteal: ['Focus on meditation', 'You may want a slower pace. Calm movement, steady meals and good sleep may help.']
};
const unfolded = new Set();
const fold = (key, title, body) => `<details class="card" data-fold="${key}" ${unfolded.has(key) ? 'open' : ''}><summary><h2>${title}</h2></summary>${body}</details>`;
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return dstr(d); };
const diffDays = (a, b) => Math.round((parse(a) - parse(b)) / 864e5);
const niceDate = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

async function cycleInfo(date) {
  const all = (await DB.all('cycles')).sort((a, b) => a.start.localeCompare(b.start));
  const past = all.filter(c => c.start <= date), last = past[past.length - 1];
  if (!last) return { all };
  const gaps = past.slice(1).map((c, i) => diffDays(c.start, past[i].start)).filter(g => g >= 18 && g <= 45).slice(-6);
  let length = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : await setting('cycleLength');
  const exp = await setting('nextPeriod');
  if (exp && last === all[all.length - 1]) { const g = diffDays(exp, last.start); if (g >= 18 && g <= 45) length = g; }
  const n = diffDays(date, last.start) + 1;
  const bleed = last.end ? diffDays(last.end, last.start) + 1 : await setting('periodLength');
  const ov = length - 14;
  const phase = n > length ? null : n <= bleed ? 'Menstrual' : n < ov - 1 ? 'Follicular' : n <= ov + 1 ? 'Ovulation' : 'Luteal';
  return { all, n, phase, next: addDays(last.start, length), length, start: last.start };
}

async function phaseHTML() {
  const c = await cycleInfo(day);
  if (!c.n) return `<section class="card"><h2>My phase</h2><p class="muted">Add your period dates in Home → Calendar.</p><button data-act="go" data-page="calendar">Open Calendar</button></section>`;
  if (!c.phase) return `<section class="card"><h2>My phase</h2><p class="muted">The expected date (${niceDate(c.next)}) has passed. Add your new period in Calendar when it starts.</p><button data-act="go" data-page="calendar">Open Calendar</button></section>`;
  const focus = await setting('focus' + c.phase) || PHASES[c.phase][0], left = diffDays(c.next, day);
  return `<section class="card"><h2>${c.phase} phase</h2>
    <p class="muted">Cycle day ${c.n} · next period in ${left} day${left === 1 ? '' : 's'} (estimate)</p>
    <div class="bar thin"><i style="width:${Math.min(c.n / c.length * 100, 100)}%"></i></div>
    <p class="focus" dir="auto">${esc(focus)}</p>
    <button class="link" data-act="edit-focus" data-phase="${c.phase}">✎ Edit my focus</button>
    <p class="muted small">${PHASES[c.phase][1]} Not for contraception or medical decisions.</p></section>`;
}

function periodForm(p = { start: day, end: '' }) {
  openSheet(p.id ? 'Edit period' : 'Add period', `
    <label>Start date<input name="start" type="date" value="${p.start}" required></label>
    <label>End date (optional)<input name="end" type="date" value="${p.end || ''}"></label>`,
    async f => {
      if (f.end && f.end < f.start) return 'End date is before start date';
      await DB.put('cycles', { id: p.id || uid(), start: f.start, end: f.end });
    });
}

let noteTimer, pendingNote;
async function flushNote() {
  clearTimeout(noteTimer); const n = pendingNote; if (!n) return; pendingNote = null;
  const id = 'day-' + n.date, old = await DB.get('journal', id) || {};
  if (n.text.trim() || old.tags || old.images?.length || old.audio) await DB.put('journal', { ...old, id, date: n.date, text: n.text, updatedAt: Date.now() });
  else await DB.del('journal', id);
}

const QUOTES = ['Small steps still move you forward.', 'You are allowed to begin again, as many times as you need.', 'Be as kind to yourself as you are to others.', 'Progress, not perfection.', 'One thing at a time is enough.', 'Your pace is a good pace.', 'Rest is part of the work.', 'You have done hard things before.', 'Today deserves a gentle start.', 'What you water grows.', 'Choose one thing and give it your heart.', 'You are becoming, little by little.', 'Softness is also strength.', 'A done little beats a perfect never.', 'Celebrate the quiet wins.', 'Your effort counts, even when unseen.', 'Make room for joy today.', 'Start where you are.', 'Breathe first, then begin.', 'Curiosity will carry you far.', 'You deserve your own patience.'];

let tab = 'today', page = '', day = dstr(new Date()), followToday = true;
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

const applyTheme = async () => { const t = await setting('theme') || 'light'; document.documentElement.dataset.theme = t; $('meta[name=theme-color]').content = t === 'dark' ? '#161012' : '#f6f3f3'; };
const urls = [];
const blobURL = b => { const u = URL.createObjectURL(b); urls.push(u); return u; };

let renderId = 0;
async function render() {
  const mine = ++renderId;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  await flushNote();
  const old = urls.splice(0);
  const html = await (tab === 'today' ? todayHTML() : tab === 'home' ? homeHTML() : settingsHTML());
  if (mine !== renderId) return;
  view.innerHTML = html;
  old.forEach(URL.revokeObjectURL);
  if (tab === 'today') refreshWeather();
}

const ROUTINE = [['faceAM', 'Face wash AM', 'face'], ['teethAM', 'Brush AM', 'tooth'], ['facePM', 'Face wash PM', 'face'], ['flossPM', 'Floss & brush PM', 'tooth'],
  ['mag', 'Magnesium glycinate', 'pill'], ['multi', 'Multi vitamin', 'pill'], ['iron', 'Iron pill', 'pill'], ['qigong', 'Qi Gong', 'qi'], ['lymph', 'Lymphatic drainage', 'lym']];
const ICONS = { face: '<circle cx="12" cy="12" r="9"/><path d="M8 10h.1M16 10h.1M8.5 15q3.5 3 7 0"/>', tooth: '<path d="M7 3c-3 0-4 3-3 7l2 5c1 6 3 7 4 3 .5-3 3.5-3 4 0 1 4 3 3 4-3l2-5c1-4 0-7-3-7-2 0-3 1-5 1S9 3 7 3z"/>', pill: '<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-40 12 12)"/><path d="M9.7 9.3l5 5.5"/>', qi: '<circle cx="12" cy="12" r="9"/><path d="M12 3c6 2 5 8 0 9s-6 7 0 9"/>', lym: '<path d="M3 8q3-3 6 0t6 0 6 0M3 13q3-3 6 0t6 0 6 0M3 18q3-3 6 0t6 0 6 0"/>', star: '<path d="M12 3l2.6 5.6 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.400 9.400l6-.8z"/>' };
const ROUTINE_COLORS = ['#e39aac', '#7fa3bd', '#8e6c9e', '#4f8a8b', '#7c8f6a', '#c9973f', '#9c2745', '#5f7f5c', '#6677a8'];

const MUSCLES = { quads: 'Quads', glutes: 'Glutes', hips: 'Hips', knees: 'Knees', abs: 'Abs', obliques: 'Obliques', chest: 'Chest', delts: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', calves: 'Calves', traps: 'Traps', lats: 'Back', lowerback: 'Lower back', hamstrings: 'Hamstrings' };
function figures(list) {
  const mir = x => x + `<g transform="matrix(-1 0 0 1 120 0)">${x}</g>`;
  const both = (m, d) => mir(`<path d="${d}" class="mu${list.includes(m) ? ' hit' : ''}" data-act="muscle" data-m="${m}"/>`);
  const knee = () => mir(`<ellipse cx="47.5" cy="192" rx="7.5" ry="9" class="mu${list.includes('knees') ? ' hit' : ''}" data-act="muscle" data-m="knees"/>`);
  const base = '<circle cx="60" cy="18" r="13" class="bd"/>' + mir('<path class="bd" d="M60.5 31H54L53 40Q46 45 35 46Q24 48 23 61L19 90L13 113L9 136Q7 147 13 148Q19 148 20 138L27 115L33 93L37 74L40 96Q42 108 39 122Q35 140 37 160L40 190Q37 206 40 222L44 248L38 257Q37 263 52 261L54 248V220Q55 202 54 190L59 146L60.5 144Z"/>');
  const front = base + both('delts', 'M38 47Q26 49 25 64L33 67Q37 56 45 49Z') + both('chest', 'M59 49H47Q40 56 39 66Q48 76 59 70Z') + both('biceps', 'M25 69L34 71L30 91L21 89Z') + both('forearms', 'M21 93L29 95L19 130L13 128Z') + both('abs', 'M50 76H59V86H50ZM50 89H59V99H50ZM50 102H59V118L51 114Z') + both('obliques', 'M41 76L48 79V111L42 105Q43 91 41 76Z') + both('hips', 'M40 112L50 119L57 138L38 141Q37 125 40 112Z') + both('quads', 'M38 145L57 142L53 179L43 180Q37 163 38 145Z') + knee() + both('calves', 'M42 205H53L51 241H45Z');
  const back = base + both('traps', 'M59 36L52 43L39 47L50 58L59 86Z') + both('delts', 'M38 49Q26 50 25 64L33 67Q37 57 45 53Z') + both('triceps', 'M25 69L34 71L30 91L21 89Z') + both('forearms', 'M21 93L29 95L19 130L13 128Z') + both('lats', 'M39 65L50 63L57 91L51 105L43 92Z') + both('lowerback', 'M59 92L53 108L55 115H59Z') + both('hips', 'M40 109L53 118L39 132Q37 120 40 109Z') + both('glutes', 'M59 120Q45 118 40 136Q41 152 59 147Z') + both('hamstrings', 'M39 153L57 152L53 180L43 181Z') + knee() + both('calves', 'M42 205Q48 200 54 207L51 232L46 240Z');
  const fig = (b, t) => `<div class="figure"><svg viewBox="4 0 112 266">${b}</svg>${t}</div>`;
  return `<div class="grid">${fig(front, 'Front')}${fig(back, 'Back')}</div>
    <div class="chips">${list.map(m => `<button class="on" data-act="muscle" data-m="${m}">${MUSCLES[m]} ×</button>`).join('') || '<span class="muted">Tap the muscles you trained.</span>'}</div>`;
}

const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
function mealTotals(items) {
  const rows = items.map(i => { const v = FOOD_MAP.get(normFood(i.name)); return { ...i, v: v && v.map(x => x * i.g / 100) }; });
  const total = [0, 1, 2, 3].map(k => rows.reduce((a, r) => a + (r.v ? r.v[k] : 0), 0));
  return { rows, total, unknown: rows.filter(r => !r.v).length };
}
const cells = v => `<td>${Math.round(v[0])}<td>${+v[1].toFixed(1)}<td>${+v[2].toFixed(1)}<td>${+v[3].toFixed(1)}`;
async function mealsHTML() {
  const meals = await DB.byDate('meals', day);
  return `<section class="card"><h2>Meals</h2>${SLOTS.map(slot => {
    const m = meals.find(x => x.slot === slot);
    if (!m) return `<div class="meal"><div class="row"><h3>${slot}</h3><button data-act="meal" data-slot="${slot}" aria-label="Add ${slot}">+</button></div></div>`;
    const t = mealTotals(m.items);
    return `<div class="meal"><div class="row"><h3>${slot}</h3><span><button class="link" data-act="meal" data-slot="${slot}">Edit</button><button class="link" data-act="del-meal" data-id="${m.id}">Delete</button></span></div>
      ${m.name ? `<p dir="auto"><b>${esc(m.name)}</b></p>` : ''}${m.photo ? `<img class="photo" src="${blobURL(m.photo)}" alt="Meal photo"><button class="link" data-act="del-photo" data-id="${m.id}">Delete photo</button>` : ''}
      ${t.rows.length ? `<table><tr><th>Ingredient<th>Cal<th>Protein g<th>Carbs g<th>Fat g</tr>
        ${t.rows.map(r => `<tr><td dir="auto">${esc(r.name)} · ${r.g}g${r.v ? cells(r.v) : '<td colspan="4" class="muted">not in food list'}</tr>`).join('')}
        <tr><td><b>Total</b>${cells(t.total)}</tr></table>
        <p class="muted small">Estimated values.${t.unknown ? ` ${t.unknown} ingredient(s) not counted.` : ''}</p>` : ''}</div>`;
  }).join('')}</section>`;
}
const itemRow = (i = {}) => `<div class="item"><input name="iname" list="foodlist" dir="auto" autocomplete="off" placeholder="Ingredient" value="${esc(i.name)}"><input name="igram" inputmode="decimal" placeholder="g" value="${i.g ?? ''}"></div>`;
async function mealForm(slot) {
  const date = day, id = date + '|' + slot, m = await DB.get('meals', id) || { items: [] };
  openSheet(slot, `<label>Meal name<input name="name" dir="auto" value="${esc(m.name)}"></label>
    <label>Ingredients and weight (grams)</label><div id="items">${(m.items.length ? m.items : [{}]).map(itemRow).join('')}</div>
    <button type="button" class="link" data-act="add-item">+ Add ingredient</button>
    <datalist id="foodlist">${FOODS.flatMap(f => f.names).map(n => `<option value="${n}">`).join('')}</datalist>
    <label>Meal photo (optional)<input name="photo" type="file" accept="image/*"></label>`,
    async (f, form) => {
      const names = [...form.querySelectorAll('[name=iname]')], grams = [...form.querySelectorAll('[name=igram]')], items = [];
      for (let k = 0; k < names.length; k++) {
        const name = names[k].value.trim(), g = num(grams[k].value);
        if (!name && !grams[k].value.trim()) continue;
        if (!name || !(g > 0)) return 'Each ingredient needs a name and a weight';
        items.push({ name, g });
      }
      const photo = f.photo?.size ? await shrink(f.photo) : m.photo;
      if (!items.length && !f.name.trim() && !photo) return 'Nothing to save';
      await DB.put('meals', { id, date, slot, name: f.name.trim(), items, ...(photo ? { photo } : {}) });
    });
}
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file), s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || file), 'image/jpeg', .85));
  } catch { return file; }
}

function ringSVG(items) {
  const C = 2 * Math.PI * 80, seg = C / items.length, len = seg - 28;
  const pct = Math.round(items.reduce((a, x) => a + x[2], 0) / items.length * 100);
  const arc = (a, l, c, o) => `<circle cx="100" cy="100" r="80" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="18" stroke-linecap="round" stroke-dasharray="${l} ${C}" transform="rotate(${a} 100 100)"/>`;
  return `<svg class="rings" viewBox="0 0 200 200" role="img" aria-label="${pct}% of today">${items.map((x, i) => { const a = -90 + i * 90 + 7; return arc(a, len, x[3], .2) + (x[2] > 0 ? arc(a, len * x[2], x[3], 1) : ''); }).join('')}
    <text x="100" y="108" class="pct">${pct}%</text><text x="100" y="126" class="of">of today</text></svg>`;
}

async function daySummary(date) {
  const [acts, water, stepsRec, routine, sleep] = await Promise.all([DB.byDate('activities', date), DB.byDate('water', date), DB.get('days', date), DB.get('routine', date), DB.get('sleep', date)]);
  const typed = stepsRec?.steps || 0;
  return { acts, water, typed, sleep, done: routine?.done || {}, steps: typed + acts.reduce((a, x) => a + (x.steps || 0), 0),
    ml: water.reduce((a, x) => a + x.ml, 0), cardio: acts.filter(a => a.category === 'Cardio').reduce((a, x) => a + (x.minutes || 0), 0) };
}
const weekStart = d => addDays(d, -((parse(d).getDay() + 1) % 7)); // weeks start on Saturday

async function todayHTML() {
  const now = new Date(), today = dstr(now);
  if (followToday) day = today;
  const h = now.getHours(), greet = h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
  const d = parse(day), [mi, mn] = moon(day === today ? now : d);
  const [s, sg, wg, glass, custom, mus, goals, note] = await Promise.all([daySummary(day), setting('stepGoal'), setting('waterGoal'), setting('glass'), setting('routineCustom'), DB.get('muscles', day), DB.all('goals'), DB.get('journal', 'day-' + day)]);
  const count = ids => ids.filter(i => s.done[i]).length;
  const items = [['Steps', `${s.steps.toLocaleString('en')} / ${sg.toLocaleString('en')}`, Math.min(s.steps / sg, 1), '#eab8c0'],
    ['Face & teeth', `${count(['faceAM', 'teethAM', 'facePM', 'flossPM'])} / 4`, count(['faceAM', 'teethAM', 'facePM', 'flossPM']) / 4, '#c48590'],
    ['Water', `${(s.ml / 1000).toFixed(2)} / ${wg / 1000} L`, Math.min(s.ml / wg, 1), '#f2e4e0'],
    ['Vitamins', `${count(['mag', 'multi', 'iron'])} / 3`, count(['mag', 'multi', 'iron']) / 3, '#e9dcb8']];
  const ws = weekStart(day), we = addDays(ws, 6);
  const weekGoals = goals.filter(g => g.start <= we && (!g.end || g.end >= ws));
  const routine = [...ROUTINE, ...(custom || []).map(c => [c.id, c.name, 'star'])];
  s.water.sort((a, b) => a.at - b.at);
  return `
  <p class="kicker">My planner · ${d.getFullYear()}</p>
  <h1>${greet}</h1>
  <p class="quote">“${QUOTES[Math.floor((parse(today) - new Date(now.getFullYear(), 0, 1)) / 864e5) % QUOTES.length]}”</p>
  <div class="row datebar"><button class="arrow" data-act="prev" aria-label="Previous day">←</button>
    <label style="margin:0;text-align:center"><b>${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b>
    <input type="date" id="pick" value="${day}" aria-label="Choose date"></label>
    <button class="arrow" data-act="next" aria-label="Next day">→</button></div>
  <div class="grid" style="margin:12px 0 22px"><div class="chip" id="weather">${day === today ? 'Loading weather…' : 'Weather shows for today only'}</div>
    <div class="chip">${mi} <b>${mn}</b><br><span class="muted">Moon phase (approx.)</span></div></div>

  <section class="card"><h2>Activity</h2><div class="panel">${ringSVG(items)}
    <div class="grid legend">${items.map(x => `<div><span class="dot" style="background:${x[3]}"></span>${x[0]}<br><b>${x[1]}</b></div>`).join('')}</div></div></section>

  ${fold('activity', 'Log exercise', `
    <label>Steps today<input id="steps" type="text" inputmode="numeric" value="${s.typed || ''}" placeholder="How many steps?" data-date="${day}"></label>
    <button class="wide" data-act="save-steps">Save steps</button>
    <div class="chips">${CATS.map(c => `<button data-act="add-activity" data-cat="${c}">+ ${c}</button>`).join('')}</div>
    ${s.acts.map(a => `<div class="entry"><div class="row"><span dir="auto"><b>${esc(a.type)}</b><br>${detail(a)}<br><span class="muted">${esc(normCat(a.category))}</span></span>
      <span><button class="link" data-act="edit-activity" data-id="${a.id}">Edit</button><button class="link" data-act="del-activity" data-id="${a.id}">Delete</button></span></div>
      ${a.notes ? `<p dir="auto">${esc(a.notes)}</p>` : ''}</div>`).join('')}
    <h3>Muscles I trained</h3>${figures(mus?.list || [])}`)}

  ${await phaseHTML()}
  ${await mealsHTML()}

  <section class="card"><h2>This week’s goal</h2>
    ${weekGoals.map(g => `<div class="entry row"><span dir="auto"><b>${esc(g.name)}</b><br><span class="muted">${esc(g.description)}${g.hours ? ' · ' + g.hours + ' hours' : ''}</span></span><span class="tag">${g.end && g.end <= today ? 'Completed' : 'In progress'}</span></div>`).join('') || '<p class="muted">No goal for this week yet.</p>'}
    <button class="wide" data-act="go" data-page="goals">Open Goals</button></section>

  <section class="card"><h2>Daily routine</h2><div class="rgrid">
    ${routine.map((r, i) => `<div><button class="o${s.done[r[0]] ? ' on' : ''}" style="--c:${ROUTINE_COLORS[i % ROUTINE_COLORS.length]}" data-act="routine" data-id="${r[0]}" aria-pressed="${!!s.done[r[0]]}" aria-label="${esc(r[1])}"><svg viewBox="0 0 24 24">${ICONS[r[2]]}</svg></button><span dir="auto">${esc(r[1])}</span>
      ${r[0].startsWith('c-') ? `<button class="link small" data-act="del-routine" data-id="${r[0]}">Remove</button>` : ''}</div>`).join('')}
    <div><button class="o add" data-act="add-routine" aria-label="Add to routine">+</button><span>Add</span></div></div></section>

  <section class="card"><h2>Sleep</h2>
    ${s.sleep ? `<p class="big">${hm(s.sleep.minutes)}</p><p class="muted">${s.sleep.bed} → ${s.sleep.wake}</p>` : '<p class="muted">No sleep recorded for this night.</p>'}
    <div class="row" style="justify-content:flex-start;margin-top:10px"><button data-act="sleep">${s.sleep ? 'Edit' : '+ Add sleep'}</button>${s.sleep ? '<button class="link" data-act="del-sleep">Delete</button>' : ''}</div></section>

  ${fold('water', 'Water', `<div class="row"><span class="big">${(s.ml / 1000).toFixed(2)} L</span><span class="muted">goal ${wg / 1000} L · ${Math.round(s.ml / wg * 100)}%</span></div>
    <div class="bar"><i style="width:${Math.min(s.ml / wg * 100, 100)}%"></i></div>
    <button class="primary wide" data-act="drink">💧 Add ${glass} ml</button>
    ${s.water.map(w => `<div class="entry row"><span>${new Date(w.at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' })} · ${w.ml} ml</span>
      <span><button class="link" data-act="edit-water" data-id="${w.id}">Edit</button><button class="link" data-act="del-water" data-id="${w.id}">Delete</button></span></div>`).join('')}`)}

  ${fold('talk', 'Self talk', `<textarea id="selftalk" data-date="${day}" dir="auto" rows="7" placeholder="Write anything…">${esc(note?.text)}</textarea><p class="muted">Saves automatically for this day.</p>`)}`;
}

async function loadHeadingFont() {
  const blob = await setting('headingFont'); if (!blob) return false;
  try { const f = new FontFace('Behowled', await blob.arrayBuffer()); await f.load(); document.fonts.add(f); document.documentElement.classList.add('hfont'); return true; }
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
  const [sg, wg, glass, city, last, theme] = await Promise.all(['stepGoal', 'waterGoal', 'glass', 'city', 'lastBackup', 'theme'].map(setting));
  const field = (k, label, v) => `<label>${label}<input type="number" inputmode="numeric" min="1" data-setting="${k}" value="${v}"></label>`;
  const preset = [1000, 2000, 3000, 4000];
  const font = await setting('headingFont');
  return `<h1>Settings</h1><p class="muted" style="margin-bottom:20px">Changes save automatically.</p>
  <section class="card"><h2>Appearance</h2>
    <button class="wide primary" data-act="theme">${theme === 'dark' ? '☀️ Switch to light mode' : '🌙 Switch to dark mode'}</button></section>
  <section class="card"><h2>Folder pictures</h2><p class="muted">Optional: use your own picture for any folder. It stays on this device.</p>
    ${FOLDERS.map(f => `<label>${f[1]}<input type="file" accept="image/*" data-folderimg="${f[0]}"></label><button class="link" data-act="reset-folder" data-id="${f[0]}">Use the default</button>`).join('')}</section>
  <section class="card"><h2>Goals</h2>
    ${field('stepGoal', 'Daily steps', sg)}
    <label>Water goal<select id="preset">${preset.map(v => `<option value="${v}" ${v === wg ? 'selected' : ''}>${v / 1000} L</option>`).join('')}<option value="custom" ${preset.includes(wg) ? '' : 'selected'}>Custom</option></select></label>
    ${field('waterGoal', 'Water goal in ml (custom)', wg)}${field('glass', 'Each tap adds (ml)', glass)}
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
    const err = await onSave(Object.fromEntries(new FormData(e.target)), e.target);
    if (err) return toast(err);
    sheet.close(); toast('Saved'); render();
  };
}

function activityForm(a = { category: 'Cardio', type: '', date: day, notes: '' }) {
  const current = normCat(a.category), cats = CATS.includes(current) ? CATS : [...CATS, current];
  openSheet(a.id ? 'Edit exercise' : 'New exercise', `
    <label>Category<select name="category">${cats.map(c => `<option ${c === current ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></label>
    <div id="fields"></div>
    <label>Date<input name="date" type="date" value="${a.date}" required></label>
    <label>Notes (optional)<textarea name="notes" dir="auto" rows="2">${esc(a.notes)}</textarea></label>`,
    async f => {
      const cat = f.category, type = (f.type || '').trim() || (cat === 'Cardio' ? 'Cardio' : '');
      if (!type) return 'Enter the exercise name';
      const rec = { id: a.id || uid(), category: cat, type, date: f.date, notes: f.notes };
      for (const k of ['reps', 'sets', 'seconds', 'minutes']) if (f[k]) { const n = num(f[k]); if (!(n > 0)) return 'Numbers only'; rec[k] = Math.round(n); }
      if (cat === current && a.steps) rec.steps = a.steps;
      await DB.put('activities', rec);
    });
  const sel = $('[name=category]', sheet);
  const fields = () => {
    const c = sel.value, old = k => c === current ? a[k] ?? '' : '';
    const name = `<label>${c === 'Cardio' ? 'Name (optional, e.g. Dancing)' : 'Exercise name'}<input name="type" dir="auto" autocomplete="off" value="${esc(old('type'))}" ${c === 'Cardio' ? '' : 'required'}></label>`;
    const reps = numField('reps', 'Reps', old('reps')) + numField('sets', 'Sets', old('sets'));
    $('#fields', sheet).innerHTML = name + (c === 'Cardio' ? numField('minutes', 'Time (minutes)', old('minutes'))
      : c === 'Resistance' ? reps
      : c === 'Isometric' ? numField('seconds', 'Duration (seconds)', old('seconds')) + reps
      : c === 'Stretch & Flexibility' ? numField('minutes', 'Time (minutes)', old('minutes'), '')
      : numField('seconds', 'Duration (seconds, optional)', old('seconds'), '') + reps);
  };
  sel.onchange = fields; fields();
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
  go: el => { tab = 'home'; page = el.dataset.page || ''; render(); scrollTo(0, 0); },
  prev: () => shift(-1), next: () => shift(1),
  close: () => sheet.close(),
  'add-activity': el => activityForm({ category: el.dataset.cat || 'Cardio', type: '', date: day, notes: '' }),
  'edit-activity': async el => activityForm(await DB.get('activities', el.dataset.id)),
  'del-activity': el => remove('activities', el.dataset.id, 'Delete this activity?'),
  sleep: sleepForm,
  'save-steps': async () => { const t = $('#steps').value.trim(), n = t === '' ? 0 : num(t); if (Number.isNaN(n)) return toast('Numbers only'); await DB.put('days', { date: day, steps: Math.round(n) }); toast('Saved'); render(); },
  theme: async () => { const t = await setting('theme') === 'dark' ? 'light' : 'dark'; await saveSetting('theme', t); applyTheme(); render(); },
  muscle: async el => { const r = await DB.get('muscles', day) || { date: day, list: [] }, n = el.dataset.m; r.list = r.list.includes(n) ? r.list.filter(x => x !== n) : [...r.list, n]; await DB.put('muscles', r); render(); },
  routine: async el => { const r = await DB.get('routine', day) || { date: day, done: {} }; r.done[el.dataset.id] = !r.done[el.dataset.id]; await DB.put('routine', r); render(); },
  'add-routine': () => openSheet('Add to my routine', `<label>Name<input name="name" dir="auto" autocomplete="off" required></label>`, async f => { const n = f.name.trim(); if (!n) return 'Enter a name'; await saveSetting('routineCustom', [...await setting('routineCustom') || [], { id: 'c-' + uid(), name: n }]); }),
  'del-routine': async el => { if (!confirm('Remove this from your routine?')) return; await saveSetting('routineCustom', (await setting('routineCustom') || []).filter(x => x.id !== el.dataset.id)); toast('Removed'); render(); },
  meal: el => mealForm(el.dataset.slot),
  'add-item': () => { $('#items', sheet).insertAdjacentHTML('beforeend', itemRow()); },
  'del-meal': el => remove('meals', el.dataset.id, 'Delete this meal?'),
  'del-photo': async el => { if (!confirm('Delete this photo?')) return; const m = await DB.get('meals', el.dataset.id); delete m.photo; await DB.put('meals', m); render(); },
  'add-period': () => periodForm(),
  'edit-period': async el => periodForm(await DB.get('cycles', el.dataset.id)),
  'del-period': el => remove('cycles', el.dataset.id, 'Delete this period record?'),
  'edit-focus': async el => { const p = el.dataset.phase, cur = await setting('focus' + p) || PHASES[p][0];
    openSheet(`${p} focus`, `<label>My focus<textarea name="focus" dir="auto" rows="3">${esc(cur)}</textarea></label>`, async f => { await saveSetting('focus' + p, f.focus.trim()); }); },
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
  const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; page = ''; render(); scrollTo(0, 0); return; }
  const a = e.target.closest('[data-act]'); if (a) actions[a.dataset.act]?.(a);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'pick' && el.value) setDay(el.value);
  else if (el.dataset.setting) {
    const v = Math.round(+el.value); if (!(v > 0)) { toast('Enter a number above 0'); return render(); }
    await saveSetting(el.dataset.setting, v); toast('Saved'); render();
  } else if (el.id === 'preset' && el.value !== 'custom') { await saveSetting('waterGoal', +el.value); toast('Saved'); render(); }
  else if (el.id === 'import') chooseImport(el);
  else if (el.id === 'fontfile') addHeadingFont(el);
});
// Only redraw when the date has changed, so returning from the camera or file picker never loses the chosen file.
let shownDate = dstr(new Date());
document.addEventListener('visibilitychange', () => { if (document.hidden) return flushNote(); const t = dstr(new Date()); if (t !== shownDate && !sheet.open) { shownDate = t; render(); } });
document.addEventListener('change', async e => {
  if (e.target.id !== 'steps') return;
  const t = e.target.value.trim(), n = t === '' ? 0 : num(t); if (Number.isNaN(n)) return toast('Numbers only');
  await DB.put('days', { date: e.target.dataset.date, steps: Math.round(n) }); toast('Saved'); setTimeout(() => { if (!sheet.open && document.activeElement?.id !== 'selftalk') render(); }, 300);
});
addEventListener('pagehide', flushNote);
document.addEventListener('input', e => {
  if (e.target.id !== 'selftalk') return;
  pendingNote = { date: e.target.dataset.date, text: e.target.value };
  clearTimeout(noteTimer); noteTimer = setTimeout(flushNote, 300);
});
document.addEventListener('toggle', e => { const k = e.target.dataset?.fold; if (k) e.target.open ? unfolded.add(k) : unfolded.delete(k); }, true);
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');

