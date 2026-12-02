import { describe, it, expect } from 'vitest'
import {
  bmr, tdee, budgetOf, burnFromWorkouts, intakeOf, proteinOf, vegOf, byMeal,
  trendKgPerWeek, projection, avgDeficit, adviceFor, toKg, fromKg, deficitOf,
} from './nutrition.js'

const profile = { sex: 'male', cm: 178, age: 32, activity: 1.375 }

describe('bmr', () => {
  it('matches Mifflin-St Jeor for men', () => {
    // 10*80 + 6.25*178 - 5*32 + 5
    expect(bmr(profile, 80)).toBeCloseTo(1757.5, 1)
  })
  it('uses the female constant', () => {
    expect(bmr({ ...profile, sex: 'female' }, 80)).toBeCloseTo(1591.5, 1)
  })
  it('splits the difference when sex is not given', () => {
    const m = bmr(profile, 80), f = bmr({ ...profile, sex: 'female' }, 80)
    expect(bmr({ ...profile, sex: 'other' }, 80)).toBeCloseTo((m + f) / 2, 1)
  })
  it('never returns an unusable floor', () => {
    expect(bmr(profile, 20)).toBeGreaterThan(800)
  })
  it('scales with activity, not with bmr', () => {
    expect(tdee(2000, 1.55)).toBeCloseTo(3100, 6)
    expect(tdee(2000, null)).toBeCloseTo(2750, 6)   // default 1.375
  })
})

describe('budgetOf', () => {
  it('subtracts the deficit from expenditure', () => {
    const b = budgetOf({ bmrVal: 1800, activity: 1.5, deficit: 500, sex: 'male' })
    expect(b.spend).toBeCloseTo(2700, 6)
    expect(b.target).toBeCloseTo(2200, 6)
    expect(b.clamped).toBe(false)
  })

  it('clamps to the male floor instead of handing out a starvation budget', () => {
    // 55 kg woman, 750 deficit: 1189 * 1.375 - 750 = 885, under both limits
    const b = budgetOf({ bmrVal: 1189, activity: 1.375, deficit: 750, sex: 'female' })
    expect(b.target).toBeCloseTo(1200, 6)
    expect(b.clamped).toBe(true)
    expect(b.floor).toBeCloseTo(1200, 6)
  })

  it('never drops below 85% of basal rate', () => {
    const b = budgetOf({ bmrVal: 2400, activity: 1.2, deficit: 750, sex: 'male' })
    expect(b.target).toBeGreaterThanOrEqual(2400 * 0.85)
  })
})

describe('burnFromWorkouts', () => {
  const at = (iso, hours) => ({ d: iso, start: 0, end: hours * 3600000, entries: [{ target: { mode: 'reps' } }] })

  it('counts a finished session by its real duration', () => {
    expect(burnFromWorkouts([at('2026-12-02', 1)], '2026-12-02', 80)).toBeCloseTo(400, 6)
  })
  it('ignores other days and unfinished sessions', () => {
    expect(burnFromWorkouts([at('2026-12-01', 1)], '2026-12-02', 80)).toBe(0)
    expect(burnFromWorkouts([{ d: '2026-12-02', start: 5, end: 0 }], '2026-12-02', 80)).toBe(0)
  })
  it('caps a forgotten timer at four hours', () => {
    expect(burnFromWorkouts([at('2026-12-02', 9)], '2026-12-02', 80)).toBeCloseTo(5 * 80 * 4, 6)
  })
  it('burns hotter for a cardio-only session', () => {
    const w = { d: '2026-12-02', start: 0, end: 3600000, entries: [{ target: { mode: 'cardio' } }] }
    expect(burnFromWorkouts([w], '2026-12-02', 80)).toBeCloseTo(7.5 * 80, 6)
  })
})

describe('day totals', () => {
  const day = {
    foods: [
      { name: '米饭', g: 150, kcal: 174, p: 4, meal: 'Lunch', c: '主食' },
      { name: '鸡胸肉', g: 150, kcal: 200, p: 45, meal: 'Lunch', c: '蛋白' },
      { name: '西兰花', g: 200, kcal: 68, p: 6, meal: 'Lunch', c: '蔬菜' },
    ],
  }
  it('sums calories', () => expect(intakeOf(day)).toBe(442))
  it('sums protein', () => expect(proteinOf(day)).toBe(55))
  it('sums vegetables by grams', () => expect(vegOf(day)).toBe(200))
  it('filters by meal', () => expect(byMeal(day, 'Lunch')).toHaveLength(3))
  it('treats a missing day as empty', () => {
    expect(intakeOf(undefined)).toBe(0)
    expect(proteinOf(null)).toBe(0)
  })
  it('signs the deficit from expenditure down to intake', () => {
    expect(deficitOf(442, 2400)).toBe(1958)
    expect(deficitOf(2600, 2400)).toBe(-200)
  })
})

describe('weight handling', () => {
  it('converts pounds before doing any energy maths', () => {
    expect(toKg(180, 'lb')).toBeCloseTo(81.65, 1)
    expect(toKg(80, 'kg')).toBe(80)
    expect(fromKg(81.65, 'lb')).toBeCloseTo(180, 0)
  })

  it('fits a slope in kg/week from daily weigh-ins', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({
      d: `2026-11-${String(20 + i).padStart(2, '0')}`, w: 82 - i * 0.1,   // −0.1 kg/day
    }))
    expect(trendKgPerWeek(points, 'kg')).toBeCloseTo(-0.7, 5)
  })
  it('refuses a trend from too few points', () => {
    expect(trendKgPerWeek([{ d: '2026-12-01', w: 80 }], 'kg')).toBeNull()
  })
})

describe('projection', () => {
  it('turns a deficit into a date', () => {
    const p = projection({ kgNow: 82, kgTarget: 75, perDay: 500 })
    expect(p.days).toBe(Math.round((7 * 7700) / 500))
    expect(p.weeks).toBeGreaterThan(15)
  })
  it('returns nothing at or past the goal', () => {
    expect(projection({ kgNow: 75, kgTarget: 75, perDay: 500 })).toBeNull()
    expect(projection({ kgNow: 74, kgTarget: 75, perDay: 500 })).toBeNull()
  })
  it('returns nothing without a usable pace', () => {
    expect(projection({ kgNow: 82, kgTarget: 75, perDay: 0 })).toBeNull()
    expect(projection({ kgNow: 82, kgTarget: 75, perDay: -300 })).toBeNull()
  })
})

describe('avgDeficit', () => {
  const days = {
    '2026-12-01': { foods: [{ kcal: 2000 }] },
    '2026-12-02': { foods: [] },                      // nothing logged — must not count
    '2026-11-30': { foods: [{ kcal: 2200 }] },
  }
  it('averages only the days with food in them', () => {
    const r = avgDeficit(days, 7, () => 2700)
    expect(r.n).toBe(2)
    expect(r.avg).toBeCloseTo((700 + 500) / 2, 6)
  })
  it('returns null when nothing was ever logged', () => {
    expect(avgDeficit({}, 7, () => 2700)).toBeNull()
  })
})

describe('adviceFor', () => {
  const base = {
    bmrVal: 1757, spend: 2600, intake: 2000, eaten: 2000, protein: 120,
    veg: 300, kgNow: 80, deficit: 600, targetDeficit: 500, hours: 21,
    trend: -0.4, avg: { avg: 480, n: 5 },
  }

  it('says nothing but the target line on a normal day', () => {
    const a = adviceFor(base)
    expect(a).toHaveLength(1)
    expect(a[0].tone).toBe('good')
  })
  it('holds the target line back until the day is nearly over', () => {
    expect(adviceFor({ ...base, hours: 14 })).toHaveLength(0)
  })
  it('flags eating under basal rate', () => {
    const a = adviceFor({ ...base, eaten: 900, intake: 900 })
    expect(a[0].tone).toBe('warn')
    expect(a[0].title).toMatch(/basal/i)
  })
  it('flags a deficit far past target', () => {
    const a = adviceFor({ ...base, deficit: 1500, intake: 1100, eaten: 1100 })
    expect(a.some(x => /2\.4×|2\.5×|×/.test(x.title))).toBe(true)
  })
  it('flags going over expenditure', () => {
    const a = adviceFor({ ...base, intake: 2900, eaten: 2900, deficit: -300 })
    expect(a.some(x => x.tone === 'bad')).toBe(true)
  })
  it('states the protein shortfall in grams', () => {
    const a = adviceFor({ ...base, protein: 40 })
    const p = a.find(x => /protein short/i.test(x.title))
    expect(p).toBeTruthy()
    expect(p.title).toMatch(/72 g/)         // 80 * 1.4 - 40
  })
  it('warns about losing faster than 1.2 kg a week', () => {
    expect(adviceFor({ ...base, trend: -1.6 })[0].title).toMatch(/kg a week/)
  })
  it('sorts by priority and never leaks NaN', () => {
    const a = adviceFor({ ...base, eaten: 800, intake: 800, protein: 10, veg: 0, trend: -1.8 })
    expect(a.length).toBeGreaterThan(2)
    expect(a.every((x, i) => i === 0 || a[i - 1].p >= x.p)).toBe(true)
    expect(a.some(x => /NaN|undefined/.test(x.title + x.body))).toBe(false)
  })
})
