import json,tempfile,subprocess,hashlib
from pathlib import Path
def run():
    with tempfile.TemporaryDirectory() as tmp:
        root=Path(tmp).resolve()/'project'
        store=Path(tmp).resolve()/'store'
        root.mkdir()
        store.mkdir()
        f=root/'README.md'
        sentinel=root/'LICENSE.md'
        original=Path('README.md').read_bytes()
        license=Path('LICENSE').read_bytes()
        f.write_bytes(original)
        sentinel.write_bytes(license)
        def do(op,**kw):
            p=subprocess.run(['node','guard.mjs',store],capture_output=True,input=json.dumps(dict(op=op,**kw)).encode(),check=True,timeout=25)
            return json.loads(p.stdout)
        id=do('start',root=str(root),title='Clarify the restart workflow',files=['README.md','LICENSE.md'],scope=['README.md'],goal='content')['id']
        f.write_bytes(original.replace(b'Pick up tomorrow',b'Resume after a break'))
        r=do('local',id=id)
        assert r['outside']==0 and r['changed']==1
        do('pause',id=id,binding=r['card']['binding'],revision=r['revision'],done='Updated heading',next='Verify original license and corrected total')
        assert do('resume',id=id)['status']=='MATCH'
        sentinel.write_bytes(license+b'\nUnintended change\n')
        stale=do('resume',id=id)
        assert stale['status']=='STALE' and stale['changed']==['LICENSE.md']
        review=do('review',id=id)
        assert review['outside']==1
        sealed=do('seal',id=id,revision=review['revision'])
        save=do('export',id=id,plan=sealed['plan'],selection=[dict(number=2,indexes=[1])])
        recovered=Path(save['folder'])/'selected/LICENSE.md'
        assert recovered.read_bytes()==license and sentinel.read_bytes()!=license
        assert b'Resume after a break' in f.read_bytes()
        assert Path('README.md').read_bytes()==original and Path('LICENSE').read_bytes()==license
        print(json.dumps(dict(task='Beta guide revision on a disposable copy',original=hashlib.sha256(original).hexdigest(),previousNoteMatched=True,unplannedEditCaught=True,licenseRecovered=True,intendedEditPreserved=True,originalIntact=True)))
run()
