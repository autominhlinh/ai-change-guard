#!/usr/bin/env node
// JSON on stdin and stdout only. No model calls, project inspection or command execution.
import {make,size,actions,decisions,grade} from '../docs/learn/scenarios.mjs'

const version='practice-1'
const exact=(obj,keys)=>obj && typeof obj==='object' &&
  Object.keys(obj).length===keys.length && keys.every(k=>Object.hasOwn(obj,k))
function evaluate(input){
  if(!Array.isArray(input)||!input.length||input.length>size)throw Error()
  const unique=new Set()
  const results=input.map(row=>{
    if(!exact(row,['id','seen','decision','evidence'])||unique.has(row.id))throw Error()
    unique.add(row.id)
    const {passed,reason,missing}=grade(row.id,row)
    return {id:row.id,passed,reason,missing}
  })
  const passed=results.filter(r=>r.passed).length
  return {version,submitted:results.length,available:size,passed,results}
}
try{
  const [mode,arg,...rest]=process.argv.slice(2)
  if(rest.length)throw Error()
  let result
  if(mode==='list' && arg===undefined){
    result={version,actions,decisions,cases:Array.from({length:size},(_,id)=>{
      const {observations,...brief}=make(id)
      return brief
    })}
  }else if(mode==='case' && /^(0|[1-9][0-9]*)$/.test(arg)){
    result={version,actions,decisions,case:make(Number(arg))}
  }else if(mode==='score' && arg===undefined){
    let bytes=0,parts=[]
    for await(const chunk of process.stdin){
      bytes+=chunk.length
      if(bytes>65536)throw Error()
      parts.push(chunk)
    }
    const envelope=JSON.parse(Buffer.concat(parts).toString('utf8'))
    if(!exact(envelope,['version','responses'])||envelope.version!==version)throw Error()
    result=evaluate(envelope.responses)
    if(result.submitted!==result.passed)process.exitCode=1
  }else throw Error()
  console.log(JSON.stringify(result,null,2))
}catch{
  console.error(JSON.stringify({error:'Invalid input. See WORKSHOP.md for the practice-1 format.'}))
  process.exitCode=2
}
