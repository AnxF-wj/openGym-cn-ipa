// The calorie side of the app: what the body spends, what the food was worth, and the gap
// between them — the number a weight-loss plan is actually steered by.
//
// Two decisions worth knowing about:
//
//   • The burn is not a guess from a table of exercises. Resting burn comes from the profile
//     (Mifflin-St Jeor), everyday movement from the activity factor, and training from the
//     workouts already logged — lib/active-energy.js turns a finished session into kcal from its
//     real start and end and the body weight on that day. So a workout ticked in this app moves
//     the budget as soon as it is saved.
//   • The budget has a floor. A deficit you can hold is worth more than a fast one, and a plan
//     that hands someone 900 kcal a day is a plan that gets abandoned in a fortnight. The floor is
//     the larger of 85% of resting burn and 1500 (men) / 1200 (women) kcal.
//
// Weight comes from the weigh-ins the app already has; nothing here asks for it twice. Height,
// age and activity are the only new fields, and they live in S.fuel.
import { activeKcal, bodyKgFor } from './active-energy.js'
import { workoutsOn } from './backfill.js'
import { lastBW } from './history.js'

const LB_PER_KG = 2.2046226218

// Labels are whole sentences rather than the words ("Light", "High") the rest of the app uses for
// other settings: those already have rows in every locale pack, and "Light" there means the light
// theme. These read as an answer to "how much do you move".
export const ACTIVITY = [
  { value: 1.2, key: 'Desk job, little walking' },
  { value: 1.375, key: 'On your feet some of the day' },
  { value: 1.55, key: 'On your feet most of the day' },
  { value: 1.725, key: 'Hard physical work' },
  { value: 1.9, key: 'Training twice a day' },
]

// What a fresh profile starts with. `days` holds one entry per date: { foods: [], water: 0 }.
export const FUEL_DEF = {
  heightCm: 0, age: 0, activity: 1.375, goalKg: 0, deficit: 500, water: 8,
}

const EMPTY_DAY = { foods: [], water: 0 }
export const fuelState = S => (S && S.fuel) || FUEL_DEF
export const dayOf = (S, iso) => (S && S.fuel && S.fuel.days && S.fuel.days[iso]) || EMPTY_DAY
export const hasProfile = S => { const f = fuelState(S); return !!(f.heightCm >= 100 && f.age > 0) }

/** Body weight in kg from the last weigh-in, or 0 when there is none. */
export function weightKg(S) {
  const b = lastBW(S)
  const w = Number(b?.w)
  if (!(w > 0)) return 0
  return S?.unit === 'lb' ? w / LB_PER_KG : w
}

/** Mifflin-St Jeor, kcal/day at rest. 0 until height and age are known. */
export function bmr(S) {
  const f = fuelState(S)
  const kg = weightKg(S)
  if (!(kg > 0) || !(f.heightCm >= 100) || !(f.age > 0)) return 0
  // 'other' sits halfway between the two constants rather than borrowing one of them.
  const sex = S?.body === 'female' ? -161 : S?.body === 'other' ? -78 : 5
  return 10 * kg + 6.25 * f.heightCm - 5 * f.age + sex
}

/** Resting burn plus everyday movement — everything except the sessions themselves. */
export function baseBurn(S) {
  const b = bmr(S)
  return b ? b * (Number(fuelState(S).activity) || 1.375) : 0
}

/** kcal the logged workouts of that day burned (lib/active-energy.js), rounded. */
export function trainedKcal(S, iso) {
  const list = workoutsOn(S, iso).filter(w => w && Number(w.end) > Number(w.start))
  return Math.round(list.reduce((sum, w) => sum + (activeKcal(w, bodyKgFor(S, w)) || 0), 0))
}

/** Everything spent that day: resting + everyday + training. */
export function burnOf(S, iso) {
  const base = baseBurn(S)
  return base ? Math.round(base + trainedKcal(S, iso)) : 0
}

/** The daily intake the plan aims for: burn minus the chosen deficit, held above the floor. */
export function budgetOf(S, iso) {
  const burn = burnOf(S, iso)
  if (!burn) return 0
  const want = burn - (Number(fuelState(S).deficit) || 500)
  return Math.round(Math.max(want, intakeFloor(S)))
}

export function intakeFloor(S) {
  const rest = bmr(S)
  const byMetabolism = rest ? rest * 0.85 : 0
  const bySex = S?.body === 'female' ? 1200 : S?.body === 'other' ? 1350 : 1500
  return Math.round(Math.max(byMetabolism, bySex))
}

export const eatenOf = (S, iso) => Math.round((dayOf(S, iso).foods || []).reduce((a, f) => a + (Number(f.k) || 0), 0))
export const proteinOf = (S, iso) => Math.round((dayOf(S, iso).foods || []).reduce((a, f) => a + (Number(f.p) || 0), 0))
export const carbsOf = () => 0

/** Protein to aim for: 1.4 g per kg of body weight, the range that holds muscle in a deficit. */
export const proteinTarget = S => Math.round(weightKg(S) * 1.4)

/** Everything spent minus everything eaten. Negative means the day is over budget. */
export function deficitOf(S, iso) {
  const burn = burnOf(S, iso)
  if (!burn) return 0
  return Math.round(burn - eatenOf(S, iso))
}

/** How far through the budget the day is, 0–1+ (the ring reads it). */
export function spentShare(S, iso) {
  const budget = budgetOf(S, iso)
  return budget ? eatenOf(S, iso) / budget : 0
}

// ---------------------------------------------------------------------------------------------
// Weight trend
//
// A least-squares slope over the recent weigh-ins, in kg per week. Day-to-day weight moves with
// salt, water and the last meal far more than it moves with fat, so the slope is what the numbers
// on the scale actually say — a single weigh-in says almost nothing.
export const TREND_DAYS = 28

export function trendKgPerWeek(S, days = TREND_DAYS) {
  const list = (Array.isArray(S?.bodyweight) ? S.bodyweight : []).filter(b => b && b.d && Number(b.w) > 0)
  if (list.length < 4) return null
  const toKg = v => (S?.unit === 'lb' ? v / LB_PER_KG : v)
  const newest = list.reduce((m, b) => (b.d > m ? b.d : m), list[0].d)
  const cut = new Date(newest + 'T00:00:00')
  cut.setDate(cut.getDate() - days)
  const iso = d => d.toISOString().slice(0, 10)
  const recent = list.filter(b => b.d > iso(cut))
  if (recent.length < 4) return null
  const xs = recent.map(b => Date.parse(b.d + 'T00:00:00') / 86400000)
  const ys = recent.map(b => toKg(Number(b.w)))
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length
  const my = ys.reduce((a, b) => a + b, 0) / ys.length
  let num = 0, den = 0
  for (let i = 0; i < xs.length; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2 }
  if (!den) return null
  return (num / den) * 7
}

/**
 * When the goal weight is reached at the current slope, as { weeks, date } — or null when there
 * is no goal, no weight, or the slope is flat or going the wrong way.
 */
export function projection(S, from = new Date()) {
  const kg = weightKg(S)
  const goal = Number(fuelState(S).goalKg) || 0
  const rate = trendKgPerWeek(S)
  if (!(kg > 0) || !(goal > 0) || rate == null || rate >= -0.05) return null
  if (kg <= goal) return { weeks: 0, date: from }
  const weeks = (kg - goal) / -rate
  if (weeks > 520) return null
  const date = new Date(from.getTime() + weeks * 7 * 86400000)
  return { weeks, date }
}

// ---------------------------------------------------------------------------------------------
// Advice
//
// Written as data, not prose: each entry is a title and a body with the day's real numbers already
// in it, so the screen reads like someone looked at the log rather than at a poster. `tone` picks
// the dot colour (good / info / warn / bad). Sorted by weight, highest first, and the screen shows
// the top few — a wall of warnings is the same as no warnings.

export function buildAdvice(S, iso, text) {
  const out = []
  const add = (weight, tone, key, body) => out.push({ weight, tone, title: text(key), body })
  const eaten = eatenOf(S, iso)
  const budget = budgetOf(S, iso)
  const deficit = deficitOf(S, iso)
  const target = Number(fuelState(S).deficit) || 500
  const protein = proteinOf(S, iso)
  const proteinGoal = proteinTarget(S)
  const water = dayOf(S, iso).water || 0
  const trend = trendKgPerWeek(S)
  const trained = trainedKcal(S, iso)

  if (!hasProfile(S)) {
    add(100, 'info', 'Set your height and age to start the count',
      text('Resting burn needs four numbers. Weight comes from your weigh-ins, so it is height, age and how much you move that are missing.'))
    return out
  }

  if (eaten === 0) {
    add(60, 'info', 'Nothing logged yet today',
      text('The budget is {0} kcal. Logging what you eat is the whole trick — the gap is only a number once the food is in.', budget))
    return out
  }

  if (deficit < 0) {
    add(95, 'bad', '{0} kcal over the budget',
      text('Not a disaster — one day is a day. Go back to the budget tomorrow rather than trying to earn it back with a run; that trade rarely ends well.', Math.abs(deficit)))
  } else if (deficit > target * 1.9) {
    add(88, 'warn', 'A {0} kcal gap is {1}× the plan',
      text('Bigger is not better. Past a point the body slows down, muscle goes with the fat, and the week after tends to undo it. Eat up to the budget tomorrow.', deficit, (deficit / target).toFixed(1)))
  } else if (deficit >= target * 0.9) {
    add(30, 'good', 'On target: a {0} kcal gap', text('This is the pace that holds. Same again tomorrow, and the scale will agree in about a week.', deficit))
  } else {
    add(40, 'info', '{0} kcal short of the plan', text('The gap is {1}; the plan is {2}. Fine early in the day, worth closing by dinner.', target - deficit, deficit, target))
  }

  if (protein < proteinGoal * 0.75) {
    add(70, 'warn', 'Protein: {0} of {1} g', text('A deficit without protein takes muscle with the fat. {2} g of chicken breast is about 40 g, two eggs and a pot of yoghurt about 25 g.', protein, proteinGoal, Math.round((proteinGoal - protein) / 0.31)))
  }

  if (water < 4) {
    add(25, 'info', 'Water: {0} of {1} glasses', text('Thirst reads as hunger more often than people expect, and it shows up on the scale the next morning either way.', water, fuelState(S).water || 8))
  }

  if (trend != null && trend < -1.1) {
    add(65, 'warn', 'Losing {0} kg a week', text('Faster than about 1% of body weight a week is where muscle leaves with the fat. Eat a little more on training days.', Math.abs(trend).toFixed(1)))
  } else if (trend != null && trend > 0.3) {
    add(68, 'warn', 'The trend is up {0} kg a week', text('Two weeks of this is a trend, not water. The gap on the screen is what to look at, not the scale.', trend.toFixed(1)))
  } else if (trend != null && Math.abs(trend) <= 0.1) {
    add(55, 'info', 'The scale has not moved in a month', text('A plateau is usually portions drifting, not metabolism. Log every meal for a week — the number that is missing is always the one you did not count.'))
  }

  if (trained > 0) {
    add(20, 'good', 'Training added {0} kcal to the budget', text('Earned, not borrowed: the budget already includes it, so there is nothing extra to “eat back”.', trained))
  }

  const goal = Number(fuelState(S).goalKg) || 0
  if (goal > 0 && weightKg(S) > 0) {
    const left = weightKg(S) - goal
    if (left <= 0) add(5, 'good', 'Goal reached', text('Hold it for a month before setting the next one — the weight that stays off is the one you kept.'))
    else add(8, 'info', '{0} kg to go', text('At the current slope that is about {1}.', left.toFixed(1), projection(S) ? text('{0} weeks', Math.round(projection(S).weeks)) : text('not yet a number')))
  }

  return out.sort((a, b) => b.weight - a.weight)
}
