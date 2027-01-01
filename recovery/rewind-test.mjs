// Compare expected file contents, never live chat history or checkpoint storage.
import assert from 'node:assert/strict'
import test from 'node:test'
import {inverse,segments,compose} from './merge.mjs'

function preview(before,after,current) {
  const plan = inverse(before,after,current)
  const parts = segments(current,plan)
  if (parts.length !== 2 || parts.some(part => part.whole)) return null
  return compose({...plan,current,parts},[1])
}

for (const [style,eol] of [['LF','\n'],['CRLF','\r\n']]) {
  const before = ['start','route=A','space','label=Pay','line5','tax=6','end',''].join(eol)
  const after = before.replace('route=A','route=B').replace('label=Pay','label=Buy')
  const samples = [
    ['unchanged',after],
    ['appended footer',after+'footer'+eol],
    ['later tax edit',after.replace('tax=6','tax=8')],
    ['same route edited again',after.replace('route=B','route=C')]
  ]
  for (const [name,current] of samples) {
    test('Gemini-style rewind / '+style+' / '+name,() => {
      if (name === 'same route edited again') {
        assert.equal(inverse(before,after,current).action,'conflict')
        assert.equal(preview(before,after,current),null)
        return
      }
      // Compare exact bytes including the final newline.
      const expected = current.replace('route=B','route=A')
      assert.equal(preview(before,after,current),expected)
    })
  }
}

test('an ambiguous repeated block never degrades into a whole-file selection',() => {
  const before = 'top\nsame\nsame\nend\n'
  const after = 'top\nsame\nend\n'
  assert.equal(preview(before,after,after),null)
  assert.equal(inverse(before,after,after+'extra\n').action,'conflict')
})

test('Stead-style turn boundaries keep the edit made between two turns',() => {
  const firstEnd = 'title=One\n'
  const secondStart = 'title=Edited by hand\n'
  const secondEnd = 'title=Two\n'
  const later = secondEnd+'notes\n'
  const start = inverse(secondStart,secondEnd,secondEnd)
  assert.equal(start.text,secondStart)
  assert.notEqual(start.text,firstEnd)
  assert.equal(inverse(firstEnd,secondEnd,secondEnd).text,firstEnd)
  assert.equal(inverse(secondStart,secondEnd,later).action,'conflict')
  assert.equal(inverse(null,'new\n','new\n').action,'omit')
  assert.equal(inverse(null,'new\n','mine\n').action,'conflict')
})
