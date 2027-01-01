import {preview,exportCopy} from './pi-bridge.mjs'
import {sample} from '../docs/sample.mjs'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'

const core = process.argv[2]
assert.equal(createHash('sha256').update(fs.readFileSync(core)).digest('hex'),
  '1600324f94feae4eb9d08182b01415a96f667227c797131d705f9d68e8d78d33')
const pi = await import(pathToFileURL(core))
const home = fs.mkdtempSync(join(fs.realpathSync(tmpdir()),'practice-'))
const root = join(home,'shop'), out = join(home,'copies'), file = join(root,'cart.js')
fs.mkdirSync(root)
fs.mkdirSync(out)
const git = (...args) => execFileSync('git',args,{cwd:root,encoding:'utf8'})
const write = text => fs.writeFileSync(file,text)
const args = [root,'turn-practice-1-1798703520000','turn-practice-2-1798703530000','cart.js']
const {draft,sealed,current,goal} = sample()
git('init','-b','main')
git('config','core.autocrlf','false')
write(draft)
git('add','cart.js')
git('commit','-m','Synthetic sample')
const head=git('rev-parse','HEAD')
const snap=(id,turnIndex,sessionId='practice')=>pi.createCheckpoint({root,id,sessionId,trigger:'turn',turnIndex})
await snap(args[1],1)
write(sealed)
await snap(args[2],2)
await snap('different',3,'unrelated')
await pi.createCheckpoint({root,id:'safety',sessionId:'practice',trigger:'before-restore',turnIndex:3})
write(current)
const plan=preview(...args)
assert.equal(plan.status,'READY')
assert.deepEqual(plan.choices.map(p=>p.line),[2,4])
assert(!JSON.stringify(plan).includes('Pay'))
const cli=(...params)=>JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL('./pi-bridge.mjs',import.meta.url)),...params],{encoding:'utf8'}))
assert.deepEqual(cli('preview',...args),plan)
assert.throws(()=>preview(root,args[1],'safety','cart.js'),/UNSUPPORTED_TRIGGER/)
assert.throws(()=>preview(root,args[1],'different','cart.js'),/PAIR/)
assert.throws(()=>preview(root,args[2],args[1],'cart.js'),/PAIR/)
assert.throws(()=>preview(root,args[1],args[2],'../cart.js'))
assert.throws(()=>exportCopy(...args,plan.proof,[1],root))
assert.throws(()=>exportCopy(...args,plan.proof,[3],out))
write(current.replace('0.08','0.09'))
assert.throws(()=>exportCopy(...args,plan.proof,[1],out),/STALE/)
write(sample(true).current)
assert.equal(preview(...args).status,'CONFLICT')
assert.deepEqual(fs.readdirSync(out),[])
write(current)
const proposal=cli('export',...args,plan.proof,out,'1')
assert.equal(proposal.status,'EXPORTED')
assert.equal(fs.readFileSync(proposal.copy,'utf8'),goal)
assert.equal(fs.readFileSync(file,'utf8'),current)
assert.equal(git('show',':cart.js'),draft)
git('add','cart.js')
assert.throws(()=>exportCopy(...args,plan.proof,[1],out),/STALE/)
assert.equal(git('rev-parse','HEAD'),head)
git('commit','-m','Later commit')
assert.throws(()=>preview(...args),/WRONG_BASE/)
assert.equal(fs.readdirSync(out).length,1)
console.log('Route only exported. Label and later tax preserved. Overlap, stale source/index, wrong session/order/path, destination and invalid selection refused.')
