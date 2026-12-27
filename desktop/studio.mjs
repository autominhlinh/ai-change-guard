import fs from 'node:fs'
import path from 'node:path'
import {createHash,randomUUID} from 'node:crypto'
import {directory,disjoint,safeList,localPreview,exportParts,selectionRevision,capture} from './recovery/recover.mjs'
import {reserve,finish} from './recovery/coordinate.mjs'
import {inverse,segments} from './recovery/merge.mjs'
import {projects,exercise} from './projects.mjs'

export const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
export function check(ok,reason='INVALID_REQUEST'){
  if(!ok)throw Object.assign(Error(reason),{reason})
}
const put=(p,s)=>fs.writeFileSync(p,s,{flag:'wx',mode:0o600})
const read=(p,max=131072)=>{
  const st=fs.lstatSync(p)
  check(st.isFile()&&st.nlink===1&&st.size<=max,'UNSAFE_RECORD')
  return JSON.parse(fs.readFileSync(p,'utf8'))
}
function snapshot(home,name,proof){
  const data=read(path.join(home,name+'.json'),32*1024*1024)
  check(hash(data)===proof,'CHECKPOINT_MISMATCH')
  return data
}
const privateName=/(?:^|[/. _-])(?:env|config|credentials?|secrets?|private|passwords?|tokens?|api[-_]?keys?|id_rsa|certs?|keys?|settings|users?|production|wallet|logs?|backups?|exports?|customers?|session)(?:[/. _-]|$)/i
function inspect(root,files){
  safeList(files)
  check(files.every(f=>!privateName.test(f)),'PRIVATE_SELECTION')
  const texts=capture(root,files)
  for(const t of texts)check(!t||!/(?:-{5}BEGIN [A-Z ]*PRIVATE KEY|(?:password|authorization|api[_-]?key|access[_-]?token|secret)\s*["']?\s*[:=]\s*["'$\w{]|(?:gh[pousr]_|sk-)[\w-]{16,})/i.test(t),'POSSIBLE_SECRET')
  return {texts,revision:hash(texts)}
}
const flags=[
  ['Pricing or discounts',/\b(price|discount|coupon|subtotal|currency|total|fee)\b/i],
  ['Sign-in or permissions',/\b(admin|role|allowed|login|permissions?|authenticate|access)\b/i],
  ['Stored data',/\b(delete|drop|truncate|migration|update|insert)\b/i],
  ['Links or navigation',/\b(href|redirect|canonical|route)\b/i]
]
function explain(file,old,after,watch){
  const type=/\.s?css$/i.test(file)?'Page styling':/\.html?$/i.test(file)?'Page content':/\.(txt|md)$/i.test(file)?'Text':'Program logic'
  const changed=after!==old
  const status=!changed?'Unchanged':old===null?'Added':after===null?'Removed':'Edited'
  const diff=segments(old,inverse(after,old,old))
  const lines=old?.match(/[^\n]*\n|[^\n]+$/g)||[]
  const impact=diff.some(p=>p.whole)?[old,after].join('\n'):diff.flatMap(p=>[...lines.slice(p.start,p.end),...p.lines]).join('\n')
  const hints=flags.filter(([,pattern])=>pattern.test(impact)).map(([name])=>name)
  const outside=changed&&watch
  const note=outside?'Outside the agreed scope. Check who changed this file.':
    !changed?'Matches your checkpoint.':after===null?'The file was removed. Confirm this was intended.':
    hints.length?'Check '+hints.join(' and ').toLowerCase()+' before keeping this edit.':
    'Review the '+type.toLowerCase()+' in the running project.'
  return {file,type,status,hints,note,outside,watch,
    ranges:diff.slice(0,20).map(p=>p.whole?{whole:true}:{line:p.line,added:p.inserted,removed:p.removed}),
    regions:diff.length}
}
const valid=id=>typeof id==='string'&&/^run-[0-9a-f-]{36}$/.test(id)
const goals=['layout','pricing','content','access','storage','navigation','other']
function start(base,{root,files,scope,goal,title=''}){
  title=localText(title,80)
  root=directory(root)
  disjoint(root,base)
  check(goals.includes(goal)&&Array.isArray(scope)&&scope.length&&new Set(scope).size===scope.length&&scope.every(f=>files.includes(f)),'SCOPE_REQUIRED')
  const {revision}=inspect(root,files)
  const sessions=fs.readdirSync(base).filter(valid)
  check(sessions.length<80,'STORAGE_LIMIT')
  const id='run-'+randomUUID(),home=path.join(base,id)
  const {before}=reserve(root,home,files,revision)
  put(path.join(home,'task.json'),JSON.stringify({root,files,scope,goal,title,revision,before,started:new Date().toISOString()}))
  return {id,state:'OPEN',count:files.length}
}
function context(base,id){
  check(valid(id))
  const home=directory(path.join(base,id))
  const conf=read(path.join(home,'task.json'))
  const {root,files,scope,goal,before}=conf
  check(goals.includes(goal)&&Array.isArray(scope)&&scope.length&&scope.every(f=>files.includes(f)),'WRONG_SESSION')
  const first=snapshot(home,'before',before)
  check(hash(files)===hash(first.files)&&first.origin===hash(directory(root))&&hash(first.values)===conf.revision,'WRONG_SESSION')
  disjoint(root,base)
  const current=inspect(root,files)
  const done=fs.existsSync(path.join(home,'receipt.json'))
  const token=done?read(path.join(home,'receipt.json')).sealed:null
  const end=done?snapshot(home,'sealed',token):null
  check(!end||end.before===before,'CHECKPOINT_MISMATCH')
  const plan=done?localPreview(root,home,token):null
  check(selectionRevision(root,files)===current.revision,'STALE_PLAN')
  return {id,home,root,files,scope,goal,before,first:first.values,current,done,token,end,plan}
}
function review(c){
  const {id,files,current,first,scope,end,done,goal,plan}=c
  const rows=files.map((file,i)=>{
    const latest=current.texts[i]
    const after=done?end.values[i]:latest
    const change=explain(file,first[i],after,!scope.includes(file))
    return {...change,number:i+1,later:after!==latest,action:plan?.actions[i].action||'pending',
      currentOutside:!scope.includes(file)&&first[i]!==latest,
      parts:plan?.rows?.[i].parts.map(p=>p.line)||[]}
  })
  const count=key=>rows.filter(x=>x[key]).length
  return {id,state:plan?.status||'OPEN',goal,revision:current.revision,plan:plan?.plan,
    changed:rows.filter(x=>x.status!=='Unchanged').length,watched:count('watch'),outside:count('outside'),
    later:count('later'),currentOutside:count('currentOutside'),rows}
}
function evidence(c){
  const file=path.join(c.home,'check-'+c.current.revision+'.json')
  if(!c.done||!fs.existsSync(file))return 'unverified'
  const record=read(file)
  check(record.revision===c.current.revision&&['pass','fail'].includes(record.result),'BAD_CHECK')
  return 'operator-reported-'+record.result
}
function card(c){
  const r=review(c)
  const summary={format:'guard-memory-1',goal:r.goal,files:r.rows.length,changed:r.changed,
    outside:r.outside,later:r.later,currentOutside:r.currentOutside,state:r.state,
    conflicts:r.rows.filter(x=>x.action==='conflict').length,tests:evidence(c),
    next:r.state==='OPEN'?'Finish the checkpoint with the original writer.':
      r.state==='CONFLICT'||r.state==='PARTIAL'?'Pause and resolve overlapping changes.':
      r.later?'Check later edits and repeat the relevant tests.':
      r.outside?'Review changes outside the agreed scope.':evidence(c)==='operator-reported-fail'?'Investigate the reported failure before continuing.':'Run the project checks on this revision.',
    preserve:'Keep edits outside the task. A checkpoint is not permission to write.'}
  return {...summary,binding:hash([c.id,c.before,c.token,r.revision,c.scope,summary])}
}
// Local journal. Only aggregate cards may cross the read-only agent boundary.
const pauseName=/^pause-[0-9a-f-]{36}\.json$/
function localText(value,max){
  check(typeof value==='string'&&value.length<=max&&!/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(value),'INVALID_NOTE')
  return value.trim()
}
function pauses(home){
  return fs.readdirSync(home).filter(name=>pauseName.test(name)).map(file=>{
    const entry=read(path.join(home,file))
    check(entry.version===1&&Array.isArray(entry.fingerprints)&&entry.key===file.slice(0,-5),'BAD_JOURNAL')
    return entry
  }).sort((a,b)=>b.saved.localeCompare(a.saved)||b.key.localeCompare(a.key))
}
function savePause(c,q){
  const summary=card(c)
  check(q.revision===c.current.revision && q.binding===summary.binding,'STALE_PLAN')
  let note
  if(q.protectedNote!==undefined){
    check(typeof q.protectedNote==='string'&&q.protectedNote.length>=32&&q.protectedNote.length<=16000&&/^[A-Za-z0-9+/]+=*$/.test(q.protectedNote),'INVALID_NOTE')
    note={protectedNote:q.protectedNote}
  }else{
    const next=localText(q.next,600),done=localText(q.done,600)
    check(next.length>0,'NEXT_REQUIRED')
    note={done,next}
  }
  const items=pauses(c.home)
  check(items.length<48,'JOURNAL_LIMIT')
  const key='pause-'+randomUUID()
  const saved=new Date(Math.max(Date.now(),items.length?Date.parse(items[0].saved)+1:0)).toISOString()
  const entry={version:1,key,saved,...note,card:summary,fingerprints:c.current.texts.map(hash)}
  check(selectionRevision(c.root,c.files)===q.revision,'STALE_PLAN')
  put(path.join(c.home,key+'.json'),JSON.stringify(entry))
  return {key,saved}
}
function resume(c,q){
  const items=pauses(c.home)
  const chosen=q.key===undefined?items[0]:items.find(i=>i.key===q.key)
  check(chosen&&chosen.fingerprints.length===c.files.length,'MISSING_PAUSE')
  const live=card(c)
  const changed=c.files.filter((f,i)=>hash(c.current.texts[i])!==chosen.fingerprints[i])
  const matches=hash(chosen.card)===hash(live)&&!changed.length
  return {key:chosen.key,saved:chosen.saved,status:matches?'MATCH':'STALE',
    changed,done:chosen.done,next:chosen.next,protectedNote:chosen.protectedNote,previous:chosen.card,live,
    timeline:items.map(({key,saved})=>({key,saved}))}
}
function projectInfo(home){
  const {root,files,scope,goal,started,title}=read(path.join(home,'task.json'))
  const lesson=fs.existsSync(path.join(home,'lesson.json'))
  const entries=pauses(home)
  return {root,project:hash(root),name:lesson?'Practice lab':path.basename(root),
    title:title||goal,files,scope,goal,started,lesson,count:files.length,
    open:!fs.existsSync(path.join(home,'receipt.json')),pauses:entries.length,
    updated:entries[0]?.saved||started}
}
function workspace(base){
  const list=[],broken=[]
  for(const id of fs.readdirSync(base).filter(valid)){
    try{
      const home=directory(path.join(base,id))
      const {files,scope,...info}=projectInfo(home)
      list.push({id,...info})
    }catch{broken.push(id)}
  }
  return {list:list.sort((a,b)=>b.updated.localeCompare(a.updated)),broken:broken.length}
}
function storedBytes(folder){
  let total=0
  for(const e of fs.readdirSync(folder,{withFileTypes:true})){
    const f=path.join(folder,e.name)
    check(!e.isSymbolicLink(),'UNSAFE_RECORD')
    if(e.isDirectory())total+=storedBytes(directory(f))
    else if(e.isFile())total+=fs.lstatSync(f).size
  }
  return total
}
function storage(base,q){
  const names=fs.readdirSync(base)
  const slots=names.filter(valid).length
  if(q.op==='storage'){
    const sessions=[],exports=[]
    for(const name of names){
      if(/^copy-[0-9a-f-]{36}$/.test(name)){
        exports.push(storedBytes(directory(path.join(base,name))))
        continue
      }
      const archived=name.startsWith('archived-')
      const id=archived?name.slice(9):name
      if(!valid(id))continue
      const home=directory(path.join(base,name))
      const {open,title,started}=projectInfo(home)
      sessions.push({id,title,started,open,archived,bytes:storedBytes(home)})
    }
    return {slots,sessions,bytes:sessions.reduce((sum,r)=>sum+r.bytes,0)+exports.reduce((a,b)=>a+b,0)}
  }
  check(valid(q.id),'BAD_ID')
  const archive=q.op==='archive'
  const source=directory(path.join(base,(archive?'':'archived-')+q.id))
  const target=path.join(base,(archive?'archived-':'')+q.id)
  check(!projectInfo(source).open,'OPEN_TASK')
  check(archive||slots<80,'STORAGE_LIMIT')
  check(!fs.lstatSync(target,{throwIfNoEntry:false}),'EXISTS')
  fs.renameSync(source,target)
  return {archived:archive}
}

export function studio(parent,q){
  const base=directory(parent)
  if(['storage','archive','unarchive'].includes(q.op))return storage(base,q)
  if(q.op==='workspace')return workspace(base)
  if(q.op==='start')return start(base,q)
  if(q.op==='projects')return projects
  if(q.op==='history')return fs.readdirSync(base).filter(valid).flatMap(id=>{
    try{
      const home=directory(path.join(base,id))
      const {started,goal,files}=read(path.join(home,'task.json'))
      return [{id,started,goal,count:files.length,open:!fs.existsSync(path.join(home,'receipt.json'))}]
    }catch{return []}
  }).sort((a,b)=>b.started.localeCompare(a.started))
  if(q.op==='demo'){
    const demo=exercise(path.dirname(base),q.index)
    const run=start(base,{...demo,title:projects[q.index].name})
    demo.change()
    const view=studio(base,{op:'review',id:run.id})
    const {example,restored,...lesson}=demo.lesson()
    put(path.join(base,run.id,'lesson.json'),JSON.stringify({example,restored}))
    return {...studio(base,{op:'seal',id:run.id,revision:view.revision}),lesson}
  }
  const c=context(base,q.id)
  if(q.op==='pause')return savePause(c,q)
  if(q.op==='resume')return resume(c,q)
  if(q.op==='local'){
    const info=projectInfo(c.home)
    return {...review(c),info,card:card(c)}
  }
  if(q.op==='review')return review(c)
  if(q.op==='seal'){
    check(!c.done&&c.current.revision===q.revision,'STALE_PLAN')
    finish(c.root,c.home,c.files,c.before,q.revision)
    return review(context(base,q.id))
  }
  if(q.op==='report'){
    check(c.done&&c.current.revision===q.revision,'STALE_PLAN')
    check(['pass','fail'].includes(q.result))
    const p=path.join(c.home,'check-'+q.revision+'.json')
    check(!fs.existsSync(p),'CHECK_ALREADY_RECORDED')
    put(p,JSON.stringify({revision:q.revision,result:q.result}))
    return card(c)
  }
  if(q.op==='changes'){
    check(q.revision===c.current.revision,'STALE_PLAN')
    check(Number.isInteger(q.number)&&q.number>=1&&q.number<=c.files.length)
    const n=q.number-1
    return {before:c.first[n],after:(c.done?c.end.values:c.current.texts)[n]}
  }
  if(q.op==='handoff')return card(c)
  if(q.op==='verify'){
    const result=card(c),v=q.card
    check(v&&typeof v==='object'&&Object.keys(v).length===Object.keys(result).length&&
      Object.keys(result).every(k=>Object.hasOwn(v,k)&&v[k]===result[k]),'STALE_HANDOFF')
    return {status:'MATCH',...result}
  }
  if(q.op==='preview'){
    check(c.done&&c.plan.plan&&c.plan.plan===q.plan,'STALE_PLAN')
    const row=c.plan.rows.find(r=>r.number===q.number)
    check(row&&row.parts.length,'BLOCKED')
    return {current:row.current,proposed:row.text}
  }
  if(q.op==='export'){
    check(c.done&&c.plan.plan&&c.plan.plan===q.plan,'STALE_PLAN')
    check(Array.isArray(q.selection)&&q.selection.length&&q.selection.every(s=>c.plan.rows.find(r=>r.number===s.number)?.parts.length),'BLOCKED')
    const dest=path.join(base,'copy-'+randomUUID())
    const result=exportParts(c.root,c.home,c.token,q.plan,dest,q.selection)
    check(result.status==='EXPORTED','CONFLICT')
    let practice=false
    if(fs.existsSync(path.join(c.home,'lesson.json'))&&q.selection.length===1&&q.selection[0].number===2){
      const {example,restored}=read(path.join(c.home,'lesson.json'))
      if(c.current.texts[0]===example&&fs.readFileSync(path.join(dest,'selected','rules.js'),'utf8')===restored){
        const demo=path.join(dest,'exercise')
        fs.mkdirSync(demo,{mode:0o700})
        put(path.join(demo,'page.html'),example)
        put(path.join(demo,'rules.js'),restored)
        practice=true
      }
    }
    return {status:'EXPORTED',folder:dest,practice}
  }
  check(false)
}
