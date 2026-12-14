# Build the Patient — faculty guide

A drag-and-drop exercise on variations in sex characteristics (VSCs) for the R&D block. Students build, diagnose and compare patients from a shared pool of finding cards, then match findings to the physiology behind them.

## Files

| File | What it holds | Edit it? |
|---|---|---|
| `data.js` | All clinical content: cards, conditions, stages, explanations, references, comparison groups, physiology pairs | **Yes — this is the only file you need to edit** |
| `engine.js` | Scoring rules (pure logic, no clinical content) | Only to change how scoring works |
| `app.js` | The page's interface | Rarely |
| `index.html` | Page layout and styles | Rarely |
| `tests/engine.test.js` | Automated tests for scoring and the dataset | Run after every content edit |
| `tests/ui_test.py` | Browser tests for keyboard and accessibility | Optional |

The page needs no server and stores nothing outside the student's own browser.

## How a condition is described

Each condition in `D.conditions` looks like this:

```js
{ id: 'srd', name: '5α-Reductase type 2 deficiency', group: 'Androgen synthesis and signaling',
  stages: 'PNCUA', ref: 'L PB',
  mech: 'Testosterone cannot be converted to DHT',
  rows: [
    ['xy',  'k', '',    '', 'An autosomal recessive SRD5A2 defect in a 46,XY person.'],
    ['vp',  'k', 'UA',  '', 'Male-range testosterone at puberty ...'],
    ['hyp', 'o', 'PNC', '', 'The phenotype ranges up to a male appearance with hypospadias.'],
    ['tlo', 'x', 'NUA', '', 'Testosterone is normal; it is DHT that is low.']
  ]}
```

- **stages** — which developmental stages students can choose: `P` prenatal, `N` newborn/infancy, `C` childhood, `U` puberty, `A` adulthood.
- **ref** — reference keys from `D.refs` (`L` lecture, `PB` VSC Pressbook, `PP` puberty Pressbook, `SG` small-group cases, `EXT` outside sources).
- **mech** — one line used in "Diagnose the patient" and in explanations.
- **subs** (optional) — forms of the condition, such as `46,XX salt-wasting` vs `46,XY salt-wasting`. Rows can be limited to one form.
- **review** (optional) — a note shown only in faculty view.

### Each row links one card to the condition

`[card id, status, stages, subtypes, explanation, options]`

| Status | Meaning | Scoring |
|---|---|---|
| `k` | Key, discriminating finding | Required; worth 3 |
| `c` | Characteristic finding | Required; worth 2 |
| `o` | Supporting or variable — true, but not needed to reach the diagnosis | Accepted (shown green), never required, no penalty |
| `n` | True but not discriminating | Small credit (0.5), never required |
| `x` | Incompatible — a common trap | Penalty 2, with your explanation |

- **stages**: leave `''` for every stage the condition offers, or list letters (`'UA'` = puberty and adulthood). A card placed at the wrong stage is flagged "wrong developmental stage."
- **subtypes**: leave `''` for all forms, or list ids separated by spaces (`'xxsw xysw'`).
- **options**: `{ ref: 'EXT', review: 'note for faculty' }` to override the reference or flag an item.

The same card can appear in any number of conditions — that is how shared findings (e.g., "Uterus absent") work.

## Common edits

**Change an explanation** — edit the text in the row.

**Add a finding to a condition** — add a row. If the card doesn't exist yet, add it to `D.findings`:
```js
newid: ['hor', 'Label students see'],
```
Categories (defined in `D.categories`, each with a full `label` for the drop zone and a `short` name for the pool's filter buttons): `kar` karyotype, `gon` gonads, `int` internal anatomy, `ext` external genitalia, `hor` hormones, `enz` enzyme/receptor/defect, `cli` clinical, `pub` puberty, `cmp` complications/management.

**Make a finding supporting instead of required** — change `'c'` or `'k'` to `'o'`. Rule of thumb used so far: a card is required only if an exam vignette would give it *and* it helps pick the diagnosis (karyotype, uterus, ducts or genitalia where they discriminate, the deciding labs, the key clinical sign, the pubertal pattern, the defect). Everything else true is supporting.

**Add a trap with a tailored explanation** — add an `'x'` row for that card.

**Mutually exclusive cards** — `D.exclusive` lists groups such as `['utp','uta','uth']`. If a student places a card the condition doesn't list, and a key or characteristic card from the same group applies, it's marked incompatible automatically ("Conflicts with …"). Add a group here rather than writing many `'x'` rows.

**Add a condition** — copy an existing block, give it a new `id`, and fill in rows. It appears in every mode automatically once it has at least three key or characteristic findings at some stage.

**Comparison groups** — `D.compare`; each column is `[condition id, subtype id or '', stage letter]`.

**Physiology pairs** — `D.physiology`; each item is `[finding or process, answer, explanation]`. Answers that repeat (e.g., `'DHT'`) are offered once in the dropdown.

## Scoring

Score = (credit earned − penalties) ÷ credit possible, from 0 to 100%.

- Credit possible = sum of weights of the key and characteristic findings for the chosen condition, form and stage.
- Penalties: incompatible 2; wrong stage 1; wrong form 1; not part of this profile 1.
- Optional findings never lower the score, whether placed or not.
- A profile counts as "mastered" at 80% or higher. Change these numbers at the top of `engine.js` (`W` and `PEN`).

## After every edit

Run the tests (Node 18 or newer, no installs needed):

```
node --test tests/engine.test.js
```

The first test checks the dataset for unknown card ids, bad statuses, stages a condition doesn't offer, and unknown subtypes — the usual typos.

## Faculty view

Add `#faculty` to the page address to see flagged items (⚑) in feedback and explanations, plus a list of everything marked for review at the bottom of each mode. Currently flagged:

- **17β-HSD3 — Wolffian derivatives.** The course teaches "underdeveloped"; published case series often describe them as present. Both cards are accepted.
- **17α-hydroxylase — aldosterone.** The slide says normal, the notes and Pressbook say increased; current understanding is often low. The card is optional.
- **Familial short stature (whole condition).** Not covered in the VSC or puberty Pressbook chapters available; check against the growth lecture.

Rows marked `ref: 'EXT'` go beyond the course materials (e.g., renin in salt-wasting 21-OHD, suppressed renin in 11β-OHD, low gonadotropins in McCune-Albright). Remove them if you want the exercise limited strictly to lecture content.

## Content rules

- No exam questions, exam item numbers or exam stems appear anywhere in the app or its source.
- Use neutral terms ("typical," not "normal"; "assigned female at birth, virilizes at puberty").
