import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {sample} from '../docs/sample.mjs'
import {recover, localPreview, exportParts} from '../recovery/recover.mjs'

const cli = fileURLToPath(new URL('../desktop/daily.mjs', import.meta.url))
const read = file => fs.readFileSync(file, 'utf8')
const put = (file, body) => fs.writeFileSync(file, body, {flag:'wx'})
const {draft, sealed, current, goal} = sample()

// Every call starts a fresh process. No model, user repository or editor required.
function relay(box, scenario) {
  const root = path.join(box, 'storefront')
  const records = path.join(box, 'journal')
  for (const dir of [root, records]) fs.mkdirSync(dir)
  const file = path.join(root, 'cart.js')
  const watch = path.join(root, 'fee.js')
  const scope = path.join(box, 'profile.json')
  const memo = path.join(box, 'note.json')
  put(file, draft)
  put(watch, 'const fee = 5\n')
  put(scope, JSON.stringify({root, files:['cart.js','fee.js'], scope:['cart.js'], goal:'other'}))
  put(memo, JSON.stringify({
    done:'Changed the route and improved the label.',
    next:'Confirm the route with the owner. Retest the tax amount.',
    tests:'No checkout tests yet.'
  }))
  function call(expected, ...args) {
    const child = spawnSync(process.execPath, [cli, records, ...args], {encoding:'utf8', timeout:15000})
    assert.equal(child.status, expected, 'Unexpected relay status for ' + args[0])
    return expected === 2 ? JSON.parse(child.stderr).error : JSON.parse(child.stdout)
  }
  const start = (...args) => call(0, ...args)
  if (scenario === 'missing') {
    assert.deepEqual(start('inbox').pending, [])
    assert.throws(() => localPreview(root, records, 'missing'), error => error.reason === 'UNSAFE_FILE')
    assert.equal(read(file), draft)
    return 'NO CHECKPOINT · Find the original records or use an independent backup.'
  }
  const {id} = start('begin', scope, 'control')
  const first = start('claim', id, start('inspect', id).ticket, 'writer-stopped')
  assert.equal(first.canEdit, true)
  assert.equal(start('resume', id, '--writer', first.writer).status, 'MATCH')
  fs.writeFileSync(file, sealed)
  const reviewed = call(1, 'inspect', id)
  assert.equal(reviewed.mode, 'REVIEW_DRIFT')
  assert.equal(read(file), sealed)
  assert.equal(read(watch), 'const fee = 5\n')
  start('mark', id, reviewed.ticket, memo, '--writer', first.writer)
  if (scenario === 'handoff') {
    start('offer', id, start('inspect', id).ticket, memo, '--writer', first.writer)
    assert.equal(call(2, 'review', id, '--writer', first.writer), 'WRITER_REQUIRED')
  }
  // The first process is gone. A file may change before the next session.
  if (scenario === 'drift') fs.writeFileSync(file, current)
  if (scenario === 'watch') fs.writeFileSync(watch, 'const fee = 9\n')
  const previous = [read(file), read(watch)]
  const {pending} = start('inbox')
  assert.equal(pending.length, 1)
  assert.equal(pending[0].id, id)
  const blocked = ['drift','watch'].includes(scenario)
  const v = call(blocked ? 1 : 0, 'inspect', pending[0].id)
  assert.equal(v.mode, {handoff:'OFFERED', interrupted:'OPEN', drift:'REVIEW_DRIFT', watch:'STOP'}[scenario])
  if (blocked) {
    assert.equal(call(2, 'claim', id, v.ticket, 'writer-stopped'), scenario === 'watch' ? 'HOLD' : 'REVIEW_DRIFT')
  } else {
    assert.equal(v.noteMatches, true)
    assert.equal(v.localNote.tests, 'No checkout tests yet.')
    const second = start('claim', id, v.ticket, 'writer-stopped')
    assert.notEqual(first.writer, second.writer)
    assert.equal(second.canEdit, true)
    assert.equal(start('resume', id, '--writer', second.writer).status, 'MATCH')
    assert.equal(call(2, 'review', id, '--writer', first.writer), 'WRITER_REQUIRED')
  }
  assert.deepEqual([read(file), read(watch)], previous)
  return blocked ? v.mode + ' · Identify the later change before claiming.'
    : v.mode + ' → MATCH · The checkpoint matches. Checkout tests are still pending.'
}

// An independent recovery checkpoint covers the original edit, before the tax change.
function recoverRoute(box, scenario) {
  const root = path.join(box, 'shop')
  fs.mkdirSync(root)
  const file = path.join(root, 'cart.js')
  const records = path.join(box, 'history')
  const out = path.join(box, 'preview')
  put(file, draft)
  const {before} = recover('begin', root, records, 'cart.js')
  fs.writeFileSync(file, sealed)
  const ref = recover('seal', root, records, before).sealed
  const later = scenario === 'overlap' ? sample(true).current : current
  fs.writeFileSync(file, later)
  const preview = localPreview(root, records, ref)
  if (scenario === 'overlap') {
    assert.equal(preview.status, 'CONFLICT')
    assert.equal(fs.existsSync(out), false)
    assert.equal(read(file), later)
    return 'CONFLICT · Someone changed the same route. Ask which value to keep.'
  }
  assert.equal(preview.status, 'READY')
  const exportRoute = proposal => exportParts(root, records, ref, proposal.plan, out,
    [{number:1, indexes:[1]}])
  const stale = scenario === 'stale'
  const actual = stale ? later.replace('0.08','0.09') : later
  if (stale) {
    fs.writeFileSync(file, actual)
    assert.throws(() => exportRoute(preview), error => error.reason === 'STALE_PLAN')
    assert.equal(fs.existsSync(out), false)
    assert.equal(read(file), actual)
  }
  const fresh = stale ? localPreview(root, records, ref) : preview
  assert.equal(fresh.status, 'READY')
  // This exact inverse is preapproved only for this generated fixture.
  const wanted = stale ? goal.replace('0.08','0.09') : goal
  assert.equal(actual.replace('/pay','/checkout'), wanted)
  assert.equal(exportRoute(fresh).status, 'EXPORTED')
  const copy = read(path.join(out, 'selected', 'cart.js'))
  assert.equal(copy, wanted)
  assert.equal(read(file), actual)
  return (stale ? 'STALE_PLAN → fresh review → ' : '') +
    'EXPORTED · Only the temporary copy changed.\n- const route = "/pay"\n+ const route = "/checkout"\n' +
    '  Kept "Pay now" and tax ' + (stale ? '0.09' : '0.08')
}

for (const name of ['handoff','interrupted','drift','watch','missing','separate','stale','overlap']) {
  const box = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'guard-practice-'))
  try {
    const answer = ['separate','stale','overlap'].includes(name) ? recoverRoute(box, name) : relay(box, name)
    console.log(name + ' · ' + answer)
  } finally {
    fs.rmSync(box, {recursive:true, force:true, maxRetries:3})
  }
}
