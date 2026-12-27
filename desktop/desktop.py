"""Local desktop prototype. No server, telemetry or execution of user project code."""
from pathlib import Path
import note_lock
from continuity import Continuity
import json, os, shutil, subprocess, sys, tempfile, difflib
from PySide6.QtCore import Qt, QStandardPaths, QUrl
from PySide6.QtGui import QFont, QDesktopServices
from PySide6.QtWidgets import (QApplication, QMainWindow, QWidget, QVBoxLayout,
    QHBoxLayout, QFrame, QLabel, QPushButton, QComboBox, QScrollArea,
    QFileDialog, QMessageBox, QPlainTextEdit, QDialog, QCheckBox, QGridLayout, QLineEdit)

HERE = Path(__file__).resolve().parent
STYLE = """
QWidget {color:#1a3035; font:10.5pt "Segoe UI"; background:#f5f6f1;}
QFrame#rail, #rail QWidget {background:#133639;color:#e0f0e9}
#rail QPushButton {text-align:left; border:0; padding:11px 12px;}
#rail QPushButton:hover, #rail QPushButton:checked {background:#295052; color:white}
QLabel#brand {font-size:15pt; font-weight:700}
QLabel#h1 {font-size:23pt;font-weight:700;letter-spacing:-1px}
QLabel#h2 {font-size:13pt;font-weight:650}
QLabel#small {color:#536b6c;font-size:10pt}
QLabel#kicker {color:#14715c; font-size:9pt;font-weight:700;letter-spacing:1px}
QLabel#alert {color:#974314;font-weight:650}
QFrame#card {background:white;border:1px solid #d8e0da;border-radius:12px}
#card QLabel, #card QCheckBox {background:white}
QLineEdit {background:white; padding:10px; border:1px solid #a6bdb7; border-radius:7px;}
QPushButton,QComboBox {background:white;padding:9px 14px;border:1px solid #cdd9d3;border-radius:7px;font-weight:600;}
QPushButton:hover {border-color:#16735f; background:#e1f5ef}
QPushButton#primary {background:#106854;border:1px solid #106854;color:white;}
QPushButton#primary:hover {background:#075341}
QPushButton:disabled {background:#e9eeed;color:#728387}
QPushButton:focus {border:2px solid #43ab89}
QPlainTextEdit {background:white;border:1px solid #cdd9d3;border-radius:6px;padding:8px;font:10pt Consolas}
QScrollArea {border:none}
QCheckBox {spacing:9px}
"""
def label(text, kind='', wrap=True):
    w=QLabel()
    w.setTextFormat(Qt.PlainText)
    w.setText(str(text))
    w.setObjectName(kind)
    w.setWordWrap(wrap)
    w.setTextInteractionFlags(Qt.TextSelectableByMouse)
    return w

def button(text, fn, primary=False):
    w=QPushButton(text)
    if primary:
        w.setObjectName('primary')
    w.clicked.connect(lambda _:fn())
    return w

def card(layout):
    panel=QFrame()
    panel.setObjectName('card')
    block=QVBoxLayout(panel)
    block.setContentsMargins(20,17,20,17)
    block.setSpacing(9)
    layout.addWidget(panel)
    return block

def row(layout,*widgets):
    line=QHBoxLayout()
    for w in widgets:
        if w is None: line.addStretch()
        else: line.addWidget(w)
    layout.addLayout(line)

class GuardError(Exception): pass

class Desktop(Continuity, QMainWindow):
    def __init__(self, area):
        super().__init__()
        self.setWindowTitle('AI Change Guard   /   Desktop beta 2')
        self.resize(1080,770)
        self.setMinimumSize(900,600)
        self.area=Path(area)
        self.base=self.area/'checkpoints'
        self.base.mkdir(parents=True,exist_ok=True)
        self.state=None
        self.lesson=None
        self.buttons=[]
        main=QWidget()
        self.setCentralWidget(main)
        frame=QHBoxLayout(main)
        frame.setContentsMargins(0,0,0,0)
        frame.setSpacing(0)
        rail=QFrame()
        rail.setObjectName('rail')
        rail.setFixedWidth(214)
        frame.addWidget(rail)
        nav=QVBoxLayout(rail)
        nav.setContentsMargins(16,30,16,22)
        nav.setSpacing(8)
        nav.addWidget(label('  AI Change Guard','brand',False))
        nav.addSpacing(32)
        for title,fn in [('Overview',self.home),('New checkpoint',self.new),
                         ('Review changes',self.refresh),('Agent handoff',self.memory),
                         ('Practice projects',self.practice),('Continuity Kit',self.continuity)]:
            b=button(title,fn)
            b.setCheckable(True)
            b.setEnabled(title not in ['Review changes','Agent handoff'])
            b.setToolTip('Select a task from Overview first.' if not b.isEnabled() else title)
            self.buttons.append(b)
            nav.addWidget(b)
        nav.addStretch()
        nav.addWidget(label('  OFFLINE   /   BETA'))
        nav.addWidget(button('Open local storage',lambda:self.open(self.area)))
        self.scroll=QScrollArea()
        self.scroll.setWidgetResizable(True)
        frame.addWidget(self.scroll,1)
        self.setAcceptDrops(True)
        self.home()

    def dragEnterEvent(self,event):
        urls=event.mimeData().urls()
        if len(urls)==1 and urls[0].isLocalFile() and self.buttons[0].isChecked():
            event.acceptProposedAction()

    def dropEvent(self,event):
        urls=event.mimeData().urls()
        if len(urls)!=1 or not urls[0].isLocalFile() or not self.buttons[0].isChecked():return
        path=Path(urls[0].toLocalFile())
        if not path.is_dir() or path.is_symlink() or path.resolve()!=path.absolute():
            raise GuardError('Drop a local project folder, not a shortcut or a file.')
        self.new()
        self.root=path
        self.pathLabel.setText(str(path))
        self.selected.setText('Folder ready. Select files to edit and files to watch.')
        event.acceptProposedAction()

    def open(self,path):
        if not Path(path).is_dir() or not QDesktopServices.openUrl(QUrl.fromLocalFile(str(path))):
            raise GuardError('This local folder could not be opened.')

    def call(self,op,**kw):
        node=HERE/'runtime'/'node.exe' if getattr(sys,'frozen',False) else shutil.which('node')
        if not node or not Path(node).is_file():raise GuardError('The runtime is missing. Extract the entire archive first.')
        env={k:v for k,v in os.environ.items() if k.upper() not in
             ('NODE_OPTIONS','NODE_PATH','NODE_EXTRA_CA_CERTS','NODE_V8_COVERAGE','NODE_COMPILE_CACHE')}
        try:
            p=subprocess.run([node,HERE/'guard.mjs',self.base],cwd=HERE,env=env,
                input=json.dumps(dict(op=op,**kw)).encode(),capture_output=True,
                timeout=45,creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            result=json.loads(p.stdout)
        except (OSError,ValueError,subprocess.TimeoutExpired):
            raise GuardError('Check local storage access. Extract all files from the Windows bundle before launching.')
        if p.returncode:
            code=result.get('error')
            reason={'INVALID_NOTE':'Use a short task name and notes of up to 600 characters without control characters.',
                'NEXT_REQUIRED':'Add one next step before saving.',
                'JOURNAL_LIMIT':'This checkpoint has 48 notes. Review it before starting a new one.',
                'STORAGE_LIMIT':'80 local sessions saved. Archive closed sessions outside storage before starting another.',
                'CHECK_ALREADY_RECORDED':'This revision already has an operator report. Recheck in a new checkpoint if needed.',
                'BUSY':'Another checkpoint is open for these files. Return to Overview.',
                'STALE_PLAN':'A file changed. Refresh the review and check it again.',
                'STALE_HANDOFF':'This handoff no longer matches. Refresh before continuing.',
                'POSSIBLE_SECRET':'This selection may contain credentials. Choose other files.',
                'PRIVATE_SELECTION':'A filename looks private. Choose other files.',
                'OVERLAP':'Keep your project outside local storage.',
                'UNSAFE_FILE':'Check the file size, file type and links.'}.get(code,
                'Check your selection, the saved checkpoint and access to the folder.')
            raise GuardError(reason+' ('+str(code)+')')
        return result

    def page(self,n,tag,title,hint):
        for i,b in enumerate(self.buttons): b.setChecked(i==n)
        body=QWidget()
        self.scroll.setWidget(body)
        self.scroll.verticalScrollBar().setValue(0)
        self.box=QVBoxLayout(body)
        self.box.setContentsMargins(36,30,36,30)
        self.box.setSpacing(14)
        self.box.setAlignment(Qt.AlignTop)
        for s,k in [(tag,'kicker'),(title,'h1'),(hint,'small')]:
            self.box.addWidget(label(s,k))
        self.box.addSpacing(6)

    def home(self):
        data=self.call('workspace')
        self.rows=data['list']
        self.groups={}
        for r in self.rows:
            key='practice' if r['lesson'] else r['project']
            self.groups.setdefault(key,[]).append(r)
        self.page(0,'WORKSPACE   /   LOCAL ONLY','Your projects' if self.rows else 'Catch a change you didn’t ask for',
                  'Resume a saved task to compare it with the files on disk.' if self.rows else
                  'Practice on a fictional checkout, or protect a few files before you ask an agent for an edit.')
        row(self.box,label('Drop a local project folder here to choose files.','small',False),None,button('Storage',self.storage))
        if not self.rows:
            c=card(self.box)
            c.addWidget(label('MINI SHOP     /     2 FILES','kicker'))
            c.addWidget(label('The button looks right. The receipt doesn’t.','h2'))
            c.addWidget(label('A shopper buys a $25 item with a $5 discount. After a button redesign, the total jumps to $30. Can you keep the design and fix the price?'))
            row(c,label('Expected total     $20','h2',False),None,label('After the edit     $30','alert'))
            row(c,button('Try Mini Shop',lambda:self.demo(0),True),button('Choose another exercise',self.practice),None)
            self.box.addWidget(label('Working on your own copy?','h2'))
            row(self.box,button('Start a checkpoint',self.new),None)
        else:
            self.search=QLineEdit()
            self.search.setAccessibleName("Find a project or task")
            self.search.setPlaceholderText('Find a project or task')
            self.search.setClearButtonEnabled(True)
            self.filter=QComboBox()
            self.filter.addItems(['All tasks','Saved for later','Open','Sealed','Practice'])
            row(self.box,self.search,self.filter,button('New checkpoint',self.new,True))
            self.count=label('','small')
            self.box.addWidget(self.count)
            self.cards=QVBoxLayout()
            self.box.addLayout(self.cards)
            self.search.textChanged.connect(self.populate)
            self.filter.currentIndexChanged.connect(self.populate)
            self.populate()
        if data['broken']:
            self.box.addWidget(label(str(data['broken'])+' unreadable session(s). Keep the storage folder intact and inspect the records.','alert'))
        self.box.addWidget(label('Windows protects new legacy notes. Kit notes, snapshots and titles are plain text. Keep storage private.','small'))

    def populate(self,*_):
        while self.cards.count():
            self.cards.takeAt(0).widget().deleteLater()
        kw=self.search.text().lower().strip()
        f=self.filter.currentIndex()
        n=0
        for key,group in self.groups.items():
            matches=[r for r in group if kw in (r['name']+' '+r['title']+' '+r['goal']).lower()
                     and [True,r['pauses']>0,r['open'],not r['open'],r['lesson']][f]]
            if not matches: continue
            n+=1
            r=matches[0]
            c=card(self.cards)
            state='Editing' if r['open'] else 'Sealed'
            row(c,label(r['name']+('   /   '+key[:6] if sum(x[0]['name']==r['name'] for x in self.groups.values())>1 else ''),'h2'),None,label(state.upper(),'kicker'))
            c.addWidget(label(r['title']+'   /   '+str(r['count'])+(' files' if r['count']>1 else ' file')))
            info=r['updated'][:16].replace('T',' ')+' UTC   ·   '+str(r['pauses'])+(' saved note' if r['pauses']==1 else ' saved notes')
            row(c,label(info,'small',False),None,button('History',lambda g=group:self.timeline(g)),
                button('Resume' if r['pauses'] else 'Review',lambda i=r['id']:self.enter(i),True))
            c.parentWidget().setToolTip(r['root'])
        self.count.setText(str(n)+(' matching group   /   ' if n==1 else ' matching groups   /   ')+str(len(self.rows))+' checkpoints saved' if n else 'No results. Try another search or select All tasks.')

    def timeline(self,group):
        self.page(0,'PROJECT HISTORY',group[0]['name'],'Most recently saved first. Times are in UTC.')
        row(self.box,button('All projects',self.home),None)
        for r in group:
            c=card(self.box)
            row(c,label(r['title'],'h2'),None,label('Open' if r['open'] else 'Sealed','kicker'))
            c.addWidget(label('Started '+r['started'][:19].replace('T',' ')+'   /   '+r['id'][:12],'small'))
            line=[button('Review',lambda i=r['id']:self.select(i))]
            if r['pauses']:line.append(button('Resume',lambda i=r['id']:self.enter(i),True))
            if not r['open'] and not r['lesson']:line.append(button('Reuse selection',lambda i=r['id']:self.reuse(i)))
            row(c,*line,None)
    def reuse(self,ident):
        info=self.call('local',id=ident)['info']
        self.new()
        self.root=Path(info['root'])
        self.goal.setCurrentText(info['goal'])
        self.pathLabel.setText(info['root'])
        self.paths={f:f not in info['scope'] for f in info['files']}
        self.list_paths()
    def list_paths(self):
        self.selected.setText('\n'.join(('Watch    ' if w else 'Edit         ')+f for f,w in self.paths.items()))
    def enter(self,ident):
        self.state=self.call('local',id=ident)
        self.lesson=None
        if self.state['info']['pauses']:self.resume()
        else:self.render()

    def pause(self):
        snapshot=self.call('local',id=self.state['id'])
        if snapshot['revision']!=self.state['revision'] or snapshot['state']!=self.state['state']:
            raise GuardError('The selection changed. Refresh before saving a note.')
        self.state=snapshot
        self.page(2,'PRIVATE JOURNAL','Where should you pick up?',
                  'New notes use your Windows profile for protection. File snapshots and task names remain plain text. Leave secrets out.')
        c=card(self.box)
        c.addWidget(label('What did you finish?','h2'))
        self.done=QPlainTextEdit()
        self.done.setAccessibleName("Completed work")
        self.done.setPlaceholderText('Example: Made the checkout button wider.')
        self.done.setFixedHeight(92)
        c.addWidget(self.done)
        c.addWidget(label('What should happen next?','h2'))
        self.todo=QPlainTextEdit()
        self.todo.setAccessibleName("Next step")
        self.todo.setPlaceholderText('Example: Check the discount on a $25 order.')
        self.todo.setFixedHeight(92)
        c.addWidget(self.todo)
        c.addWidget(label('Up to 600 characters per field. Saving a note keeps open files reserved.','small'))
        row(self.box,button('Save and close task',self.save_pause,True),button('Cancel',self.refresh),None)
    def save_pause(self):
        r=self.state
        try:
            secret=note_lock.lock(r['id'],self.done.toPlainText(),self.todo.toPlainText())
        except Exception:
            raise GuardError('Could not protect this note. Use Windows, enter a next step and limit each field to 600 characters.')
        self.call('pause',id=r['id'],revision=r['revision'],binding=r['card']['binding'],protectedNote=secret)
        self.state=None
        self.lesson=None
        for b in self.buttons[2:4]:b.setEnabled(False)
        self.home()
    def resume(self,key=None):
        ident=self.state['id']
        r=self.call('resume',id=ident,**({'key':key} if key else {}))
        if r.get('protectedNote'):
            try:r['done'],r['next']=note_lock.unlock(ident,r['protectedNote'])
            except Exception:raise GuardError('Open this note with its original Windows profile. The checkpoint is still available from History.')
        self.resumed=r
        same=r['status']=='MATCH'
        for b in self.buttons:b.setEnabled(True)
        self.buttons[3].setEnabled(same)
        self.page(2,'RESUME   /   '+r['saved'][:16].replace('T',' ')+' UTC',
                  'Your saved selection still matches' if same else 'Review changes before you continue',
                  'Only the selected files and saved review were checked. Run your project tests separately.' if same else
                  'The saved note is out of date. Its instructions may no longer apply.')
        if not same:
            self.box.addWidget(label('Changed since the note: '+', '.join(r['changed']) if r['changed'] else 'Review state or reported test result changed.','alert'))
        c=card(self.box)
        c.addWidget(label('PRIVATE NOTES    /    '+self.state['info']['title'],'kicker'))
        if r['done']:c.addWidget(label(r['done']))
        c.addWidget(label('Next step' if same else 'Previous plan','h2'))
        c.addWidget(label(r['next']))
        c.addWidget(label(r['live']['next'] if same else 'Compare the latest edit with your checkpoint before using this note.','small'))
        actions=[button('Review files',self.refresh,True),button('Check again',lambda:self.resume(r['key']))]
        if same:actions.append(button('Agent handoff',self.memory))
        row(self.box,*actions,None)
        if len(r['timeline'])>1:
            self.previous=QComboBox()
            for i,entry in enumerate(r['timeline']):
                self.previous.addItem(str(i+1)+'   /   '+entry['saved'][:19].replace('T',' ')+' UTC',entry['key'])
            self.previous.setCurrentIndex(next(i for i,e in enumerate(r['timeline']) if e['key']==r['key']))
            row(self.box,self.previous,button('Compare note',lambda:self.resume(self.previous.currentData())),None)

    def practice(self):
        self.page(4,'PRACTICE','Which change would you keep?',
                  'Each exercise creates a fresh, fictional project on this computer. Open page.html in its folder to try the change.')
        for i,p in enumerate(self.call('projects')):
            c=card(self.box)
            row(c,label(p['name'],'h2'),None,button('Try project',lambda j=i:self.demo(j)))
            c.addWidget(label(p['task']))

    def demo(self,i):
        self.state=self.call('demo',index=i)
        self.lesson=self.state.pop('lesson')
        self.render()

    def new(self):
        self.page(1,'BEFORE AN EDIT','Protect a small set of files',
                  'Use a local working copy. Pick up to 64 UTF-8 files, 512 KiB each and 4 MiB combined. Leave out secrets, personal data and configuration.')
        c=card(self.box)
        self.root=None
        self.paths={}
        self.title=QLineEdit()
        self.title.setAccessibleName("Private task name")
        self.title.setMaxLength(80)
        self.title.setPlaceholderText('Private task name, e.g. Widen the checkout button')
        c.addWidget(self.title)
        self.goal=QComboBox()
        self.goal.setAccessibleName("Task category")
        self.goal.addItems(['layout','pricing','content','access','storage','navigation','other'])
        row(c,label('Task'),self.goal,None,button('Choose folder',self.choose))
        self.pathLabel=label('Choose the project folder first.','small')
        c.addWidget(self.pathLabel)
        row(c,button('Add files to edit',lambda:self.add(False)),button('Add files to watch',lambda:self.add(True)),None)
        self.selected=label('Watched files should stay unchanged. Files you leave out are invisible to Guard.')
        c.addWidget(self.selected)
        self.box.addWidget(label('A checkpoint saves local plain-text copies until you remove them. It cannot protect other files or your database.','small'))
        row(self.box,button('Save checkpoint',self.begin,True),button('Reset selection',self.new),None)

    def choose(self):
        folder=QFileDialog.getExistingDirectory(self,'Choose your working copy')
        if folder:
            self.root=Path(folder)
            self.pathLabel.setText(folder)
            self.paths={}
            self.selected.setText('Choose at least one file to edit.')

    def add(self,watch):
        if not self.root:raise GuardError('Choose a project folder first.')
        paths,_=QFileDialog.getOpenFileNames(self,'Select files',str(self.root))
        try:names=[Path(p).relative_to(self.root).as_posix() for p in paths]
        except ValueError:raise GuardError('All files must belong to the chosen folder.')
        self.paths.update(dict.fromkeys(names,watch))
        self.selected.setText('\n'.join(('Watch    ' if w else 'Edit         ')+f for f,w in self.paths.items()))

    def begin(self):
        scope=[f for f,w in self.paths.items() if not w]
        if not scope:raise GuardError('Choose at least one file to edit.')
        result=self.call('start',title=self.title.text(),root=str(self.root),goal=self.goal.currentText(),files=list(self.paths),scope=scope)
        self.select(result['id'])

    def select(self,id):
        self.state=self.call('local',id=id)
        self.lesson=None
        self.render()

    def refresh(self):
        if not self.state:return self.home()
        self.state=self.call('local',id=self.state['id'])
        self.render()

    def seal(self):
        self.call('seal',id=self.state['id'],revision=self.state['revision'])
        self.refresh()

    def render(self):
        r=self.state
        for b in self.buttons:b.setEnabled(True)
        opened=r['state']=='OPEN'
        self.page(2,r['goal'].upper()+'    /    '+('PLAN AVAILABLE' if r['state']=='READY' else r['state'])+'    /    '+r['id'][:12],
            str(r['changed'])+' of '+str(len(r['rows']))+(' file' if len(r['rows'])==1 else ' files')+' changed',
            'Make the edit in your working copy, then refresh. Seal only when the writer has stopped.' if opened else
            'Changes are measured at sealing. Review later edits separately. Guard has not run your project tests.')
        tools=[button('Refresh',self.refresh)]
        if opened:tools.insert(0,button('Seal this revision',self.seal,True))
        tools.append(button('Pause task',self.pause))
        row(self.box,*tools,None)
        if 'info' in r and not r['info']['lesson']:
            self.box.addWidget(label(r['info']['name']+'   /   '+r['info']['title'],'h2'))
        if self.lesson:
            l=self.lesson
            c=card(self.box)
            row(c,label(l['name'],'h2'),None,button('Open exercise folder',lambda:self.open(l['root'])))
            c.addWidget(label(l['task']+'  Expected '+l['label'].lower()+': '+l['expected']+'.'))
            c.addWidget(label(l['why'],'alert'))
        if r['outside'] or r['later']:
            self.box.addWidget(label(f"Outside scope at review   {r['outside']}      /      Later edits   {r['later']}      /      Watched files changed now   {r['currentOutside']}",'alert'))
        self.checks=[]
        for item in sorted(r['rows'],key=lambda o:(not o['outside'],o['status']=='Unchanged')):
            c=card(self.box)
            title=item['file']
            row(c,label(title,'h2'),None,label(item['status']+('   /   Later edit' if item['later'] else ''),'small'),
                button('View edit',lambda num=item['number']:self.changes(num)))
            c.addWidget(label(item['note'],'alert' if item['outside'] else 'small'))
            loc=', '.join('whole file' if 'whole' in p else f"line {p['line']} (+{p['added']} / -{p['removed']})" for p in item['ranges'])
            if loc:c.addWidget(label('At checkpoint comparison    '+loc,'small'))
            if item['action']=='conflict':
                c.addWidget(label('Edits overlap. Preserve both copies for manual review.','alert'))
            elif item['parts']:
                box=QCheckBox('Omit from copy' if item['action']=='omit' else 'Restore this file in a copy')
                row(c,box,None,button('Preview',lambda num=item['number']:self.preview(num)))
                self.checks.append((box,item))
        if self.checks:
            row(self.box,button('Export selected recovery',self.export,True),None)
            self.box.addWidget(label('Only checked files go into a new folder. Your working copy stays as it is.','small'))
        self.output=label('','kicker')
        self.box.addWidget(self.output)

    def storage(self):
        self.page(0,'LOCAL STORAGE','Checkpoint storage',
                  'Archive a sealed checkpoint to free an active slot. Archives stay on this device and still use disk space. No files are deleted.')
        entries=self.call('storage')
        self.box.addWidget(label(f"{entries['slots']} of 80 slots used    /    {entries['bytes']/1048576:.2f} MiB tracked    /    {shutil.disk_usage(self.base).free/1073741824:.1f} GiB free",'h2'))
        row(self.box,button('Open local storage',lambda:self.open(self.area)),button('All projects',self.home),None)
        for item in entries['sessions']:
            c=card(self.box)
            row(c,label(item['title'],'h2'),None,label(f"{item['bytes']/1024:.1f} KiB",'small',False))
            c.addWidget(label(item['started'][:16]+' UTC   /   '+item['id'][:12],'small'))
            if item['open']:
                c.addWidget(label('Open checkpoint. Finish the edit and seal it first.','small'))
            else:
                row(c,button('Bring back' if item['archived'] else 'Archive checkpoint',
                             lambda v=item:self.archive(v)),None)

    def archive(self,item):
        self.call('unarchive' if item['archived'] else 'archive',id=item['id'])
        self.state=self.lesson=None
        for b in self.buttons[2:4]: b.setEnabled(False)
        self.storage()

    def compare(self,a,b,left,right):
        dialog=QDialog(self)
        dialog.resize(900,530)
        dialog.setWindowTitle('Compare files   /   Local content')
        layout=QVBoxLayout(dialog)
        layout.addWidget(label('Read both versions before exporting. A recovery copy leaves the working file in place.','small'))
        cols=QGridLayout()
        layout.addLayout(cols)
        panes=[]
        for j,(s,h) in enumerate([(a,left),(b,right)]):
            cols.addWidget(label(h,'h2'),0,j)
            w=QPlainTextEdit()
            w.setAccessibleName(h)
            w.setReadOnly(True)
            w.setLineWrapMode(QPlainTextEdit.NoWrap)
            w.setPlainText(s if s is not None else '[File absent]')
            cols.addWidget(w,1,j)
            panes.append(w)
        from PySide6.QtWidgets import QTextEdit
        from PySide6.QtGui import QColor,QTextCursor
        selections=[[],[]]
        lines=[(s or '').splitlines(keepends=True) for s in (a,b)]
        changes=[]
        if max(map(len,lines))<=1800:
            for kind,i,k,j,l in difflib.SequenceMatcher(None,*lines).get_opcodes():
                if kind=='equal':continue
                changes.append((i,j))
                for side,start,end in [(0,i,k),(1,j,l)]:
                    for n in range(start,end):
                        sel=QTextEdit.ExtraSelection()
                        sel.cursor=QTextCursor(panes[side].document().findBlockByNumber(n))
                        sel.cursor.movePosition(QTextCursor.EndOfBlock,QTextCursor.KeepAnchor)
                        sel.format.setBackground(QColor('#ffdace' if side==0 else '#c4f1df'))
                        selections[side].append(sel)
            for pane,marks in zip(panes,selections):pane.setExtraSelections(marks)
        pos=-1
        info=label('No changed lines.' if a==b else 'Whole-file view. Check line endings and file presence.','small')
        def advance(delta):
            nonlocal pos
            pos=(pos+delta)%len(changes)
            for pane,n in zip(panes,changes[pos]):
                block=pane.document().findBlockByNumber(min(n,pane.blockCount()-1))
                pane.setTextCursor(QTextCursor(block))
                pane.centerCursor()
            i,j=changes[pos]
            info.setText(f'Change {pos+1} of {len(changes)}    /    Lines {i+1} and {j+1}')
        if changes:
            advance(1)
            row(layout,info,None,button('Previous',lambda:advance(-1)),button('Next',lambda:advance(1)))
        else:layout.addWidget(info)
        layout.addWidget(button('Close',dialog.accept))
        dialog.exec()

    def changes(self,number):
        r=self.call('changes',id=self.state['id'],revision=self.state['revision'],number=number)
        self.compare(r['before'],r['after'],'Before','Edited')

    def preview(self,number):
        r=self.call('preview',id=self.state['id'],plan=self.state['plan'],number=number)
        self.compare(r['current'],r['proposed'],'Working file','Recovery copy')

    def export(self):
        chosen=[dict(number=item['number'],indexes=list(range(1,len(item['parts'])+1))) for box,item in self.checks if box.isChecked()]
        if not chosen:raise GuardError('Select a file to restore first.')
        out=self.call('export',id=self.state['id'],plan=self.state['plan'],selection=chosen)
        self.last=Path(out['folder'])
        self.output.setText('Saved a new copy. Original files unchanged.')
        dest=self.last
        if out.get('practice'):
            self.output.setText('Corrected exercise ready. Open page.html and run the same check again.')
            row(self.box,button('Open corrected exercise',lambda:self.open(dest/'exercise')),None)
        else:
            row(self.box,button('Open recovery folder',lambda:self.open(dest)),None)
        self.scroll.ensureWidgetVisible(self.output)

    def report(self,status):
        name='passed' if status=='pass' else 'failed'
        if QMessageBox.question(self,'Record a manual observation?',
            'Did you run a check on this exact selection and confirm it '+name+'? This adds one permanent, self-reported result for this revision.')==QMessageBox.Yes:
            self.call('report',id=self.state['id'],revision=self.state['revision'],result=status)
            self.memory()

    def memory(self):
        if not self.state:return self.home()
        fresh=self.call('local',id=self.state['id'])
        if fresh['revision']!=self.state['revision'] or fresh['state']!=self.state['state']:
            raise GuardError('Files changed. Refresh the review before preparing a new handoff.')
        self.saved=fresh['card']
        self.page(3,'HANDOFF    /    '+self.state['id'][:12],'Start the next session here',
                  'Share this summary only with a trusted collaborator. It omits filenames, project paths and source text. The same local checkpoint is needed for verification.')
        c=card(self.box)
        c.addWidget(label(self.saved['next'],'h2'))
        self.text=QPlainTextEdit()
        self.text.setAccessibleName("Agent summary JSON")
        self.text.setPlainText(json.dumps(self.saved,indent=2))
        self.text.setMinimumHeight(255)
        c.addWidget(self.text)
        row(c,button('Verify against files',self.verify,True),button('Copy summary',self.copy),button('Load saved card',self.load_card),None)
        self.verdict=label('Paste a previous card above to check whether it still applies.','small')
        self.text.textChanged.connect(lambda:self.verdict.setText('Verify before use.'))
        c.addWidget(self.verdict)
        if self.saved['tests']=='unverified' and self.state['state']!='OPEN':
            row(self.box,label('Optional manual check','small'),button('Report pass',lambda:self.report('pass')),button('Report failure',lambda:self.report('fail')),None)
        row(self.box,button('Back to review',self.refresh),None)

    def verify(self):
        self.verdict.setText('Unverified')
        try:v=json.loads(self.text.toPlainText())
        except ValueError:raise GuardError('Paste a complete JSON card.')
        self.call('verify',id=self.state['id'],card=v)
        self.verdict.setText('Matches the selected files now. Guard has not independently verified your tests.')
        return v

    def copy(self):
        QApplication.clipboard().setText(json.dumps(self.verify(),indent=2))
        self.verdict.setText('Verified and copied. Check again after any edit.')

    def load_card(self):
        file,_=QFileDialog.getOpenFileName(self,'Load a trusted handoff','','JSON (*.json)')
        if file:
            p=Path(file)
            if p.is_symlink() or p.stat().st_size>8192:raise GuardError('Use a small, local handoff card.')
            self.text.setPlainText(p.read_text(encoding='utf-8-sig'))

def start():
    app=QApplication([])
    app.setApplicationName('Guard Studio')
    if sys.platform=='win32':
        from PySide6.QtGui import QFontDatabase
        for font in ['segoeui','segoeuib','seguisb','consola']:
            QFontDatabase.addApplicationFont(str(Path(os.environ['WINDIR'])/'Fonts'/(font+'.ttf')))
    app.setStyle('Fusion')
    app.setStyleSheet(STYLE)
    def notify(kind,value,traceback):
        QMessageBox.warning(None,'Review needed',str(value) if kind==GuardError else 'The operation stopped. Review your selection and local storage.')
    sys.excepthook=notify
    if sys.argv[1:]==['--self-test']:
        with tempfile.TemporaryDirectory(prefix='guard-verify-') as folder:
            try:
                w=Desktop(folder)
                w.demo(0)
                w.checks[0][0].click()
                w.export()
                w.memory()
                w.verify()
                if not (w.last/'exercise/page.html').is_file(): return 2
                w.refresh()
                w.pause()
                w.todo.setPlainText('Check the total')
                w.save_pause()
                w.enter(w.rows[0]['id'])
                if w.resumed['status']!='MATCH': return 4
                w.close()
            except Exception:
                return 3
        return 0
    window=Desktop(QStandardPaths.writableLocation(QStandardPaths.AppLocalDataLocation))
    window.show()
    return app.exec()

if __name__=='__main__':
    sys.exit(start())
