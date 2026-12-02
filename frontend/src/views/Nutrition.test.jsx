// @vitest-environment jsdom
// Mounts the two screens this fork adds or rewrites and asserts they actually paint — the
// arithmetic in lib/nutrition.js is covered by unit tests, but a bad prop or a hook-order
// mistake only shows up when React renders the component.
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useStore, DEF } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import Nutrition from '../views/Nutrition.jsx'
import Media from '../components/Media.jsx'

// jsdom has no IntersectionObserver; Media treats "never told otherwise" as off screen.
class IO {
  constructor(cb) { this.cb = cb }
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.IntersectionObserver = IO
globalThis.IS_REACT_ACT_ENVIRONMENT = true

const iso = (() => {
  const d = new Date()
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0')
})()

let host, root
beforeEach(async () => {
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), ready: true })
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const mount = async node => { await act(async () => { root.render(node) }) }

describe('Nutrition screen', () => {
  it('renders the budget, the burn breakdown and the four meals', async () => {
    await mount(<Nutrition />)
    const text = host.textContent
    expect(text).toContain('Budget')
    expect(text).toContain('Eaten')
    expect(text).toContain('Burned')
    expect(text).toContain('Resting rate')
    for (const meal of ['Breakfast', 'Lunch', 'Dinner', 'Snack']) expect(text).toContain(meal)
    expect(host.querySelector('.fring svg')).toBeTruthy()
  })

  it('shows a logged food and its calories', async () => {
    act(() => {
      useStore.getState().update(s => {
        s.fuel = s.fuel || { days: {} }
        s.fuel.days = s.fuel.days || {}
        s.fuel.days[iso] = { foods: [{ id: 'a', name: '米饭', g: 150, kcal: 174, p: 4, meal: 'Lunch', c: '主食' }] }
      })
    })
    await mount(<Nutrition />)
    expect(host.textContent).toContain('米饭')
    expect(host.textContent).toContain('174')
  })

  it('survives a state written before this fork existed (no fuel key at all)', async () => {
    const old = JSON.parse(JSON.stringify(DEF))
    delete old.fuel
    useStore.setState({ S: old })
    await mount(<Nutrition />)
    expect(host.textContent).toContain('Budget')
  })

  it('turns a logged workout into training burn', async () => {
    act(() => {
      useStore.getState().update(s => {
        s.bodyweight = [{ d: iso, w: 80 }]
        s.workouts = [{ id: 'w1', d: iso, name: 'Push', start: 0, end: 3600000, entries: [{ target: { mode: 'reps' } }] }]
      })
    })
    await mount(<Nutrition />)
    // 5 MET × 80 kg × 1 h = 400
    expect(host.textContent).toContain('Training today')
    expect(host.textContent).toContain('400')
    expect(host.textContent).toContain('Push')
    expect(host.textContent).toContain('60 min')
  })
})

describe('Media', () => {
  const ex = { id: 'x', n: 'Bench Press', gif: 'bench.gif', img: 'bench.jpg' }

  it('paints the still frame immediately and no animation yet', async () => {
    await mount(<Media ex={ex} />)
    const poster = host.querySelector('img.gifposter')
    expect(poster).toBeTruthy()
    expect(poster.getAttribute('src')).toBe('img/bench.jpg')   // stills live at IMG_BASE
    expect(host.querySelector('img.gifanim')).toBeNull()
    expect(host.querySelector('.exmedia').className).not.toContain('live')
  })

  it('renders nothing for an exercise without media', async () => {
    await mount(<Media ex={{ id: 'y', n: 'Custom' }} />)
    expect(host.querySelector('.exmedia')).toBeNull()
  })
})
