import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { useLang } from '../lib/i18n.js'
import { fmtNum, todayISO, uid } from '../lib/format.js'
import Icon from '../components/Icon.jsx'
import CardHead from '../components/CardHead.jsx'
import { Button, NumberField, TextField } from '../components/ui.jsx'
import { searchFoods } from '../lib/fuel-foods.js'
import {
  ACTIVITY, FUEL_DEF, fuelState, dayOf, hasProfile, weightKg, bmr, baseBurn, trainedKcal,
  burnOf, budgetOf, intakeFloor, eatenOf, proteinOf, proteinTarget, deficitOf, spentShare,
  trendKgPerWeek, projection, buildAdvice,
} from '../lib/fuel.js'
import { fuelText as T } from '../lib/fuel-text.js'

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snack']
const RING = 108
const STROKE = 9
const R = (RING - STROKE) / 2
const CIRC = 2 * Math.PI * R

// The screen. Every number on it is derived on the spot from the store — the budget moves the
// moment a workout is saved, and the gap moves with every mouthful — so there is nothing here to
// keep in sync by hand.
export default function Fuel() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  useLang()
  const iso = todayISO()
  const budget = budgetOf(S, iso)
  const eaten = eatenOf(S, iso)
  const burn = burnOf(S, iso)
  const gap = deficitOf(S, iso)
  const profile = hasProfile(S)
  const advice = useMemo(() => buildAdvice(S, iso, T).slice(0, 4), [S, iso])
  const share = spentShare(S, iso)
  const openProfile = () => useUI.getState().openSheet(close => <ProfileSheet close={close} />)

  return (
    <div className="narrow fuel">
      <div className="hdr">
        <button className="iconbtn" data-back="/home" onClick={() => nav('/home')} aria-label={T('Home')}><Icon name="chevronLeft" /></button>
        <div style={{ flex: 1, marginInlineStart: 12 }}>
          <h1>{T('Fuel')}</h1>
          <div className="sub">{T('Food and the gap it leaves')}</div>
        </div>
        <button className="iconbtn" onClick={openProfile} aria-label={T('Body profile')}><Icon name="gear" /></button>
      </div>

      {!profile
        ? <ProfilePrompt onOpen={openProfile} />
        : <div className="card fuel-hero">
            <div className="fuel-hero-row">
              <div style={{ minWidth: 0 }}>
                <div className="fuel-hero-label">{gap >= 0 ? T('Left') : T('Over')}</div>
                <div className={'fuel-hero-num num' + (gap < 0 ? ' over' : '')}>
                  {fmtNum(Math.abs(gap))}<span>{T('kcal')}</span>
                </div>
                <div className="fuel-hero-sub">
                  {T('Budget')} {fmtNum(budget)} · {T('Eaten')} {fmtNum(eaten)} · {T('Burned')} {fmtNum(burn)}
                </div>
              </div>
              <Ring share={share} gap={gap} />
            </div>
            <div className="fuel-stats">
              <Cell label={T('Budget')} value={budget} />
              <Cell label={T('Eaten')} value={eaten} />
              <Cell label={T('Burned')} value={burn} />
            </div>
          </div>}

      {profile && <BurnCard S={S} iso={iso} />}

      {profile && <ProteinCard S={S} iso={iso} />}

      <MealsCard S={S} iso={iso} />

      {profile && <GoalCard S={S} />}

      {advice.length > 0 && (
        <div className="card">
          <CardHead icon="flame" tint="var(--acc)" title={T('What to do about it')} />
          {advice.map((a, i) => (
            <div key={i} className={'fuel-adv ' + a.tone}>
              <span className="fuel-adv-dot" />
              <div style={{ minWidth: 0 }}>
                <div className="fuel-adv-t">{a.title}</div>
                <div className="fuel-adv-b">{a.body}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Cell({ label, value }) {
  return <div className="fuel-cell"><span>{label}</span><b className="num">{fmtNum(value)}</b></div>
}

function Ring({ share, gap }) {
  const pct = Math.max(0, Math.min(1.35, share))
  const shown = Math.min(1, pct)
  const over = pct > 1
  return (
    <div className="fuel-ring" aria-hidden="true">
      <svg viewBox={`0 0 ${RING} ${RING}`}>
        <circle className="fuel-ring-track" cx={RING / 2} cy={RING / 2} r={R} strokeWidth={STROKE} fill="none" />
        <circle
          className={'fuel-ring-fill' + (over ? ' over' : '')}
          cx={RING / 2} cy={RING / 2} r={R}
          strokeWidth={STROKE} fill="none" strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - shown)}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </svg>
      <div className="fuel-ring-c">
        <b className="num">{Math.round(share * 100)}<span>%</span></b>
        <i>{T('of budget')}</i>
      </div>
    </div>
  )
}

function ProfilePrompt({ onOpen }) {
  return <div className="card">
    <CardHead icon="scale" tint="var(--teal)" title={T('Set your height and age to start the count')} sub={T('Fill this in once')} />
    <div className="small muted" style={{ lineHeight: 1.6, marginBottom: 12 }}>
      {T('Resting burn needs four numbers. Weight comes from your weigh-ins, so it is height, age and how much you move that are missing.')}
    </div>
    <Button variant="primary" onClick={onOpen}>{T('Body profile')}</Button>
  </div>
}

function BurnCard({ S, iso }) {
  const f = fuelState(S)
  const rest = Math.round(bmr(S))
  const everyday = Math.round(baseBurn(S) - rest)
  const trained = trainedKcal(S, iso)
  const floor = intakeFloor(S)
  const budget = budgetOf(S, iso)
  const atFloor = budget <= floor
  return (
    <div className="card">
      <CardHead icon="flame" title={T('Where the burn comes from')} />
      <Row label={T('Resting burn')} value={rest} />
      <Row label={T('Everyday movement')} value={everyday} />
      <Row label={T('Training logged')} value={trained} tone={trained > 0 ? 'acc' : undefined} />
      <Row label={T('Budget')} value={budget} strong />
      {atFloor && (
        <div className="fuel-note">{T('Under {0} kcal — the floor is on purpose', floor)}</div>
      )}
    </div>
  )
}

function Row({ label, value, strong, tone }) {
  return (
    <div className={'fuel-row' + (strong ? ' strong' : '')}>
      <span>{label}</span>
      <b className={'num' + (tone ? ' ' + tone : '')}>{fmtNum(value)}</b>
    </div>
  )
}

function ProteinCard({ S, iso }) {
  const p = proteinOf(S, iso)
  const goal = proteinTarget(S)
  const water = dayOf(S, iso).water || 0
  const waterGoal = Number(fuelState(S).water) || 8
  const bump = n => useStore.getState().update(s => {
    const day = ensureDay(s, iso)
    day.water = Math.max(0, Math.min(30, (day.water || 0) + n))
  })
  return (
    <div className="card">
      <div className="fuel-bar-head">
        <span>{T('Protein')}</span>
        <span className="num">{fmtNum(p)} / {fmtNum(goal)} g</span>
      </div>
      <div className="fuel-bar"><div style={{ width: Math.min(100, goal ? (p / goal) * 100 : 0) + '%' }} /></div>
      <div className="fuel-bar-head" style={{ marginTop: 14 }}>
        <span>{T('Water')}</span>
        <span className="num">{water} / {waterGoal} {T('glasses')}</span>
      </div>
      <div className="fuel-water">
        {Array.from({ length: waterGoal }, (_, i) => (
          <button key={i} className={'fuel-drop' + (i < water ? ' on' : '')} onClick={() => bump(i < water ? -1 : 1)}
            aria-label={T('Water') + ' ' + (i + 1)} />
        ))}
      </div>
    </div>
  )
}

function MealsCard({ S, iso }) {
  const openFood = meal => useUI.getState().openSheet(close => <FoodSheet close={close} iso={iso} meal={meal} />)
  const foods = dayOf(S, iso).foods || []
  const day = MEALS.map(m => ({ m, items: foods.filter(f => (f.meal || 'Snack') === m) }))
  return (
    <div className="card">
      <CardHead icon="flame" tint="var(--orange)" title={T('Eating')} />
      {day.map(({ m, items }) => (
        <div className="fuel-meal" key={m}>
          <div className="fuel-meal-head">
            <span className="fuel-meal-name">{T(m)}</span>
            <span className="num muted small">{fmtNum(items.reduce((a, f) => a + (Number(f.k) || 0), 0))}</span>
            <button className="fuel-meal-add" onClick={() => openFood(m)} aria-label={T(m) + ' · ' + T('Add')}><Icon name="plus" /></button>
          </div>
          {items.length === 0
            ? <div className="small muted fuel-meal-empty">{T('Nothing logged yet')}</div>
            : items.map(f => <FoodRow key={f.id} food={f} iso={iso} />)}
        </div>
      ))}
    </div>
  )
}

function FoodRow({ food, iso }) {
  const del = () => useStore.getState().update(s => {
    const day = ensureDay(s, iso)
    day.foods = day.foods.filter(x => x.id !== food.id)
  })
  // The grams of a logged item are not a decision you get right the first time. Tapping the name
  // reopens the portion screen with what was written, so a wrong 150 g is a fix, not a re-entry.
  const edit = () => useUI.getState().openSheet(close => <EditSheet close={close} iso={iso} food={food} />)
  return (
    <div className="fuel-food">
      <button className="fuel-food-n fuel-food-tap" onClick={edit} aria-label={food.n + ' · ' + T('Change')}>
        {food.n}
      </button>
      <span className="fuel-food-g num muted small">{food.g ? food.g + 'g' : ''}</span>
      <span className="fuel-food-k num">{fmtNum(food.k)}</span>
      <button className="fuel-food-x" onClick={del} aria-label={T('Remove') + ' ' + food.n}><Icon name="xmark" /></button>
    </div>
  )
}

function GoalCard({ S }) {
  const start = (Array.isArray(S.bodyweight) ? S.bodyweight : []).find(b => Number(b.w) > 0)
  const now = weightKg(S)
  const goal = Number(fuelState(S).goalKg) || 0
  const trend = trendKgPerWeek(S)
  const proj = projection(S)
  const unit = S.unit === 'lb' ? 'lb' : 'kg'
  const shown = kg => S.unit === 'lb' ? kg * 2.2046226218 : kg
  if (!(now > 0)) {
    return <div className="card"><CardHead icon="scale" title={T('Progress')} />
      <div className="small muted">{T('No weigh-in yet')}</div></div>
  }
  return (
    <div className="card">
      <CardHead icon="scale" tint="var(--blue)" title={T('Progress')} />
      <div className="fuel-goal">
        <div><span>{T('Start')}</span><b className="num">{start ? fmtNum(shown(S.unit === 'lb' ? start.w / 2.2046226218 : start.w), 1) : '–'}</b></div>
        <div className="fuel-goal-now"><span>{T('Now')}</span><b className="num">{fmtNum(shown(now), 1)}</b></div>
        <div><span>{T('Goal')}</span><b className="num">{goal ? fmtNum(shown(goal), 1) : '–'}</b></div>
      </div>
      {goal > 0 && <div className="fuel-goal-bar"><div style={{ width: goalBarWidth(S, now, goal) + '%' }} /></div>}
      <div className="small muted" style={{ marginTop: 10, lineHeight: 1.55 }}>
        {!goal ? T('Set a goal weight in the body profile.')
          : trend == null ? T('Four weigh-ins over a couple of weeks make this a number.')
            : proj ? T('At the current slope that is about {0}.', T('{0} weeks', Math.round(proj.weeks)))
              : T('The trend is not going down yet.')}
      </div>
    </div>
  )
}

function goalBarWidth(S, now, goal) {
  const list = (Array.isArray(S.bodyweight) ? S.bodyweight : []).filter(b => Number(b.w) > 0)
  if (!list.length) return 0
  const startKg = S.unit === 'lb' ? Number(list[0].w) / 2.2046226218 : Number(list[0].w)
  const span = startKg - goal
  if (!span) return 100
  return Math.max(2, Math.min(100, ((startKg - now) / span) * 100))
}

// ---------------------------------------------------------------------------------------------
// Sheets

function ProfileSheet({ close }) {
  const S = useStore(s => s.S)
  const f = fuelState(S)
  const [height, setHeight] = useState(f.heightCm || '')
  const [age, setAge] = useState(f.age || '')
  const [activity, setActivity] = useState(Number(f.activity) || 1.375)
  const [goal, setGoal] = useState(f.goalKg || '')
  const [deficit, setDeficit] = useState(Number(f.deficit) || 500)
  const [water, setWater] = useState(Number(f.water) || 8)
  const save = () => {
    const h = Number(height), a = Number(age)
    useStore.getState().update(s => {
      if (!s.fuel) s.fuel = { ...FUEL_DEF, days: {} }
      s.fuel.heightCm = h > 0 ? h : 0
      s.fuel.age = a > 0 ? a : 0
      s.fuel.activity = activity
      s.fuel.goalKg = Number(goal) > 0 ? Number(goal) : 0
      s.fuel.deficit = deficit
      s.fuel.water = water
    })
    close()
  }
  return <>
    <h3>{T('Body profile')}</h3>
    <div className="fuel-fields">
      <label>{T('Height')}<NumberField className="input" value={height} onChange={setHeight} aria-label={T('Height')} /></label>
      <label>{T('Age')}<NumberField className="input" value={age} onChange={setAge} aria-label={T('Age')} /></label>
      <label>{T('Goal weight')}<NumberField className="input" decimal value={goal} onChange={setGoal} aria-label={T('Goal weight')} /></label>
      <label>{T('Water goal')}<NumberField className="input" value={water} onChange={setWater} aria-label={T('Water goal')} /></label>
    </div>
    <div className="sect-b" style={{ marginTop: 6 }}>{T('How much you move, training aside')}</div>
    <div className="fuel-chips">
      {ACTIVITY.map(a => (
        <button key={a.value} className={'fuel-chip' + (activity === a.value ? ' on' : '')} onClick={() => setActivity(a.value)}>
          {T(a.key)}
        </button>
      ))}
    </div>
    <div className="sect-b" style={{ marginTop: 14 }}>{T('Daily gap')}</div>
    <div className="fuel-chips">
      {[250, 500, 750].map(d => (
        <button key={d} className={'fuel-chip' + (deficit === d ? ' on' : '')} onClick={() => setDeficit(d)}>{d}</button>
      ))}
    </div>
    <div style={{ marginTop: 18 }}><Button variant="primary" onClick={save}>{T('Save')}</Button></div>
  </>
}

export function FoodSheet({ close, iso, meal }) {
  const [q, setQ] = useState('')
  const [pick, setPick] = useState(null)
  const [grams, setGrams] = useState('')
  const [own, setOwn] = useState(false)
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const list = useMemo(() => searchFoods(q), [q])

  const choose = food => { setPick(food); setGrams(String(food.g)) }
  const addFood = () => {
    const g = Number(grams) > 0 ? Number(grams) : pick.g
    const k = Math.round(pick.k * g / 100)
    const p = Math.round(pick.p * g / 100 * 10) / 10
    useStore.getState().update(s => {
      const day = ensureDay(s, iso)
      // k100/p100 keep the per-100 g rates beside the portion: editing the grams later rescales
      // from them instead of from a rounded calorie total.
      day.foods = [...day.foods, { id: uid(), n: pick.n, k, p, g, meal, c: pick.c, k100: pick.k, p100: pick.p }]
    })
    close()
  }
  const addOwn = () => {
    const k = Number(kcal)
    if (!(k > 0) || !name.trim()) return
    useStore.getState().update(s => {
      const day = ensureDay(s, iso)
      day.foods = [...day.foods, { id: uid(), n: name.trim(), k: Math.round(k), p: 0, g: 0, meal, c: '自有' }]
    })
    close()
  }

  if (own) {
    return <>
      <h3>{T('Own entry')} · {T(meal)}</h3>
      <label className="fuel-label">{T('What was it')}
        <TextField className="input" value={name} onChange={e => setName(e.target.value)} placeholder={T('e.g. office lunch')} />
      </label>
      <label className="fuel-label" style={{ marginTop: 10 }}>{T('Calories')}
        <NumberField className="input" value={kcal} onChange={setKcal} aria-label={T('Calories')} />
      </label>
      <div className="row" style={{ gap: 10, marginTop: 18 }}>
        <Button onClick={() => setOwn(false)}>{T('Cancel')}</Button>
        <Button variant="primary" onClick={addOwn}>{T('Add')}</Button>
      </div>
    </>
  }

  // Picking a food opens the portion screen rather than unfolding a field under a list of ninety:
  // on a phone the field below the fold was never seen, and the food went in at its default weight.
  if (pick) {
    return <>
      <button className="fuel-sheetback" onClick={() => setPick(null)}>
        <Icon name="chevronLeft" />{T('Pick another')}
      </button>
      <h3>{pick.n}</h3>
      <PortionEditor food={pick} grams={grams} setGrams={setGrams} />
      <div style={{ marginTop: 18 }}>
        <Button variant="primary" onClick={addFood}>{T('Add')} · {T(meal)}</Button>
      </div>
    </>
  }

  return <>
    <h3>{T('Add food')} · {T(meal)}</h3>
    <TextField className="input" value={q} onChange={e => setQ(e.target.value)} placeholder={T('Search food')} aria-label={T('Search food')} />
    <div className="fuel-hint">{T('Tap a food, then set the grams')}</div>
    <div className="fuel-foodlist">
      {list.length === 0 && <div className="small muted" style={{ padding: '14px 2px' }}>{T('Nothing matched — add it by hand.')}</div>}
      {list.map(f => (
        <button key={f.n + f.c} className="fuel-pick" onClick={() => choose(f)}>
          <span>{f.n}</span>
          <span className="num muted small">{f.k} / 100g</span>
        </button>
      ))}
    </div>
    <div style={{ marginTop: 14 }}>
      <Button onClick={() => setOwn(true)}>{T('Own entry')}</Button>
    </div>
  </>
}

// The grams of one food, with the calories and protein following each keystroke. Shared by the
// "add" screen and the "edit a logged item" sheet so both behave the same way.
function PortionEditor({ food, grams, setGrams }) {
  const g = Math.max(0, Number(grams) || 0)
  const kcal = Math.round(food.k * g / 100)
  const protein = Math.round(food.p * g / 100 * 10) / 10
  const bump = n => setGrams(String(Math.max(0, Math.min(2000, g + n))))
  return <>
    <div className="fuel-gramrow">
      <button className="fuel-grambtn" onClick={() => bump(-10)} aria-label={T('10 g less')}>−</button>
      <div className="fuel-gramfield">
        <NumberField className="fuel-graminput" value={grams} onChange={setGrams} aria-label={T('Portion (g)')} />
        <span>g</span>
      </div>
      <button className="fuel-grambtn" onClick={() => bump(10)} aria-label={T('10 g more')}>+</button>
    </div>
    <div className="fuel-chips">
      {[50, 100, 150, 200, 300].map(n => (
        <button key={n} className={'fuel-chip' + (g === n ? ' on' : '')} onClick={() => setGrams(String(n))}>{n} g</button>
      ))}
    </div>
    <div className="fuel-gramsum">
      <div><b className="num">{fmtNum(kcal)}</b> {T('kcal')}</div>
      <div><b className="num">{fmtNum(protein, 1)}</b> g {T('Protein')}</div>
      <div className="muted small">{food.k} {T('kcal')} / 100 g</div>
    </div>
  </>
}

// Editing what is already in a meal. The per-100 g rates ride along with the entry (k100/p100);
// entries written before that existed fall back to the rates implied by their own total.
export function EditSheet({ close, iso, food }) {
  const [grams, setGrams] = useState(String(food.g || ''))
  const per100 = food.k100 > 0 && food.p100 != null
    ? { k: food.k100, p: food.p100 }
    : { k: food.g > 0 ? food.k / food.g * 100 : 0, p: food.g > 0 ? food.p / food.g * 100 : 0 }
  const save = () => {
    const g = Number(grams)
    if (!(g > 0)) return
    useStore.getState().update(s => {
      const day = ensureDay(s, iso)
      const row = day.foods.find(x => x.id === food.id)
      if (!row) return
      row.g = g
      row.k = Math.round(per100.k * g / 100)
      row.p = Math.round(per100.p * g / 100 * 10) / 10
      row.k100 = per100.k
      row.p100 = per100.p
    })
    close()
  }
  return <>
    <h3>{food.n}</h3>
    <PortionEditor food={per100} grams={grams} setGrams={setGrams} />
    <div className="row" style={{ gap: 10, marginTop: 18 }}>
      <Button onClick={close}>{T('Cancel')}</Button>
      <Button variant="primary" onClick={save}>{T('Save')}</Button>
    </div>
  </>
}

// A day's entry, created on the draft if it is missing. Called inside update(), never at render:
// the store checks that a change left the previous state alone.
function ensureDay(s, iso) {
  if (!s.fuel) s.fuel = { ...FUEL_DEF, days: {} }
  if (!s.fuel.days) s.fuel.days = {}
  if (!s.fuel.days[iso]) s.fuel.days[iso] = { foods: [], water: 0 }
  return s.fuel.days[iso]
}
