// Explicit opt-in check. No Git settings or files are changed.
import {studio} from './studio.mjs'
import fs from 'node:fs'
try{
  const [base,id,source]=process.argv.slice(2)
  const st=fs.lstatSync(source)
  if(!st.isFile()||st.nlink!==1||st.size>8192)throw Error()
  const card=JSON.parse(fs.readFileSync(source,'utf8').replace(/^\uFEFF/,''))
  const result=studio(base,{op:'verify',id,card})
  if(result.tests==='operator-reported-fail'||result.state!=='READY'||result.currentOutside||result.later||result.outside)throw Error()
  console.log('The selected files match the closed review. Run tests independently.')
}catch{
  console.error('Pause. Review the current selection and handoff before continuing.')
  process.exitCode=1
}
