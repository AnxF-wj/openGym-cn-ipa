#!/usr/bin/env node
// The exercise clips carry a broken sample timeline. Most of them are twelve frames, and the
// timings came out of a GIF conversion with nine of them at 100 ms and three at a full second: a
// 1.2 s loop plays as 3 s, with the figure frozen for a second at a time. That reads as "the
// animations are choppy", and no player-side setting fixes it, because the durations are in the file.
//
// This rewrites the timing tables in place — same frames, same box sizes, no byte offsets move:
//
//   node scripts/catalogue/retime-clips.mjs <clip dir>            rewrite
//   node scripts/catalogue/retime-clips.mjs <clip dir> --check    report only, exit 1 if unfixed
//
// What changes per rewritten file:
//   stts  every entry gets the clip's own step (0.1 s, or 0.082 s for the 18688 timescale files)
//   mdhd  duration = frames × delta
//   mvhd  the same span, in the movie's timescale
//   tkhd  0 stays 0 ("derive it"); a real value is rescaled
//   elst  the GIF's initial hold is dropped, so playback starts on the first frame
//
// Only clips that carry that signature are touched: most frames on a short step, the rest held for
// 0.4 s or more. Classification is by the timings themselves, so a clip built on long frames, or one
// with a single frame length, is left exactly as it is.
//
// A clip that is already uniform is left alone, so running this twice is a no-op.
//
// Every field below is addressed by the box layout in ISO/IEC 14496-12 (the offsets are easy to
// get wrong by four bytes, and getting them wrong writes over the neighbouring field).

import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const dir = args.find(a => !a.startsWith('--')) || 'catalogue/media/clip'
const CHECK = args.includes('--check')

const u32 = (b, o) => b.readUInt32BE(o)
const u64 = (b, o) => Number(b.readBigUInt64BE(o))
// The index of the box's size field, or -1. These files hold one of each, so the first hit is it.
const boxOf = (b, type) => { const t = b.indexOf(type, 0, 'latin1'); return t < 0 ? -1 : t - 4 }

// mvhd and mdhd: size, type, version+flags, then (v0: 32-bit times) or (v1: 64-bit times).
function mediaBox(buf, type) {
  const B = boxOf(buf, type)
  if (B < 0) return null
  const v1 = buf[B + 8] === 1
  return v1
    ? { B, ts: u32(buf, B + 28), durAt: B + 32, durLen: 8, dur: u64(buf, B + 32) }
    : { B, ts: u32(buf, B + 20), durAt: B + 24, durLen: 4, dur: u32(buf, B + 24) }
}
function writeDur(buf, box, value) {
  if (box.durLen === 4) buf.writeUInt32BE(Math.min(value, 0xffffffff), box.durAt)
  else buf.writeBigUInt64BE(BigInt(value), box.durAt)
}

// Reads the timeline without touching a byte, and says which of the three kinds this clip is.
//   uniform  one delta for every frame — either untouched upstream or already fixed by this script
//   holds    0.1 s steps mixed with 1.0 s holds — the broken GIF conversion, this is the target
//   other    anything else (5450.mp4's deliberate rhythm) — leave it alone
function audit(buf) {
  const mdhd = mediaBox(buf, 'mdhd')
  const mvhd = mediaBox(buf, 'mvhd')
  const stts = boxOf(buf, 'stts')
  if (!mdhd || !mvhd || stts < 0) return { kind: 'error', why: 'no timing box' }

  // stts: size, type, version+flags, entry_count, then entries of (count, delta).
  const entries = u32(buf, stts + 12)
  const boxSize = u32(buf, stts)
  if (entries === 0 || boxSize !== 16 + entries * 8) {
    return { kind: 'error', why: `bad stts (${entries} entries, ${boxSize} bytes)` }
  }

  // Deltas are relative to each clip's own timescale, and there are two families: 10240 (0.1 s a
  // frame) and 18688 (0.082 s — 12 fps). So the step is whatever that clip uses for most frames,
  // and the rewrite keeps it: the freezes go, the frame rate the animation was cut at stays.
  let frames = 0
  const byDelta = new Map()
  for (let i = 0; i < entries; i++) {
    const o = stts + 16 + i * 8
    const count = u32(buf, o)
    frames += count
    const d = u32(buf, o + 4)
    byDelta.set(d, (byDelta.get(d) || 0) + count)
  }
  if (!frames) return { kind: 'error', why: 'no frames' }

  const distinct = [...byDelta.keys()]
  const [step, stepFrames] = [...byDelta.entries()].sort((a, b) => b[1] - a[1])[0]
  // The broken family: most frames on a short step, the rest held for 0.4 s or more. A clip whose
  // frames are all one length already plays evenly, and a step longer than 0.2 s is a slideshow
  // somebody built on purpose — neither is ours to touch.
  const holds = distinct.some(d => d !== step && d >= mdhd.ts * 0.4)
  const kind = distinct.length === 1
    ? 'uniform'
    : (step <= mdhd.ts * 0.2 && stepFrames / frames >= 0.5 && holds) ? 'holds' : 'other'

  return { kind, mdhd, mvhd, stts, entries, frames, delta: step, deltas: distinct }
}

function retime(buf) {
  const a = audit(buf)
  if (a.kind === 'error') return { ok: false, why: a.why }
  if (a.kind !== 'holds') return { ok: false, skip: true, why: a.kind }
  const { mdhd, mvhd, stts, entries, frames, delta } = a

  for (let i = 0; i < entries; i++) buf.writeUInt32BE(delta, stts + 16 + i * 8 + 4)

  const mediaDur = frames * delta
  const movieDur = Math.round((mediaDur / mdhd.ts) * mvhd.ts)
  writeDur(buf, mdhd, mediaDur)
  writeDur(buf, mvhd, movieDur)

  // tkhd: size, type, version+flags, creation, modification, track_ID, reserved, duration.
  const tkhd = boxOf(buf, 'tkhd')
  if (tkhd >= 0) {
    if (buf[tkhd + 8] === 1) {
      if (u64(buf, tkhd + 36) > 0) buf.writeBigUInt64BE(BigInt(movieDur), tkhd + 36)
    } else if (u32(buf, tkhd + 28) > 0) {
      buf.writeUInt32BE(Math.min(movieDur, 0xffffffff), tkhd + 28)
    }
  }

  // elst: size, type, version+flags, entry_count, then (v0: u32 segment_duration, i32 media_time).
  // It opened on a later frame to skip the GIF's first hold; that hold is 100 ms now, so the whole
  // clip is the animation: start at 0 and run the full span.
  const elst = boxOf(buf, 'elst')
  if (elst >= 0) {
    const v1 = buf[elst + 8] === 1
    const n = u32(buf, elst + 12)
    let o = elst + 16
    for (let i = 0; i < n; i++) {
      if (v1) { buf.writeBigUInt64BE(BigInt(movieDur), o); buf.writeBigInt64BE(0n, o + 8); o += 16 }
      else { buf.writeUInt32BE(Math.min(movieDur, 0xffffffff), o); buf.writeInt32BE(0, o + 4); o += 8 }
    }
  }
  return { ok: true, frames, seconds: mediaDur / mdhd.ts }
}

const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp4'))
if (!files.length) { console.error(`no clips in ${dir}`); process.exit(1) }

const tally = { changed: 0, uniform: 0, other: 0 }
const problems = []
const unusual = []
for (const f of files) {
  const p = path.join(dir, f)
  const buf = fs.readFileSync(p)
  if (CHECK) {
    const a = audit(buf)
    if (a.kind === 'error') problems.push(`${f}: ${a.why}`)
    else if (a.kind === 'holds') problems.push(`${f}: ${a.frames} frames, 1 s holds still in the file`)
    else tally[a.kind]++
    continue
  }
  const r = retime(buf)
  if (r.ok) { fs.writeFileSync(p, buf); tally.changed++ }
  else if (r.skip && r.why === 'other') { tally.other++; unusual.push(f) }
  else if (r.skip) tally.uniform++
  else problems.push(`${f}: ${r.why}`)
}

if (CHECK) {
  console.log(`retime check: ${tally.uniform} of ${files.length} clips play at a constant frame rate`)
  if (tally.other) console.log(`  ${tally.other} clip(s) left alone: their own rhythm is deliberate`)
  if (problems.length) {
    for (const p of problems.slice(0, 5)) console.log('  ' + p)
    // Every clip carrying the broken signature should be gone by now. One that is not plays at a
    // crawl on the phone, so this fails the build rather than shipping the stutter.
    console.error(`::error::${problems.length} clips still carry the uneven timeline`)
    process.exit(1)
  }
  process.exit(0)
}

console.log(`retime: ${tally.changed} clips made even, ${tally.uniform} already even, ${tally.other} left alone`)
if (unusual.length) console.log('  left alone: ' + unusual.slice(0, 5).join(', '))
if (problems.length) {
  for (const p of problems.slice(0, 5)) console.log('  ' + p)
  // A clip the script cannot read is one that will still look broken; say so, but do not fail the
  // build over a handful when the other 6500 are fine.
  if (problems.length > files.length * 0.02) { console.error('too many unreadable clips'); process.exit(1) }
}
