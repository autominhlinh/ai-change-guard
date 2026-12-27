import test from 'node:test'
import assert from 'node:assert/strict'
import {inputs,score} from './benchmark.mjs'
import {solve} from './adapter.mjs'
import {inverse} from '../recovery/merge.mjs'

test('all layouts match the independently constructed outputs',()=>{
  const rows=inputs()
  assert.equal(new Set(rows.map(x=>x.id)).size,120)
  assert.equal(score(rows.map(solve)).passed,120)
})
test('unterminated last line distinguishes an otherwise duplicate insertion',()=>{
  for(const sep of ['\n','\r\n']){
    const original=['draft','gap','end'].join(sep)
    const agent=original+sep+'end'
    assert.deepEqual(inverse(original,agent,agent.replace('draft','user')),
      {action:'merge',text:original.replace('draft','user')})
    assert.equal(inverse(original+sep,agent+sep,agent.replace('draft','user')+sep).action,'conflict')
  }
})
test('a skipped case, a missed conflict and a wrong byte never pass',()=>{
  const answers=inputs().map(solve)
  const denied=answers.find(a=>a.action==='conflict')
  denied.text='never display me'
  answers[0].text+=' '
  answers[1]={id:answers[1].id,action:'unsupported'}
  answers.pop()
  const r=score(answers)
  assert.equal(r.passed,116)
  for(const k of ['missedConflicts','unsupported','missing','wrong'])assert.equal(r[k],1)
  assert.doesNotMatch(JSON.stringify(r),/never display me/)
  assert.throws(()=>score([denied,denied]))
  assert.throws(()=>score([{id:'unknown',action:'keep'}]))
})
