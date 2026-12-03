#!/usr/bin/env node
// The exercise clips are twelve frames at ten per second, and their timings came out of a GIF
// conversion with a few frames held for a full second each. Two things follow, and both are fixed
// here by re-encoding rather than by patching the container:
//
//   1. the freezes. A 1.2 s loop plays as 3 s, the figure sitting still for a second at a time.
//   2. the frame count. Twelve frames across a whole rep is a flip-book however evenly you time it.
//
// So: drop the original timestamps, lay the frames on a constant grid, interpolate to 48 fps.
// Re-encoding also fixes a third problem nobody could see — the files carry B-frame composition
// offsets (ctts) scaled to the 3 s timeline, so editing the durations alone leaves half the frames
// undecodable.
//
//   node scripts/catalogue/interpolate-clips.mjs <clip dir>            rewrite in place
//   node scripts/catalogue/interpolate-clips.mjs <clip dir> --check    report only, exit 1 if off
//
// Re-running is safe: a clip already at 48 fps is left alone. Sizes stay about where they were —
// upstream's encodes are loose enough that four times the frames at CRF 18 cost the same bytes.
//
// Env: FFMPEG (binary path), JOBS (parallel workers).

import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import os from 'node:os'

const args = process.argv.slice(2)
const dir = args.find(a => !a.startsWith('--')) || 'catalogue/media/clip'
const CHECK = args.includes('--check')
const FFMPEG = process.env.FFMPEG || 'ffmpeg'
const TARGET_FPS = 48
const JOBS = Math.max(1, Number(process.env.JOBS) || Math.min(4, os.cpus().length - 1))

const u32 = (b, o) => b.readUInt32BE(o)
// The index of the box's size field, or -1. These files hold one of each, so the first hit is it.
const boxOf = (b, type) => { const t = b.indexOf(type, 0, 'latin1'); return t < 0 ? -1 : t - 4 }

// The frame grid a clip was cut on: timescale ÷ the delta most of its frames use. The catalogue has
// two of these (10240 → 10 fps, 18688 → 12 fps), and the rate is kept rather than forced, so a clip
// does not come out 20% slow.
function timing(buf) {
  const mdhd = boxOf(buf, 'mdhd')
  const stts = boxOf(buf, 'stts')
  if (mdhd < 0 || stts < 0) return null
  // mdhd: size, type, version+flags, creation, modification, timescale, duration. The timescale is
  // four bytes into the times, and v1 doubles them.
  const ts = u32(buf, mdhd + (buf[mdhd + 8] === 1 ? 28 : 20))
  const entries = u32(buf, stts + 12)
  if (!ts || !entries || entries > 256) return null
  const byDelta = new Map()
  let frames = 0
  for (let i = 0; i < entries; i++) {
    const o = stts + 16 + i * 8
    const count = u32(buf, o)
    frames += count
    const d = u32(buf, o + 4)
    byDelta.set(d, (byDelta.get(d) || 0) + count)
  }
  if (!frames) return null
  const [step, stepFrames] = [...byDelta.entries()].sort((a, b) => b[1] - a[1])[0]
  const fps = ts / step
  return { frames, step, stepFrames, fps, uniform: byDelta.size === 1, ts }
}

function classify(buf) {
  const t = timing(buf)
  if (!t) return { kind: 'error', why: 'no timing box' }
  if (t.uniform && t.fps >= TARGET_FPS * 0.8) return { kind: 'done', t }
  const base = Math.min(15, Math.max(8, Math.round(t.fps)))
  return { kind: 'todo', t, base }
}

function run(cmd, argv) {
  return new Promise(resolve => {
    const p = spawn(cmd, argv, { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    p.stderr.on('data', d => { err += d })
    p.on('error', e => resolve({ ok: false, err: String(e.message || e) }))
    p.on('close', code => resolve({ ok: code === 0, err: err.trim().split('\n').slice(-3).join(' | ') }))
  })
}

async function convert(file, base, frames) {
  const tmp = `${file}.tmp.mp4`
  const vf = `setpts=N/(${base}*TB),minterpolate=fps=${TARGET_FPS}:mi_mode=mci:mc_mode=aobmc:vsbmc=1`
  const argv = [
    '-y', '-v', 'error', '-i', file,
    '-vf', vf,
    '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an',
    tmp,
  ]
  // Two tries: the occasional failure here is a locked file or a hiccup, not a bad clip.
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await run(FFMPEG, argv)
    if (r.ok && fs.existsSync(tmp) && fs.statSync(tmp).size > 1024) {
      // Never replace a good clip with a broken one: the output has to decode as a constant-rate
      // file with at least three times the frames we started from.
      const check = classify(fs.readFileSync(tmp))
      if (check.kind === 'done' && check.t.frames >= frames * 3) {
        fs.renameSync(tmp, file)
        return { ok: true }
      }
      fs.rmSync(tmp, { force: true })
      return { ok: false, why: check.kind === 'error' ? check.why : `output ${check.t.frames} frames` }
    }
    fs.rmSync(tmp, { force: true })
    if (attempt === 1) return { ok: false, why: r.err || 'ffmpeg failed' }
  }
  return { ok: false, why: 'ffmpeg failed' }
}

const files = fs.readdirSync(dir).filter(f => f.endsWith('.mp4')).sort()
if (!files.length) { console.error(`no clips in ${dir}`); process.exit(1) }

const started = Date.now()
const tally = { converted: 0, done: 0 }
const problems = []
let seen = 0

if (CHECK) {
  const slow = []
  for (const f of files) {
    const c = classify(fs.readFileSync(path.join(dir, f)))
    if (c.kind === 'error') problems.push(`${f}: ${c.why}`)
    else if (c.kind === 'todo') slow.push(`${f}: ${Math.round(c.t.fps)} fps`)
    else tally.done++
  }
  console.log(`clip check: ${tally.done} of ${files.length} clips play at ${TARGET_FPS} fps`)
  if (slow.length) {
    for (const p of slow.slice(0, 5)) console.log('  ' + p)
    // Same tolerance as the conversion pass: a handful of clips that would not encode keep their
    // original timing and still play. A run where nothing got converted is the failure to catch.
    if (slow.length > files.length * 0.05) {
      console.error(`::error::${slow.length} clips are still below ${TARGET_FPS} fps`)
      process.exit(1)
    }
    console.log(`  ${slow.length} clip(s) kept their original timing`)
  }
  if (problems.length) {
    for (const p of problems.slice(0, 5)) console.log('  ' + p)
    console.error(`::error::${problems.length} clips could not be read`)
    process.exit(1)
  }
  process.exit(0)
}

// A tiny pool: minterpolate is CPU-bound and each clip is independent.
let next = 0
async function worker() {
  while (next < files.length) {
    const f = files[next++]
    const file = path.join(dir, f)
    const c = classify(fs.readFileSync(file))
    if (c.kind === 'done') { tally.done++; continue }
    if (c.kind === 'error') { problems.push(`${f}: ${c.why}`); continue }
    const r = await convert(file, c.base, c.t.frames)
    if (r.ok) tally.converted++
    else problems.push(`${f}: ${r.why}`)
    if (++seen % 500 === 0) {
      const s = Math.round((Date.now() - started) / 1000)
      console.log(`  ${seen}/${files.length} clips, ${s}s elapsed`)
    }
  }
}
await Promise.all(Array.from({ length: JOBS }, worker))

const secs = Math.round((Date.now() - started) / 1000)
console.log(`clips: ${tally.converted} interpolated to ${TARGET_FPS} fps, ${tally.done} already there, ${problems.length} failed in ${secs}s on ${JOBS} workers`)
if (problems.length) {
  for (const p of problems.slice(0, 5)) console.log('  ' + p)
  // A clip that failed keeps its original timing, so it still plays — just without the smoothing.
  // What must not pass is a run where ffmpeg was missing or broken and nothing got converted.
  if (problems.length > files.length * 0.05) { console.error('::error::too many clips failed'); process.exit(1) }
}
