import {suite} from './suite.mjs'
import {solve} from './adapter.mjs'
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'

const cases=suite()
const expected=new Map(cases.map(({answer})=>[answer.id,answer]))
export const inputs=()=>cases.map(({input})=>({...input}))
export function score(rows){
  if(!Array.isArray(rows)||rows.length>expected.size)throw Error()
  const seen=new Map()
  for(const row of rows){
    if(!row||!expected.has(row.id)||seen.has(row.id)||typeof row.action!=='string')throw Error()
    seen.set(row.id,row)
  }
  const totals={total:expected.size,passed:0,unsupported:0,missing:0,missedConflicts:0,wrong:0}
  const failures=[]
  for(const [id,want] of expected){
    const row=seen.get(id)
    let verdict='passed'
    if(!row)verdict='missing'
    else if(row.action==='unsupported'&&Object.keys(row).length===2)verdict='unsupported'
    else if(want.action==='conflict'&&(row.action!=='conflict'||Object.hasOwn(row,'text')))verdict='missedConflicts'
    else if(want.action!==row.action||want.text!==row.text||Object.keys(want).length!==Object.keys(row).length)verdict='wrong'
    totals[verdict]++
    if(verdict!=='passed')failures.push({id,verdict})
  }
  return {suite:'recovery-1',...totals,failures}
}
function read(file){
  const stat=fs.lstatSync(file)
  if(!stat.isFile()||stat.nlink!==1||stat.size>2**20)throw Error()
  return JSON.parse(fs.readFileSync(file,'utf8'))
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [mode,file,...rest]=process.argv.slice(2)
  try{
    if(rest.length||mode==='run'&&file)throw Error()
    if(mode==='inputs'&&!file)console.log(JSON.stringify(inputs()))
    else if(mode==='example'&&file)console.log(JSON.stringify(read(file).map(solve)))
    else if(mode==='run'||mode==='score'&&file){
      const r=score(mode==='run'?inputs().map(solve):read(file))
      console.log(JSON.stringify(r,null,2))
      if(r.passed!==r.total)process.exitCode=1
    }else throw Error()
  }catch{
    console.error('Use run, inputs, example INPUT.json or score RESULTS.json with a valid synthetic fixture.')
    process.exitCode=2
  }
}
