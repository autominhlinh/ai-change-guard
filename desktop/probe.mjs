// Fixed entry point. Only selected text and literal assertions arrive on stdin.
import fs from 'node:fs'
import {spawnSync} from 'node:child_process'

function probe({name,files,texts,rules}){
  if(name==='expectations'&&rules.length){
    return rules.every(rule=>{
      const value=texts[rule.file-1]
      return typeof value==='string'&&('contains' in rule
        ?value.includes(rule.contains):!value.includes(rule.excludes))
    })?0:1
  }
  if(name!=='syntax')return 2
  let tested=0
  for(const [i,file] of files.entries()){
    if(!/\.[cm]?js$/i.test(file))continue
    if(typeof texts[i]!=='string')return 1
    const type=/\.cjs$/i.test(file)?'commonjs':'module'
    const child=spawnSync(process.execPath,['--input-type='+type,'--check'],{
      input:texts[i],stdio:['pipe','ignore','ignore'],windowsHide:true,timeout:5000,killSignal:'SIGKILL'
    })
    if(child.error||child.signal||![0,1].includes(child.status))return 2
    if(child.status!==0)return 1
    tested++
  }
  return tested?0:2
}
try{process.exitCode=probe(JSON.parse(fs.readFileSync(0,'utf8')))}
catch{process.exitCode=2}
