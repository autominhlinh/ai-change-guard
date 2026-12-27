"""Exercise actual desktop controls on isolated, synthetic files."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

os.environ['QT_QPA_PLATFORM'] = 'offscreen'
from PySide6.QtWidgets import (QApplication, QCheckBox, QFileDialog, QLabel,
                               QLineEdit, QMessageBox, QPushButton)
from desktop import Desktop, STYLE
from continuity import invoke

app = QApplication.instance() or QApplication([])
app.setStyleSheet(STYLE)


class Transfer(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.base = Path(folder.name).resolve()
        self.project = self.base / 'Coffee cart'
        self.project.mkdir()
        self.edit = self.project / 'button.css'
        self.watch = self.project / 'fee.mjs'
        self.edit.write_text('button{}')
        self.watch.write_text('export const fee=5')
        self.home = self.base / 'Private kit'
        self.window = Desktop(self.base / 'first')
        self.window.show()
        self.addCleanup(self.window.close)
        warn = patch.object(QMessageBox, 'warning')
        self.warning = warn.start()
        self.addCleanup(warn.stop)
        confirm = patch.object(QMessageBox, 'question', return_value=QMessageBox.Yes)
        self.confirm = confirm.start()
        self.addCleanup(confirm.stop)
        self.window.buttons[5].click()

    def widgets(self, cls):
        return self.window.scroll.widget().findChildren(cls)

    def click(self, title):
        buttons = [b for b in self.widgets(QPushButton) if b.text().endswith(title)]
        self.assertEqual(len(buttons), 1, title)
        buttons[0].click()
        app.processEvents()
        self.warning.assert_not_called()

    def visible(self, value):
        return any(value in field.text() for field in self.widgets(QLabel))

    def start(self):
        with patch.object(QFileDialog, 'getExistingDirectory', return_value=str(self.project)), \
             patch.object(QFileDialog, 'getSaveFileName', return_value=(str(self.home), '')):
            self.click('Set up a kit')
        self.widgets(QCheckBox)[0].click()
        self.click('Preview changes')
        self.assertTrue(self.visible('AGENTS.md'))
        self.assertFalse(self.home.exists())
        self.click('Create kit')
        with patch.object(QFileDialog, 'getOpenFileNames',
                          side_effect=[([str(self.edit)], ''), ([str(self.watch)], '')]):
            self.click('Start a task')
        self.click('Save selection')
        self.confirm.return_value = QMessageBox.No
        self.click('Review and claim')
        self.assertIsNone(self.window.writer)
        self.confirm.return_value = QMessageBox.Yes
        self.click('Review and claim')
        self.assertTrue(self.visible('Checkpoint matched'))

    def note(self):
        fields = self.widgets(QLineEdit)
        self.assertEqual(len(fields), 3)
        for field, text in zip(fields, ['Wider button', 'Review narrow screens', 'Total checked']):
            field.setText(text)

    def test_transfer(self):
        self.start()
        key, writer = self.window.active_key[1], self.window.writer
        self.edit.write_text('button{width:12rem}')
        self.click('Check again')
        self.note()
        self.click('Save checkpoint')
        self.note()
        self.click('Offer task')
        self.assertIsNone(self.window.writer)
        self.window = Desktop(self.base / 'second')
        self.window.show()
        self.addCleanup(self.window.close)
        self.window.buttons[5].click()
        with patch.object(QFileDialog, 'getExistingDirectory', return_value=str(self.home)):
            self.click('Open private kit')
        self.click('offered')
        self.assertTrue(self.visible('Review narrow screens'))
        self.click('Review and claim')
        with self.assertRaises(ValueError):
            invoke('resume', self.home, key, '--writer', writer)
        self.click('Seal for testing')
        self.assertTrue(self.visible('VERIFY_ONLY'))
        self.click('passed')
        self.assertTrue(self.visible('Closed'))
        self.click('Retire kit')
        self.assertTrue((self.home / 'records').is_dir())
        self.assertFalse((self.project / 'AGENTS.md').exists())
        self.assertEqual(self.edit.read_text(), 'button{width:12rem}')

    def test_watch_stops_transfer(self):
        self.start()
        self.watch.write_text('export const fee=50')
        self.click('Check again')
        self.assertTrue(self.visible('Edits blocked'))
        self.assertFalse(self.widgets(QLineEdit))
        self.assertEqual(self.watch.read_text(), 'export const fee=50')


if __name__ == '__main__':
    unittest.main(verbosity=2)
