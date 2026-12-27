"""Two extra exercises, both generated in a new temporary directory."""
import json
import sqlite3
import subprocess
import tempfile
from pathlib import Path

def guard(base,op,**data):
    p=subprocess.run(['node','guard.mjs',base],input=json.dumps(dict(op=op,**data)).encode(),
                     capture_output=True,timeout=15,check=True)
    return json.loads(p.stdout)

def sql(text):
    conn=sqlite3.connect(':memory:')
    try:
        conn.executescript('CREATE TABLE items(id INT PRIMARY KEY, active INT); INSERT INTO items VALUES (11,1),(19,0);')
        conn.execute('BEGIN')
        conn.execute(text)
        values=conn.execute('SELECT id FROM copy ORDER BY id').fetchall()
        conn.rollback()
        assert conn.execute('SELECT COUNT(*) FROM items').fetchone()[0]==2
        return values
    finally:
        conn.close()

def theme(text):
    # A local hook double. Never invoke a CMS or load a plugin.
    stub='<?php function wp_footer(){echo "[footer]";} ?>'
    p=subprocess.run(['php','-n'],input=(stub+text).encode(),capture_output=True,timeout=10,check=True)
    return p.stdout.count(b'[footer]')

def rehearsal(name,filename,before,after,check,want):
    with tempfile.TemporaryDirectory(prefix='guard-extra-') as tmp:
        root=Path(tmp).resolve()/'project'
        base=Path(tmp).resolve()/'runs'
        base.mkdir()
        root.mkdir()
        f=root/filename
        f.write_text(before,encoding='utf-8')
        task=guard(base,'start',root=str(root),files=[filename],scope=[filename],goal='other')
        id=task['id']
        f.write_text(after,encoding='utf-8')
        view=guard(base,'review',id=id)
        plan=guard(base,'seal',id=id,revision=view['revision'])
        out=guard(base,'export',id=id,plan=plan['plan'],selection=[dict(number=1,indexes=[1])])
        saved=(Path(out['folder'])/'selected'/filename).read_text(encoding='utf-8')
        if f.read_text(encoding='utf-8')!=after or saved!=before:raise ValueError('Unexpected fixture')
        broken=check(after)
        recovered=check(saved)
        if broken==want or recovered!=want:raise ValueError('Unexpected result')
        return dict(exercise=name,broken=broken,recovered=recovered)

if __name__=='__main__':
    stmt='CREATE TABLE copy AS SELECT * FROM items'
    print(json.dumps([
        rehearsal('SQLite in memory','migration.txt',stmt,stmt+' WHERE active=1',sql,[(11,),(19,)]),
        rehearsal('PHP footer callback','footer.php','<footer></footer><?php wp_footer(); ?>','<footer></footer>',theme,1)
    ]))
