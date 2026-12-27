import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {pathToFileURL} from 'node:url'
import {sample} from '../docs/sample.mjs'
import {reserve,finish} from '../recovery/coordinate.mjs'
import {localPreview,exportParts} from '../recovery/recover.mjs'
import {compose} from '../recovery/merge.mjs'

// This exercise never reads a workspace or accepts a path from a caller.
export async function drill(review) {
  const box=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'cart-lab-'))
  try {
    const root=path.join(box,'shop'),vault=path.join(box,'vault'),dest=path.join(box,'review')
    const files=['cart.js','config.js']
    const {draft,sealed,current,goal,config}=sample()
    fs.mkdirSync(root)
    const put=(cart,settings)=>files.forEach((f,i)=>fs.writeFileSync(path.join(root,f),[cart,settings][i]))
    put(draft,config[0])
    const start=reserve(root,vault,files)
    put(sealed,config[1])
    const end=finish(root,vault,files,start.before)
    put(current,config[2])
    const result=localPreview(root,vault,end.sealed)
    if(result.status!=='PARTIAL'||result.blocked.join()!=='2')throw Error('Expected a locked config')
    const row=result.rows[0]
    const choice=await review(row)
    if(!choice?.length)return 'CANCELLED'
    const proposed=compose(row,choice)
    if(proposed!==goal)return 'RETRY'
    const done=exportParts(root,vault,end.sealed,result.plan,dest,[{number:1,indexes:choice}])
    if(done.status!=='EXPORTED'||fs.readFileSync(path.join(dest,'selected/cart.js'),'utf8')!==goal||
        fs.existsSync(path.join(dest,'selected/config.js'))||
        files.some((f,i)=>fs.readFileSync(path.join(root,f),'utf8')!==[current,config[2]][i]))throw Error('Unexpected output')
    return 'RECOVERED'
  } finally { fs.rmSync(box,{recursive:true,force:true}) }
}
if(typeof WGG_SERVER==='undefined' && process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  drill(row=>{
    console.log('1. Captured the draft before a script edited two files.')
    console.log('2. A later writer changed the tax and the same setting in config.js.')
    console.log('3. Locked config.js. Undoing only the route in the review copy.')
    console.log(compose(row,[1]))
    return [1]
  }).then(result=>console.log(result+' · Checked both originals and removed the exercise.'))
}
