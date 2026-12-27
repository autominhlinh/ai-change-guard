import {inverse,segments,compose} from '../recovery/merge.mjs'
export function solve({id,before,after,current,selectLine}){
  const result=inverse(before,after,current)
  if(result.action==='conflict')return {id,action:'conflict'}
  if(selectLine===null)return {id,...result}
  const parts=segments(current,result)
  const selected=parts.findIndex(p=>!p.whole&&p.line===selectLine)
  if(selected<0)return {id,action:'unsupported'}
  return {id,action:result.action,text:compose({...result,current,parts},[selected+1])}
}
