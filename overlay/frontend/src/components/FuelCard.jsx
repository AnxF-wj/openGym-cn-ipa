import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore.js'
import { useLang } from '../lib/i18n.js'
import { fmtNum, todayISO } from '../lib/format.js'
import Icon from './Icon.jsx'
import CardHead from './CardHead.jsx'
import { budgetOf, eatenOf, deficitOf, hasProfile, proteinOf, proteinTarget } from '../lib/fuel.js'
import { fuelText as T } from '../lib/fuel-text.js'

// The calorie line on Home: the day's gap, what is left of the budget, and how the protein is
// going — three numbers that answer "am I on track" without opening the screen. The whole card is
// the tap target (`.tap-host` + `.tap-main` in the header), the same as Check in.
export default function FuelCard() {
  const nav = useNavigate()
  const S = useStore(s => s.S)
  useLang()
  const iso = todayISO()
  const budget = budgetOf(S, iso)
  const eaten = eatenOf(S, iso)
  const gap = deficitOf(S, iso)
  const left = budget - eaten
  const protein = proteinOf(S, iso)
  const proteinGoal = proteinTarget(S)

  if (!hasProfile(S)) {
    return <div className="card tap-host">
      <CardHead icon="flame" tint="var(--orange)" title={T('Calories')} sub={T('Fill this in once')}
        open={{ onClick: () => nav('/fuel') }} />
    </div>
  }

  return <div className="card tap-host fuel-home">
    <CardHead icon="flame" tint="var(--orange)" title={T('Calories')}
      sub={`${T('Budget')} ${fmtNum(budget)} · ${T('Eaten')} ${fmtNum(eaten)}`}
      action={<button className="iconbtn" onClick={() => nav('/fuel')} aria-label={T('Fuel')}><Icon name="chevronRight" /></button>}
      open={{ onClick: () => nav('/fuel') }} />
    <div className="fuel-home-row">
      <div>
        <div className="fuel-home-num num" style={gap < 0 ? { color: 'var(--red)' } : undefined}>
          {fmtNum(Math.abs(gap))}<span>{T('kcal')}</span>
        </div>
        <div className="small muted">{gap >= 0 ? T('Left') : T('Over')}</div>
      </div>
      <div className="fuel-home-right">
        <span className="small muted">{T('Protein')} {fmtNum(protein)}/{fmtNum(proteinGoal)} g</span>
        <div className="fuel-bar" style={{ marginTop: 5 }}>
          <div style={{ width: Math.min(100, proteinGoal ? (protein / proteinGoal) * 100 : 0) + '%' }} />
        </div>
        <span className="small muted" style={{ marginTop: 6 }}>
          {eaten === 0 ? T('Nothing logged yet') : left >= 0 ? `${T('Left')} ${fmtNum(left)}` : `${T('Over')} ${fmtNum(-left)}`}
        </span>
      </div>
    </div>
  </div>
}
