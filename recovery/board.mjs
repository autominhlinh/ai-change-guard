import fs from 'node:fs'
import path from 'node:path'
import {directory,disjoint} from './recover.mjs'
import {timeline} from './timeline.mjs'

// A writer label records the operator's intent. It is never proof of authorship.
export function board(root,parent){
  disjoint(directory(root),directory(parent))
  return timeline(root,parent).map(({started,ended,status,writer,task,files,changed,conflicts,parts,id})=>({
    started,ended,status,writer:writer??'unknown',task,files,changed,conflicts,parts,id
  }))
}

export function saveBoard(root,parent){
  const rows=board(root,parent)
  const content=rows.map(r=>`<tr><td>${r.task??'—'}</td><td>${r.writer}</td>
<td>${r.started.slice(0,19).replace('T',' ')}</td><td class="${r.status}">${r.status}</td>
<td>${r.files??'—'}</td><td>${r.changed??'—'}</td><td>${r.conflicts??'—'}</td><td>${r.parts??'—'}</td></tr>`).join('')
  const html=`<!doctype html><html lang="en"><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Task history · AI Change Guard</title>
<style>body{background:#faf9f2;color:#172b22;font:16px/1.5 system-ui;margin:5% auto;width:min(95%,1060px)}
h1{font:46px Georgia;margin:10px 0}small{letter-spacing:2px;color:#176044}section{overflow:auto}table{width:100%;background:white;border-collapse:collapse;text-align:left}
th,td{padding:12px;border-bottom:1px solid #cfdbd1;white-space:nowrap}th{background:#124535;color:white}
td{font:15px monospace}td:nth-child(4){color:#90380e;font-weight:700}td.READY{color:#126747}p{max-width:75ch}</style>
<small>AI CHANGE GUARD / LOCAL SNAPSHOT</small><h1>Task history</h1>
<p>Labels come from the operator. Other writers may have changed the same files. Only selected files are covered. Recheck before export.</p>
<section><table><thead><tr><th>Task</th><th>Writer label</th><th>Started (UTC)</th><th>State</th><th>Files</th><th>Changed</th><th>Locked</th><th>Parts</th></tr></thead>
<tbody>${content}</tbody></table></section>
<p>PARTIAL allows independent changes. OPEN can mean interrupted. Wait for the writer and inspect the private checkpoint before continuing. Never remove another writer’s reservation.</p></html>`
  const name='review-'+Date.now()+'.html'
  fs.writeFileSync(path.join(directory(parent),name),html,{flag:'wx',mode:0o600})
  return {name,count:rows.length}
}
