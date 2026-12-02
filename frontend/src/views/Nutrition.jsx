import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.js'
import { useUI } from '../store/useUI.js'
import { FOOD_INDEX, FOOD_CATS } from '../lib/foods.js'
import {
  ACTIVITY, DEFICITS, DEFAULT_FUEL, MEALS, adviceFor, avgDeficit, bmr, budgetOf,
  burnFromWorkouts, byMeal, intakeOf, proteinOf, projection, toKg, trendKgPerWeek, vegOf,
} from '../lib/nutrition.js'
import { lastBW } from '../lib/history.js'
import { fmtNum, todayISO, uid } from '../lib/format.js'
import { t, dateLocale } from '../lib/i18n.js'
import Icon from '../components/Icon.jsx'
import { Button, NumberField, SearchField, Segmented, Stepper } from '../components/ui.jsx'

// Fuel = the calorie side of the same profile the training log already knows about.
//
// Nothing here is entered twice: weight comes from the weigh-ins the app already asks for,
// training burn comes from the sessions actually finished today, and the goal weight is the
// one set on Home. You log food and answer four questions once — height, age, sex, how much
// you move — and the deficit follows.
const clamp01 = n => Math.min(1, Math.max(0, n))
const r0 = n => Math.round(n)

// The day bucket for a date, created on demand. Kept in one place so every writer agrees on
// the shape.
function dayOf(S, iso) {
  // copy, never spread-and-share: a shared `days` object would leak one profile's food into
  // the module-level default
  S.fuel = S.fuel || { ...DEFAULT_FUEL, days: {} }
  S.fuel.days = S.fuel.days || {}
  S.fuel.days[iso] = S.fuel.days[iso] || { foods: [] }
  return S.fuel.days[iso]
}

const mealByHour = () => {
  const h = new Date().getHours()
  return h < 10 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 17.5 ? 'Snack' : 'Dinner'
}

/* ------------------------------------------------------------------- ring -- */
function Ring({ pct, tone, children }) {
  const r = 51, c = 2 * Math.PI * r
  return (
    <div className="fring">
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="10" />
        <circle
          cx="60" cy="60" r={r} fill="none" stroke={tone} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - clamp01(pct))}
          transform="rotate(-90 60 60)" className="fring-fill"
        />
      </svg>
      <div className="fring-c">{children}</div>
    </div>
  )
}

/* --------------------------------------------------------------- add food -- */
function AddFood({ iso, meal0, close }) {
  const update = useStore(s => s.update)
  const toast = useUI(s => s.toast)
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('All')
  const [sel, setSel] = useState(null)
  const [grams, setGrams] = useState(100)
  const [meal, setMeal] = useState(meal0)
  const [custom, setCustom] = useState(false)
  const [cName, setCName] = useState('')
  const [cKcal, setCKcal] = useState(0)
  const [cProt, setCProt] = useState(0)

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return FOOD_INDEX
      .filter(f => (cat === 'All' || f.c === cat) && (!needle || f.q.includes(needle)))
      .slice(0, 80)
  }, [q, cat])

  const save = () => {
    if (custom) {
      if (!cName.trim() || !cKcal) { toast(t('Give it a name and a calorie count')); return }
      update(s => {
        dayOf(s, iso).foods.push({
          id: uid(), name: cName.trim(), g: grams || 0, kcal: Math.round(cKcal),
          p: Math.max(0, cProt || 0), meal, c: 'Other',
        })
      })
    } else {
      const f = sel
      if (!f) return
      const g = Math.max(1, grams)
      update(s => {
        dayOf(s, iso).foods.push({
          id: uid(), name: f.n, g, kcal: Math.round((f.k * g) / 100),
          p: Math.round((f.p * g) / 10) / 10, meal, c: f.c,
        })
      })
    }
    toast(t('Logged'))
    close()
  }

  const pick = f => { setSel(f); setGrams(f.s) }
  const preview = custom ? cKcal : sel ? Math.round((sel.k * Math.max(1, grams)) / 100) : 0

  return <>
    <h3>{t('Add food')}</h3>
    <Segmented
      options={[{ value: 'db', label: t('Food list') }, { value: 'own', label: t('Enter my own') }]}
      value={custom ? 'own' : 'db'} onChange={v => setCustom(v === 'own')}
    />
    <div style={{ height: 12 }} />

    {custom ? <>
      <div className="flds">
        <label>{t('What was it')}<input className="field" value={cName} onChange={e => setCName(e.target.value)} placeholder={t('e.g. office lunch')} /></label>
      </div>
      <div className="grid2" style={{ marginTop: 10 }}>
        <div className="fld"><span>{t('Calories')} (kcal)</span><NumberField value={cKcal} onChange={setCKcal} /></div>
        <div className="fld"><span>{t('Protein')} (g)</span><NumberField value={cProt} onChange={setCProt} /></div>
      </div>
    </> : <>
      <SearchField value={q} onChange={e => setQ(e.target.value)} onClear={() => setQ('')} placeholder={t('Search food')} />
      <div className="chips" style={{ margin: '10px 0 6px' }}>
        {['All', ...FOOD_CATS].map(c => (
          <button key={c} className={'chip' + (cat === c ? ' on' : '')} onClick={() => setCat(c)}>
            {cat === c || c === 'All' ? t(c) : c}
          </button>
        ))}
      </div>
      <div className="foodlist">
        {list.map(f => {
          const on = sel && sel.n === f.n
          return <button key={f.n} className={'foodpick' + (on ? ' on' : '')} onClick={() => pick(f)}>
            <span className="foodpick-n">{f.n}</span>
            <span className="foodpick-v">{f.k} kcal<i>/100g</i></span>
          </button>
        })}
        {!list.length && <div className="muted small" style={{ padding: '14px 2px' }}>{t('Nothing matched — add it by hand instead.')}</div>}
      </div>
    </>}

    {(sel || custom) && <>
      <div className="divider" />
      <div className="row between" style={{ marginBottom: 8 }}>
        <span className="small muted">{t('Portion')}</span>
        <span className="num" style={{ fontSize: 20, fontWeight: 600 }}>{preview} <span className="muted small">kcal</span></span>
      </div>
      <Stepper value={grams} step={10} onChange={setGrams} unit="g" />
      <div style={{ height: 12 }} />
      <Segmented
        options={MEALS.map(m => ({ value: m, label: t(m) }))}
        value={meal} onChange={setMeal}
      />
      <div style={{ height: 14 }} />
      <Button variant="primary" icon="plus" onClick={save}>{t('Add to {0}', t(meal))}</Button>
    </>}
    <div style={{ height: 10 }} />
    <Button variant="ghost" className="dim" onClick={close}>{t('Cancel')}</Button>
  </>
}

/* ---------------------------------------------------------------- profile -- */
function ProfileSheet({ close }) {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const fuel = S.fuel || DEFAULT_FUEL
  const set = (k, v) => update(s => { s.fuel = { ...(s.fuel || DEFAULT_FUEL), [k]: v } })

  return <>
    <h3>{t('Body stats')}</h3>
    <div className="muted small" style={{ marginBottom: 14 }}>
      {t('Used to estimate your resting burn. Four numbers, once — weight comes from your weigh-ins.')}
    </div>
    <Segmented
      options={[{ value: 'male', label: t('Male') }, { value: 'female', label: t('Female') }, { value: 'other', label: t('Other') }]}
      value={fuel.sex} onChange={v => set('sex', v)}
    />
    <div style={{ height: 12 }} />
    <div className="stp-w"><span className="stp-l">{t('Height')}</span><Stepper value={fuel.cm} step={1} decimal={false} onChange={v => set('cm', v)} unit="cm" /></div>
    <div style={{ height: 10 }} />
    <div className="stp-w"><span className="stp-l">{t('Age')}</span><Stepper value={fuel.age} step={1} decimal={false} onChange={v => set('age', v)} /></div>
    <div style={{ height: 16 }} />
    <span className="small muted">{t('How much you move, training aside')}</span>
    <div className="actlist">
      {ACTIVITY.map(a => (
        <button key={a.v} className={'actrow' + (fuel.activity === a.v ? ' on' : '')} onClick={() => set('activity', a.v)}>
          <span className="lrow-m"><span className="lrow-t">{t(a.label)}</span><span className="lrow-s">{t(a.hint)}</span></span>
          {fuel.activity === a.v && <Icon name="check" className="lrow-k" />}
        </button>
      ))}
    </div>
    <div style={{ height: 16 }} />
    <span className="small muted">{t('Daily deficit')}</span>
    <Segmented
      options={DEFICITS.map(d => ({ value: d, label: `${d}` }))}
      value={fuel.deficit} onChange={v => set('deficit', Number(v))}
    />
    <div className="muted small" style={{ margin: '8px 2px 0' }}>
      {t('250 is a slow, easy pace; 500 is about half a kilo a week; 750 is the fastest this app will set.')}
    </div>
    <div style={{ height: 14 }} />
    <Button variant="primary" onClick={close}>{t('Done')}</Button>
  </>
}

/* ------------------------------------------------------------------- view -- */
export default function Nutrition() {
  const S = useStore(s => s.S)
  const update = useStore(s => s.update)
  const openSheet = useUI(s => s.openSheet)
  const toast = useUI(s => s.toast)

  const iso = todayISO()
  const fuel = S.fuel || DEFAULT_FUEL
  const day = (fuel.days || {})[iso] || { foods: [] }
  const bw = lastBW(S)
  const kgNow = bw ? toKg(bw.w, S.unit) : toKg(fuel.startKg || 75, S.unit)
  const bmrVal = bmr({ sex: fuel.sex || 'male', cm: fuel.cm, age: fuel.age }, kgNow)
  const burn = burnFromWorkouts(S.workouts, iso, kgNow)
  const b = budgetOf({ bmrVal, activity: fuel.activity, deficit: fuel.deficit, sex: fuel.sex })
  const spend = b.spend + burn
  const target = b.target + burn
  const intake = intakeOf(day)
  const protein = proteinOf(day)
  const veg = vegOf(day)
  const left = target - intake
  const over = left < 0
  const pct = target > 0 ? intake / target : 0
  const tone = over ? 'var(--red)' : pct > 0.85 ? 'var(--orange)' : 'var(--acc)'

  const todays = (S.workouts || []).filter(w => w.d === iso)
  const trend = trendKgPerWeek(S.bodyweight, S.unit)
  const goalKg = S.targetW ? toKg(S.targetW, S.unit) : null
  const startKg = fuel.startKg ? toKg(fuel.startKg, S.unit) : (S.bodyweight[0] ? toKg(S.bodyweight[0].w, S.unit) : null)

  // Average deficit uses the same expenditure model for past days. Training burn for those
  // days is included too — leaving it out would make every logged workout look like an
  // under-eaten day and drag the average down.
  const avg = avgDeficit(fuel.days, 7, d => b.spend + burnFromWorkouts(S.workouts, d, kgNow))
  const proj = goalKg && avg ? projection({ kgNow, kgTarget: goalKg, perDay: avg.avg }) : null

  const tips = adviceFor({
    bmrVal, spend, intake, eaten: intake, protein, veg, kgNow,
    deficit: spend - intake, targetDeficit: b.target, hours: new Date().getHours(),
    trend, avg,
  })

  const addFor = meal => openSheet(close => <AddFood iso={iso} meal0={meal} close={close} />)
  const removeFood = f => {
    update(s => { const d = dayOf(s, iso); d.foods = d.foods.filter(x => x.id !== f.id) })
    toast(t('Removed'))
  }

  return <div className="narrow">
    <div className="hdr">
      <div>
        <h1>{t('Fuel')}</h1>
        <div className="sub">{new Date().toLocaleDateString(dateLocale(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
      </div>
      <button className="iconbtn" onClick={() => openSheet(close => <ProfileSheet close={close} />)} aria-label={t('Body stats')}><Icon name="gear" /></button>
    </div>

    <div className="card fuelhero">
      <div className="fuelhero-main">
        <div className="fuelhero-lbl">{over ? t('Over budget') : t('Left today')}</div>
        <div className="fuelhero-num num" style={{ color: tone }}>
          {fmtNum(Math.abs(left))}<span>kcal</span>
        </div>
        <div className="fuelhero-sub">
          {over
            ? t('{0} kcal past the {1} you had to spend', fmtNum(-left), fmtNum(target))
            : t('{0} spent · {1} eaten', fmtNum(spend), fmtNum(intake))}
        </div>
      </div>
      <Ring pct={pct} tone={tone}>
        <b className="num">{r0(pct * 100)}<span>%</span></b>
        <i>{t('of budget')}</i>
      </Ring>
    </div>

    <div className="fuelstats">
      <div className="fuelstat"><span>{t('Budget')}</span><b className="num">{fmtNum(target)}</b></div>
      <div className="fuelstat"><span>{t('Eaten')}</span><b className="num">{fmtNum(intake)}</b></div>
      <div className="fuelstat"><span>{t('Burned')}</span><b className="num">{fmtNum(spend)}</b></div>
    </div>

    <div className="card">
      <h2>{t('Where the burn comes from')}</h2>
      <div className="burnrow"><span>{t('Resting rate')}</span><b className="num">{fmtNum(bmrVal)}</b></div>
      <div className="burnrow"><span>{t('Everyday movement')} ×{fuel.activity}</span><b className="num">{fmtNum(b.spend - bmrVal)}</b></div>
      <div className="burnrow">
        <span>{t('Training today')}{todays.length ? ` · ${todays.length} ${t(todays.length === 1 ? 'session' : 'sessions')}` : ''}</span>
        <b className="num" style={{ color: burn > 0 ? 'var(--acc)' : undefined }}>{burn > 0 ? '+' : ''}{fmtNum(burn)}</b>
      </div>
      {!!todays.length && (
        <div className="burnlist">
          {todays.map(w => {
            const min = Math.round(((w.end || 0) - (w.start || 0)) / 60000)
            return <div key={w.id} className="burnitem">
              <Icon name="dumbbell" /> <span>{w.name || t('Workout')}</span>
              {min > 0 && <i>{min} min</i>}
            </div>
          })}
        </div>
      )}
      {b.clamped && <div className="fuelnote">
        {t('Your target would drop under {0} kcal — it is held there on purpose.', fmtNum(b.floor))}
      </div>}
    </div>

    <div className="card">
      <div className="row between" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>{t('Food')}</h2>
        <Button size="sm" icon="plus" onClick={() => addFor(mealByHour())}>{t('Add')}</Button>
      </div>

      <div className="proteinrow">
        <span className="small muted">{t('Protein')}</span>
        <span className="small num">{fmtNum(protein)} / {fmtNum(kgNow * 1.4)} g</span>
      </div>
      <div className="pbar"><div style={{ width: clamp01(protein / (kgNow * 1.4)) * 100 + '%' }} /></div>

      {MEALS.map(m => {
        const items = byMeal(day, m)
        const kcal = items.reduce((n, f) => n + f.kcal, 0)
        return <div key={m} className="meal">
          <div className="mealhead">
            <span className="mealname">{t(m)}</span>
            <span className="small dim num">{kcal ? fmtNum(kcal) + ' kcal' : ''}</span>
            <button className="mealadd" onClick={() => addFor(m)} aria-label={t('Add to {0}', t(m))}><Icon name="plus" /></button>
          </div>
          {items.map(f => (
            <div key={f.id} className="foodrow">
              <span className="foodrow-n">{f.name}</span>
              <span className="foodrow-g num">{f.g ? fmtNum(f.g) + ' g' : ''}</span>
              <span className="foodrow-k num">{fmtNum(f.kcal)}</span>
              <button className="foodrow-x" onClick={() => removeFood(f)} aria-label={t('Delete')}><Icon name="xmark" /></button>
            </div>
          ))}
        </div>
      })}
      {!day.foods.length && <div className="muted small" style={{ marginTop: 10 }}>
        {t('Nothing logged yet — tap + and it takes two taps per item.')}
      </div>}
    </div>

    <div className="card">
      <h2>{t('Progress')}</h2>
      <div className="journey">
        <div><span>{t('Start weight')}</span><b className="num">{startKg ? fmtNum(startKg) : '—'}</b></div>
        <div className="journey-now"><span>{t('Now')}</span><b className="num">{fmtNum(kgNow)}</b></div>
        <div><span>{t('Goal')}</span><b className="num" style={{ color: 'var(--yellow)' }}>{goalKg ? fmtNum(goalKg) : '—'}</b></div>
      </div>
      {startKg && goalKg && kgNow > goalKg && (
        <div className="pbar tall"><div style={{ width: clamp01((startKg - kgNow) / (startKg - goalKg)) * 100 + '%' }} /></div>
      )}
      <div className="muted small" style={{ marginTop: 8, lineHeight: 1.5 }}>
        {trend != null && <>{t('Trend: {0} kg a week', (trend > 0 ? '+' : '') + trend.toFixed(2))}<br /></>}
        {proj
          ? <>{t('At your real pace ({0} kcal/day) the goal lands around {1}.', fmtNum(avg.avg), proj.date.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' }))}</>
          : <>{t('Log a few days of food and this turns into a date.')}</>}
      </div>
    </div>

    {!!tips.length && <div className="card">
      <h2>{t('What to do about it')}</h2>
      {tips.slice(0, 3).map((a, i) => (
        <div key={i} className={'adv adv-' + a.tone}>
          <span className="adv-dot" />
          <div>
            <div className="adv-t">{a.title}</div>
            <div className="adv-b">{a.body}</div>
          </div>
        </div>
      ))}
    </div>}
  </div>
}

export { AddFood, dayOf }
