import io
import json
import subprocess
import tempfile
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from unittest.mock import patch
from urllib.parse import urlunsplit

import review_pr_checks as script


class ReviewPRChecksTest(unittest.TestCase):
    def test_saves_failed_check_and_log_for_requested_pr(self):
        link = urlunsplit(('https', 'github.com', f'/{script.DEFAULT_REPO}/actions/runs/123/job/456', '', ''))
        checks = [{'bucket': 'fail', 'name': 'verify', 'link': link}]
        responses = [
            subprocess.CompletedProcess([], 1, json.dumps(checks), ''),
            subprocess.CompletedProcess([], 0, 'mock failed step', ''),
        ]
        with tempfile.TemporaryDirectory() as directory:
            report = Path(directory) / 'report.txt'
            with patch.object(script.shutil, 'which', return_value='/mock/gh'), patch.object(
                script, 'gh', side_effect=responses
            ) as gh, redirect_stdout(io.StringIO()) as console:
                self.assertEqual(script.main(['--pr', '37', '--output', str(report)]), 1)
            saved = report.read_text(encoding='utf-8')
            self.assertIn('PR #37', saved)
            self.assertIn('verify', saved)
            self.assertIn(link, saved)
            self.assertIn('mock failed step', saved)
            self.assertIn('mock failed step', console.getvalue())
            self.assertEqual(gh.call_args_list[0].args[:3], ('pr', 'checks', '37'))
            self.assertEqual(gh.call_args_list[1].args[-3:], ('--job', '456', '--log-failed'))

    def test_does_not_overwrite_existing_report(self):
        with tempfile.TemporaryDirectory() as directory:
            report = Path(directory) / 'report.txt'
            report.write_text('keep this', encoding='utf-8')
            with patch.object(script, 'gh') as gh, redirect_stderr(io.StringIO()):
                self.assertEqual(script.main(['37', '-o', str(report)]), 2)
            gh.assert_not_called()
            self.assertEqual(report.read_text(encoding='utf-8'), 'keep this')


if __name__ == '__main__':
    unittest.main()
