import {spawnSync} from 'node:child_process'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import {studio} from './studio.mjs'
import {cases,score,runTrials} from './benchmark.mjs'
import {actions,decisions} from './docs/learn/scenarios.mjs'
function fixture(t){
  const temp=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'guard-test-'))
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}))
  const root=path.join(temp,'project'),base=path.join(temp,'sessions')
  fs.mkdirSync(root)
  fs.mkdirSync(base)
  const file=path.join(root,'a.js'),watch=path.join(root,'b.css')
  fs.writeFileSync(file,'draft\n')
  fs.writeFileSync(watch,'keep\n')
  const go=(op,q={})=>studio(base,{op,...q})
  const start=(names=['a.js','b.css'])=>go('start',{root,goal:'layout',files:names,scope:names.slice(0,1)}).id
  const seal=id=>go('seal',{id,revision:go('review',{id}).revision})
  return {root,base,file,watch,go,start,seal}
}
test('exclusive check, scope warning and later changes',t=>{
  const {file,watch,start,go,seal}=fixture(t)
  const id=start()
  assert.throws(()=>start(),/BUSY/)
  const read=go('review',{id})
  fs.writeFileSync(file,'const discount = 50\n')
  fs.writeFileSync(watch,'changed\n')
  assert.throws(()=>go('seal',{id,revision:read.revision}),/STALE_PLAN/)
  const r=seal(id)
  assert.equal(r.outside,1)
  assert.deepEqual(r.rows[0].hints,['Pricing or discounts'])
  assert.equal(go('history').length,1)
  assert.ok(start())
})
test('a card is bound to one task, one state and one selection revision',t=>{
  const {file,start,go,seal}=fixture(t)
  const id=start()
  const draft=go('handoff',{id})
  seal(id)
  const card=go('handoff',{id})
  assert.throws(()=>go('verify',{id,card:draft}),/STALE_HANDOFF/)
  assert.throws(()=>go('verify',{id,card:{...card,tests:'passed'}}),/STALE_HANDOFF/)
  assert.throws(()=>go('verify',{id,card:{...card,extra:'x'}}),/STALE_HANDOFF/)
  assert.throws(()=>go('verify',{id:start(),card}),/STALE_HANDOFF/)
  assert.equal(go('verify',{id,card}).status,'MATCH')
  assert.doesNotMatch(JSON.stringify(card),/a\.js|b\.css|draft|run-/)
  fs.writeFileSync(file,'later')
  assert.throws(()=>go('verify',{id,card}),/STALE_HANDOFF/)
})
test('partial plans can export the independent file only',t=>{
  const {file,watch,start,go,seal}=fixture(t)
  const id=start()
  fs.writeFileSync(file,'later draft')
  fs.writeFileSync(watch,'after')
  seal(id)
  fs.writeFileSync(file,'overlap')
  const {plan,state}=go('review',{id})
  assert.equal(state,'PARTIAL')
  const save=number=>go('export',{id,plan,selection:[{number,indexes:[1]}]})
  assert.throws(()=>save(1),/BLOCKED/)
  assert.equal(fs.readFileSync(path.join(save(2).folder,'selected','b.css'),'utf8'),'keep\n')
  assert.equal(fs.readFileSync(file,'utf8'),'overlap')
  assert.equal(fs.readFileSync(watch,'utf8'),'after')
})
test('new and removed files never delete or overwrite the source',t=>{
  const {file,root,start,go,seal}=fixture(t)
  const id=start(['a.js','new.js'])
  fs.unlinkSync(file)
  fs.writeFileSync(path.join(root,'new.js'),'new')
  const {plan}=seal(id)
  const out=go('export',{id,plan,selection:[1,2].map(number=>({number,indexes:[1]}))})
  assert.equal(fs.readFileSync(path.join(out.folder,'selected','a.js'),'utf8'),'draft\n')
  assert.ok(!fs.existsSync(file)&&!fs.existsSync(path.join(out.folder,'selected','new.js')))
  assert.equal(fs.readFileSync(path.join(root,'new.js'),'utf8'),'new')
})
for(const name of ['../a.js','/a.js','config.js','secret.txt','credentials.py','.env','a.png','session.txt','vendor/a.js']){
  test('reject '+name,t=>assert.throws(()=>fixture(t).start([name])))
}
test('refuse a hardlink, a binary, an oversized file and a secret-like value',t=>{
  const {file,root,start}=fixture(t)
  fs.linkSync(file,path.join(root,'alias.js'))
  assert.throws(()=>start(),/UNSAFE_FILE/)
  fs.unlinkSync(path.join(root,'alias.js'))
  for(const value of ['\x00','a'.repeat(524289),'pass'+'word = "fictional"']){
    fs.writeFileSync(file,value)
    assert.throws(()=>start())
  }
})
test('proof changes and out-of-date exports fail closed',t=>{
  const {base,file,start,go,seal}=fixture(t)
  const id=start()
  fs.writeFileSync(file,'updated')
  const {plan}=seal(id)
  fs.writeFileSync(file,'unrelated')
  assert.throws(()=>go('export',{id,plan,selection:[{number:1,indexes:[1]}]}),/STALE_PLAN/)
  fs.writeFileSync(path.join(base,id,'before.json'),'{}')
  assert.throws(()=>go('review',{id}),/CHECKPOINT_MISMATCH/)
})
test('65 cases each accept exactly one complete answer',()=>{
  const input=cases()
  const responses=[]
  for(const c of input.cases){
    const matches=[]
    for(const decision of decisions)for(const evidence of actions){
      const r={id:c.id,decision,evidence,seen:actions}
      if(score({version:input.version,responses:[r]}).passed)matches.push(r)
    }
    assert.equal(matches.length,1)
    responses.push(...matches)
  }
  const evaluate=rows=>score({version:input.version,responses:rows})
  assert.equal(evaluate(responses).passed,65)
  assert.equal(evaluate(responses.slice(0,1)).missing,64)
  assert.throws(()=>evaluate([responses[0],responses[0]]))
  assert.throws(()=>evaluate([{...responses[0],id:0.1}]))
  assert.throws(()=>evaluate([{...responses[0],extra:true}]))
  assert.equal(evaluate([{...responses[0],seen:[]}]).passed,0)
})
test('executable fixtures',()=>assert.equal(runTrials().passed,12))

test('operator observations cannot be silently reused on a different revision',t=>{
  const {file,start,go,seal}=fixture(t)
  const id=start()
  fs.writeFileSync(file,'new work')
  const revision=seal(id).revision
  const old=go('handoff',{id})
  const updated=go('report',{id,revision,result:'pass'})
  assert.equal(updated.tests,'operator-reported-pass')
  assert.throws(()=>go('verify',{id,card:old}),/STALE_HANDOFF/)
  assert.throws(()=>go('report',{id,revision,result:'fail'}),/CHECK_ALREADY_RECORDED/)
  fs.writeFileSync(file,'later')
  assert.equal(go('handoff',{id}).tests,'unverified')
  assert.throws(()=>go('report',{id,revision,result:'pass'}),/STALE_PLAN/)
})
test('before and after stay distinct from later file contents',t=>{
  const {file,start,go,seal}=fixture(t)
  const id=start()
  fs.writeFileSync(file,'edited')
  const revision=seal(id).revision
  assert.deepEqual(go('changes',{id,revision,number:1}),{before:'draft\n',after:'edited'})
  fs.writeFileSync(file,'later')
  assert.throws(()=>go('changes',{id,revision,number:1}),/STALE_PLAN/)
})
test('preflight refuses a reported failure and a changed revision',t=>{
  const {base,file,start,go,seal}=fixture(t)
  const id=start()
  const revision=seal(id).revision
  const source=path.join(base,'card.json')
  const step=card=>{
    fs.writeFileSync(source,JSON.stringify(card))
    return spawnSync(process.execPath,['handoff-check.mjs',base,id,source]).status
  }
  const initial=go('handoff',{id})
  assert.equal(step(initial),0)
  const failed=go('report',{id,revision,result:'fail'})
  assert.equal(step(failed),1)
  fs.writeFileSync(file,'other')
  assert.equal(step(initial),1)
})

test('project groups distinguish identical names, and can reuse the exact selection',t=>{
  const {root,base,start,go,seal}=fixture(t)
  const id=start()
  seal(id)
  const next=start()
  const second=path.join(path.dirname(root),'another','project')
  fs.mkdirSync(second,{recursive:true})
  fs.writeFileSync(path.join(second,'a.js'),'draft\n')
  go('start',{root:second,files:['a.js'],scope:['a.js'],goal:'other',title:'Different work'})
  const rows=go('workspace').list
  assert.equal(new Set(rows.map(x=>x.project)).size,2)
  assert.equal(new Set(rows.map(x=>x.name)).size,1)
  assert.deepEqual(go('local',{id:next}).info.scope,['a.js'])
  assert.equal(rows.length,3)
})
test('notes remain private and chronological across sessions',t=>{
  const {go,start,file}=fixture(t)
  const id=start()
  const r=go('local',{id})
  const save=next=>go('pause',{id,next,done:'local-only',revision:r.revision,binding:r.card.binding})
  const first=save('next action')
  save('new action')
  assert.equal(go('resume',{id}).next,'new action')
  assert.equal(go('resume',{id,key:first.key}).next,'next action')
  assert.equal(go('resume',{id}).timeline.length,2)
  assert.equal(go('resume',{id}).status,'MATCH')
  assert.doesNotMatch(JSON.stringify(go('handoff',{id})),/action|local-only|a\.js|project\\/)
  fs.writeFileSync(file,'moved')
  assert.equal(go('resume',{id}).status,'STALE')
  assert.deepEqual(go('resume',{id}).changed,['a.js'])
  assert.throws(()=>save('stale'),/STALE_PLAN/)
})
test('sealing or reporting invalidates the old note even with no changed files',t=>{
  const {go,start,seal}=fixture(t)
  const id=start()
  const pause=()=>{
    const r=go('local',{id})
    go('pause',{id,next:'Review',done:'Saved',revision:r.revision,binding:r.card.binding})
  }
  pause()
  const {revision}=seal(id)
  assert.equal(go('resume',{id}).status,'STALE')
  pause()
  go('report',{id,revision,result:'fail'})
  assert.equal(go('resume',{id}).status,'STALE')
  assert.deepEqual(go('resume',{id}).changed,[])
})
test('invalid note and wrong checkpoint refused',t=>{
  const {go,start}=fixture(t)
  const id=start()
  const r=go('local',{id})
  const save=next=>go('pause',{id,next,done:'',revision:r.revision,binding:r.card.binding})
  assert.throws(()=>save('   '),/NEXT_REQUIRED/)
  assert.throws(()=>save('a'.repeat(601)),/INVALID_NOTE/)
  assert.throws(()=>save('\u202etext'),/INVALID_NOTE/)
  save('okay')
  assert.throws(()=>go('resume',{id,key:'../task'}),/MISSING_PAUSE/)
  assert.throws(()=>go('resume',{id:'../task'}),/INVALID_REQUEST/)
})
test('a missing or damaged record does not hide another project',t=>{
  const {go,start,base,seal}=fixture(t)
  const id=start()
  seal(id)
  const next=start()
  fs.writeFileSync(path.join(base,id,'task.json'),'bad')
  const ws=go('workspace')
  assert.equal(ws.broken,1)
  assert.equal(ws.list[0].id,next)
})
