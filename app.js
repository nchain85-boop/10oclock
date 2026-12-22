{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('ten.' + k)) ?? d; } catch { return d; } };
const keep = (k, v) => { try { localStorage.setItem('ten.' + k, JSON.stringify(v)); } catch {} };

/* ---------- time, always the salon's ---------- */
const ZONE = 'Europe/London', DAY = 864e5;
function salonNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
}
const utc = d => Date.parse(d + 'T00:00:00Z');
const plus = (d, n) => new Date(utc(d) + n * DAY).toISOString().slice(0, 10);
const weekday = d => new Date(utc(d)).getUTCDay();
const clock = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const minutesUntil = (d, m) => { const n = salonNow(); return (utc(d) - utc(n.date)) / 6e4 + m - n.min; };
/* The real instant of a salon time, allowing for British Summer Time */
function instant(d, m) { const guess = utc(d) + m * 6e4; const shown = new Intl.DateTimeFormat('en-GB', { timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(guess).split(':'); let off = +shown[0] * 60 + +shown[1] - m; if (off < 0) off += 1440; return new Date(guess - off * 6e4); }

/* ---------- state ---------- */
let lang = load('lang', /^zh/i.test(navigator.language || 'zh') ? 'zh' : 'en');
let mine = load('mine', []), blocks = load('blocks', {});
let pick = { look: 'solid', extras: [], person: 'any', date: null, time: null };
let form = { name: '', phone: '', note: '' }, moving = null, ticket = load('ticket', null), asking = false, warn = '', ownerDay = null, justMoved = false, toastTimer;

const t = (k, v = {}) => TEXT[k][lang].replace(/\{(\w)\}/g, (_, x) => v[x]);
const L = o => o[lang];
const shut = d => weekday(d) === CLOSED_DAY || HOLIDAYS.includes(d.slice(5));
const days = () => Array.from({ length: DAYS_AHEAD }, (_, i) => plus(salonNow().date, i));
const dur = p => LOOKS[p.look].mins + p.extras.reduce((a, e) => a + EXTRAS[e].mins, 0);
const cost = p => LOOKS[p.look].price + p.extras.reduce((a, e) => a + EXTRAS[e].price, 0);
const dayName = (d, long) => { const n = salonNow().date; const base = new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-GB', long ? { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' } : { weekday: 'short', timeZone: 'UTC' }).format(utc(d)); return long ? base : d === n ? t('today') : d === plus(n, 1) ? t('tomorrow') : base; };

/* ---------- the diary: sample customers are the same for a given day every time ---------- */
const memo = {};
function samples(d, who) {
  const key = d + who; if (memo[key]) return memo[key];
  let s = 7; for (const c of key) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; }, out = [], names = Object.keys(LOOKS), busy = [0, 6].includes(weekday(d)) ? .72 : .5;
  for (let m = OPEN; m < SHUT;) { if (rnd() < busy) { const look = names[Math.floor(rnd() * names.length)], len = LOOKS[look].mins; const end = m + Math.ceil(len / STEP) * STEP; if (end <= SHUT) out.push({ start: m, end: m + len, look, guest: GUESTS[Math.floor(rnd() * GUESTS.length)] }); m = end; } else m += rnd() < .5 ? 30 : 60; }
  return memo[key] = out;
}
const works = (d, who) => !shut(d) && !PEOPLE[who].off.includes(weekday(d));
const blockKey = (d, who, m) => d + who + m;
const taken = (d, who, skip) => [...samples(d, who), ...mine.filter(b => b.date === d && b.person === who && b.id !== skip).map(b => ({ start: b.time, end: b.time + b.mins, mine: b })), ...Array.from({ length: (SHUT - OPEN) / STEP }, (_, i) => OPEN + i * STEP).filter(m => blocks[blockKey(d, who, m)]).map(m => ({ start: m, end: m + STEP, blocked: true }))];
const freeWith = (d, who, m, len, skip) => works(d, who) && m + len <= SHUT && !taken(d, who, skip).some(b => m < b.end && m + len > b.start);
const crew = p => p.person === 'any' ? Object.keys(PEOPLE) : [p.person];
const whoCan = (p, d, m) => crew(p).filter(w => freeWith(d, w, m, dur(p), moving?.id));
/* A time is offered only if someone is free for the whole appointment */
function slots(p, d) { if (shut(d)) return []; const out = []; for (let m = OPEN; m < SHUT; m += STEP) { if (minutesUntil(d, m) < NOTICE) continue; out.push({ m, ok: whoCan(p, d, m).length > 0, fits: m + dur(p) <= SHUT }); } return out.filter(s => s.fits); }
const freeCount = (p, d) => slots(p, d).filter(s => s.ok).length;
function soonest(p, n = 3) { const out = []; for (const d of days()) { for (const s of slots(p, d)) { if (s.ok && (!out.length || out.at(-1).d !== d || s.m >= out.at(-1).m + 60)) out.push({ d, m: s.m }); if (out.length === n) return out; } } return out; }

/* ---------- pages ---------- */
const img = (n, w, h, alt = '') => `<img src="assets/${n}.webp" width="${w}" height="${h}" alt="${alt}">`;
const say = p => [L(LOOKS[p.look]), ...p.extras.map(e => L(EXTRAS[e]))].join(lang === 'zh' ? '、' : ', ');
const nail = (d, m, on, off, label) => `<button type="button" class="nail" data-d="${d}" data-m="${m}" aria-pressed="${on}"${off ? ' disabled' : ''} aria-label="${label}">${clock(m)}</button>`;

function home() {
  const next = soonest(pick);
  return `<section class="hero wrap"><h1>${t('hero')}</h1><img class="ring" src="assets/hero.webp" width="1200" height="1200" alt="" fetchpriority="high"><div class="soon"><p>${t('soonest')}</p><ul>${next.map(x => `<li>${nail(x.d, x.m, pick.date === x.d && pick.time === x.m, false, `${dayName(x.d, true)} ${clock(x.m)}`)}<span>${dayName(x.d)}</span></li>`).join('')}</ul><p style="font-weight:400;margin-top:12px">${t('heroP')}</p></div></section>
<form class="wrap" id="book" novalidate>
${moving ? `<p class="msg">${t('moving', { t: dayName(moving.date, true) + ' ' + clock(moving.time) })} <button type="button" class="plain" data-stop>${t('stop')}</button></p>` : ''}
<fieldset class="step"><legend><h2>${t('look')}</h2></legend><div class="looks">${Object.entries(LOOKS).map(([k, o]) => `<label class="look"><input type="radio" name="look" value="${k}"${pick.look === k ? ' checked' : ''}>${img(k, 1000, 620)}<h3>${L(o)}</h3><span class="p"><b>£${o.price}</b><span>${t('mins', { n: o.mins })}</span></span><small>${L(o.say)}</small></label>`).join('')}</div></fieldset>
<div class="pair"><fieldset class="step"><legend><h2>${t('extras')}</h2></legend><div class="opts">${Object.entries(EXTRAS).map(([k, o]) => `<label class="opt"><input type="checkbox" name="extra" value="${k}"${pick.extras.includes(k) ? ' checked' : ''}><b>${L(o)}</b><span>£${o.price}, ${t('mins', { n: o.mins })}</span></label>`).join('')}</div></fieldset>
<fieldset class="step"><legend><h2>${t('person')}</h2></legend><div class="opts">${[['any', { zh: t('anyone'), en: t('anyone'), say: { zh: t('anyoneP'), en: t('anyoneP') } }], ...Object.entries(PEOPLE)].map(([k, o]) => `<label class="opt"><input type="radio" name="person" value="${k}"${pick.person === k ? ' checked' : ''}><b>${L(o)}</b><small>${L(o.say)}</small></label>`).join('')}</div></fieldset></div>
<section class="step" id="when"><h2 tabindex="-1">${t('when')}</h2><p>${t('uk')}</p><div class="days" role="group" aria-label="${t('when')}">${days().map(d => { const n = freeCount(pick, d), off = shut(d); return `<button type="button" class="day" data-day="${d}" aria-pressed="${pick.date === d}"${off || !n ? ' disabled' : ''} aria-label="${dayName(d, true)}, ${off ? t('closed') : n ? t(n === 1 ? 'free1' : 'free', { n }) : t('full')}"><span>${dayName(d)}</span><b>${+d.slice(8)}</b><span>${off ? t('closed') : n ? t(n === 1 ? 'free1' : 'free', { n }) : t('full')}</span></button>`; }).join('')}</div>${warn ? `<p class="msg warn" role="alert">${esc(warn)}</p>` : ''}<div class="times">${times()}</div></section>
${moving ? '' : `<section class="step"><h2>${t('you')}</h2><div class="form"><div class="field"><label for="f-name">${t('name')}</label><input id="f-name" name="name" autocomplete="name" value="${esc(form.name)}" aria-describedby="e-name"><p class="err" id="e-name"></p></div><div class="field"><label for="f-phone">${t('phone')}<small>${t('phoneP')}</small></label><input id="f-phone" name="phone" type="tel" autocomplete="tel" value="${esc(form.phone)}" aria-describedby="e-phone"><p class="err" id="e-phone"></p></div><div class="field wide"><label for="f-note">${t('note')}<small>${t('noteP')}</small></label><textarea id="f-note" name="note" rows="2">${esc(form.note)}</textarea></div></div></section>`}</form>`;
}
function times() {
  if (!pick.date) return '';
  const s = slots(pick, pick.date);
  if (!s.some(x => x.ok)) return `<p class="msg">${pick.person !== 'any' && !works(pick.date, pick.person) ? t('dayOff', { p: L(PEOPLE[pick.person]) }) : t('noTimes')}</p>`;
  return [['morning', 0, 720], ['afternoon', 720, 1020], ['evening', 1020, 1440]].map(([k, a, b]) => { const g = s.filter(x => x.m >= a && x.m < b); return g.length ? `<h3>${t(k)}</h3><ul>${g.map(x => `<li>${nail(pick.date, x.m, pick.time === x.m, !x.ok, clock(x.m) + (x.ok ? '' : ', ' + t('taken')))}</li>`).join('')}</ul>` : ''; }).join('');
}
function bar() {
  if (route() !== 'home') return '';
  const ready = pick.time !== null;
  return `<div class="in"><p><b>${ready ? dayName(pick.date) + ' ' + +pick.date.slice(8) + (lang === 'zh' ? '日 ' : ', ') + clock(pick.time) : L(LOOKS[pick.look])}</b>£${cost(pick)}, ${t('mins', { n: dur(pick) })}</p><button type="button" class="btn ${ready ? 'red' : 'line'}" id="go" style="${ready ? '' : 'color:#fff;box-shadow:inset 0 0 0 2px #fff'}">${ready ? t(moving ? 'move' : 'book') : t('pick')}</button></div>`;
}
function booked() {
  const b = ticket; if (!b) { location.hash = 'home'; return ''; }
  const late = minutesUntil(b.date, b.time) < 1440;
  return `<section class="ticket wrap"><h1>${t(justMoved ? 'moved' : 'done')}</h1><div class="card"><div class="head"><span class="num">${clock(b.time)}</span><p>${dayName(b.date, true)}</p></div>${img(b.look, 1000, 620)}<dl><div><dt>${lang === 'zh' ? '款式' : 'Look'}</dt><dd>${esc(say(b))}</dd></div><div><dt>${lang === 'zh' ? '美甲师' : 'With'}</dt><dd>${L(PEOPLE[b.person])}</dd></div><div><dt>${lang === 'zh' ? '时长' : 'Length'}</dt><dd>${t('mins', { n: b.mins })}</dd></div><div><dt>${t('pay')}</dt><dd>£${b.cost}</dd></div>${b.note ? `<div><dt>${lang === 'zh' ? '备注' : 'Note'}</dt><dd>${esc(b.note)}</dd></div>` : ''}</dl><p style="padding:0 24px 20px">${t('demo')}</p></div>
<p>${t(late ? 'late' : 'doneP')}</p>${asking ? `<div class="ask" role="alertdialog" aria-label="${t('sure')}"><b>${t('sure')}</b><div class="acts" style="margin:0"><button type="button" class="btn red" data-yes>${t('yes')}</button><button type="button" class="btn line" data-no>${t('no')}</button></div></div>` : `<div class="acts"><a class="btn" id="cal" download="ten-oclock.ics" href="${ics(b)}">${t('cal')}</a>${late ? '' : `<button type="button" class="btn line" data-move>${t('change')}</button><button type="button" class="btn line" data-cancel>${t('cancel')}</button>`}</div>`}<p><a class="plain" style="display:inline-flex;align-items:center" href="#home">${t('again')}</a></p></section>`;
}
function ics(b) {
  const z = d => d.toISOString().replace(/[-:]|\.\d+/g, ''), s = instant(b.date, b.time);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Tidewright//Ten OClock concept//EN', 'BEGIN:VEVENT', `UID:${b.id}@ten-oclock.example`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(s)}`, `DTEND:${z(new Date(+s + b.mins * 6e4))}`, `SUMMARY:${lang === 'zh' ? '十点美甲：' : "Ten O'Clock: "}${say(b).replace(/,/g, '\\,')}`, `DESCRIPTION:${t('demo').replace(/,/g, '\\,')}`, 'END:VEVENT', 'END:VCALENDAR'];
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(lines.join('\r\n')).replace(/'/g, '%27');
}
const PX = 44 / STEP;
function owner() {
  if (!ownerDay) { ownerDay = mine.find(b => b.date >= salonNow().date)?.date || days().find(d => !shut(d)); }
  const d = ownerDay, all = Object.keys(PEOPLE).filter(w => works(d, w)).flatMap(w => taken(d, w).filter(x => !x.blocked)), h = all.reduce((a, x) => a + x.end - x.start, 0) / 60, money = all.reduce((a, x) => a + (x.mine ? x.mine.cost : LOOKS[x.look].price), 0);
  const range = days(), i = range.indexOf(d), hrs = Array.from({ length: (SHUT - OPEN) / 60 + 1 }, (_, k) => OPEN + k * 60);
  return `<section class="owner wrap"><h1 style="font-size:clamp(36px,5vw,60px)">${t('owner')}</h1><p>${t('ownerP')} ${t('sample')}</p><div class="bar2"><h2>${dayName(d, true)}</h2><button type="button" class="btn line" data-go="-1"${i <= 0 ? ' disabled' : ''}>${t('prev')}</button><button type="button" class="btn line" data-go="1"${i >= range.length - 1 ? ' disabled' : ''}>${t('next')}</button></div>
${shut(d) ? `<p class="msg">${t('closed')}</p>` : `<dl class="stats"><div><dt>${t('bookings')}</dt><dd>${all.length}</dd></div><div><dt>${t('hours')}</dt><dd>${+h.toFixed(1)}</dd></div><div><dt>${t('takings')}</dt><dd>£${money}</dd></div></dl>
<div class="diary"><span class="who"></span>${Object.values(PEOPLE).map(p => `<span class="who">${L(p)}</span>`).join('')}<div class="hrs" style="height:${(SHUT - OPEN) * PX}px">${hrs.map((m, k) => `<span style="top:${(m - OPEN) * PX}px${k === 0 ? ';transform:none' : k === hrs.length - 1 ? ';transform:translateY(-100%)' : ''}">${clock(m)}</span>`).join('')}</div>
${Object.keys(PEOPLE).map(w => { if (!works(d, w)) return `<div class="col off">${t('off')}</div>`; const tk = taken(d, w); return `<div class="col">${Array.from({ length: (SHUT - OPEN) / STEP }, (_, k) => OPEN + k * STEP).filter(m => !tk.some(x => !x.blocked && m < x.end && m + STEP > x.start)).map(m => { const on = !!blocks[blockKey(d, w, m)]; return `<button type="button" class="gap" data-block="${blockKey(d, w, m)}" aria-pressed="${on}" aria-label="${t(on ? 'unblock' : 'block', { p: L(PEOPLE[w]), t: clock(m) })}" style="top:${(m - OPEN) * PX}px">${on ? `<span>${t('blocked')}</span>` : ''}</button>`; }).join('')}${tk.filter(x => !x.blocked).map(x => `<div class="appt${x.mine ? ' mine' : ''}" style="top:${(x.start - OPEN) * PX + 2}px;height:${(x.end - x.start) * PX - 4}px"><b>${x.mine ? esc(x.mine.name) : x.guest[lang === 'zh' ? 0 : 1]}</b>${clock(x.start)} ${L(LOOKS[x.mine ? x.mine.look : x.look])}${x.mine ? `<br>${x.mine.note ? esc(x.mine.note) : t('new')}` : ''}</div>`).join('')}</div>`; }).join('')}</div>`}</section>`;
}

/* ---------- drawing ---------- */
const route = () => ({ booked: 'booked', owner: 'owner' })[location.hash.slice(1)] || 'home';
let shown = null;
function draw() {
  const r = route(), strip = $('.days')?.scrollLeft || 0;
  document.documentElement.lang = lang === 'zh' ? 'zh-Hans' : 'en-GB'; document.title = t('title');
  $('#main').innerHTML = { home, booked, owner }[r]();
  $$('[data-t]').forEach(e => e.textContent = t(e.dataset.t)); $('.skip').textContent = t('skip'); $('#reset').textContent = t('reset');
  $('#lang').textContent = t('lang'); $('#lang').lang = lang === 'zh' ? 'en' : 'zh-Hans'; $('#to-owner').textContent = t(r === 'owner' ? 'shop' : 'owner'); $('#to-owner').href = r === 'owner' ? '#home' : '#owner';
  $('#bar').innerHTML = bar();
  if ($('.days')) $('.days').scrollLeft = strip;
  if (shown !== null && shown !== r) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); }
  shown = r;
}
/* Redraw after a choice, but leave the painted nail's own animation and the focus alone */
function refresh(focusSel) { draw(); if (focusSel) $(focusSel)?.focus({ preventScroll: true }); }
function paint(d, m) {
  const old = $$('.nail[aria-pressed=true]'); pick.date = d; pick.time = m; warn = '';
  const sameDay = $('.day[aria-pressed=true]')?.dataset.day === d;
  if (!sameDay) { draw(); $$(`.nail[data-d="${d}"][data-m="${m}"]`).forEach(n => { n.setAttribute('aria-pressed', 'false'); void n.offsetWidth; n.setAttribute('aria-pressed', 'true'); }); showDay(); }
  else { old.forEach(n => n.setAttribute('aria-pressed', 'false')); $$(`.nail[data-d="${d}"][data-m="${m}"]`).forEach(n => n.setAttribute('aria-pressed', 'true')); $('#bar').innerHTML = bar(); $('.warn')?.remove(); }
}
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
function showDay() { const b = $('.day[aria-pressed=true]'), s = $('.days'); if (b) s.scrollLeft = b.offsetLeft - s.offsetLeft - s.clientWidth / 2 + b.clientWidth / 2; }
function recheck() { // keep the chosen time only if it still fits
  warn = ''; if (pick.time !== null && !(whoCan(pick, pick.date, pick.time).length && minutesUntil(pick.date, pick.time) >= NOTICE)) { warn = t('lost', { t: clock(pick.time) }); pick.time = null; }
  if (pick.time === null && (!pick.date || !freeCount(pick, pick.date))) pick.date = days().find(d => freeCount(pick, d)) || null;
}
function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), 3000); }
const RULE = { name: v => v.trim() ? '' : 'eName', phone: v => /^(?:0|\+?44)7\d{9}$/.test(v.replace(/[\s()-]/g, '')) ? '' : 'ePhone' };
const check = i => { const k = RULE[i.name]?.(i.value) || ''; k ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); $('#e-' + i.name).textContent = k ? t(k) : ''; return !k; };

function go() {
  if (pick.time === null) { $('#when').scrollIntoView({ behavior: calm() }); $('#when h2').focus({ preventScroll: true }); return; }
  if (!moving) { const bad = ['#f-name', '#f-phone'].map(s => $(s)).filter(i => !check(i)); if (bad.length) { bad[0].focus({ preventScroll: true }); bad[0].scrollIntoView({ block: 'center', behavior: calm() }); return; } }
  mine = load('mine', mine); blocks = load('blocks', blocks); // another tab may have booked
  const can = whoCan(pick, pick.date, pick.time);
  if (!can.length || minutesUntil(pick.date, pick.time) < NOTICE) { pick.time = null; warn = t('clash'); draw(); $('#when').scrollIntoView({ behavior: calm() }); return; }
  const b = $('#go'); b.disabled = true; b.textContent = t('saving');
  setTimeout(() => {
    const load1 = w => taken(pick.date, w).reduce((a, x) => a + x.end - x.start, 0);
    const person = can.sort((x, y) => load1(x) - load1(y))[0], base = moving || { id: 'T' + Date.now().toString(36), name: form.name.trim(), note: form.note.trim() };
    const rec = { id: base.id, name: base.name, note: base.note || '', look: pick.look, extras: [...pick.extras], person, date: pick.date, time: pick.time, mins: dur(pick), cost: cost(pick) };
    mine = [...mine.filter(x => x.id !== rec.id), rec]; ticket = rec; justMoved = !!moving; moving = null; ownerDay = rec.date; asking = false;
    pick = { look: 'solid', extras: [], person: 'any', date: null, time: null }; form = { name: '', phone: '', note: '' }; recheck(); keep('mine', mine); keep('ticket', ticket); location.hash = 'booked';
  }, 700);
}

document.addEventListener('change', e => {
  const i = e.target, sel = `[name="${i.name}"][value="${i.value}"]`;
  if (i.name === 'look') { pick.look = i.value; recheck(); refresh(sel); }
  if (i.name === 'person') { pick.person = i.value; recheck(); refresh(sel); }
  if (i.name === 'extra') { pick.extras = $$('[name=extra]:checked').map(x => x.value); recheck(); refresh(sel); }
});
document.addEventListener('input', e => { if (e.target.name in form) { form[e.target.name] = e.target.value; if (e.target.getAttribute('aria-invalid')) check(e.target); } });
document.addEventListener('submit', e => { e.preventDefault(); go(); });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const s = b.dataset;
  if (s.m) paint(s.d, +s.m);
  if (s.day) { pick.date = s.day; pick.time = null; warn = ''; refresh(`[data-day="${s.day}"]`); }
  if (b.id === 'go') go();
  if (b.id === 'lang') { lang = lang === 'zh' ? 'en' : 'zh'; keep('lang', lang); if (warn) warn = ''; draw(); $('#lang').focus(); }
  if ('stop' in s) { moving = null; location.hash = 'booked'; }
  if ('move' in s) { moving = ticket; pick = { look: ticket.look, extras: [...ticket.extras], person: ticket.person, date: ticket.date, time: null }; if (!freeCount(pick, pick.date)) recheck(); location.hash = 'home'; setTimeout(() => { $('#when').scrollIntoView(); showDay(); $('#when h2').focus({ preventScroll: true }); }, 30); }
  if ('cancel' in s) { asking = true; draw(); $('[data-no]').focus(); }
  if ('no' in s) { asking = false; draw(); $('[data-cancel]')?.focus(); }
  if ('yes' in s) { mine = mine.filter(x => x.id !== ticket.id); ticket = null; asking = false; keep('mine', mine); keep('ticket', null); recheck(); location.hash = 'home'; toast(t('cancelled')); }
  if (s.go) { const r = days(); ownerDay = r[Math.max(0, Math.min(r.length - 1, r.indexOf(ownerDay) + +s.go))]; refresh(`[data-go="${s.go}"]`); }
  if (s.block) { blocks[s.block] ? delete blocks[s.block] : blocks[s.block] = 1; keep('blocks', blocks); recheck(); refresh(`[data-block="${s.block}"]`); }
  if (b.id === 'reset') { mine = []; blocks = {}; ticket = null; moving = null; warn = ''; pick = { look: 'solid', extras: [], person: 'any', date: null, time: null }; ['mine', 'blocks', 'ticket'].forEach(k => keep(k, k === 'mine' ? [] : k === 'blocks' ? {} : null)); recheck(); location.hash = 'home'; draw(); toast(t('resetDone')); }
});
addEventListener('hashchange', () => { if (location.hash === '#book') { $('#book')?.scrollIntoView(); $('#book input')?.focus(); return; } asking = false; if (route() !== 'booked') justMoved = false; if (route() !== 'home') moving = null; draw(); });
window.claude?.hot?.snapshot?.(() => ({ pick, form }));
const start = d => { if (d?.pick) { pick = d.pick; form = d.form; } if (ticket && !mine.some(x => x.id === ticket.id)) ticket = null; recheck(); warn = ''; draw(); };
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data);
}
