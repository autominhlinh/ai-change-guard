import {studio} from './studio.mjs'
try{
  const parts=[]
  let size=0
  for await(const chunk of process.stdin){
    size+=chunk.length
    if(size>131072)throw Error()
    parts.push(chunk)
  }
  const q=JSON.parse(Buffer.concat(parts).toString('utf8').replace(/^\uFEFF/,''))
  console.log(JSON.stringify(studio(process.argv[2],q)))
}catch(e){
  console.log(JSON.stringify({error:e.reason||'UNAVAILABLE'}))
  process.exitCode=2
}
