// Local only. Select one existing tracked text file in a trusted Git checkout.
// Use the same approved checkpoint pair and preview receipt before exporting.
import fs from 'node:fs'
import path from 'node:path'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {directory, disjoint, safeList, selectionRevision} from './recover.mjs'
import {inverse, segments, compose, lineCount} from './merge.mjs'

const check = (ok, code='UNSUPPORTED') => { if (!ok) throw Error(code) }
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
function decode(bytes) {
  const value = bytes.toString('utf8')
  check(bytes.length <= 512*1024 && !value.includes('\0') &&
    Buffer.from(value).equals(bytes) && lineCount(value)<=1600)
  return value
}
function inspect(folder, first, last, file) {
  const root = directory(folder)
  safeList([file])
  check([first,last].every(id=>typeof id==='string' && /^[a-zA-Z0-9_-]{1,150}$/.test(id)) && first!==last)
  const env = {...process.env,GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',
    GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'}
  for (const key of ['GIT_DIR','GIT_WORK_TREE','GIT_INDEX_FILE','GIT_COMMON_DIR','GIT_OBJECT_DIRECTORY','GIT_ALTERNATE_OBJECT_DIRECTORIES'])
    check(!env[key])
  const git = (...args) => execFileSync('git',['--no-pager','--literal-pathspecs',...args],
    {cwd:root,env,stdio:['ignore','pipe','ignore'],maxBuffer:600000,timeout:8000})
  const line = (...args) => git(...args).toString('utf8').trimEnd()
  check(path.relative(root,line('rev-parse','--show-toplevel'))==='')
  const head = line('rev-parse','--verify','HEAD')
  const branch = line('symbolic-ref','--short','HEAD')
  const index = line('-c','core.quotePath=false','ls-files','--stage','--',file)
  check(/^100(644|755) [0-9a-f]+ 0\t/.test(index) && index.split('\t')[1]===file)
  const snapshot = id => {
    const ref = line('rev-parse','--verify','refs/pi-checkpoints/'+id+'^{commit}')
    const info = line('show','--no-show-signature','-s','--format=%B',ref).split('\n')
    check(info[0]==='pi-rewind:'+id)
    function get(key) {
      const hits = info.filter(s=>s.startsWith(key+' '))
      check(hits.length===1)
      return hits[0].slice(key.length+1)
    }
    check(['turn','resume'].includes(get('trigger')),'UNSUPPORTED_TRIGGER')
    const tree = line('rev-parse',ref+'^{tree}')
    check(get('head')===head && get('branch')===branch && get('worktree-tree')===tree,'WRONG_BASE')
    for (const key of ['largeFiles','largeDirs']) {
      const skipped = JSON.parse(get(key))
      check(Array.isArray(skipped) && !skipped.length,'INCOMPLETE')
    }
    const record = line('-c','core.quotePath=false','ls-tree',tree,'--',file)
    check(record.startsWith(index.slice(0,6)+' blob ') && record.split('\t')[1]===file)
    const value = decode(git('cat-file','blob',tree+':'+file))
    return {ref,value,session:get('sessionId'),turn:Number(get('turn')),time:Date.parse(get('created'))}
  }
  const a = snapshot(first), b = snapshot(last)
  check(a.session && a.session===b.session && Number.isSafeInteger(a.turn) &&
    Number.isSafeInteger(b.turn) && a.turn>=0 && a.turn<b.turn && a.time<=b.time,'PAIR')
  const revision = selectionRevision(root,[file])
  const current = decode(fs.readFileSync(path.join(root,file)))
  check(revision===selectionRevision(root,[file]) && digest([current])===revision,'STALE')
  const result = inverse(a.value,b.value,current)
  const parts = segments(current,result)
  const proof = digest([root,file,head,branch,index,first,last,a.ref,b.ref,revision,parts])
  if (result.action==='conflict') return {status:'CONFLICT'}
  if (!parts.length) return {status:'UNCHANGED'}
  check(parts.every(p=>!p.whole),'WHOLE_FILE_ONLY')
  return {status:'READY',proof,root,row:{current,parts,...result}}
}
export function preview(folder,first,last,file) {
  const {status,proof,row} = inspect(folder,first,last,file)
  return row ? {status,proof,choices:row.parts.map(({line,removed,inserted},i)=>({part:i+1,line,removed,inserted}))} : {status}
}
export function exportCopy(folder,first,last,file,proof,picks,output) {
  const {root,row,proof:actual} = inspect(folder,first,last,file)
  check(row && actual===proof,'STALE')
  const parent = directory(output)
  disjoint(root,parent)
  const value = compose(row,picks)
  check(preview(folder,first,last,file).proof===proof,'STALE')
  const out = fs.mkdtempSync(path.join(parent,'review-'))
  const copy = path.join(out,path.basename(file))
  fs.writeFileSync(copy,value,{flag:'wx',mode:0o600})
  check(fs.readFileSync(copy,'utf8')===value,'VERIFY')
  check(preview(folder,first,last,file).proof===proof,'STALE_COPY_DISCARD')
  return {status:'EXPORTED',copy}
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [op,folder,first,last,file,proof,output,...parts] = process.argv.slice(2)
  try {
    check(op==='preview' ? !proof : op==='export' && parts.length>0)
    const result = op==='preview' ? preview(folder,first,last,file) :
      exportCopy(folder,first,last,file,proof,parts.map(Number),output)
    console.log(JSON.stringify(result))
    if (result.status==='CONFLICT') process.exitCode=1
  } catch {
    console.error('Stopped. Check the source and selections. Discard any incomplete copy.')
    process.exitCode=2
  }
}
