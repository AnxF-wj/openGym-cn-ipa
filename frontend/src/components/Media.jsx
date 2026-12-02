import { useEffect, useRef, useState } from 'react'
import { imgSrc, gifSrc } from '../lib/exercises.js'
import { useStore } from '../store/useStore.js'
import { t } from '../lib/i18n.js'
import Icon from './Icon.jsx'

// Big autoplaying animation; tap toggles to the still frame. `compact` shrinks it (superset cards).
// Custom exercises have no media — the animation stays blank by design (issue #11).
// `minimizable` (workout view) adds a persistent minimize/expand control so the animation stops
// eating the screen; the chosen size is saved to settings and carries across exercises and
// future workouts (issue #12).
//
// The animation is a 1–3 MB GIF on a CDN, so it is loaded like a video rather than an <img>:
// the still frame paints on the first render and the animation fades in over it only once it
// is decoded. That removes the blank white box the old single <img> showed while the GIF was
// in flight.
//
// It also only runs while it is on screen. Superset partners, cards scrolled past and a
// backgrounded tab used to keep several GIF decoders alive at once, which is what made a long
// session leave the phone warm; a card that leaves the viewport drops back to the still frame
// and picks the animation up again from cache when it returns.
const prefersReduced = () => {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

// Warm the cache for an exercise that is about to be on screen (next set, next exercise), so
// moving on in the workout does not start the wait again.
export function warmGif(ex) {
  if (!ex || !ex.gif) return
  const i = new Image()
  i.decoding = 'async'
  i.src = gifSrc(ex)
}

export default function Media({ ex, id, compact, minimizable }) {
  const gifSize = useStore(s => s.S.gifSize)
  const update = useStore(s => s.update)
  const [playing, setPlaying] = useState(() => !prefersReduced())
  const [visible, setVisible] = useState(false)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [nonce, setNonce] = useState(0)
  const box = useRef(null)

  const url = ex && ex.gif ? gifSrc(ex) : null
  const mini = minimizable && gifSize === 'mini'
  const wantAnim = !!url && visible && playing

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      entries => setVisible(entries[0].isIntersecting && entries[0].intersectionRatio >= 0.25),
      { threshold: [0, 0.25, 0.6] }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [url])

  // A different exercise: start from its still frame, whatever the last one ended on.
  useEffect(() => { setReady(false); setFailed(false) }, [url])

  useEffect(() => {
    if (!wantAnim) { setReady(false); return }
    let dead = false
    const im = new Image()
    im.decoding = 'async'
    im.onload = () => { if (!dead) setReady(true) }
    im.onerror = () => { if (!dead) setFailed(true) }
    im.src = url
    return () => { dead = true }
  }, [wantAnim, url, nonce])

  const toggleSize = e => { e.stopPropagation(); update(s => { s.gifSize = mini ? 'full' : 'mini' }) }
  const retry = e => { e.stopPropagation(); setFailed(false); setReady(false); setNonce(n => n + 1) }

  if (!url) return null

  return (
    <div
      ref={box}
      className={'exmedia' + (compact ? ' compact' : '') + (mini ? ' mini' : '') + (ready ? ' live' : '')}
      id={id}
      onClick={() => setPlaying(p => !p)}
    >
      <img className="gifposter" decoding="async" src={imgSrc(ex)} alt={ex.n} />
      {ready && <img className="gifanim" decoding="async" src={url} alt="" />}

      {!ready && wantAnim && !failed && <span className="gifload" aria-hidden="true" />}
      {failed && (
        <button className="gifretry" onClick={retry}>
          <Icon name="reset" />{t('Tap to retry')}
        </button>
      )}

      {minimizable && (
        <button className="giftoggle" onClick={toggleSize}>
          <Icon name={mini ? 'expand' : 'minimize'} />{mini ? t('Expand') : t('Minimize')}
        </button>
      )}
      {!mini && (
        <span className="gifhint">
          <Icon name={playing ? 'pause' : 'play'} />{playing ? t('tap to pause') : t('tap to play')}
        </span>
      )}
    </div>
  )
}

export function Thumb({ ex }) {
  if (!ex.img) return <div className="thumb thumb-x"><Icon name="dumbbell" /></div>
  // width/height reserve the box before the image lands, so a long list does not reflow under
  // the finger as the thumbnails arrive
  return <img className="thumb" loading="lazy" decoding="async" width="56" height="56" src={imgSrc(ex)} alt="" />
}
