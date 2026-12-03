// @vitest-environment happy-dom
import React, { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRoot } from 'react-dom/client'
import { useStore } from '../store/useStore.js'
import Fuel, { FoodSheet, EditSheet } from './Fuel.jsx'
import {
  bmr, baseBurn, budgetOf, eatenOf, proteinOf, proteinTarget, deficitOf, trainedKcal,
  intakeFloor, trendKgPerWeek, projection, buildAdvice, hasProfile, weightKg, FUEL_DEF,
} from '../lib/fuel.js'
import { searchFoods, FOODS } from '../lib/fuel-foods.js'
import { todayISO } from '../lib/format.js'
import { fuelText } from '../lib/fuel-text.js'

const nav = vi.fn()
vi.mock('react-router-dom', () => ({ useNavigate: () => nav }))

// The screen always draws today, so the fixture has to be today as well: a hard-coded date made
// the whole suite go red the morning after it was written.
const DAY = todayISO()
const at = (h, m = 0) => { const d = new Date(DAY + 'T00:00:00'); d.setHours(h, m, 0, 0); return d.getTime() }

// A profile with a real weigh-in, one finished session and a breakfast in it.
const profile = {
  ...useStore.getState().S,
  unit: 'kg',
  body: 'male',
  bodyweight: [{ d: '2026-11-14', w: 84.6 }, { d: '2026-11-20', w: 84 }, { d: '2026-11-27', w: 82.4 }, { d: '2026-12-01', w: 81.9 }],
  workouts: [{ d: DAY, id: 'w1', start: at(9), end: at(10), ex: [] }],
  fuel: {
    ...FUEL_DEF, heightCm: 178, age: 32, activity: 1.375, goalKg: 74.5, deficit: 500, water: 8,
    days: { [DAY]: { foods: [{ id: 'a', n: '米饭', k: 232, p: 5.2, g: 200, meal: 'Breakfast' }], water: 2 } },
  },
}

describe('the calorie arithmetic', () => {
  it('runs Mifflin-St Jeor on the last weigh-in', () => {
    // 10*81.9 + 6.25*178 - 5*32 + 5
    expect(Math.round(bmr(profile))).toBe(Math.round(10 * 81.9 + 6.25 * 178 - 160 + 5))
    expect(weightKg(profile)).toBe(81.9)
  })

  it('reads body weight in pounds as kilograms', () => {
    const lb = { ...profile, unit: 'lb', bodyweight: [{ d: '2026-12-01', w: 180 }] }
    expect(weightKg(lb)).toBeCloseTo(81.65, 1)
  })

  it('needs height and age before it will answer', () => {
    expect(hasProfile({ ...profile, fuel: { ...FUEL_DEF } })).toBe(false)
    expect(bmr({ ...profile, fuel: { ...profile.fuel, heightCm: 0 } })).toBe(0)
    expect(budgetOf({ ...profile, fuel: { ...profile.fuel, age: 0 } }, DAY)).toBe(0)
  })

  it('counts the finished workout into the burn', () => {
    // The session has no exercises in it, so lib/active-energy.js counts it as "other workout"
    // (4.5 MET) for its real hour, minus the 1 MET the body would have spent sitting still.
    expect(trainedKcal(profile, DAY)).toBe(Math.round(3.5 * 81.9))
    expect(baseBurn(profile)).toBeCloseTo(bmr(profile) * 1.375, 5)
    // a workout with no end is not a workout
    expect(trainedKcal({ ...profile, workouts: [{ d: DAY, start: at(9) }] }, DAY)).toBe(0)
  })

  it('holds the budget above the floor', () => {
    // the larger of 85% of resting burn and the sex's own floor
    expect(intakeFloor(profile)).toBe(Math.max(Math.round(bmr(profile) * 0.85), 1500))
    expect(intakeFloor({ ...profile, body: 'female' })).toBeGreaterThanOrEqual(1200)
    const hungry = { ...profile, fuel: { ...profile.fuel, deficit: 4000 } }
    expect(budgetOf(hungry, DAY)).toBe(intakeFloor(hungry))
    expect(budgetOf(profile, DAY)).toBe(Math.max(intakeFloor(profile), Math.round(baseBurn(profile) + trainedKcal(profile, DAY) - 500)))
  })

  it('subtracts what was eaten', () => {
    expect(eatenOf(profile, DAY)).toBe(232)
    expect(proteinOf(profile, DAY)).toBe(5)
    expect(proteinTarget(profile)).toBe(Math.round(81.9 * 1.4))
    expect(deficitOf(profile, DAY)).toBe(Math.round(baseBurn(profile) + trainedKcal(profile, DAY)) - 232)
  })

  it('leaves a day with no food and no entry alone', () => {
    expect(eatenOf(profile, '2020-01-01')).toBe(0)
    expect(deficitOf(profile, DAY)).toBeGreaterThan(0)
  })

  it('reads the trend off the weigh-ins, in kg per week', () => {
    const rate = trendKgPerWeek(profile)
    expect(rate).toBeLessThan(0)
    // 84 → 81.9 over 11 days is about −1.3 kg a week
    expect(rate).toBeGreaterThan(-2.2)
    expect(rate).toBeLessThan(-0.5)
  })

  it('will not project without a slope', () => {
    expect(projection({ ...profile, bodyweight: [] })).toBeNull()
    expect(projection({ ...profile, fuel: { ...profile.fuel, goalKg: 0 } })).toBeNull()
  })

  it('projects a date when the slope and the goal are both real', () => {
    const p = projection(profile)
    expect(p.weeks).toBeGreaterThan(0)
    expect(p.date.getTime()).toBeGreaterThan(Date.now())
  })

  it('says something specific about a normal day', () => {
    const list = buildAdvice(profile, DAY, fuelText)
    expect(list.length).toBeGreaterThan(0)
    expect(list.some(a => /\d/.test(a.title + a.body))).toBe(true)
    expect(list.every(a => !/NaN|undefined/.test(a.title + a.body))).toBe(true)
  })

  it('asks for the profile instead of guessing when it has none', () => {
    const list = buildAdvice({ ...profile, fuel: { ...FUEL_DEF } }, DAY, fuelText)
    expect(list).toHaveLength(1)
    expect(list[0].body).toMatch(/height|weight/i)
  })
})

describe('the food table', () => {
  it('carries energy and protein per 100 g', () => {
    expect(FOODS.length).toBeGreaterThan(80)
    // zero is a real answer: diet cola and sparkling water are in the table on purpose
    expect(FOODS.every(f => f.k >= 0 && f.p >= 0 && f.g > 0)).toBe(true)
    expect(FOODS.filter(f => f.k > 0).length).toBeGreaterThan(80)
  })

  it('searches by name and by category', () => {
    expect(searchFoods('鸡').length).toBeGreaterThan(0)
    expect(searchFoods('米饭').some(f => f.n === '米饭')).toBe(true)
    expect(searchFoods('').length).toBeGreaterThan(0)
    expect(searchFoods('zzz-nothing').length).toBe(0)
  })
})

// ---------------------------------------------------------------------------------------------
let host, root
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove() })

const mount = S => {
  useStore.setState({ S, user: null })
  act(() => root.render(<Fuel />))
}
const text = () => host.textContent.replace(/\s+/g, ' ')

describe('the calories screen', () => {
  it('asks for height and age before it counts anything', () => {
    mount({ ...profile, fuel: { ...FUEL_DEF } })
    expect(text()).toMatch(/height and age/i)
    expect(host.querySelector('.fuel-hero-num')).toBeFalsy()
  })

  it('shows the gap, the budget and the burn', () => {
    mount(profile)
    const hero = host.querySelector('.fuel-hero-num')
    expect(hero).toBeTruthy()
    // the screen formats thousands (2,498), so compare the digits, not the string
    const digits = el => el.replace(/[^\d]/g, '')
    expect(digits(hero.textContent)).toBe(String(deficitOf(profile, DAY)))
    expect(digits(text())).toContain(String(budgetOf(profile, DAY)))
  })

  it('names the three parts of the burn', () => {
    mount(profile)
    expect(text()).toMatch(/Resting burn/)
    expect(text()).toMatch(/Training logged/)
  })

  it('lists what was eaten under its meal', () => {
    mount(profile)
    expect(text()).toContain('米饭')
    expect(text()).toContain('Breakfast')
  })

  it('tracks the day as food is added and taken away', () => {
    mount(profile)
    const before = eatenOf(useStore.getState().S, DAY)
    act(() => {
      useStore.getState().update(s => {
        s.fuel.days[DAY].foods.push({ id: 'b', n: '鸡蛋', k: 143, p: 12.6, g: 100, meal: 'Lunch' })
      })
    })
    expect(eatenOf(useStore.getState().S, DAY)).toBe(before + 143)
    act(() => root.render(<Fuel />))
    expect(text()).toContain('鸡蛋')
    expect(text()).toContain(String(before + 143))

    act(() => {
      useStore.getState().update(s => { s.fuel.days[DAY].foods = s.fuel.days[DAY].foods.filter(f => f.id !== 'b') })
    })
    expect(eatenOf(useStore.getState().S, DAY)).toBe(before)
  })

  it('creates the day on first write, from a state with no fuel at all', () => {
    const bare = { ...profile, fuel: undefined }
    mount(bare)
    act(() => {
      useStore.getState().update(s => {
        if (!s.fuel) s.fuel = { ...FUEL_DEF, days: {} }
        s.fuel.days[DAY] = { foods: [], water: 0 }
        s.fuel.days[DAY].foods.push({ id: 'z', n: '酸奶', k: 89, p: 5, g: 150, meal: 'Snack' })
      })
    })
    expect(eatenOf(useStore.getState().S, DAY)).toBe(89)
  })

  it('never leaves a number as NaN', () => {
    mount({ ...profile, bodyweight: [], workouts: [] })
    expect(text()).not.toMatch(/NaN|undefined/)
  })
})

// ---------------------------------------------------------------------------------------------
// The portion screen. It used to be a field under the ninety-food list, which on a phone was
// below the fold: the food went in at its default weight because nobody ever saw the field.
const click = el => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
const button = (label, within = host) =>
  [...within.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(label))

describe('the portion screen', () => {
  const close = vi.fn()
  const open = () => {
    useStore.setState({ S: profile, user: null })
    act(() => root.render(<FoodSheet close={close} iso={DAY} meal="Lunch" />))
  }
  beforeEach(() => close.mockClear())

  it('replaces the list with the grams as soon as a food is picked', () => {
    open()
    expect(host.querySelectorAll('.fuel-pick').length).toBeGreaterThan(10)
    click(button('紫薯'))
    expect(host.querySelectorAll('.fuel-pick').length).toBe(0)
    // 紫薯 is 82 kcal per 100 g and the tap lands on 150 g, so the first screen already says 123
    expect(host.querySelector('.fuel-graminput').value).toBe('150')
    expect(host.querySelector('.fuel-gramsum').textContent).toContain('123')
  })

  it('reads the grams back out of the field, not the food default', () => {
    open()
    click(button('紫薯'))
    click(button('200 g'))
    expect(host.querySelector('.fuel-graminput').value).toBe('200')
    expect(host.querySelector('.fuel-gramsum').textContent).toContain('164')
    click(button('Add'))
    const logged = useStore.getState().S.fuel.days[DAY].foods.at(-1)
    expect(logged).toMatchObject({ n: '紫薯', g: 200, k: 164, meal: 'Lunch' })
    expect(close).toHaveBeenCalled()
  })

  it('steps the grams in tens', () => {
    open()
    click(button('紫薯'))
    click(host.querySelector('[aria-label="10 g more"]'))
    expect(host.querySelector('.fuel-graminput').value).toBe('160')
    click(host.querySelector('[aria-label="10 g less"]'))
    click(host.querySelector('[aria-label="10 g less"]'))
    expect(host.querySelector('.fuel-graminput').value).toBe('140')
  })

  it('goes back to the list without logging anything', () => {
    open()
    click(button('紫薯'))
    click(button('Pick another'))
    expect(host.querySelectorAll('.fuel-pick').length).toBeGreaterThan(10)
    expect(useStore.getState().S.fuel.days[DAY].foods).toHaveLength(1)
  })
})

describe('editing what is already logged', () => {
  it('rescales from the per-100 g rates, not from the rounded total', () => {
    const seeded = {
      ...profile,
      fuel: {
        ...profile.fuel,
        days: { [DAY]: { foods: [{ id: 'e1', n: '紫薯', k: 123, p: 2.4, g: 150, meal: 'Breakfast', k100: 82, p100: 1.6 }], water: 0 } },
      },
    }
    useStore.setState({ S: seeded, user: null })
    const close = vi.fn()
    act(() => root.render(<EditSheet close={close} iso={DAY} food={seeded.fuel.days[DAY].foods[0]} />))
    click(button('100 g'))
    click(button('Save'))
    const row = useStore.getState().S.fuel.days[DAY].foods.find(f => f.id === 'e1')
    expect(row).toMatchObject({ g: 100, k: 82, p: 1.6, k100: 82 })
    expect(close).toHaveBeenCalled()
  })
})
