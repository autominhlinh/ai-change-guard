"""Continuity Kit controls. The private journal remains the source of truth."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys

from PySide6.QtCore import Qt
from PySide6.QtWidgets import (QCheckBox, QFileDialog, QHBoxLayout, QLabel,
                               QLineEdit, QMessageBox, QPushButton)

HERE = Path(__file__).resolve().parent


def invoke(*args, memo=None):
    runtime = HERE / 'runtime' / 'node.exe' if getattr(sys, 'frozen', False) else shutil.which('node')
    if not runtime:
        raise ValueError('Install Node.js 22 or newer and restart Guard.')
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith('NODE_')}
    process = subprocess.run(
        [runtime, HERE / 'kit.mjs', *args], cwd=HERE, env=env, capture_output=True,
        input=json.dumps(memo).encode(), timeout=45,
        creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
    if process.returncode not in (0, 1):
        reason = json.loads(process.stderr)['error']
        raise ValueError({
            'FRESH_HOME_REQUIRED': 'Choose a new folder name for private storage.',
            'INSTRUCTION_EXISTS': 'Existing guidance is protected. Try manual setup.',
            'TASKS_PENDING': 'Close pending tasks before removing guidance.',
            'STALE_REVIEW': 'The task changed. Open it again and review the latest files.',
            'WRITER_REQUIRED': 'Ownership changed. Stop edits and reopen the task.',
            'BAD_NOTE': 'Complete all three fields with short, single-line notes.',
        }.get(reason, 'Check the folders, selected files and task status. ' + reason))
    return json.loads(process.stdout)


class Continuity:
    kit_home = None
    active_key = None
    writer = None

    def message(self, text, kind=''):
        field = QLabel()
        field.setTextFormat(Qt.PlainText)
        field.setWordWrap(True)
        field.setObjectName(kind)
        field.setTextInteractionFlags(Qt.TextSelectableByMouse)
        field.setText(str(text))
        self.box.addWidget(field)

    def controls(self, *actions):
        line = QHBoxLayout()
        for title, fn in actions:
            action = QPushButton(title)
            if not line.count():
                action.setObjectName('primary')
            action.clicked.connect(lambda checked=False, callback=fn: self.attempt(callback))
            line.addWidget(action)
        line.addStretch()
        self.box.addLayout(line)

    def attempt(self, callback):
        try:
            callback()
        except (OSError, subprocess.SubprocessError, ValueError, KeyError) as error:
            detail = str(error) if type(error) is ValueError else 'Check the private kit and runtime.'
            QMessageBox.warning(self, 'Stopped for review', detail)

    def confirm(self, text):
        return QMessageBox.question(self, 'Review first', text,
                                    QMessageBox.Yes | QMessageBox.No, QMessageBox.No) == QMessageBox.Yes

    def continuity(self):
        self.page(5, 'CONTINUITY KIT', 'Pick up a task', 'Choose only a trusted local kit you created. '
                  'Keep its plain-text notes and file copies outside repositories and sync folders.')
        self.controls(('Open private kit', self.pick_kit), ('Set up a kit', self.setup_kit))
        if self.kit_home:
            self.message(self.kit_home, 'small')
            self.controls(('Return to inbox', lambda: self.inbox(self.kit_home)))

    def pick_kit(self):
        home = QFileDialog.getExistingDirectory(self, 'Open private kit')
        if home:
            self.inbox(Path(home))

    def setup_kit(self):
        project = QFileDialog.getExistingDirectory(self, 'Choose a project copy')
        if not project:
            return
        home, _ = QFileDialog.getSaveFileName(self, 'Name a new private folder outside the project')
        if not home:
            return
        self.page(5, 'SETUP', 'Who needs guidance?', 'Leave all options clear to keep the project unchanged.')
        self.message('Project   /   ' + project)
        self.message('Private folder   /   ' + home)
        agents = {}
        for key, title in [('codex', 'Codex'), ('claude', 'Claude Code'), ('cursor', 'Cursor')]:
            agents[key] = QCheckBox(title)
            self.box.addWidget(agents[key])

        def preview():
            value = ','.join(key for key, box in agents.items() if box.isChecked()) or 'manual'
            plan = invoke('plan', project, home, value)
            self.page(5, 'SETUP', 'Review the plan', 'Guard will create a private folder at ' + home)
            self.message('Project   /   ' + project)
            self.message('New guidance files\n' + '\n'.join(plan['changes']) if plan['changes']
                         else 'No files will be added to the project.', 'h2')

            def create():
                invoke('install', project, home, value)
                self.inbox(Path(home))
            self.controls(('Create kit', create), ('Cancel', self.continuity))

        self.controls(('Preview changes', preview), ('Cancel', self.continuity))

    def inbox(self, home, notice=''):
        root = Path(invoke('project', home)['root'])
        info = invoke('doctor', home)
        listing = invoke('inbox', home)
        self.kit_home = home
        self.project = root
        self.page(5, 'LOCAL INBOX', root.name, str(root))
        if notice:
            self.message(notice, 'h2')
        if info['held']:
            self.message('Kit removed or guidance changed. Review the original folder.', 'alert')
            self.controls(('Choose another kit', self.continuity))
            return
        self.message('Guidance   /   ' + (', '.join(info['agents']) or 'Manual'), 'small')
        self.controls(('Start a task', self.begin_kit), ('Refresh', lambda: self.inbox(home)),
                      ('Open private folder', lambda: self.open(home)))
        if not listing['pending']:
            self.message('No pending tasks. Select files before editing.')
            self.controls(('Retire kit', self.retire))
        for item in listing['pending']:
            if item['phase'] in ('busy', 'unreadable', 'no-daily-record'):
                self.message(item['alias'] + '   /   ' + item['phase'] + ' — stop and inspect the journal.', 'alert')
            else:
                self.controls(((item['alias'] + '   /   ' + item['phase']),
                               lambda key=item['id']: self.task(key)))

    def retire(self):
        if self.confirm('Remove only unchanged guidance created by this kit? Private records will remain.'):
            invoke('uninstall', self.kit_home)
            self.kit_home = self.active_key = self.writer = None
            self.continuity()
            self.message('Kit retired. Your private folder is intact.')

    def begin_kit(self):
        def choose(title):
            names, _ = QFileDialog.getOpenFileNames(self, title, str(self.project))
            return [Path(name).relative_to(self.project).as_posix() for name in names]

        edit = choose('Select non-sensitive files to edit')
        if not edit:
            return
        watch = choose('Select adjacent files to watch without editing')
        if not watch:
            return
        self.page(5, 'SELECTION', 'Check the scope', 'Only these saved files will be copied into private storage.')
        self.message('Edit\n' + '\n'.join(edit))
        self.message('Watch only\n' + '\n'.join(watch))

        def begin():
            result = invoke('begin', self.kit_home, '--edit', *edit, '--watch', *watch)
            self.task(result['id'])
        self.controls(('Save selection', begin), ('Cancel', lambda: self.inbox(self.kit_home)))

    def task(self, key, notice=''):
        home = self.kit_home
        data = invoke('inspect', home, key)
        mode = data['mode']
        owned = self.active_key == (home, key) and self.writer and mode != 'OFFERED'
        self.page(5, 'TASK   /   ' + mode, self.project.name, str(self.project))
        self.controls(('Inbox', lambda: self.inbox(home)), ('Check again', lambda: self.task(key)))
        if notice:
            self.message(notice, 'h2')
        if not owned or mode == 'STOP':
            self.message(data['next'], 'alert' if data['held'] else '')
        self.message('\n'.join(('Watch' if row['watch'] else 'Edit') + '   /   ' + row['file']
                               + '   /   ' + row['status'] for row in data['files']))
        memo = data['localNote'] or {}
        if memo:
            self.message('Local note · verify independently' if data['noteMatches']
                         else 'Older note · files changed', 'small')
            for label in ('done', 'next', 'tests'):
                self.message(label.title() + '   /   ' + memo[label])
        if mode == 'STOP':
            self.message('Edits blocked. Review the diff and resolve the hold in the original kit.', 'alert')
            return
        if owned:
            try:
                invoke('status', home, key, '--writer', self.writer)
            except ValueError:
                self.writer = None
                self.message('Ownership changed. Stop and review before taking over.', 'alert')
                owned = False

        def use(op, *args):
            return invoke(op, home, key, *args, '--writer', self.writer)

        def claim():
            drift = mode == 'REVIEW_DRIFT'
            prompt = 'I reviewed the diff and confirmed who made every change. ' if drift else ''
            if not self.confirm(prompt + 'I verified the scope and the previous writer has stopped. Take this task?'):
                return
            proof = 'reviewed-drift-writer-stopped' if drift else 'writer-stopped'
            result = invoke('claim', home, key, data['ticket'], proof)
            self.active_key, self.writer = (home, key), result['writer']
            if result['canEdit']:
                check = use('resume')
                if check['held'] or check['status'] != 'MATCH':
                    self.writer = None
                    raise ValueError('Resume blocked. Review the current files.')
            self.task(key, 'Checkpoint matched. Stay within the selection.' if result['canEdit']
                      else 'Sealed task. Only verification remains.')

        if not owned:
            self.controls(('Review and claim', claim))
            return

        if mode == 'VERIFY_ONLY':
            self.message('Run your own checks before recording the outcome. No further edits.', 'alert')

            def close(outcome):
                proof = use('verify')
                if proof['status'] != 'MATCH' or proof['held']:
                    self.task(key, 'Verification blocked. Review the saved check.')
                elif self.confirm('Record your test result as ' + outcome + ' and close this task?'):
                    result = use('close', outcome)
                    self.writer = None
                    self.inbox(home, 'Closed with a hold.' if result['held'] else 'Closed · reported tests passed.')
            self.controls(*[(name, lambda value=name: close(value)) for name in ('passed', 'failed', 'untested')])
            return

        if mode == 'REVIEW_DRIFT':
            self.message('Files changed since the checkpoint. Review the full diff before saving.', 'alert')
        fields = {}
        for field, title in [('done', 'What changed?'), ('next', 'What should happen next?'), ('tests', 'What did you test?')]:
            box = QLineEdit()
            box.setPlaceholderText(title)
            box.setAccessibleName(title)
            box.setMaxLength(400)
            self.box.addWidget(box)
            fields[field] = box

        def save(op):
            if not self.confirm('I checked the latest diff and ownership. ' +
                                ('Stop writing and offer this task?' if op == 'offer' else 'Save this checkpoint?')):
                return
            invoke('progress', op, home, key, data['ticket'], self.writer,
                   memo={k: v.text() for k, v in fields.items()})
            if op == 'offer':
                self.writer = None
                self.inbox(home, 'Offered. Stop editing until the next writer takes over.')
            else:
                self.task(key, 'Checkpoint saved. Reopen this kit after a session break.')

        def seal():
            if invoke('inspect', home, key)['ticket'] != data['ticket']:
                raise ValueError('Files changed. Check again before sealing.')
            review = use('review')
            if review['held'] or review['files'] != data['files']:
                self.task(key, 'Review the changed selection.')
            elif self.confirm('I reviewed the full diff. Seal the task for testing?'):
                result = use('finish', review['receipt'])
                self.task(key, 'Check held.' if result['held'] else 'Sealed · ' + result['verdict'])

        self.controls(('Save checkpoint', lambda: save('mark')), ('Offer task', lambda: save('offer')),
                      ('Seal for testing', seal))
