import assert from 'node:assert/strict'
import {test} from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {spawnSync} from 'node:child_process'
import {setup} from '../agent.mjs'
import {reserve,finish} from '../recovery/coordinate.mjs'
import {sample} from '../docs/sample.mjs'

function fixture(t){
  const box=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-tasks-'))
  t.after(()=>fs.rmSync(box,{recursive:true,force:true}))
  const root=path.join(box,'workspace'),store=path.join(box,'private')
  fs.mkdirSync(root)
  fs.mkdirSync(store)
  const config=path.join(store,'profile.json'),sessions=path.join(store,'sessions')
  const {draft,config:values}=sample()
  const files=['cart.js','config.js']
  const put=(n,v)=>fs.writeFileSync(path.join(root,n),v)
  put(files[0],draft)
  put(files[1],values[0])
  setup(config,root,files)
  const cli=(op,...args)=>spawnSync(process.execPath,['agent.mjs',op,config,...args],{encoding:'utf8'})
  function request(...args){
    const r=cli(...args)
    assert.equal(r.status,0)
    return JSON.parse(r.stdout)
  }
  return {box,root,config,sessions,files,cli,request,put}
}
test('operator labels, review and selective export with an intervening writer',t=>{
  const {box,root,sessions,files,cli,request,put}=fixture(t)
  const {sealed,current,goal,config}=sample()
  const edit="const fs=require('node:fs');fs.writeFileSync('cart.js',"+JSON.stringify(sealed)+");fs.writeFileSync('config.js',"+JSON.stringify(config[1])+")"
  assert.equal(cli('protect','script','17','--',process.execPath,'-e',edit).status,0)
  put(files[0],current)
  put(files[1],config[2])
  const [row]=request('board')
  assert.equal(row.status,'PARTIAL')
  assert.deepEqual([row.writer,row.task,row.conflicts,row.parts],['script',17,1,2])
  const report=request('review',row.id)
  assert.deepEqual(report.blocked,[2])
  const dest=path.join(box,'review')
  assert.equal(request('export',row.id,report.plan,dest,'1.1').status,'EXPORTED')
  assert.equal(fs.readFileSync(path.join(dest,'selected/cart.js'),'utf8'),goal)
  assert.equal(fs.readFileSync(path.join(root,'cart.js'),'utf8'),current)
  assert.equal(fs.existsSync(path.join(dest,'selected/config.js')),false)
  const html=fs.readFileSync(path.join(sessions,request('board','--html').name),'utf8')
  assert.match(html,/PARTIAL/)
  assert.doesNotMatch(html,/cart\.js|config\.js|pay now|<script|[0-9a-f]{24}|workspace/i)
  const vault=path.join(sessions,fs.readdirSync(sessions).find(n=>n.startsWith('run-')))
  fs.writeFileSync(path.join(vault,'task.json'),JSON.stringify({writer:'<script>',number:1}))
  assert.equal(request('board')[0].status,'UNVERIFIED')
})
test('an open session excludes overlapping work but allows a separate selection',t=>{
  const {root,sessions,files,config,request,cli,put}=fixture(t)
  const vault=path.join(sessions,'open')
  const start=reserve(root,vault,[files[0]])
  assert.equal(cli('protect','script','1','--',process.execPath,'-e','process.exit(42)').status,3)
  assert.equal(request('board')[0].status,'OPEN')
  const other=path.join(path.dirname(config),'other.json')
  setup(other,root,[files[1]])
  const child=spawnSync(process.execPath,['agent.mjs','protect',other,'script','2','--',process.execPath,'-e',"require('node:fs').writeFileSync('config.js','new');process.exit(7)"])
  assert.equal(child.status,7)
  assert.deepEqual(request('board').map(x=>x.status).sort(),['OPEN','READY'])
  put(files[0],'second edit')
  finish(root,vault,[files[0]],start.before)
  assert.ok(request('board').some(x=>x.writer==='unknown'&&x.status==='READY'))
  for(const args of [['custom','3'],['script','-1'],['script','10000']]){
    assert.equal(cli('protect',...args,'--',process.execPath,'-e','process.exit(42)').status,2)
  }
})
test('a binary edit that cannot seal leaves an open checkpoint',t=>{
  const {cli,request,put}=fixture(t)
  const r=cli('protect','script','7','--',process.execPath,'-e',"require('node:fs').writeFileSync('cart.js',Buffer.from([0]))")
  assert.equal(r.status,2)
  assert.equal(request('board')[0].status,'OPEN')
  // Preflight refuses binary input before any reservation attempt.
  assert.equal(cli('protect','script','8','--',process.execPath,'-e','process.exit(42)').status,2)
  put('cart.js','safe again')
  assert.equal(cli('protect','script','8','--',process.execPath,'-e','process.exit(42)').status,3)
})

test('safe resume carries a handoff across processes and refuses stale exports', {timeout:120000}, () => {
  const run = spawnSync(process.execPath, ['lab/resume.mjs'], {
    cwd: path.resolve(import.meta.dirname, '..'), encoding:'utf8', timeout:110000
  })
  assert.equal(run.status, 0, run.stderr)
  for (const text of ['OFFERED → MATCH','OPEN → MATCH','REVIEW_DRIFT','watch · STOP',
                      'NO CHECKPOINT','STALE_PLAN','CONFLICT','tax 0.08','tax 0.09'])
    assert.ok(run.stdout.includes(text), text)
})
