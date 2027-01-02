import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {kit} from './kit.mjs'

const all='codex,claude,cursor'
const read=p=>fs.readFileSync(p,'utf8')
function setup(t){
  const tmp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'kit-'))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const root=path.join(tmp,'sample shop'),home=path.join(tmp,'local kit')
  fs.mkdirSync(root)
  const file=path.join(root,'button.css'),watch=path.join(root,'fee.mjs')
  fs.writeFileSync(file,'button{}')
  fs.writeFileSync(watch,'export const fee=5')
  const install=(agents=all)=>kit('install',root,home,agents)
  const go=(op,...args)=>kit(op,home,...args)
  const begin=()=>go('begin','--edit','button.css','--watch','fee.mjs').id
  return {root,home,file,watch,tmp,install,begin,go}
}

test('plan is read-only and a clean uninstall preserves unrelated files',t=>{
  const {root,home,install,go}=setup(t)
  const preview=kit('plan',root,home,all)
  assert.equal(fs.existsSync(home),false)
  assert.deepEqual(fs.readdirSync(root).sort(),['button.css','fee.mjs'])
  assert.deepEqual(install().changes,preview.changes)
  assert.equal(go('doctor').held,false)
  const [codex,claude,cursor]=preview.changes.map(p=>read(path.join(root,p)))
  assert.equal(codex,claude)
  assert.ok(cursor.startsWith('---\ndescription:')&&cursor.includes('alwaysApply: true\n---\n'))
  assert.ok(cursor.endsWith(codex))
  assert.ok(!cursor.includes(home))
  assert.throws(()=>install())
  const existing=path.join(root,'.cursor/rules/other.mdc')
  fs.writeFileSync(existing,'keep')
  assert.equal(go('uninstall').recordsKept,true)
  assert.equal(read(existing),'keep')
  assert.equal(go('uninstall').alreadyRemoved,true)
  assert.equal(go('doctor').removed,true)
})

test('existing guidance prevents partial setup, manual mode changes no project file',t=>{
  const {root,home,install,go}=setup(t)
  const p=path.join(root,'CLAUDE.md')
  fs.writeFileSync(p,'local instructions')
  assert.throws(()=>install(),/INSTRUCTION_EXISTS/)
  assert.ok(!fs.existsSync(home)&&!fs.existsSync(path.join(root,'AGENTS.md')))
  assert.deepEqual(install('manual').changes,[])
  assert.ok(go('doctor').manual)
  assert.ok(read(path.join(home,'guides/codex.md')).includes('inbox'))
  go('uninstall')
  assert.equal(read(p),'local instructions')
})

test('changed instructions block the entire removal, including earlier entries',t=>{
  const {root,go,install}=setup(t)
  install()
  fs.appendFileSync(path.join(root,'CLAUDE.md'),'\nExtra local rule')
  assert.equal(go('doctor').held,true)
  assert.throws(()=>go('uninstall'),/INSTRUCTIONS_CHANGED/)
  assert.ok(fs.existsSync(path.join(root,'AGENTS.md')))
  assert.ok(read(path.join(root,'CLAUDE.md')).endsWith('Extra local rule'))
})

test('preflight refuses overrides, links, unknown agents and nested private storage',t=>{
  const {root,tmp,home,install}=setup(t)
  assert.throws(()=>install('other'),/BAD_AGENT/)
  assert.throws(()=>install('codex,codex'),/BAD_AGENT/)
  assert.throws(()=>kit('install',root,path.join(root,'local'),all),/OVERLAP/)
  const outside=path.join(tmp,'outside')
  fs.mkdirSync(outside)
  fs.symlinkSync(outside,path.join(root,'.cursor'),process.platform==='win32'?'junction':'dir')
  assert.throws(()=>install('cursor'))
  assert.deepEqual(fs.readdirSync(outside),[])
  fs.writeFileSync(path.join(root,'AGENTS.override.md'),'mine')
  assert.throws(()=>install('codex'),/OVERRIDE_PRESENT/)
  assert.ok(!fs.existsSync(home))
})

test('hard-linked instructions are never removed',t=>{
  const {root,tmp,install,go}=setup(t)
  install('codex')
  const p=path.join(root,'AGENTS.md')
  fs.linkSync(p,path.join(tmp,'linked.md'))
  assert.throws(()=>go('uninstall'),/CHECK_FILE/)
  assert.ok(fs.existsSync(p))
})

test('simulated Codex to Claude Code to Cursor transfer uses one journal',t=>{
  const {root,home,install,begin,go,tmp,file}=setup(t)
  install()
  const id=begin()
  const note=path.join(tmp,'progress.json')
  const inspect=()=>go('inspect',id)
  const claim=()=>go('claim',id,inspect().ticket,'writer-stopped').writer
  const use=(w,op,...args)=>go(op,id,...args,'--writer',w)
  const offer=w=>use(w,'offer',inspect().ticket,note)
  const codex=claim()
  fs.writeFileSync(file,'button{width:12rem}')
  fs.writeFileSync(note,JSON.stringify({done:'Internal memo',next:'Review widths',tests:'Pending'}))
  offer(codex)
  assert.throws(()=>go('uninstall'),/TASKS_PENDING/)
  const row=go('inbox').pending[0]
  const html=read(go('board').report)
  assert.ok(html.includes(row.alias)&&html.includes('Ready for handoff'))
  for(const value of [root,home,id,codex,'Internal memo','button.css','12rem','fee.mjs'])assert.ok(!html.includes(value))
  const claude=claim()
  assert.throws(()=>use(codex,'review'),/WRITER_REQUIRED/)
  assert.equal(use(claude,'resume').status,'MATCH')
  assert.equal(inspect().localNote.next,'Review widths')
  offer(claude)
  const cursor=claim()
  assert.equal(use(cursor,'resume').status,'MATCH')
  const {receipt}=use(cursor,'review')
  assert.equal(use(cursor,'finish',receipt).verdict,'MANUAL_REVIEW')
  assert.equal(use(cursor,'verify').status,'MATCH')
  assert.ok(use(cursor,'close','passed').closed)
  assert.deepEqual(go('inbox').pending,[])
  assert.ok(read(go('board').report).includes('Task closed'))
  assert.equal(go('summary').work.tasks,1)
  go('uninstall')
  assert.equal(read(file),'button{width:12rem}')
  assert.ok(fs.existsSync(path.join(home,'records',id)))
  assert.throws(begin,/REMOVED/)
})

test('dashboard flags drift and holds without accepting changes or saving notes',t=>{
  const {go,install,begin,file,watch}=setup(t)
  install('manual')
  assert.ok(read(go('board').report).includes('No tasks here yet'))
  const id=begin()
  const ticket=go('inspect',id).ticket
  fs.writeFileSync(file,'a{}')
  const before=go('inspect',id)
  assert.ok(read(go('board').report).includes('Changes to review'))
  assert.equal(go('inspect',id).ticket,before.ticket)
  assert.throws(()=>go('claim',id,ticket,'writer-stopped'),/STALE_REVIEW/)
  fs.writeFileSync(watch,'export const fee=10')
  assert.ok(read(go('board').report).includes('On hold'))
  assert.equal(go('inspect',id).mode,'STOP')
})

test('selection requires an explicit edit and watch and rejects traversal',t=>{
  const {install,go}=setup(t)
  install('manual')
  assert.throws(()=>go('begin','--edit','button.css'))
  assert.throws(()=>go('begin','--edit','button.css','--watch','../other.css'))
  assert.throws(()=>go('begin','--edit','button.css','--watch','button.css'))
  assert.deepEqual(go('inbox').pending,[])
})

test('same text in a replaced instruction file is not ours to delete',t=>{
  const {root,install,go}=setup(t)
  install('codex')
  const p=path.join(root,'AGENTS.md')
  fs.renameSync(p,p+'.old')
  fs.copyFileSync(p+'.old',p)
  assert.throws(()=>go('uninstall'),/INSTRUCTIONS_CHANGED/)
  assert.ok(fs.existsSync(p))
})

test('a busy setup lock blocks begin and removal and is never cleared by a retry',t=>{
  const {home,install,begin,go}=setup(t)
  install('manual')
  const lock=path.join(home,'.kit-lock')
  fs.writeFileSync(lock,'other')
  assert.throws(begin,/BUSY/)
  assert.throws(()=>go('uninstall'),/BUSY/)
  assert.equal(read(lock),'other')
})

test('board does not follow a rewritten journal into markup',t=>{
  const {home,begin,install,go}=setup(t)
  install('manual')
  const id=begin()
  fs.writeFileSync(path.join(home,'records',id,'daily-000002.json'),'<img src="external">')
  const page=read(go('board').report)
  assert.ok(page.includes('Check records'))
  assert.ok(!page.includes('<img'))
  assert.throws(()=>go('uninstall'),/TASKS_PENDING/)
})

test('kit keeps check names private across three cooperating sessions',t=>{
  const {install,go,begin,root}=setup(t)
  install()
  const id=begin()
  const inspect=()=>go('inspect',id)
  const claim=()=>go('claim',id,inspect().ticket,'writer-stopped').writer
  const first=claim()
  go('plan-checks',id,inspect().ticket,'private-case','--writer',first)
  go('start-check',id,inspect().ticket,'private-case','--writer',first)
  const second=claim()
  const page=read(go('board').report)
  assert.ok(page.includes('1 interrupted'))
  for(const v of [id,first,root,'private-case','button.css']){
    assert.ok(!page.includes(v)&&!go('brief',id).prompt.includes(v))
  }
  const {attempt}=go('start-check',id,inspect().ticket,'private-case','--writer',second)
  go('record-check',id,attempt,'passed','--writer',second)
  const third=claim()
  assert.equal(go('resume',id,'--writer',third).status,'MATCH')
  assert.equal(inspect().checks.complete,true)
  assert.ok(read(go('board').report).includes('1 passed'))
})

test('the offline board separates measured progress, failure and the receiving tool',t=>{
  const {install,begin,go,tmp}=setup(t)
  install('manual')
  const id=begin(),ticket=()=>go('inspect',id).ticket
  const writer=go('claim',id,ticket(),'writer-stopped').writer
  const rules=path.join(tmp,'rules.json')
  fs.writeFileSync(rules,JSON.stringify([{file:1,contains:'do-not-share'}]))
  const step=(op,arg)=>go(op,id,ticket(),arg,'--writer',writer)
  step('plan-auto',rules)
  step('run-check','syntax')
  const result=step('run-check','expectations')
  assert.equal(result.exitCode,1)
  const a=read(go('board').report)
  assert.ok(a.includes('1 of 2 measured checks passed')&&a.includes('Review the failed check'))
  const card=step('send-to','cursor')
  const b=read(go('board').report)
  assert.ok(b.includes('For Cursor')&&b.includes('1 failed'))
  assert.ok(card.prompt.includes('Cursor'))
  assert.ok(!b.includes('do-not-share')&&!b.includes(id))
  for(const client of ['cursor','codex','claude']){
    const guide=read(path.join(tmp,'local kit','guides',client+'.md'))
    assert.ok(guide.includes(client+'-writer-stopped')&&guide.includes('run-check'))
  }
})

test('invalid JavaScript fails and valid top-level throws are never executed',t=>{
  const {install,go,root,tmp}=setup(t)
  install('manual')
  const file=path.join(root,'change.mjs')
  fs.writeFileSync(file,"throw new Error('private-marker')")
  const id=go('begin','--edit','change.mjs','--watch','button.css').id
  const ticket=()=>go('inspect',id).ticket
  const writer=go('claim',id,ticket(),'writer-stopped').writer
  const stage=(op,arg)=>go(op,id,ticket(),arg,'--writer',writer)
  stage('plan-auto','syntax')
  assert.equal(stage('run-check','syntax').exitCode,0)
  fs.writeFileSync(file,'export const missing =')
  const note=path.join(tmp,'note.json')
  fs.writeFileSync(note,JSON.stringify({done:'Reviewed broken example',tests:'Repeat syntax',next:'Investigate'}))
  stage('mark',note)
  const bad=stage('run-check','syntax')
  assert.ok(bad.held&&bad.exitCode===1)
  assert.ok(!JSON.stringify(bad).includes('missing'))
  assert.ok(!go('inspect',id).checks.complete)
})
