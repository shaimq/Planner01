// Home folders and the five pages inside them.
const FOLDERS = [['health', 'Health'], ['selftalk', 'Self talk'], ['money', 'Money'], ['goals', 'Goals'], ['calendar', 'Calendar'], ['library', 'Library']];
let ref = dstr(new Date());
const mode = { health: 'week', money: 'month', goals: 'week', calendar: 'month', library: 'movies' };

function folderSVG(key) {
  const P = {
    health: ['#f4eee6', '<path d="M0 14q30-14 55 2t65-6M0 34q25 10 52-4t68 8M0 58q35-16 60 0t60-4M0 80q22 8 55-5t65 6" stroke="#221a1a" stroke-width="7" fill="none" stroke-linecap="round"/>'],
    selftalk: ['#e8b4bd', '<path d="M8 30q14-20 22-4t20-2 18-8 14 12 30-6M12 55q18-16 26 0t24-6 22 8 26-10M10 76q20-14 34-2t28-4 36 2" stroke="#fff3f4" stroke-width="2.5" fill="none" stroke-linecap="round"/>'],
    money: ['#4a0f1d', '<pattern id="p-money" width="18" height="14" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="15" height="11" rx="5" fill="#6e1e34" stroke="#2b070f"/></pattern><rect width="120" height="90" fill="url(#p-money)"/>'],
    goals: ['#d9cec6', '<pattern id="p-goals" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="10" cy="10" r="7" fill="none" stroke="#1d1718" stroke-width="2.5" stroke-dasharray="3 2"/><circle cx="10" cy="10" r="2.5" fill="#1d1718"/><circle r="4" fill="#1d1718"/><circle cx="20" cy="20" r="4" fill="#1d1718"/></pattern><rect width="120" height="90" fill="url(#p-goals)"/>'],
    library: ['#8c6f72', '<path d="M14 90V34h12v56M30 90V26h9v64M43 90V40h15v50M62 90V30h10v60M77 90V44h13v46M96 90l-8-52 11-2 9 54" fill="#f2e4e0" stroke="#3a2929" stroke-width="1.5"/>'],
    calendar: ['#2a1a12', '<pattern id="p-cal" width="13" height="19" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="10" height="16" rx="4" fill="#4a3022" stroke="#160d08"/></pattern><rect width="120" height="90" fill="url(#p-cal)"/>']
  }[key];
  return `<svg class="folder" viewBox="0 0 120 90"><clipPath id="c-${key}"><path d="M4 12q0-8 8-8h28q6 0 9 6l3 5h56q8 0 8 8v55q0 8-8 8H12q-8 0-8-8z"/></clipPath><g clip-path="url(#c-${key})"><rect width="120" height="90" fill="${P[0]}"/>${P[1]}<path d="M0 24H120" stroke="#00000055" stroke-width="2"/></g></svg>`;
}
async function folderPic(key) { const b = await setting('folderImg-' + key); return b ? `<img class="folder" src="${blobURL(b)}" alt="">` : folderSVG(key); }

async function homeHTML() {
  if (page) return { health: healthHTML, selftalk: selftalkHTML, money: moneyHTML, goals: goalsHTML, calendar: calendarHTML, library: libraryHTML }[page]();
  const cards = await Promise.all(FOLDERS.map(async ([k, n]) => `<button class="fcard" data-act="go" data-page="${k}">${await folderPic(k)}<span>${n}</span></button>`));
  return `<p class="kicker">My planner</p><h1>Home</h1><div class="folders">${cards.join('')}</div>`;
}
const header = async (key, title) => `<div class="row phead"><div><button class="link" data-act="go" data-page="">‹ Home</button><h1>${title}</h1></div>${await folderPic(key)}</div>`;
const segs = (key, list) => `<div class="seg">${list.map(m => `<button class="${mode[key] === m ? 'on' : ''}" data-act="mode" data-key="${key}" data-m="${m}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>`;
const stepper = (label, unit) => `<div class="row stepper"><button class="link" data-act="step" data-u="${unit}" data-n="-1" aria-label="Previous">‹</button><b>${label}</b><button class="link" data-act="step" data-u="${unit}" data-n="1" aria-label="Next">›</button></div>`;
const monthName = s => parse(s).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const short = s => parse(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const addMonths = (s, n) => { const d = parse(s); d.setDate(1); d.setMonth(d.getMonth() + n); return dstr(d); };
const monthDays = s => { const d = parse(s), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => s.slice(0, 8) + String(i + 1).padStart(2, '0')); };
const weekDays = s => Array.from({ length: 7 }, (_, i) => addDays(weekStart(s), i));
const stat = (v, l) => `<div class="stat"><b>${v}</b><small>${l}</small></div>`;
const line = (a, b) => `<div class="row wline"><span>${a}</span><span dir="auto">${b}</span></div>`;

/* ---------- Health ---------- */
async function periodData(dates) {
  return Promise.all(dates.map(async date => {
    const [s, meals, mus] = await Promise.all([daySummary(date), DB.byDate('meals', date), DB.get('muscles', date)]);
    const items = meals.flatMap(m => m.items);
    return { date, ...s, sleepMin: s.sleep?.minutes || 0, kcal: items.length ? mealTotals(items).total[0] : 0, muscles: mus?.list || [] };
  }));
}
const avg = (rows, k) => { const r = rows.filter(x => x[k] > 0); return r.length ? r.reduce((a, x) => a + x[k], 0) / r.length : 0; };
function chart(rows, k, color, labelDays) {
  const max = Math.max(...rows.map(r => r[k]), 1);
  return `<div class="bars">${rows.map(r => `<div><i style="height:${r[k] / max * 100}%;background:${color}"></i><small>${labelDays ? parse(r.date).toLocaleDateString('en-GB', { weekday: 'short' })[0] : (+r.date.slice(8) % 5 === 1 ? +r.date.slice(8) : '')}</small></div>`).join('')}</div>`;
}
async function healthHTML() {
  const m = mode.health;
  const dates = m === 'month' ? monthDays(ref) : m === 'week' ? weekDays(ref) : [ref];
  const prev = m === 'month' ? monthDays(addMonths(ref, -1)) : m === 'week' ? weekDays(addDays(ref, -7)) : [addDays(ref, -1)];
  const [rows, before] = await Promise.all([periodData(dates), periodData(prev)]);
  const chip = k => { const a = avg(rows, k), b = avg(before, k); if (!a || !b) return ''; const p = Math.round((a - b) / b * 100); return `<span class="tag">${p >= 0 ? '↑' : '↓'} ${Math.abs(p)}% vs last ${m}</span>`; };
  const card = (title, k, value, color, extra = '') => `<section class="card"><div class="row"><h2>${title}</h2>${chip(k)}</div><p class="big">${value}</p>${extra}${m === 'day' ? '' : chart(rows, k, color, m === 'week')}</section>`;
  const each = m === 'day' ? '' : ' a day';
  const steps = avg(rows, 'steps'), sleep = avg(rows, 'sleepMin'), ml = avg(rows, 'ml'), acts = rows.flatMap(r => r.acts);
  const active = [...rows].filter(r => r.steps || r.acts.length).sort((a, b) => b.acts.length - a.acts.length || b.steps - a.steps)[0];
  const count = {}; rows.forEach(r => r.muscles.forEach(x => count[x] = (count[x] || 0) + 1));
  const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => MUSCLES[x[0]]);
  const label = m === 'month' ? monthName(ref) : m === 'week' ? `${short(dates[0])} – ${short(dates[6])} ${dates[6].slice(0, 4)}` : niceDate(ref);
  return `${await header('health', 'Health')}${segs('health', ['day', 'week', 'month'])}${stepper(label, m)}
    ${card('Activity', 'steps', steps ? `${Math.round(steps).toLocaleString('en')} <small>steps${each}</small>` : '—', '#a66f78', `<p class="muted">${acts.length} exercise entries · ${rows.reduce((a, r) => a + r.cardio, 0)} cardio min</p>`)}
    ${card('Sleep', 'sleepMin', sleep ? hm(Math.round(sleep)) + (each ? ' <small>a night</small>' : '') : '—', '#8c6f72')}
    ${card('Water', 'ml', ml ? `${(ml / 1000).toFixed(2)} L <small>${each}</small>` : '—', '#d8b1b6')}
    ${m === 'day' ? '' : `<section class="panel wrap"><h2>${m === 'week' ? 'Weekly' : 'Monthly'} Wrapped</h2>
      <div class="grid">${stat(rows.reduce((a, r) => a + r.steps, 0).toLocaleString('en'), 'total steps')}${stat(active ? parse(active.date).toLocaleDateString('en-GB', m === 'week' ? { weekday: 'long' } : { day: 'numeric', month: 'short' }) : '—', 'most active day')}</div>
      ${line('Average sleep', sleep ? hm(Math.round(sleep)) : '—')}${line('Average water', ml ? (ml / 1000).toFixed(2) + ' L' : '—')}
      ${line('Muscles trained most', top.join(', ') || '—')}${line('Routine ticks', rows.reduce((a, r) => a + Object.values(r.done).filter(Boolean).length, 0))}
      ${line('Average calories (estimate)', avg(rows, 'kcal') ? Math.round(avg(rows, 'kcal')) : '—')}</section>`}`;
}

/* ---------- Self talk ---------- */
const tagList = s => s.split(/[,،#\n]/).map(t => t.trim()).filter(Boolean);
async function selftalkHTML() {
  const notes = (await DB.all('events')).filter(e => e.kind === 'note').map(e => ({ id: e.id, date: e.date, at: 0, text: e.title, note: true }));
  const list = [...(await DB.all('journal')).map(e => ({ ...e, at: e.at || e.updatedAt || 0 })), ...notes].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  return `${await header('selftalk', 'Self talk')}
    <section class="card">${composer(true)}</section>
    ${list.map(e => `<section class="card"><p class="kicker">${niceDate(e.date)}${e.note ? ' · Calendar note' : e.at ? ' · ' + new Date(e.at).toLocaleTimeString('en', { hour: 'numeric', minute: '2-digit' }) : ''}</p>
      <p class="words" dir="auto">${esc(e.text)}</p>${(e.images || []).map(b => `<img class="photo" src="${blobURL(b)}" alt="">`).join('')}${e.audio ? `<audio controls src="${blobURL(e.audio)}"></audio>` : ''}
      <div class="chips">${(e.tags || []).map(t => `<span class="tag" dir="auto">${esc(t)}</span>`).join('')}</div>
      <button class="link" data-act="${e.note ? 'edit-event' : 'edit-entry'}" data-id="${e.id}">Edit</button><button class="link" data-act="${e.note ? 'del-event' : 'del-entry'}" data-id="${e.id}">Delete</button></section>`).join('') || '<p class="muted">No entries yet.</p>'}`;
}

/* ---------- Money ---------- */
const CATEGORIES = { expense: ['Eating Out', 'Groceries', 'Hygiene', 'Other'], income: ['Salary'] };
const lyd = n => (Math.round(n * 100) / 100).toLocaleString('en', { maximumFractionDigits: 2 });
const totals = list => { const t = k => list.filter(r => r.type === k).reduce((a, r) => a + r.amount, 0); return { inc: t('income'), exp: t('expense'), net: t('income') - t('expense') }; };
async function moneyHTML() {
  const m = mode.money, all = await DB.all('money');
  const pre = k => m === 'day' ? k : m === 'month' ? k.slice(0, 7) : k.slice(0, 4);
  const list = all.filter(r => pre(r.date) === pre(ref)).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const t = totals(list), y = totals(all.filter(r => r.date.startsWith(ref.slice(0, 4)))), today = totals(all.filter(r => r.date === dstr(new Date())));
  const cats = CATEGORIES.expense.map(c => [c, list.filter(r => r.type === 'expense' && r.category === c).reduce((a, r) => a + r.amount, 0)]).filter(c => c[1]).sort((a, b) => b[1] - a[1]);
  const label = m === 'day' ? niceDate(ref) : m === 'month' ? monthName(ref) : ref.slice(0, 4);
  const title = m === 'day' ? 'Day' : m === 'month' ? parse(ref).toLocaleDateString('en-GB', { month: 'long' }) : ref.slice(0, 4);
  return `${await header('money', 'Money')}${segs('money', ['day', 'month', 'year'])}${stepper(label, m)}
    <div class="grid sums"><div class="chip">Income<b>${lyd(t.inc)}</b></div><div class="chip">Expenses<b>${lyd(t.exp)}</b></div></div>
    <div class="panel"><small>Net balance (LYD)</small><p class="big">${lyd(t.net)}</p></div>
    <div class="grid"><button class="primary" data-act="money" data-type="expense">+ Expense</button><button class="primary" data-act="money" data-type="income">+ Income</button></div>
    <section class="card"><h2>Where it goes</h2>${cats.map(([c, v]) => `<div class="row"><span>${c}</span><span><b>${lyd(v)} LYD</b> · ${Math.round(v / t.exp * 100)}%</span></div><div class="bar thin"><i style="width:${v / t.exp * 100}%"></i></div>`).join('') || '<p class="muted">No expenses yet.</p>'}</section>
    <section class="card"><h2>Entries</h2>${list.map(r => `<div class="entry"><div class="row"><span dir="auto"><b>${esc(r.title || r.category)}</b><br><span class="muted">${parse(r.date).toLocaleDateString('en-GB', { weekday: 'long' })} · ${niceDate(r.date)} · ${r.category}</span></span><b>${r.type === 'income' ? '+' : ''}${lyd(r.amount)} LYD</b></div>
      ${r.receipt ? `<button class="link" data-act="receipt" data-id="${r.id}">📎 receipt</button>` : ''}<button class="link" data-act="edit-money" data-id="${r.id}">Edit</button><button class="link" data-act="del-money" data-id="${r.id}">Delete</button></div>`).join('') || '<p class="muted">Nothing recorded here yet.</p>'}
      <p class="muted">Today: income ${lyd(today.inc)} · expenses ${lyd(today.exp)} · balance ${lyd(today.net)} LYD</p></section>
    <section class="panel wrap"><h2>${title} Wrapped</h2><div class="grid">${stat(lyd(t.net), 'LYD saved')}${stat(cats[0]?.[0] || '—', 'top category')}</div>
      ${line(ref.slice(0, 4) + ' income', lyd(y.inc) + ' LYD')}${line(ref.slice(0, 4) + ' expenses', lyd(y.exp) + ' LYD')}${line(ref.slice(0, 4) + ' savings', lyd(y.net) + ' LYD')}</section>`;
}
function moneyForm(r) {
  openSheet(r.id ? 'Edit entry' : r.type === 'income' ? 'New income' : 'New expense', `
    <label>What was it?<input name="title" dir="auto" value="${esc(r.title)}"></label>
    <label>Category<select name="category">${CATEGORIES[r.type].map(c => `<option ${c === r.category ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>Date<input name="date" type="date" value="${r.date}" required></label>${numField('amount', 'Amount (LYD)', r.amount ?? '')}
    <label>Receipt photo (optional)<input name="receipt" type="file" accept="image/*"></label>`,
    async f => {
      const amount = num(f.amount); if (!(amount > 0)) return 'Enter the amount';
      const receipt = f.receipt?.size ? await shrink(f.receipt) : r.receipt;
      await DB.put('money', { id: r.id || uid(), type: r.type, category: f.category, title: f.title.trim(), date: f.date, amount, at: r.at || Date.now(), ...(receipt ? { receipt } : {}) });
    });
}

/* ---------- Goals ---------- */
const WHEEL = ['#3a2929', '#6e1e34', '#a66f78', '#d8b1b6', '#8c6f72', '#f2e4e0', '#9c4a5c', '#c9a3a8'];
function wrapWords(s, max) {
  const out = [''];
  for (let w of s.trim().split(/\s+/)) {
    while (w.length > max) { if (out[out.length - 1]) out.push(''); out[out.length - 1] = w.slice(0, max); w = w.slice(max); if (w) out.push(''); }
    const last = out[out.length - 1];
    if (last && (last + ' ' + w).length > max) out.push(w); else out[out.length - 1] = last ? (w ? last + ' ' + w : last) : w;
  }
  return out;
}
// Whole goal, never cut: upright lines for up to 8 slices, along the spoke for 9-16, numbers beyond.
function wheelLabel(name, i, n, mid) {
  if (n > 16) return { lines: [String(i + 1)], size: n > 30 ? 8 : 11, r: 140, turn: 0 };
  const upright = n <= 8;
  const room = upright ? [110, 130, 110, 105, 90, 72, 60, 54][n - 1] : 2 * Math.PI / n * 100;
  let size = upright ? 12.5 : 10.5, lines;
  for (;;) {
    lines = wrapWords(name, upright ? Math.floor((n <= 6 ? 100 : 74) / (size * .52)) : Math.floor(108 / (size * .5)));
    if (lines.length * size * 1.25 <= room || size <= 6) break;
    size -= .5;
  }
  const deg = mid * 180 / Math.PI;
  return { lines, size, r: upright ? (n === 1 ? 100 : 108) : 106, turn: upright ? 0 : Math.cos(mid) < 0 ? deg + 180 : deg };
}
function wheelSVG(list) {
  if (!list.length) return '<p class="muted">Your wheel is empty. Add your goals below.</p>';
  const n = list.length, step = 2 * Math.PI / n, pt = (a, r) => `${170 + r * Math.cos(a)} ${170 + r * Math.sin(a)}`;
  let colors = list.map((_, i) => i % WHEEL.length);
  if (n > 1 && colors[n - 1] === colors[0]) colors[n - 1] = 3; // first and last slices touch
  return `<svg class="wheel" viewBox="0 0 340 340">${list.map((g, i) => {
    const a = -Math.PI / 2 + i * step, mid = n === 1 ? -Math.PI / 2 : a + step / 2;
    const fill = [3, 5, 7].includes(colors[i]) ? '#3a2929' : '#fff';
    const shape = n === 1 ? `<circle cx="170" cy="170" r="164" fill="${WHEEL[0]}"/>` : `<path d="M170 170L${pt(a, 164)}A164 164 0 0 1 ${pt(a + step, 164)}Z" fill="${WHEEL[colors[i]]}" stroke="#fff" stroke-width="${n > 30 ? 1 : 3}"/>`;
    const l = wheelLabel(g.name, i, n, mid), [x, y] = pt(mid, l.r).split(' '), dir = /[\u0590-\u08ff]/.test(g.name) ? 'rtl' : 'ltr';
    return `${shape}<g transform="translate(${x} ${y}) rotate(${l.turn})">${l.lines.map((s, k) => `<text x="0" y="${(k - (l.lines.length - 1) / 2) * l.size * 1.25 + l.size * .35}" direction="${dir}" style="fill:${fill};font-size:${l.size}px">${esc(s)}</text>`).join('')}</g>`;
  }).join('')}<circle cx="170" cy="170" r="40" fill="#fff" stroke="#3a2929"/><text x="170" y="175" style="fill:#3a2929">My goals</text></svg>`;
}
// One wheel for all time. Older weekly wheels are read once and left untouched.
async function getWheel() {
  const saved = await setting('wheel'); if (saved) return saved;
  const seen = new Set(), list = [];
  (await DB.all('settings')).filter(s => s.key.startsWith('wheel-')).sort((a, b) => a.key.localeCompare(b.key))
    .forEach(s => s.value.forEach(name => { if (!seen.has(name)) { seen.add(name); list.push({ id: uid() + list.length, name }); } }));
  await saveSetting('wheel', list);
  return list;
}
async function wheelCard(goals) {
  const all = await getWheel(), same = s => s.trim().toLowerCase();
  const finished = new Set(goals.filter(g => g.end && g.end <= dstr(new Date())).map(g => same(g.name)));
  const open = all.filter(g => !g.done && !finished.has(same(g.name))), done = all.filter(g => g.done);
  return `<section class="card"><h2>My Wheel</h2>${wheelSVG(open)}
    <div class="addrow"><input id="wheel-new" dir="auto" autocomplete="off" placeholder="New goal"><button class="primary" data-act="wheel-add">+ Add</button></div>
    ${open.length ? `<details class="logp" data-fold="wheellist" ${unfolded.has('wheellist') ? 'open' : ''}><summary>Goals list (${open.length})</summary>` : ''}
    ${open.map((g, i) => `<div class="entry row"><span dir="auto">${i + 1}. ${esc(g.name)}</span><span class="nowrap"><button class="link" data-act="wheel-done" data-id="${g.id}">✓ Done</button><button class="link" data-act="wheel-edit" data-id="${g.id}" aria-label="Edit">✎</button><button class="link" data-act="wheel-del" data-id="${g.id}" aria-label="Delete">✕</button></span></div>`).join('')}${open.length ? '</details>' : ''}
    ${done.length ? `<details class="logp" data-fold="wheeldone" ${unfolded.has('wheeldone') ? 'open' : ''}><summary>Completed (${done.length})</summary>${done.map(g => `<div class="entry row"><span dir="auto">${esc(g.name)}<br><span class="muted">${niceDate(g.done)}</span></span><span class="nowrap"><button class="link" data-act="wheel-undo" data-id="${g.id}">Put back</button><button class="link" data-act="wheel-del" data-id="${g.id}">✕</button></span></div>`).join('')}</details>` : ''}</section>`;
}
const changeWheel = async fn => { await saveSetting('wheel', fn(await getWheel())); render(); };
const goalRow = g => `<div class="entry"><div class="row"><span dir="auto"><b>${esc(g.name)}</b><br><span class="muted">${esc(g.description)}</span><br><span class="muted">${short(g.start)}${g.end ? ' → ' + short(g.end) : ''}${g.hours ? ' · ' + g.hours + ' hours' : ''}</span></span><span class="tag">${g.end && g.end <= dstr(new Date()) ? 'Completed' : 'In progress'}</span></div>
  ${g.notes ? `<p class="words" dir="auto">${esc(g.notes)}</p>` : ''}${g.outcome ? `<p class="words" dir="auto"><span class="muted">Outcome:</span> ${esc(g.outcome)}</p>` : ''}
  ${(g.files || []).map((f, i) => `<div class="row"><button class="link" data-act="file" data-id="${g.id}" data-i="${i}">📎 ${esc(f.name)}</button><button class="link" data-act="del-file" data-id="${g.id}" data-i="${i}">Remove</button></div>`).join('')}
  <button class="link" data-act="goal" data-id="${g.id}">Edit</button><button class="link" data-act="del-goal" data-id="${g.id}">Delete</button></div>`;
async function goalsHTML() {
  const m = mode.goals, ws = weekStart(ref), we = addDays(ws, 6), mm = ref.slice(0, 7);
  const goals = (await DB.all('goals')).sort((a, b) => b.start.localeCompare(a.start));
  let body;
  if (m === 'week') {
    const mine = goals.filter(g => g.start <= we && (!g.end || g.end >= ws));
    body = `${await wheelCard(goals)}${stepper(`${short(ws)} – ${short(we)} ${we.slice(0, 4)}`, 'week')}
      <section class="card"><h2>This week</h2>${mine.map(goalRow).join('') || '<p class="muted">No goals this week.</p>'}<button class="primary wide" data-act="goal">+ New goal</button></section>`;
  } else if (m === 'records') {
    body = `<section class="card"><h2>Goal records</h2>${goals.map(goalRow).join('') || '<p class="muted">No goals yet.</p>'}<button class="primary wide" data-act="goal">+ New goal</button></section>`;
  } else {
    const on = goals.filter(g => g.start.slice(0, 7) <= mm && (!g.end || g.end.slice(0, 7) >= mm));
    const done = on.filter(g => g.end && g.end.startsWith(mm) && g.end <= dstr(new Date()));
    body = `${stepper(monthName(ref), 'month')}<section class="panel wrap"><h2>${parse(ref).toLocaleDateString('en-GB', { month: 'long' })} Report</h2>
      <div class="grid">${stat(done.length, 'goals completed')}${stat(lyd(on.reduce((a, g) => a + (g.hours || 0), 0)), 'total hours on these goals')}</div>
      ${line('Goals started', goals.filter(g => g.start.startsWith(mm)).length)}${line('Still open', on.length - done.length)}${line('Attachments', on.reduce((a, g) => a + (g.files?.length || 0), 0))}</section>`;
  }
  return `${await header('goals', 'Goals')}${segs('goals', ['week', 'records', 'month'])}${body}`;
}
async function goalForm(id) {
  const g = id ? await DB.get('goals', id) : { start: ref, files: [] };
  openSheet(id ? 'Edit goal' : 'New goal', `
    <label>Goal name<input name="name" dir="auto" value="${esc(g.name)}" required></label>
    <label>Description<textarea name="description" dir="auto" rows="2">${esc(g.description)}</textarea></label>
    <label>Start date<input name="start" type="date" value="${g.start}" required></label>
    <label>Completion date<input name="end" type="date" value="${g.end || ''}"></label>
    ${numField('hours', 'Total hours invested', g.hours ?? '', '')}
    <label>Notes<textarea name="notes" dir="auto" rows="2">${esc(g.notes)}</textarea></label>
    <label>Final outcome<textarea name="outcome" dir="auto" rows="2">${esc(g.outcome)}</textarea></label>
    <label>Attach files or photos<input name="files" type="file" multiple></label>`,
    async (f, form) => {
      if (!f.name.trim()) return 'Enter a goal name';
      if (f.end && f.end < f.start) return 'Completion date is before start date';
      const hours = f.hours.trim() ? num(f.hours) : 0; if (Number.isNaN(hours)) return 'Hours must be a number';
      const added = [...form.elements.files.files].map(x => ({ name: x.name, blob: x }));
      await DB.put('goals', { id: g.id || uid(), name: f.name.trim(), description: f.description.trim(), start: f.start, end: f.end, hours, notes: f.notes, outcome: f.outcome, files: [...(g.files || []), ...added] });
    });
}

/* ---------- Calendar ---------- */
const PHASE_CLASS = { Menstrual: 'pm', Follicular: 'pf', Ovulation: 'po', Luteal: 'pl' };
// Phase of any date from the recorded periods, plus one predicted cycle ahead.
function phaseOf(d, cycles, info, len, typical) {
  let i = -1; cycles.forEach((c, k) => { if (c.start <= d) i = k; }); if (i < 0) return null;
  const c = cycles[i], after = cycles[i + 1];
  let length = after ? diffDays(after.start, c.start) : info.length; if (length > 45) length = typical;
  let n = diffDays(d, c.start) + 1, predicted = false;
  if (!after && n > length) { n -= length; predicted = true; }
  if (n > length) return null;
  const bleed = !predicted && c.end ? diffDays(c.end, c.start) + 1 : len, ov = length - 14;
  return { n, predicted, name: n <= bleed ? 'Menstrual' : n < ov - 1 ? 'Follicular' : n <= ov + 1 ? 'Ovulation' : 'Luteal' };
}
async function calendarHTML() {
  const m = mode.calendar, today = dstr(new Date());
  const [events, cycles, len, typical] = await Promise.all([DB.all('events'), DB.all('cycles'), setting('periodLength'), setting('cycleLength')]);
  cycles.sort((a, b) => a.start.localeCompare(b.start));
  const last = cycles[cycles.length - 1], info = last ? await cycleInfo(last.start) : null, next = info?.next;
  const phase = d => info && phaseOf(d, cycles, info, len, typical);
  const logged = new Set();
  for (const s of ['activities', 'water', 'sleep', 'meals', 'journal', 'days', 'routine']) (await DB.all(s)).forEach(r => logged.add(r.date));
  const grid = month => {
    const dates = monthDays(month), lead = (parse(dates[0]).getDay() + 1) % 7;
    return `<div class="cal">${['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(d => `<small>${d}</small>`).join('')}${'<span></span>'.repeat(lead)}${dates.map(d => {
      const ev = events.filter(e => e.date === d), p = phase(d);
      return `<button class="${p ? PHASE_CLASS[p.name] : ''} ${p?.predicted ? 'guess' : ''} ${d === ref ? 'sel' : ''} ${d === today ? 'today' : ''}" data-act="pick-day" data-d="${d}">${+d.slice(8)}<i>${ev.some(e => e.kind === 'event') ? '<em class="e"></em>' : ''}${ev.some(e => e.kind === 'note') ? '<em class="n"></em>' : ''}${logged.has(d) ? '<em class="l"></em>' : ''}</i></button>`;
    }).join('')}</div>`;
  };
  const s = await daySummary(ref), mine = events.filter(e => e.date === ref).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  const talks = (await DB.byDate('journal', ref)).length, p = phase(ref);
  const summary = [s.steps ? s.steps.toLocaleString('en') + ' steps' : '', s.acts.length ? s.acts.length + ' exercise' : '', s.ml ? (s.ml / 1000).toFixed(2) + ' L water' : '', s.sleep ? 'sleep ' + hm(s.sleep.minutes) : '', talks ? talks + ' self talk' : ''].filter(Boolean).join(' · ');
  const details = `<div class="daybox"><h3>${parse(ref).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
    ${p ? `<p class="phasetag ${PHASE_CLASS[p.name]}"><b>${p.predicted && p.name === 'Menstrual' ? 'Estimated period' : p.name + ' phase'}</b> · cycle day ${p.n} (estimate)</p><p class="muted small">${PHASES[p.name][1]}</p>` : ''}
    ${mine.map(e => `<div class="entry"><span class="muted">${e.kind === 'event' ? 'Event' : 'Note'}${e.time ? ' · ' + e.time : ''}</span><p class="words" dir="auto">${esc(e.title)}</p><button class="link" data-act="edit-event" data-id="${e.id}">Edit</button><button class="link" data-act="del-event" data-id="${e.id}">Delete</button></div>`).join('')}
    ${summary ? `<div class="entry"><span class="muted">That day</span><p>${summary}</p></div>` : ''}
    ${!mine.length && !summary ? '<p class="muted">Nothing on this day yet.</p>' : ''}
    <div class="grid"><button data-act="event" data-kind="event">+ Add event</button><button data-act="event" data-kind="note">+ Add note</button></div></div>`;
  const legend = `<div class="phases">${Object.keys(PHASES).map(n => `<div><span class="${PHASE_CLASS[n]}"></span><b>${n}</b><br><small class="muted">${{ Menstrual: 'Period days', Follicular: 'After the period, energy often rises', Ovulation: 'Middle of the cycle', Luteal: 'Before the next period' }[n]}</small></div>`).join('')}</div><p class="muted small">Dashed border = predicted. All phases are estimates, not for contraception or medical decisions.</p>`;
  let body;
  if (m === 'year') body = `${stepper(ref.slice(0, 4), 'year')}${Array.from({ length: 12 }, (_, i) => `${ref.slice(0, 4)}-${String(i + 1).padStart(2, '0')}-01`).map(x => `<section class="card"><button class="link" data-act="open-month" data-d="${x}"><b>${monthName(x)}</b></button>${grid(x)}</section>`).join('')}<section class="card">${legend}</section>`;
  else if (m === 'day') body = `${stepper(niceDate(ref), 'day')}<section class="card">${details}</section>`;
  else {
    const coming = events.filter(e => e.date >= today).map(e => [e.date, short(e.date), e.title]);
    if (next && next >= today) coming.push([next, `${short(next)} – ${short(addDays(next, len - 1))}`, 'Period (estimate)']);
    coming.sort((a, b) => a[0].localeCompare(b[0]));
    const log = [...cycles].reverse().map(c => `<div class="entry row"><span>${niceDate(c.start)}${c.end ? ' → ' + niceDate(c.end) : ''}</span><span><button class="link" data-act="edit-period" data-id="${c.id}">Edit</button><button class="link" data-act="del-period" data-id="${c.id}">Delete</button></span></div>`).join('');
    body = `${stepper(monthName(ref), 'month')}<section class="card">${grid(ref)}${details}</section>
      <section class="card"><h3 class="first">Phases</h3>${legend}</section>
      <section class="card"><h2>My cycle</h2>
        <div class="cyc"><span class="muted">Last period</span><p class="big">${last ? niceDate(last.start) : '—'}</p>${last ? `<button class="link" data-act="edit-period" data-id="${last.id}">✎ Edit</button>` : ''}</div>
        <div class="cyc"><span class="muted">Next period (estimate)</span><p class="big">${next ? niceDate(next) : '—'}</p>${last ? '<button class="link" data-act="next-period">✎ Edit</button>' : ''}</div>
        <details class="logp" data-fold="periods" ${unfolded.has('periods') ? 'open' : ''}><summary>Log period</summary><button class="primary wide" data-act="new-period">+ Add period</button>${log}</details></section>
      <section class="panel wrap"><h2>Coming up</h2>${coming.slice(0, 5).map(c => line(c[1], esc(c[2]))).join('') || '<p>Nothing planned yet.</p>'}</section>`;
  }
  return `${await header('calendar', 'Calendar')}${segs('calendar', ['month', 'day', 'year'])}${body}`;
}
function eventForm(e) {
  openSheet(e.id ? 'Edit' : e.kind === 'event' ? 'New event' : 'New note', `
    <label>${e.kind === 'event' ? 'Event' : 'Note'}<textarea name="title" dir="auto" rows="2" required>${esc(e.title)}</textarea></label>
    <label>Date<input name="date" type="date" value="${e.date}" required></label>
    ${e.kind === 'event' ? `<label>Time (optional)<input name="time" type="time" value="${e.time || ''}"></label>` : ''}`,
    async f => { if (!f.title.trim()) return 'Write something first'; await DB.put('events', { id: e.id || uid(), kind: e.kind, title: f.title.trim(), date: f.date, time: f.time || '' }); ref = f.date; });
}

/* ---------- Actions ---------- */
const stopRecording = () => new Promise(r => { if (!recorder) return r(); recorder.addEventListener('stop', () => setTimeout(r, 0)); recorder.stop(); });
const LIB = { movies: 'Movies', series: 'Series', books: 'Books', manga: 'Manga' };
const mediaRow = m => `<div class="media ${m.done ? 'isdone' : ''}"><button class="dot ${m.done ? 'on' : ''}" data-act="media-check" data-id="${esc(m.id)}" aria-label="${m.done ? 'Not finished' : 'Finished'}" aria-pressed="${!!m.done}">${m.done ? '✓' : ''}</button><button class="mname" dir="auto" data-act="media-edit" data-id="${esc(m.id)}">${esc(m.name)}</button><span dir="auto">${esc(m.rating)}</span><span dir="auto">${esc(m.platform)}</span></div>`;
async function libraryHTML() {
  const cat = mode.library, all = (await DB.all('media')).filter(m => m.cat === cat).sort((a, b) => a.order - b.order);
  const open = all.filter(m => !m.done), done = all.filter(m => m.done).sort((a, b) => b.done.localeCompare(a.done) || a.order - b.order);
  const head = '<div class="media mhead"><span></span><span>Name</span><span>Rating</span><span>Platform</span></div>', key = 'lib-' + cat;
  return `${await header('library', 'Library')}${segs('library', Object.keys(LIB))}
    <section class="card"><h2>${LIB[cat]}</h2><p class="muted">${open.length} to go · ${done.length} completed</p>
    <button class="primary wide" data-act="media-new">+ Add</button>
    ${open.length ? head + open.map(mediaRow).join('') : '<p class="muted">Nothing on this list yet.</p>'}</section>
    ${done.length ? `<details class="card" data-fold="${key}" ${unfolded.has(key) ? 'open' : ''}><summary><h2>Completed (${done.length})</h2></summary>${head}${done.map(mediaRow).join('')}</details>` : ''}`;
}
function mediaForm(m) {
  const item = m || { cat: mode.library, name: '', rating: '', platform: '' };
  openSheet(m ? 'Edit' : 'Add to Library', `<label>Name<input name="name" dir="auto" autocomplete="off" value="${esc(item.name)}" required></label>
    <label>Rating<input name="rating" dir="auto" autocomplete="off" value="${esc(item.rating)}"></label>
    <label>Platform<input name="platform" dir="auto" autocomplete="off" list="platforms" value="${esc(item.platform)}"></label>
    <datalist id="platforms">${['Netflix', 'YouTube', 'Prime Video', 'Disney+', 'Shahid', 'Viki', 'Kindle', 'Webtoon'].map(p => `<option value="${p}">`).join('')}</datalist>
    <label>List<select name="cat">${Object.entries(LIB).map(([k, n]) => `<option value="${k}" ${k === item.cat ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${m ? `<button class="wide" type="button" data-act="media-del" data-id="${esc(m.id)}">Delete</button>` : ''}`,
    async f => { const name = f.name.trim(); if (!name) return 'Enter a name';
      await DB.put('media', { id: m?.id || uid(), done: m?.done || '', order: m?.order ?? Date.now(), cat: f.cat, name, rating: f.rating.trim(), platform: f.platform.trim() }); mode.library = f.cat; });
}
Object.assign(actions, {
  'media-new': () => mediaForm(),
  'media-edit': async el => mediaForm(await DB.get('media', el.dataset.id)),
  'media-check': async el => { const m = await DB.get('media', el.dataset.id); await DB.put('media', { ...m, done: m.done ? '' : dstr(new Date()) }); render(); },
  'media-del': async el => { if (!confirm('Delete this from your Library?')) return; await DB.del('media', el.dataset.id); sheet.close(); render(); },
  go: async el => { await stopRecording(); tab = 'home'; page = el.dataset.page || ''; ref = day; await render(); scrollTo(0, 0); },
  mode: el => { mode[el.dataset.key] = el.dataset.m; render(); },
  step: el => { const n = +el.dataset.n, u = el.dataset.u; ref = u === 'day' ? addDays(ref, n) : u === 'week' ? addDays(ref, 7 * n) : u === 'month' ? addMonths(ref, n) : addMonths(ref, 12 * n); render(); },
  'reset-folder': async el => { await DB.del('settings', 'folderImg-' + el.dataset.id); toast('Default picture'); },
  voice: async () => {
    if (recorder) { await stopRecording(); return; }
    if (!window.MediaRecorder || !navigator.mediaDevices) return toast('Recording is not supported here');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), parts = [];
      recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => parts.push(e.data);
      recorder.onstop = () => { draft.audio = new Blob(parts, { type: recorder.mimeType }); recorder = null; stream.getTracks().forEach(t => t.stop()); touchDraft(); render(); };
      recorder.start(); render();
    } catch { toast('Microphone permission was not given'); }
  },
  'draft-remove': el => { if (!confirm('Remove it?')) return; if (el.dataset.i === 'audio') draft.audio = null; else draft.images.splice(+el.dataset.i, 1); touchDraft(); render(); },
  done: async () => {
    await stopRecording();
    if (!draft.text.trim() && !draft.images.length && !draft.audio) return toast('Write or add something first');
    const d = draft; draft = emptyDraft();
    await DB.put('journal', { id: uid(), date: tab === 'today' ? day : dstr(new Date()), at: Date.now(), text: d.text, tags: tagList(d.tags), images: d.images, ...(d.audio ? { audio: d.audio } : {}) });
    draftDirty = true; await flushNote(); toast('Saved in Self talk'); render();
  },
  'edit-entry': async el => { const e = await DB.get('journal', el.dataset.id);
    openSheet('Edit entry', `<label>Text<textarea name="text" dir="auto" rows="6">${esc(e.text)}</textarea></label><label>Tags<input name="tags" dir="auto" value="${esc((e.tags || []).join(', '))}"></label>`,
      async f => { await DB.put('journal', { ...e, text: f.text, tags: tagList(f.tags) }); }); },
  'del-entry': el => remove('journal', el.dataset.id, 'Delete this entry?'),
  money: el => moneyForm({ type: el.dataset.type, date: mode.money === 'day' ? ref : day }),
  'edit-money': async el => moneyForm(await DB.get('money', el.dataset.id)),
  'del-money': el => remove('money', el.dataset.id, 'Delete this entry?'),
  receipt: async el => { const r = await DB.get('money', el.dataset.id); sheet.innerHTML = `<h2>Receipt</h2><img class="photo" src="${blobURL(r.receipt)}" alt="Receipt"><button class="wide" data-act="close">Close</button>`; sheet.showModal(); },
  'wheel-add': async () => { const name = $('#wheel-new').value.trim(); if (!name) return toast('Write the goal first'); await changeWheel(l => [...l, { id: uid(), name }]); },
  'wheel-done': el => changeWheel(l => l.map(g => g.id === el.dataset.id ? { ...g, done: dstr(new Date()) } : g)),
  'wheel-undo': el => changeWheel(l => l.map(g => g.id === el.dataset.id ? { id: g.id, name: g.name } : g)),
  'wheel-del': el => { if (confirm('Delete this goal from the wheel?')) return changeWheel(l => l.filter(g => g.id !== el.dataset.id)); },
  'wheel-edit': async el => { const item = (await getWheel()).find(g => g.id === el.dataset.id);
    openSheet('Edit goal', `<label>Name<input name="name" dir="auto" value="${esc(item.name)}" required></label>`,
      async f => { const name = f.name.trim(); if (!name) return 'Enter a name'; await saveSetting('wheel', (await getWheel()).map(g => g.id === item.id ? { ...g, name } : g)); }); },
  goal: el => goalForm(el.dataset.id),
  'del-goal': el => remove('goals', el.dataset.id, 'Delete this goal and its attachments?'),
  file: async el => {
    const f = (await DB.get('goals', el.dataset.id)).files[+el.dataset.i], file = new File([f.blob], f.name, { type: f.blob.type });
    if (/iPhone|iPad/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch {} return; }
    const a = document.createElement('a'); a.href = blobURL(file); a.download = f.name; a.click();
  },
  'del-file': async el => { if (!confirm('Remove this attachment?')) return; const g = await DB.get('goals', el.dataset.id); g.files.splice(+el.dataset.i, 1); await DB.put('goals', g); render(); },
  'pick-day': el => { ref = el.dataset.d; if (mode.calendar === 'year') mode.calendar = 'day'; render(); },
  'open-month': el => { ref = el.dataset.d; mode.calendar = 'month'; render(); scrollTo(0, 0); },
  event: el => eventForm({ kind: el.dataset.kind, date: ref }),
  'edit-event': async el => eventForm(await DB.get('events', el.dataset.id)),
  'del-event': el => remove('events', el.dataset.id, 'Delete this?'),
  'new-period': () => periodForm({ start: ref, end: '' }),
  'next-period': async () => { const cur = await setting('nextPeriod') || '';
    openSheet('Next period expected', `<label>Date<input name="next" type="date" value="${cur}" required></label>`, async f => {
      const last = (await DB.all('cycles')).map(c => c.start).sort().pop();
      if (!last) return 'Add your last period first';
      const g = diffDays(f.next, last); if (g < 18 || g > 45) return 'Should be 18 to 45 days after your last period';
      await saveSetting('nextPeriod', f.next); }); }
});
document.addEventListener('input', e => { if (e.target.id === 'st-text') draft.text = e.target.value; else if (e.target.id === 'st-tags') draft.tags = e.target.value; else return; touchDraft(); });
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.matches('[data-draft]')) { for (const f of el.files) draft.images.push(await shrink(f)); touchDraft(); render(); }
  else if (el.dataset.folderimg && el.files[0]) { await saveSetting('folderImg-' + el.dataset.folderimg, el.files[0]); toast('Saved'); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'wheel-new') { e.preventDefault(); actions['wheel-add'](); } });
applyTheme().then(loadFonts).then(loadDraft).finally(render);
