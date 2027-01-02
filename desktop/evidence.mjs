import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {capture,disjoint} from './recovery/recover.mjs'
import {check,hash} from './studio.mjs'

export function contract(value,root,base,files,read){
  let rules=[]
  if(value!=='syntax'){
    check(typeof value==='string'&&path.isAbsolute(value),'BAD_CONTRACT')
    const p=fs.realpathSync(value)
    check(path.relative(value,p)==='','BAD_CONTRACT')
    disjoint(root,base,p)
    check(fs.lstatSync(p).size<=16384,'BAD_CONTRACT')
    rules=read(p)
    check(Array.isArray(rules)&&rules.length>0&&rules.length<=32,'BAD_CONTRACT')
    for(const rule of rules){
      check(rule&&['contains,file','excludes,file'].includes(Object.keys(rule).sort().join())&&
        Number.isInteger(rule.file)&&rule.file>=1&&rule.file<=files.length,'BAD_CONTRACT')
      const text=rule.contains??rule.excludes
      check(typeof text==='string'&&text.trim()&&text.length<=256&&!/[\p{Cc}\p{Cf}]/u.test(text),'BAD_CONTRACT')
    }
  }
  const names=[]
  if(files.some(f=>/\.[cm]?js$/i.test(f)))names.push('syntax')
  if(rules.length)names.push('expectations')
  check(names.length,'NO_CHECKS')
  return {names,rules,measured:true}
}

export function prepare(view,name,plan){
  const {root,files}=view.info
  const texts=capture(root,files)
  check(hash(texts)===view.revision,'STALE_REVIEW')
  return {files,texts,name,rules:plan.rules}
}

// The journal lock is released while this runs. Never pass a command from a file.
export function measure(input){
  const start=performance.now()
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./probe.mjs',import.meta.url))],{
    env:process.platform==='win32'?{SystemRoot:process.env.SystemRoot}:{},
    cwd:path.dirname(fileURLToPath(import.meta.url)),input:JSON.stringify(input),
    timeout:30000,killSignal:'SIGKILL',windowsHide:true,stdio:['pipe','ignore','ignore']
  })
  const exitCode=result.error||result.signal?null:result.status
  const assertions=input.name==='syntax'?input.files.filter(f=>/\.[cm]?js$/i.test(f)).length:input.rules.length
  return {exitCode,assertions,elapsedMs:Math.round(performance.now()-start),runtime:process.version}
}
