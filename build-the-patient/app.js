/* Build the Patient — user interface. Reads window.VSC_DATA and window.VSCEngine. */
{
const D = window.VSC_DATA, E = window.VSCEngine;
const $ = s => document.querySelector(s), app = $('#app');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const say = t => { $('#say').textContent = ''; setTimeout(() => $('#say').textContent = t, 30); };
const FAC = () => location.hash === '#faculty';
const catL = id => D.categories.find(c => c.id === id).label;
const stL = id => D.stages.find(s => s.id === id).label;
const VL = { core: 'Correct', opt: 'Correct — supporting (not required)', nd: 'Correct, but not distinguishing', inc: 'Incompatible with this profile', stage: 'Wrong developmental stage', sub: 'Belongs to a different form', un: 'Not part of this profile' };
const refText = r => (r || '').split(' ').filter(Boolean).map(k => D.refs[k]).join('; ');

/* ---------- saved progress (this browser only) ---------- */
const KEY = 'vsc-build-v1';
let P = { b: {}, d: { ok: 0, n: 0 }, e: { ok: 0, n: 0 } };
try { P = Object.assign(P, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); } catch (e) {} };
const PROFILES = E.allProfiles(D);
const pkey = (id, sub, st) => `${id}|${sub}|${st}`;
function prog() {
  const m = PROFILES.filter(p => (P.b[pkey(p.id, p.sub, p.stage)] || 0) >= 80).length;
  $('#prog').innerHTML = `Profiles mastered (≥80%): <b>${m} / ${PROFILES.length}</b> · Diagnose ${P.d.ok}/${P.d.n} · Physiology ${P.e.ok}/${P.e.n}<div class="bar"><i style="width:${100 * m / PROFILES.length}%"></i></div>`;
}

/* ---------- state ---------- */
const S = { mode: 'build', imm: false, q: '', cat: '', sel: null, grp: true,
  b: { id: 'srd', sub: '', stage: 'U', placed: [], checked: false, hint: null, reveal: false, order: [] },
  d: null, c: { g: D.compare[0].id, placed: {}, checked: false, reveal: false, order: [] }, e: null };
const newOrder = () => E.shuffle(Object.keys(D.findings));
S.b.order = newOrder(); S.c.order = newOrder();

/* ---------- shared pieces ---------- */
function condOptions(sel) {
  const groups = [...new Set(D.conditions.map(c => c.group))];
  return groups.map(g => `<optgroup label="${esc(g)}">${D.conditions.filter(c => c.group === g).map(c => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</optgroup>`).join('');
}
function poolHtml(order, placed, compareCols) {
  const q = S.q.toLowerCase();
  const list = order.filter(f => !placed.includes(f) && (!S.cat || D.findings[f][0] === S.cat) && (!q || D.findings[f][1].toLowerCase().includes(q)));
  const card = f => {
    const sel = compareCols && S.sel === f;
    return `<button class="card" draggable="true" data-f="${f}" ${compareCols ? `aria-pressed="${sel}"` : ''}><span>${esc(D.findings[f][1])}</span>${S.grp && !S.cat ? '' : `<small>${esc(D.categories.find(c => c.id === D.findings[f][0]).short)}</small>`}</button>${sel ? `<div class="addto" role="group" aria-label="Add to patient">${compareCols.map((c, i) => `<button data-add="${i}">Add to ${esc(c)}</button>`).join('')}</div>` : ''}`;
  };
  return `<div class="pool" aria-label="Clinical finding pool">
  <h2>Finding pool</h2>
  <p class="help">${compareCols ? 'Select a card, then choose which patient to add it to — or drag it onto a column.' : 'Click or press Enter on a card to add it, or drag it onto the patient.'} Cards are shared across conditions.</p>
  <label class="fld">Search<input id="q" type="search" value="${esc(S.q)}" autocomplete="off"></label>
  <div class="cchips" role="group" aria-label="Filter by category"><button class="cc" data-c="" aria-pressed="${!S.cat}">All</button>${D.categories.map(c => `<button class="cc" data-c="${c.id}" aria-pressed="${S.cat === c.id}" title="${esc(c.label)}">${esc(c.short)} <span>${order.filter(f => !placed.includes(f) && D.findings[f][0] === c.id).length}</span></button>`).join('')}</div>
  <label class="gt"><input type="checkbox" id="grp" ${S.grp ? 'checked' : ''}> Sort by category</label>
  <div class="cards" id="cards">${list.length ? (S.grp && !S.cat ? D.categories.map(c => { const l = list.filter(f => D.findings[f][0] === c.id); return l.length ? `<h3 class="ch">${esc(c.label)}</h3>` + l.map(card).join('') : ''; }).join('') : list.map(card).join('')) : '<p class="empty">No cards match.</p>'}</div></div>`;
}
function bindPool(onAdd, onSel) {
  const q = $('#q'); q.addEventListener('input', () => { S.q = q.value; render(); const n = $('#q'); focusQuiet(n); n.setSelectionRange(n.value.length, n.value.length); });
  document.querySelector('.cchips').addEventListener('click', e => { const b = e.target.closest('.cc'); if (!b) return; S.cat = b.dataset.c; render(); focusQuiet(document.querySelector(`.cc[data-c="${S.cat}"]`)); });
  $('#grp').addEventListener('change', e => { S.grp = e.target.checked; render(); focusQuiet($('#grp')); });
  const cards = $('#cards');
  cards.addEventListener('click', e => {
    const a = e.target.closest('[data-add]'); if (a) { onAdd(S.sel, +a.dataset.add); return; }
    const c = e.target.closest('.card'); if (!c) return;
    if (onSel) onSel(c.dataset.f); else onAdd(c.dataset.f);
  });
  cards.addEventListener('dragstart', e => { const c = e.target.closest('.card'); if (!c) return; e.dataTransfer.setData('text/plain', c.dataset.f); e.dataTransfer.effectAllowed = 'copy'; c.classList.add('drag'); });
  cards.addEventListener('dragend', e => { const c = e.target.closest('.card'); if (c) c.classList.remove('drag'); });
}
function dropTarget(el, cb) {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
  el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
  el.addEventListener('drop', e => { e.preventDefault(); el.classList.remove('over'); const f = e.dataTransfer.getData('text/plain'); if (D.findings[f]) cb(f); });
}
function placedCard(f, j, show) {
  return `<div class="pc ${show && j ? 'v-' + j.v : ''}"><div class="r"><span>${esc(D.findings[f][1])}</span><button class="x" data-rm="${f}" aria-label="Remove ${esc(D.findings[f][1])}">×</button></div>${show && j ? `<span class="vd">${VL[j.v]}</span><span class="why">${esc(j.why)}</span>${FAC() && j.review ? `<span class="flag">⚑ Faculty review: ${esc(j.review)}</span>` : ''}` : ''}</div>`;
}
function resultBox(s) {
  const good = s.items.filter(i => ['core', 'opt', 'nd'].includes(i.v)).length, bad = s.items.length - good;
  return `<div class="res" tabindex="-1" id="res"><span class="big">${s.pct}%</span>
  <div class="legend"><span class="v-core">${good} correct, added</span><span class="v-inc">${bad} added, not correct</span><span class="v-miss">${s.missing.length} correct, missed</span></div>
  <p class="help" style="margin:8px 0 0">Missed cards are shown in blue in each section below.</p></div>`;
}
const missCard = m => `<div class="pc v-miss"><div class="r"><span>${esc(D.findings[m.f][1])}</span></div><span class="vd">Missed — ${m.s === 'k' ? 'key finding' : 'characteristic finding'}</span><span class="why">${esc(m.why)}</span></div>`;
function revealTable(id, sub, stage) {
  const c = E.cond(D, id), inc = E.profile(D, id, sub, stage).filter(r => r.s === 'x');
  return `<div class="reveal"><h3>Mechanism</h3><p style="margin:4px 0 10px">${esc(c.mech)}.</p>
  ${inc.length ? `<h3>Common traps</h3><ul class="miss">${inc.map(r => `<li><b>${esc(D.findings[r.f][1])} — incompatible</b>${esc(r.why)}</li>`).join('')}</ul>` : ''}
  <p class="refs">Source: ${esc(refText(c.ref))}${FAC() && c.review ? ` · ⚑ ${esc(c.review)}` : ''}</p></div>`;
}
const supCard = r => `<div class="pc v-sup"><div class="r"><span>${esc(D.findings[r.f][1])}</span></div><span class="vd">Supporting — not required</span><span class="why">${esc(r.why)}</span>${FAC() && r.opt.review ? `<span class="flag">⚑ ${esc(r.opt.review)}</span>` : ''}</div>`;
/* Answer-key cards for one category: missed required (blue) and, when revealed, unplaced supporting (gray). */
function keyCards(id, sub, stage, placed, cat, s, reveal) {
  if (!s && !reveal) return '';
  const sc = s || E.score(D, id, sub, stage, placed);
  let h = sc.missing.filter(m => !cat || D.findings[m.f][0] === cat).map(missCard).join('');
  if (reveal) h += E.profile(D, id, sub, stage).filter(r => (r.s === 'o' || r.s === 'n') && !placed.includes(r.f) && (!cat || D.findings[r.f][0] === cat)).map(supCard).join('');
  return h;
}
/* ---------- Mode 1: Build the patient ---------- */
function buildView() {
  const b = S.b, c = E.cond(D, b.id), subs = E.subsFor(D, b.id), stages = E.stagesFor(D, b.id);
  const s = b.checked ? E.score(D, b.id, b.sub, b.stage, b.placed) : null;
  const active = E.profile(D, b.id, b.sub, b.stage);
  const show = b.checked || S.imm || b.reveal;
  return `<div class="ctl">
  <label class="fld">Condition<select id="bdx">${condOptions(b.id)}</select></label>
  ${subs.length ? `<label class="fld">Form<select id="bsub">${subs.map(x => `<option value="${x.id}" ${x.id === b.sub ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>` : ''}
  <button class="b" id="rand">Random condition</button>
  <label class="fld">Developmental stage<select id="bst">${stages.map(x => `<option value="${x.id}" ${x.id === b.stage ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
  <div class="btns"><button class="b pri" id="check">Check patient</button><button class="b" id="hint">Hint</button><button class="b" id="rev">${b.reveal ? 'Hide' : 'Reveal'} explanation</button><button class="b" id="reset">Reset patient</button><button class="b" id="next">Next patient</button></div></div>
  <div class="two">${poolHtml(b.order, b.placed)}
  <section class="pt" id="pt" aria-label="Patient profile">
  <div class="ph"><h2>${esc(c.name)}</h2><span class="st">${subs.length ? esc(subs.find(x => x.id === b.sub).label) + ' · ' : ''}${esc(stL(b.stage))}${P.b[pkey(b.id, b.sub, b.stage)] != null ? ` · best ${P.b[pkey(b.id, b.sub, b.stage)]}%` : ''}</span></div>
  ${b.hint ? `<div class="hintbox">${b.hint}</div>` : ''}
  ${s ? resultBox(s) : ''}
  <div class="zones">${D.categories.map(cat => `<div class="zone" data-cat="${cat.id}"><h3>${esc(cat.label)}</h3>${b.placed.filter(f => D.findings[f][0] === cat.id).map(f => placedCard(f, show ? E.judge(D, b.id, b.sub, b.stage, f, active) : null, show)).join('')}${keyCards(b.id, b.sub, b.stage, b.placed, cat.id, s, b.reveal)}</div>`).join('')}</div>
  ${b.reveal ? revealTable(b.id, b.sub, b.stage) : ''}
  </section></div>`;
}
function bindBuild() {
  const b = S.b;
  const add = f => { if (!f || b.placed.includes(f)) return; const idx = [...document.querySelectorAll('#cards .card')].findIndex(c => c.dataset.f === f); b.placed.push(f); b.checked = false; render(); say(`Added ${D.findings[f][1]} to ${catL(D.findings[f][0])}.` + (S.imm ? ' ' + VL[E.judge(D, b.id, b.sub, b.stage, f).v] + '.' : '')); const cs = document.querySelectorAll('#cards .card'); focusQuiet(cs[Math.min(Math.max(idx, 0), cs.length - 1)]); };
  bindPool(add);
  dropTarget($('#pt'), add);
  $('#pt').addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { b.placed = b.placed.filter(x => x !== r.dataset.rm); b.checked = false; render(); say('Removed.'); } });
  const pick = (id, sub, st) => { const c = E.cond(D, id); b.id = id; b.sub = sub != null ? sub : (c.subs ? c.subs[0].id : ''); b.stage = c.stages.includes(st) ? st : (c.stages.includes('U') ? 'U' : c.stages[0]); Object.assign(b, E.emptyPatient(), { hint: null, reveal: false, order: newOrder() }); render(); };
  $('#bdx').addEventListener('change', e => pick(e.target.value, null, b.stage));
  if ($('#bsub')) $('#bsub').addEventListener('change', e => pick(b.id, e.target.value, b.stage));
  $('#bst').addEventListener('change', e => pick(b.id, b.sub, e.target.value));
  $('#rand').addEventListener('click', () => { const pool = D.conditions.filter(c => c.id !== b.id), c = pool[Math.floor(Math.random() * pool.length)]; const subs = c.subs || []; const sub = subs.length ? subs[Math.floor(Math.random() * subs.length)].id : ''; const st = c.stages.includes(b.stage) ? b.stage : c.stages[Math.floor(Math.random() * c.stages.length)]; pick(c.id, sub, st); say(`Random condition: ${c.name}, ${stL(S.b.stage)}.`); focusQuiet($('#rand')); });
  $('#check').addEventListener('click', () => { b.checked = true; const s = E.score(D, b.id, b.sub, b.stage, b.placed); const k = pkey(b.id, b.sub, b.stage); P.b[k] = Math.max(P.b[k] || 0, s.pct); save(); render(); say(`Score ${s.pct} percent. ${s.missing.length} key findings missing.`); $('#res').focus(); });
  $('#hint').addEventListener('click', () => { const h = E.hints(D, b.id, b.sub, b.stage, b.placed); b.hint = h.length ? 'Still missing key findings in: ' + h.map(x => `<b>${esc(x.label)}</b> (${x.n})`).join(', ') + '.' : 'All key findings are in place. Check the patient.'; render(); say(b.hint.replace(/<[^>]+>/g, '')); });
  $('#rev').addEventListener('click', () => { b.reveal = !b.reveal; render(); });
  $('#reset').addEventListener('click', () => { Object.assign(b, E.emptyPatient(), { hint: null, reveal: false }); render(); say('Patient reset.'); });
  $('#next').addEventListener('click', () => { const p = PROFILES[Math.floor(Math.random() * PROFILES.length)]; pick(p.id, p.sub, p.stage); say(`Next patient: ${E.cond(D, p.id).name}, ${stL(p.stage)}.`); });
}

/* ---------- Mode 2: Diagnose the patient ---------- */
function newDx() {
  const p = PROFILES[Math.floor(Math.random() * PROFILES.length)];
  const c = E.cond(D, p.id);
  const others = E.shuffle(D.conditions.filter(x => x.id !== p.id)).slice(0, 4).map(x => x.mech);
  S.d = { ...p, f: E.shuffle(E.caseFindings(D, p.id, p.sub, p.stage, 8)), mechs: E.shuffle([c.mech, ...others]), a: '', m: '', done: false };
}
function dxView() {
  if (!S.d) newDx();
  const d = S.d, c = E.cond(D, d.id);
  const okA = d.a === d.id, okM = d.m === c.mech;
  return `<p class="help">Read the findings, then name the diagnosis and the disrupted mechanism.</p>
  <section class="pt"><div class="ph"><h2>Patient findings</h2><span class="st">${esc(stL(d.stage))}</span></div>
  <div class="dxf">${d.f.map(f => `<span class="chipf">${esc(D.findings[f][1])}</span>`).join('')}</div>
  <div class="qrow"><label class="fld">Most likely diagnosis<select id="da" ${d.done ? 'disabled' : ''}><option value="">Choose…</option>${condOptions(d.a)}</select></label>
  <label class="fld">Underlying mechanism<select id="dm" ${d.done ? 'disabled' : ''}><option value="">Choose…</option>${d.mechs.map(m => `<option ${m === d.m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></label></div>
  <div class="btns"><button class="b pri" id="dcheck" ${d.done ? 'disabled' : ''}>Check diagnosis</button><button class="b" id="dnext">Next patient</button></div>
  ${d.done ? `<div class="fb" tabindex="-1" id="dfb"><p><b class="${okA ? 'okc' : 'no'}">Diagnosis: ${okA ? 'correct' : 'not quite'}.</b> ${esc(c.name)}${E.subsFor(D, d.id).length ? ` (${esc(E.subsFor(D, d.id).find(x => x.id === d.sub).label)})` : ''}.</p>
  <p><b class="${okM ? 'okc' : 'no'}">Mechanism: ${okM ? 'correct' : 'not quite'}.</b> ${esc(c.mech)}.</p>
  <ul class="miss">${d.f.map(f => { const j = E.judge(D, d.id, d.sub, d.stage, f); return `<li><b>${esc(D.findings[f][1])}</b>${esc(j.why)}</li>`; }).join('')}</ul></div>` : ''}</section>`;
}
function bindDx() {
  const d = S.d;
  $('#da').addEventListener('change', e => d.a = e.target.value);
  $('#dm').addEventListener('change', e => d.m = e.target.value);
  $('#dcheck').addEventListener('click', () => { if (!d.a || !d.m) { say('Choose a diagnosis and a mechanism first.'); return; } d.done = true; P.d.n++; if (d.a === d.id && d.m === E.cond(D, d.id).mech) P.d.ok++; save(); render(); $('#dfb').focus(); });
  $('#dnext').addEventListener('click', () => { newDx(); render(); say('New patient.'); });
}

/* ---------- Mode 3: Compare patients ---------- */
function cmpGroup() { return D.compare.find(g => g.id === S.c.g); }
function short(id) { const n = E.cond(D, id).name; return n.replace(/ \(.*\)$/, '').replace(' syndrome', ''); }
function cmpView() {
  const c = S.c, g = cmpGroup();
  g.cols.forEach((_, i) => c.placed[i] = c.placed[i] || []);
  const names = g.cols.map(([id]) => short(id));
  return `<div class="ctl"><label class="fld">Comparison<select id="cg">${D.compare.map(x => `<option value="${x.id}" ${x.id === c.g ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></label>
  <div class="btns"><button class="b pri" id="ccheck">Check patients</button><button class="b" id="crev">${c.reveal ? 'Hide' : 'Reveal'} explanations</button><button class="b" id="creset">Reset</button></div></div>
  <p class="help">Shared findings can go in more than one patient.</p>
  <div class="two">${poolHtml(c.order, [], names)}
  <section aria-label="Patients"><div class="cols">${g.cols.map(([id, sub, st], i) => { const s = c.checked ? E.score(D, id, sub, st, c.placed[i]) : null; const show = c.checked || S.imm || c.reveal; const act = E.profile(D, id, sub, st);
    return `<div class="ccol" data-col="${i}"><h3>${esc(E.cond(D, id).name)}</h3><span class="st">${sub ? esc(E.subsFor(D, id).find(x => x.id === sub).label) + ' · ' : ''}${esc(stL(st))}</span>
    ${s ? `<p><span class="sc">${s.pct}%</span> · ${s.missing.length} missed (blue)</p>` : ''}
    ${c.placed[i].map(f => placedCard(f, show ? E.judge(D, id, sub, st, f, act) : null, show).replace('data-rm=', `data-col="${i}" data-rm=`)).join('') || (s || c.reveal ? '' : '<p class="empty">Drop findings here.</p>')}
    ${keyCards(id, sub, st, c.placed[i], '', s, c.reveal)}
    ${c.reveal ? revealTable(id, sub, st) : ''}</div>`; }).join('')}</div></section></div>`;
}
function bindCmp() {
  const c = S.c, g = cmpGroup();
  const add = (f, i) => { if (!f || c.placed[i].includes(f)) return; c.placed[i].push(f); c.checked = false; render(); say(`Added ${D.findings[f][1]} to ${short(g.cols[i][0])}.`); focusQuiet($(`#cards .card[data-f="${f}"]`)); };
  bindPool(add, f => { S.sel = S.sel === f ? null : f; render(); focusQuiet($(`#cards [data-add="0"]`) || $(`#cards .card[data-f="${f}"]`)); });
  document.querySelectorAll('.ccol').forEach(el => dropTarget(el, f => add(f, +el.dataset.col)));
  document.querySelector('.cols').addEventListener('click', e => { const r = e.target.closest('[data-rm]'); if (r) { const i = +r.dataset.col; c.placed[i] = c.placed[i].filter(x => x !== r.dataset.rm); c.checked = false; render(); } });
  $('#cg').addEventListener('change', e => { c.g = e.target.value; c.placed = {}; c.checked = false; c.reveal = false; S.sel = null; c.order = newOrder(); render(); });
  $('#ccheck').addEventListener('click', () => { c.checked = true; render(); say('Patients checked.'); });
  $('#crev').addEventListener('click', () => { c.reveal = !c.reveal; render(); });
  $('#creset').addEventListener('click', () => { c.placed = {}; c.checked = false; c.reveal = false; S.sel = null; render(); say('Reset.'); });
}

/* ---------- Mode 4: Explain the physiology ---------- */
function newPhys() {
  const items = E.shuffle(D.physiology).slice(0, 8);
  S.e = { items, opts: E.shuffle([...new Set(D.physiology.map(p => p[1]))]), ans: {}, done: false };
}
function physView() {
  if (!S.e) newPhys();
  const e = S.e;
  const n = e.done ? e.items.filter((p, i) => e.ans[i] === p[1]).length : 0;
  return `<p class="help">Match each finding or process to the hormone, enzyme, receptor or mechanism behind it.</p>
  <section class="pt">${e.done ? `<div class="res" tabindex="-1" id="res"><span class="big">${n} / ${e.items.length}</span></div>` : ''}
  ${e.items.map((p, i) => `<div class="pq ${e.done ? (e.ans[i] === p[1] ? 'ok' : 'no') : ''}"><label for="pq${i}"><b>${esc(p[0])}</b></label>
  <select id="pq${i}" data-i="${i}" ${e.done ? 'disabled' : ''}><option value="">Choose…</option>${e.opts.map(o => `<option ${e.ans[i] === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
  ${e.done ? `<span class="e">${e.ans[i] === p[1] ? '✓' : `✗ Answer: <b>${esc(p[1])}</b>.`} ${esc(p[2])}</span>` : ''}</div>`).join('')}
  <div class="btns" style="margin-top:14px"><button class="b pri" id="pcheck" ${e.done ? 'disabled' : ''}>Check answers</button><button class="b" id="pnext">New set</button></div></section>`;
}
function bindPhys() {
  const e = S.e;
  document.querySelectorAll('.pq select').forEach(s => s.addEventListener('change', () => e.ans[+s.dataset.i] = s.value));
  $('#pcheck').addEventListener('click', () => { e.done = true; const n = e.items.filter((p, i) => e.ans[i] === p[1]).length; P.e.ok += n; P.e.n += e.items.length; save(); render(); say(`${n} of ${e.items.length} correct.`); $('#res').focus(); });
  $('#pnext').addEventListener('click', () => { newPhys(); render(); });
}

/* ---------- faculty review list ---------- */
function facultyBox() {
  if (!FAC()) return '';
  const list = [];
  D.conditions.forEach(c => { if (c.review) list.push([c.name, '(whole condition)', c.review]); c.rows.forEach(r => { if (r[5] && r[5].review) list.push([c.name, D.findings[r[0]][1], r[5].review]); }); });
  return `<div class="fac"><h3>⚑ Items flagged for faculty review (${list.length})</h3><ul>${list.map(([a, b, t]) => `<li><b>${esc(a)} — ${esc(b)}:</b> ${esc(t)}</li>`).join('')}</ul></div>`;
}

/* ---------- render ---------- */
const V = { build: [buildView, bindBuild], dx: [dxView, bindDx], cmp: [cmpView, bindCmp], phys: [physView, bindPhys] };
function render() {
  const [view, bind] = V[S.mode];
  const pc = $('#cards'), cardTop = pc ? pc.scrollTop : 0, winY = window.scrollY;
  app.innerHTML = view() + facultyBox();
  app.setAttribute('aria-labelledby', 't-' + S.mode);
  bind(); prog();
  const nc = $('#cards'); if (nc) nc.scrollTop = cardTop;
  window.scrollTo(0, winY);
}
const focusQuiet = el => { if (el) el.focus({ preventScroll: true }); };
document.querySelector('nav.modes').addEventListener('click', e => {
  const b = e.target.closest('[data-m]'); if (!b) return;
  S.mode = b.dataset.m; S.sel = null;
  document.querySelectorAll('nav.modes button').forEach(x => x.setAttribute('aria-selected', x === b));
  render();
});
document.querySelector('nav.modes').addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const t = [...document.querySelectorAll('nav.modes button')], i = t.indexOf(document.activeElement);
  if (i < 0) return; const n = t[(i + (e.key === 'ArrowRight' ? 1 : t.length - 1)) % t.length]; n.focus(); n.click();
});
$('#imm').addEventListener('change', e => { S.imm = e.target.checked; render(); });
$('#cls').addEventListener('change', e => document.documentElement.classList.toggle('cls', e.target.checked));
window.addEventListener('hashchange', render);
render();
}
