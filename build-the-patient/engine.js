/* Build the Patient — scoring engine. Pure functions over the dataset; no DOM.
   Works in the browser (window.VSCEngine) and in Node (require) for tests. */
(function (root) {
const W = { k: 3, c: 2, o: 0, n: 0.5, x: 0 };          // credit for placing a card, by status
const PEN = { inc: 2, stage: 1, sub: 1, un: 1 };        // penalty per misplaced card
const STATUS = { k: 'core', c: 'core', o: 'opt', n: 'nd', x: 'inc' };

const cond = (D, id) => D.conditions.find(c => c.id === id);
const rowObj = (c, r) => ({ f: r[0], s: r[1], stages: r[2] || c.stages, subs: r[3] ? r[3].split(' ') : null, why: r[4], opt: r[5] || {} });

function stagesFor(D, id) { const c = cond(D, id); return D.stages.filter(s => c.stages.includes(s.id)); }
function subsFor(D, id) { return cond(D, id).subs || []; }

/* Rows that apply to one profile: condition + subtype + developmental stage. */
function profile(D, id, sub, stage) {
  const c = cond(D, id);
  return c.rows.map(r => rowObj(c, r)).filter(r => r.stages.includes(stage) && (!r.subs || r.subs.includes(sub)));
}
function allRows(D, id) { const c = cond(D, id); return c.rows.map(r => rowObj(c, r)); }
function label(D, f) { return D.findings[f] ? D.findings[f][1] : f; }
function stageNames(D, s) { return D.stages.filter(x => s.includes(x.id)).map(x => x.label.toLowerCase()).join(', '); }

/* Conditions where a card is a key or characteristic finding (for "more typical of" hints). */
function typicalOf(D, f, except) {
  return D.conditions.filter(c => c.id !== except && c.rows.some(r => r[0] === f && (r[1] === 'k' || r[1] === 'c'))).map(c => c.name);
}

/* Judge one placed card. Returns { f, v, why, w, pen }.
   v: core | opt | nd | inc | stage | sub | un */
function judge(D, id, sub, stage, f, active) {
  active = active || profile(D, id, sub, stage);
  const hit = active.find(r => r.f === f);
  if (hit) {
    const v = STATUS[hit.s];
    return { f, v, why: hit.why, w: W[hit.s], pen: v === 'inc' ? PEN.inc : 0, ref: hit.opt.ref, review: hit.opt.review };
  }
  const other = allRows(D, id).filter(r => r.f === f && r.s !== 'x');
  if (other.length) {
    const subOk = other.filter(r => !r.subs || r.subs.includes(sub));
    if (subOk.length) {
      const r = subOk[0];
      return { f, v: 'stage', why: `True at another stage (${stageNames(D, r.stages)}), not at this one. ${r.why}`, w: 0, pen: PEN.stage };
    }
    const c = cond(D, id), names = other[0].subs.map(s => (c.subs.find(x => x.id === s) || {}).label).join(' / ');
    return { f, v: 'sub', why: `Belongs to a different form of this condition (${names}). ${other[0].why}`, w: 0, pen: PEN.sub };
  }
  for (const g of D.exclusive) {
    if (!g.includes(f)) continue;
    const clash = active.find(r => g.includes(r.f) && r.f !== f && (r.s === 'k' || r.s === 'c'));
    if (clash) return { f, v: 'inc', why: `Conflicts with “${label(D, clash.f)}”: ${clash.why}`, w: 0, pen: PEN.inc };
  }
  const t = typicalOf(D, f, id);
  return { f, v: 'un', why: t.length ? `More typical of: ${t.slice(0, 3).join('; ')}.` : 'Not associated with this condition.', w: 0, pen: PEN.un };
}

/* Score a whole profile. */
function score(D, id, sub, stage, placed) {
  const active = profile(D, id, sub, stage);
  const uniq = [...new Set(placed)];
  const items = uniq.map(f => judge(D, id, sub, stage, f, active));
  const needed = active.filter(r => r.s === 'k' || r.s === 'c');
  const possible = needed.reduce((a, r) => a + W[r.s], 0);
  const earned = items.reduce((a, i) => a + i.w, 0);
  const pen = items.reduce((a, i) => a + i.pen, 0);
  const missing = needed.filter(r => !uniq.includes(r.f)).map(r => ({ f: r.f, s: r.s, why: r.why, w: W[r.s] }));
  const pct = possible ? Math.max(0, Math.min(100, Math.round(100 * (Math.min(earned, possible) - pen) / possible))) : 0;
  return { items, missing, earned, possible, pen, pct };
}

/* Hint: which categories still hold missing key findings. */
function hints(D, id, sub, stage, placed) {
  const m = score(D, id, sub, stage, placed).missing;
  const by = {};
  m.forEach(x => { const cat = D.findings[x.f][0]; by[cat] = (by[cat] || 0) + 1; });
  return D.categories.filter(c => by[c.id]).map(c => ({ cat: c.id, label: c.label, n: by[c.id] }));
}

/* Every valid profile (for "Next patient" and progress tracking). */
function allProfiles(D) {
  const out = [];
  D.conditions.forEach(c => {
    const subs = (c.subs || [{ id: '' }]).map(s => s.id);
    subs.forEach(s => c.stages.split('').forEach(st => {
      const p = profile(D, c.id, s, st);
      if (p.filter(r => r.s === 'k' || r.s === 'c').length >= 3) out.push({ id: c.id, sub: s, stage: st });
    }));
  });
  return out;
}

/* Diagnose mode: shown findings = key findings, plus characteristic ones up to n. */
function caseFindings(D, id, sub, stage, n) {
  const p = profile(D, id, sub, stage);
  const k = p.filter(r => r.s === 'k').map(r => r.f), c = p.filter(r => r.s === 'c').map(r => r.f);
  return k.concat(c).slice(0, n || 8);
}

/* Fresh state; used by Reset. */
function emptyPatient() { return { placed: [], checked: false }; }

function shuffle(a, rnd) { a = a.slice(); rnd = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* Data integrity check: every referenced card exists, statuses and stages are valid. */
function validate(D) {
  const errs = [];
  D.conditions.forEach(c => {
    c.rows.forEach(r => {
      if (!D.findings[r[0]]) errs.push(`${c.id}: unknown finding ${r[0]}`);
      if (!W.hasOwnProperty(r[1])) errs.push(`${c.id}: bad status ${r[1]} on ${r[0]}`);
      (r[2] || '').split('').forEach(s => { if (!c.stages.includes(s)) errs.push(`${c.id}: stage ${s} not offered (${r[0]})`); });
      if (r[3]) r[3].split(' ').forEach(s => { if (!(c.subs || []).some(x => x.id === s)) errs.push(`${c.id}: unknown subtype ${s}`); });
    });
  });
  D.exclusive.flat().forEach(f => { if (!D.findings[f]) errs.push(`exclusive: unknown ${f}`); });
  D.compare.forEach(g => g.cols.forEach(([id, s, st]) => { const c = cond(D, id); if (!c) errs.push(`compare: ${id}`); else if (!c.stages.includes(st)) errs.push(`compare: ${id} has no stage ${st}`); }));
  return errs;
}

const E = { W, PEN, cond, stagesFor, subsFor, profile, allRows, label, judge, score, hints, allProfiles, caseFindings, emptyPatient, shuffle, validate, typicalOf };
if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.VSCEngine = E;
})(typeof window !== 'undefined' ? window : this);
