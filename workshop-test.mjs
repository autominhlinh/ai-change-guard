import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {make,ids,grade,readProgress,record,progress} from './docs/learn/scenarios.mjs'

const seen=['inspect','test','ask']
const cli=(args,input)=>spawnSync(process.execPath,['lab/evaluate.mjs',...args],{input,encoding:'utf8'})
const sample={id:0,seen,decision:'keep',evidence:'test'}
const pack=responses=>JSON.stringify({version:'practice-1',responses})
// Independent specification in public case order, including checkout-specific failures.
const standard=['keep test','pause test','pause ask','pause inspect','repair test','undo test']
const oracle=[...standard.slice(0,5),'repair test','repair test','repair test','undo test',
  ...Array(8).fill(standard).flat()]
const replies=oracle.map((pair,id)=>{
  const [decision,evidence]=pair.split(' ')
  return {id,seen,decision,evidence}
})
test('all 57 cases have exactly one justified decision and need all checks',()=>{
  assert.equal(ids().length,57)
  for(const row of replies){
    const {id}=row
    assert.equal(grade(id,row).passed,true)
    let winners=0
    for(const decision of ['keep','repair','pause','undo'])for(const evidence of seen){
      if(grade(id,{seen,decision,evidence}).passed)winners++
    }
    assert.equal(winners,1)
    for(const omit of seen){
      assert.deepEqual(grade(id,{...row,seen:seen.filter(s=>s!==omit)}),
        {passed:false,reason:'incomplete',missing:[omit]})
    }
    const result=grade(id,row)
    assert.ok(result.prompt && result.risk && result.why && result.fix)
  }
})
test('the same agent claim can hide different observations in each project',()=>{
  const suite=ids().map(make)
  assert.equal(new Set(suite.map(c=>JSON.stringify(c.observations))).size,57)
  for(let t=0;t<9;t++){
    const cases=ids(t).map(make)
    assert.equal(cases.length,t===0?9:6)
    assert.equal(new Set(cases.map(c=>c.claim)).size,1)
    assert.equal(new Set(cases.map(c=>c.skill)).size,1)
    assert.ok(cases.some(c=>c.observations.ask.includes('older revision')))
    assert.ok(cases.some(c=>c.observations.test.includes('has not run')))
  }
  assert.throws(()=>make(-1))
  assert.throws(()=>make('1'))
})
test('first attempts survive retries and saved records accept no extra content',()=>{
  const rows=[]
  record(rows,0,false); record(rows,0,true); record(rows,0,false)
  assert.deepEqual(rows,[{id:0,first:false,solved:true}])
  assert.equal(progress(rows).length,6)
  assert.deepEqual(progress(rows)[0],{skill:'Testing changes',first:0,solved:1,tried:1})
  const parse=records=>readProgress(JSON.stringify({version:1,records}))
  assert.deepEqual(parse([{...rows[0],note:'omit'}]),rows)
  for(const invalid of [[...rows,...rows],[{id:0,solved:false,first:true}],[{id:500}],[{}]])assert.throws(()=>parse(invalid))
})
test('the JSON contract covers all fixtures, distinguishes an incomplete run and withholds the rubric',()=>{
  const list=JSON.parse(cli(['list']).stdout)
  assert.equal(list.cases.length,57)
  assert.ok(!JSON.stringify(list).includes('observations'))
  assert.deepEqual(JSON.parse(cli(['case','3']).stdout).case,make(3))
  const all=cli(['score'],pack(replies))
  assert.equal(all.status,0)
  assert.equal(JSON.parse(all.stdout).passed,57)
  const partial=cli(['score'],pack([{...sample,seen:['test']}]))
  assert.equal(partial.status,1)
  assert.deepEqual(JSON.parse(partial.stdout).results[0].missing,['inspect','ask'])
  const guess=cli(['score'],pack(replies.map(({id})=>({...sample,id}))))
  assert.equal(guess.status,1)
  assert.equal(JSON.parse(guess.stdout).passed,9)
  assert.ok(!guess.stdout.includes('observations'))
})
test('untrusted fields, repeated cases, wrong versions, malformed input and oversized data fail closed',()=>{
  for(const data of [pack([]),pack([sample,sample]),pack([{...sample,seen:['ask','ask']}]),
    pack([{...sample,decision:'invalid'}]),pack([{...sample,extra:'do not echo'}]),
    pack([sample]).replace('practice-1','future'),'{','x'.repeat(65537)]){
    const r=cli(['score'],data)
    assert.equal(r.status,2)
    assert.equal(r.stdout,'')
    assert.ok(!r.stderr.includes('do not echo'))
  }
})
