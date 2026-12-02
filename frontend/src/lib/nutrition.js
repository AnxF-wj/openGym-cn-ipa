// Energy accounting for the nutrition screen.
//
// Everything here is pure: it takes plain numbers and returns plain numbers, so the same
// code is testable in vitest and can be read without knowing the store. The store shape it
// expects is described next to each entry point.
//
// The one deliberate simplification: this is a trend instrument, not a lab. A deficit carried
// over weeks moves weight; a deficit guessed wrong by 8% on a single chicken breast does not.
// Hence per-100 g food values, a single MET for resistance training, and no attempt to model
// thermic effect or NEAT drift.

export const KCAL_PER_KG = 7700          // energy in a kg of body mass, the classic 7700 kcal/kg

// Multipliers applied to BMR to get daily total expenditure. The labels are the ones people
// recognise from every TDEE calculator; the hints say what they actually mean in sessions/week.
export const ACTIVITY = [
  { v: 1.2, label: 'Sedentary', hint: 'desk job, little walking' },
  { v: 1.375, label: 'Light', hint: '1–2 sessions a week' },
  { v: 1.55, label: 'Moderate', hint: '3–4 sessions a week' },
  { v: 1.725, label: 'High', hint: '5–6 sessions a week' },
  { v: 1.9, label: 'Athlete', hint: 'daily training plus manual work' },
]

// Deficit choices. 500 is the usual 0.5 kg/week; 250 is the "barely notice it" pace that
// survives a bad week; 750 is as far as this app will go without a warning.
export const DEFICITS = [250, 500, 750]

// Resistance training sits around 5 METs: between walking (3.5) and running (8). Sets are
// interspersed with rest, so treating a whole session as continuous moderate work overstates
// it slightly — which is the safe direction, since the number feeds a deficit, not a reward.
const MET_STRENGTH = 5
// Cardio entries in a routine are logged with a duration too; they run hotter.
const MET_CARDIO = 7.5

export const DEFAULT_FUEL = {
  cm: 175, age: 30, sex: 'male', activity: 1.375, deficit: 500,
  waterGoal: 8, days: {},
}

export const isLb = unit => unit === 'lb'
export const toKg = (w, unit) => (isLb(unit) ? w * 0.45359237 : w)
export const fromKg = (kg, unit) => (isLb(unit) ? kg / 0.45359237 : kg)

/* ------------------------------------------------------------------ energy -- */

// Mifflin-St Jeor — the formula with the least bias across body types in the validation
// studies, and the one every serious calculator converged on. `other` splits the difference
// rather than pretending the sex constant doesn't exist.
export function bmr({ sex, cm, age }, kg) {
  const base = 10 * kg + 6.25 * cm - 5 * age
  const sexTerm = sex === 'female' ? -161 : sex === 'other' ? -78 : 5
  return Math.max(800, base + sexTerm)
}

export const tdee = (bmrVal, activity) => bmrVal * (activity || 1.375)

// Burned by the workouts actually logged on a day. Duration is the real one: `end - start`
// from the finished session, so a 40-minute session that ran long is counted long. Sessions
// without a duration (imported history) are skipped rather than guessed at.
export function burnFromWorkouts(workouts, iso, kg) {
  let kcal = 0
  for (const w of workouts || []) {
    if (w.d !== iso) continue
    const ms = (w.end || 0) - (w.start || 0)
    if (!(ms > 0)) continue
    const hours = Math.min(ms, 4 * 3600 * 1000) / 3600000   // a 9-hour "session" is a forgotten timer
    const cardio = (w.entries || []).length && (w.entries || []).every(e => e.target && e.target.mode === 'cardio')
    kcal += (cardio ? MET_CARDIO : MET_STRENGTH) * kg * hours
  }
  return kcal
}

/* --------------------------------------------------------------- the day -- */

export const intakeOf = day => (day?.foods || []).reduce((n, f) => n + (f.kcal || 0), 0)
export const proteinOf = day => (day?.foods || []).reduce((n, f) => n + (f.p || 0), 0)
export const vegOf = day => (day?.foods || []).filter(f => f.c === '蔬菜').reduce((n, f) => n + (f.g || 0), 0)
export const byMeal = (day, meal) => (day?.foods || []).filter(f => f.meal === meal)

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack']

// Intake budget: expenditure minus the deficit you asked for, with a floor. The floor is the
// point of this function — a 750 kcal deficit against a 1900 kcal expenditure would put a
// 80 kg man on 1150 kcal, which is below his own basal rate and not something an app should
// hand out silently. Either limit clamps it: never under 85% of BMR, never under 1500 (men) /
// 1200 (women).
export function budgetOf({ bmrVal, activity, deficit, sex }) {
  const spend = tdee(bmrVal, activity)
  const floor = Math.max(sex === 'female' ? 1200 : 1500, bmrVal * 0.85)
  const raw = spend - deficit
  const target = Math.max(floor, raw)
  return { spend, target, floor, clamped: raw < floor }
}

export const deficitOf = (intake, spend) => spend - intake

/* ------------------------------------------------------------ the trend -- */

// Weight change from the last n days of weigh-ins, as kg/week. Least-squares slope rather
// than first-minus-last, because one salty dinner should not define the direction of a month.
export function trendKgPerWeek(points, unit, days = 14) {
  const pts = (points || []).slice(-days)
  if (pts.length < 3) return null
  const t0 = new Date(pts[0].d + 'T12:00:00').getTime()
  const xs = pts.map(p => (new Date(p.d + 'T12:00:00').getTime() - t0) / 86400000)
  const ys = pts.map(p => toKg(p.w, unit))
  const n = xs.length
  const mx = xs.reduce((a, b) => a + b, 0) / n
  const my = ys.reduce((a, b) => a + b, 0) / n
  let num = 0, den = 0
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2 }
  if (!den) return null
  return (num / den) * 7
}

// Average deficit across the days that were actually logged. Days with no food are left out:
// counting them as zero intake would report a heroic deficit that never happened.
export function avgDeficit(days, nDays, spendOf) {
  let sum = 0, n = 0
  for (const [iso, day] of Object.entries(days || {})) {
    if (!(day?.foods || []).length) continue
    sum += spendOf(iso) - intakeOf(day)
    n++
    if (n >= nDays) break
  }
  return n ? { avg: sum / n, n } : null
}

// When the goal lands at the pace actually being run, and when it would land at the pace the
// goal date demands. Both are dates, so the two can be compared.
export function projection({ kgNow, kgTarget, perDay }) {
  if (!kgNow || !kgTarget || !(perDay > 0)) return null
  const kg = kgNow - kgTarget
  if (kg <= 0) return null
  const days = Math.round((kg * KCAL_PER_KG) / perDay)
  const d = new Date()
  d.setDate(d.getDate() + days)
  return { days, date: d, weeks: days / 7 }
}

/* -------------------------------------------------------------- advice -- */

// Rules, not a model. Each one fires only on a number that is actually present, carries that
// number in the text, and says what to do next. Ordered by how much it matters right now.
export function adviceFor(s) {
  const out = []
  const add = (p, tone, title, body) => out.push({ p, tone, title, body })

  if (s.eaten > 0 && s.eaten < s.bmrVal * 0.7) {
    add(96, 'warn', 'Eating under your basal rate',
      `${Math.round(s.eaten)} kcal today is below the ${Math.round(s.bmrVal)} your body burns at rest. One day is fine; a run of them costs muscle and slows the scale down.`)
  }
  if (s.eaten > 0 && s.deficit > s.targetDeficit * 1.9 && s.hours >= 15) {
    add(90, 'warn', `A ${Math.round(s.deficit)} kcal gap — ${(s.deficit / s.targetDeficit).toFixed(1)}× your target`,
      'A bigger gap is not a better day. Metabolism adapts and training quality drops. Eat back to budget tomorrow rather than compensating today.')
  }
  if (s.eaten > 0 && s.intake > s.spend && s.hours >= 15) {
    add(86, 'bad', `${Math.round(s.intake - s.spend)} kcal over expenditure`,
      `You spent ${Math.round(s.spend)} and ate ${Math.round(s.intake)}. One day over is noise — the week is what moves. Log tomorrow honestly and carry on.`)
  }
  if (s.kgNow && s.protein < s.kgNow * 1.4 && s.hours >= 14) {
    const need = Math.round(s.kgNow * 1.4 - s.protein)
    add(78, 'info', `${need} g of protein short`,
      `${Math.round(s.protein)} g so far against ${Math.round(s.kgNow * 1.4)} g for ${s.kgNow.toFixed(1)} kg body weight. 150 g chicken breast is 36 g; two eggs plus a pot of Greek yogurt is 28 g.`)
  }
  if (s.veg < 150 && s.hours >= 16) {
    add(56, 'info', 'Very little vegetable today',
      `${Math.round(s.veg)} g logged. Vegetables are the cheapest way to feel fed at a low calorie cost — 300 g of greens is under 80 kcal.`)
  }
  if (s.avg && s.avg.n >= 3 && s.targetDeficit) {
    const pace = s.avg.avg
    if (pace < s.targetDeficit * 0.55 && s.hours >= 15) {
      add(62, 'info', `Your real pace is ${Math.round(pace)} kcal/day`,
        `The target is ${Math.round(s.targetDeficit)}. At the current pace the goal lands later than planned — either trim ~${Math.round(s.targetDeficit - pace)} kcal a day or add a session.`)
    }
  }
  if (s.trend != null && s.trend < -1.2) {
    add(70, 'warn', `Losing ${Math.abs(s.trend).toFixed(1)} kg a week`,
      'Faster than 1% of body weight per week is where lean mass starts going with the fat. Raise intake by about 200 kcal.')
  }
  if (s.trend != null && Math.abs(s.trend) < 0.1 && s.avg && s.avg.n >= 5 && s.targetDeficit) {
    add(64, 'info', 'The scale has not moved in two weeks',
      'If you are hitting the deficit, the likely culprits are portion drift or under-logging. Log a normal week at full detail before cutting further.')
  }
  if (!s.eaten && s.hours >= 13) {
    add(40, 'info', 'Nothing logged yet today',
      'Log what you have eaten so far — the deficit below is only as good as the record behind it.')
  }
  if (s.eaten > 0 && s.deficit >= s.targetDeficit * 0.9 && s.deficit <= s.targetDeficit * 1.9 && s.hours >= 20) {
    add(34, 'good', 'On target today',
      `A ${Math.round(s.deficit)} kcal gap against a ${Math.round(s.targetDeficit)} target. Do not reward it with food — that is how a week of work disappears in one evening.`)
  }
  return out.sort((a, b) => b.p - a.p)
}
