#!/usr/bin/env node
// The exercise clips carry a broken sample timeline. Each one is twelve frames, and the timings
// came out of a GIF conversion with nine of them at 100 ms and three at a full second: a 1.2 s loop
// plays as 3 s, with the figure frozen for a second at a time. That reads as "the animations are
// choppy", and no player-side setting fixes it, because the durations are in the file.
//
// This rewrites the timing tables in place — same frames, same box sizes, no byte offsets move:
//
//   node scripts/catalogue/retime-clips.mjs <clip dir>            rewrite
//   node scripts/catalogue/retime-clips.mjs <clip dir> --check    report only, exit 1 if any is off
//
// What changes per file:
//   stts  every entry gets the same delta (100 ms at the clips' 10240 timescale)
//   mdhd  duration = frames × delta
//   mvhd  the same span, in the movie's timescale
//   tkhd  0 stays 0 ("derive it"); a real value is rescaled
//   elst  the GIF's initial hold is dropped, so playback starts on the first frame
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
const fpsArg = Number(args.find(a => a.startsWith('--fps='))?.slice(6))
const TARGET_FPS = fpsArg > 0 ? fpsArg : 10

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

// Reads the timeline without touching a byte: everything below is decided from this.
function audit(buf) {
  const mdhd = mediaBox(buf, 'mdhd')
  const mvhd = mediaBox(buf, 'mvhd')
  const stts = boxOf(buf, 'stts')
  if (!mdhd || !mvhd || stts < 0) return { error: 'no timing box' }

  // stts: size, type, version+flags, entry_count, then entries of (count, delta).
  const entries = u32(buf, stts + 12)
  if (entries === 0 || entries > 64) return { error: `odd stts (${entries} entries)` }

  // The clips' timescales are not all 10240, so the per-frame delta has to be the rounded value —
  // comparing against the exact quotient makes a clip look "not uniform" every run.
  const delta = Math.round(mdhd.ts / TARGET_FPS)
  if (!delta) return { error: 'timescale too small' }

  let frames = 0
  let uniform = true
  for (let i = 0; i < entries; i++) {
    const o = stts + 16 + i * 8
    frames += u32(buf, o)
    if (u32(buf, o + 4) !== delta) uniform = false
  }
  if (!frames) return { error: 'no frames' }
  return { mdhd, mvhd, stts, entries, delta, frames, uniform }
}

function retime(buf) {
  const a = audit(buf)
  if (a.error) return { ok: false, why: a.error }
  if (a.uniform) return { ok: false, why: 'already uniform', skip: true }
  const { mdhd, mvhd, stts, entries, delta, frames } = a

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

let changed = 0, fine = 0
const problems = []
for (const f of files) {
  const p = path.join(dir, f)
  const buf = fs.readFileSync(p)
  if (CHECK) {
    const a = audit(buf)
    if (a.error) problems.push(`${f}: ${a.error}`)
    else if (!a.uniform) problems.push(`${f}: ${a.frames} frames, uneven timeline`)
    else fine++
    continue
  }
  const r = retime(buf)
  if (r.ok) { fs.writeFileSync(p, buf); changed++ }
  else if (r.skip) fine++
  else problems.push(`${f}: ${r.why}`)
}

if (CHECK) {
  console.log(`retime check: ${fine} of ${files.length} clips run at ${TARGET_FPS} fps`)
  if (problems.length) {
    for (const p of problems.slice(0, 5)) console.log('  ' + p)
    // Every clip should be uniform here. One that is not plays at a crawl on the phone, so this
    // fails the build rather than shipping the stutter the fix was meant to remove.
    console.error(`::error::${problems.length} clips still carry the uneven timeline`)
    process.exit(1)
  }
  process.exit(0)
}

console.log(`retime: ${changed} clips set to ${TARGET_FPS} fps, ${fine} already uniform`)
if (problems.length) {
  for (const p of problems.slice(0, 5)) console.log('  ' + p)
  // A clip the script cannot read is one that will still look broken; say so, but do not fail the
  // build over a handful when the other 6500 are fine.
  if (problems.length > files.length * 0.02) { console.error('too many unreadable clips'); process.exit(1) }
}
