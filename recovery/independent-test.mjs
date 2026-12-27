import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {spawnSync} from 'node:child_process'
import {inverse,segments,compose} from './merge.mjs'
import {inspectSelection,recover,exportSelected} from './recover.mjs'
import {runParts} from './parts.mjs'
import {recoveryTools} from './tools.mjs'
import {timeline,choose} from './timeline.mjs'
import {setup} from '../agent.mjs'

const sample=n=>Array.from({length:n},(_,i)=>'L'+i).join('\r\n')
for(const n of [1599,1600,1601,2347,50000]) test(n+' lines, no trailing newline, two edits and a later change',()=>{
  const original=sample(n)
  const agent=original.replace('L1\r','A\r').replace('L400\r','B\r')
  const now=agent.replace('L900\r','C\r')
  const proposal=inverse(original,agent,now)
  assert.equal(proposal.action,'merge')
  assert.ok(proposal.text===original.replace('L900\r','C\r'))
  const parts=segments(now,proposal)
  assert.deepEqual(parts.map(p=>p.line),[2,401])
  assert.ok(compose({...proposal,current:now,parts},[2])===now.replace('B\r','L400\r'))
})
test('large alignment rejects ambiguity, touching changes and excess distance',()=>{
  const a=sample(2000)
  const b=a.replace('L1\r','agent\r')
  for(const c of ['L1','L2'])assert.equal(inverse(a,b,b.replace(c==='L1'?'agent\r':'L2\r','user\r')).action,'conflict')
  assert.equal(inverse(a,'L0\r\n'+a,('L0\r\n'+a).replace('L99','U')).action,'conflict')
  const insert='extra\n'.repeat(64)
  assert.equal(inverse(a,insert+a,insert+a+'x').text,a+'x')
  assert.equal(inverse(a,'x\n'+insert+a,'x\n'+insert+a+'x').action,'conflict')
  const huge=sample(50001)
  assert.equal(inverse(huge,'X'+huge,'X'+huge+'!').action,'conflict')
  assert.equal(segments('X'+huge,inverse(huge,'X'+huge,'X'+huge))[0].whole,true)
})
function fixture(t){
  const tmp=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'independent-')))
  t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}))
  const root=path.join(tmp,'project'), parent=path.join(tmp,'store')
  fs.mkdirSync(root)
  fs.mkdirSync(parent)
  const put=(name,text)=>fs.writeFileSync(path.join(root,name),text)
  return {tmp,root,parent,put}
}
test('PARTIAL isolates a conflict, checks the skipped file and refuses blanket or mixed exports',t=>{
  const {tmp,root,parent,put}=fixture(t)
  const vault=path.join(parent,'one'),dest=path.join(tmp,'review')
  const tools=recoveryTools(root,vault,['a.js','b.js'])
  put('a.js','original')
  put('b.js','draft')
  tools.call('checkpoint_begin')
  put('a.js','agent')
  put('b.js','changed')
  tools.call('checkpoint_seal')
  put('a.js','later')
  assert.deepEqual(tools.call('recovery_plan'),{status:'PARTIAL',counts:{conflict:1,restore:1}})
  const rows=timeline(root,parent)
  const item=choose(rows,rows[0].id)
  assert.equal(item.blocked,1)
  const args=[root,vault,item.sealed]
  const view=runParts(['list',...args])
  assert.deepEqual(view.blocked,[1])
  assert.deepEqual(view.parts.map(p=>p.id),['2.1'])
  assert.doesNotMatch(JSON.stringify(view),/draft|later|\.js/)
  const params=[...args,view.plan,dest]
  assert.equal(recover('export',...params).status,'CONFLICT')
  assert.equal(exportSelected(...params,[1,2]).status,'CONFLICT')
  assert.equal(runParts(['export',...params,'1.1']).status,'CONFLICT')
  put('a.js','later again')
  assert.throws(()=>runParts(['export',...params,'2.1']),/STALE_PLAN/)
  assert.equal(fs.existsSync(dest),false)
  put('a.js','later')
  assert.equal(runParts(['export',...params,'2.1']).status,'EXPORTED')
  assert.deepEqual(fs.readdirSync(path.join(dest,'selected')),['b.js'])
  assert.equal(fs.readFileSync(path.join(dest,'selected','b.js'),'utf8'),'draft')
  assert.equal(fs.readFileSync(path.join(root,'b.js'),'utf8'),'changed')
})
test('check is read-only, automatic guard stops unsafe launches and seals failures',t=>{
  const {root,parent,put}=fixture(t)
  const config=path.join(parent,'demo.json')
  setup(config,root,['a.js','missing.js'])
  const cli=(mode,...args)=>spawnSync(process.execPath,['agent.mjs',mode,config,...args],{encoding:'utf8'})
  const auto=()=>cli('auto','--',process.execPath,'-e',"require('fs').writeFileSync('a.js','edited');process.exit(7)")
  for (const text of [sample(50001),'x'.repeat(480000)]) {
    put('a.js',text)
    const check=cli('check')
    assert.equal(check.status,0)
    assert.equal(JSON.parse(check.stdout).missing,1)
    assert.doesNotMatch(check.stdout,/\.js|L100/)
    assert.equal(auto().status,2)
    assert.ok(fs.readFileSync(path.join(root,'a.js'),'utf8')===text)
    assert.deepEqual(fs.readdirSync(path.join(parent,'sessions')),[])
  }
  put('a.js',sample(2000))
  assert.equal(inspectSelection(root,['a.js']).large,1)
  const r=auto()
  assert.equal(r.status,7)
  assert.doesNotMatch(r.stderr,/\.js|edited|L100/)
  assert.equal(JSON.parse(r.stderr.trim().split('\n').pop()).changed,1)
  assert.equal(JSON.parse(cli('list').stdout)[0].status,'READY')
})
