#!/usr/bin/env python3
"""Read-only GitHub pull request check report. Requires GitHub CLI (gh)."""
import argparse
from contextlib import redirect_stderr, redirect_stdout
from datetime import datetime, timezone
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import shutil
import subprocess
import sys
from collections import Counter
from urllib.parse import urlsplit

DEFAULT_REPO = 'asom12048-debug/jit-fmcg-palestine'
LABELS = {'pass': 'ناجح', 'fail': 'فاشل', 'pending': 'قيد الانتظار',
          'skipping': 'تم تخطيه', 'cancel': 'ملغى', 'unknown': 'غير معروف'}


def gh(*args):
    return subprocess.run(['gh', *args], capture_output=True, text=True,
                          encoding='utf-8', errors='replace', timeout=60,
                          env={**os.environ, 'GH_PROMPT_DISABLED': '1', 'GH_PAGER': 'cat'})


def job_id(link, repo):
    url = urlsplit(link)
    if url.scheme != 'https' or url.netloc.lower() != 'github.com':
        return None
    match = re.fullmatch(r'/' + re.escape(repo) + r'/actions/runs/\d+/job/(\d+)/?',
                         url.path, re.IGNORECASE)
    return match.group(1) if match else None


def failed_log(job, repo):
    try:
        result = gh('run', 'view', '--repo', repo, '--job', job, '--log-failed')
    except subprocess.TimeoutExpired:
        return 'انتهت مهلة جلب السجل. افتح رابط الفحص.'
    if result.returncode or not result.stdout.strip():
        error = result.stderr.strip()
        return 'سجل الخطوات الفاشلة غير متاح. افتح رابط الفحص.' + ('\n' + error if error else '')
    lines = result.stdout.splitlines()
    prefix = f'[آخر 60 سطرًا من {len(lines)}]\n' if len(lines) > 60 else ''
    return prefix + '\n'.join(lines[-60:])


class Tee:
    def __init__(self, console, report):
        self.console, self.report = console, report

    def write(self, text):
        self.report.write(text)
        return self.console.write(text)

    def flush(self):
        self.report.flush()
        self.console.flush()


def main(argv=None):
    parser = argparse.ArgumentParser(description='عرض كل فحوصات PR وسجلات الخطوات الفاشلة، للقراءة فقط.')
    parser.add_argument('pr', nargs='?', type=int, help='رقم PR (الافتراضي: 24)')
    parser.add_argument('--pr', dest='pr_option', type=int, help='رقم PR بدل الوسيط المباشر')
    parser.add_argument('--repo', default=DEFAULT_REPO, help='OWNER/REPO على github.com')
    parser.add_argument('--no-logs', action='store_true', help='عرض الحالات فقط')
    parser.add_argument("-o", "--output", type=Path, help="مسار التقرير النصي؛ لا يستبدل ملفًا موجودًا")
    args = parser.parse_args(argv)
    if args.pr is not None and args.pr_option is not None:
        parser.error('حدّد رقم PR مرة واحدة فقط.')
    pr = args.pr_option if args.pr_option is not None else (24 if args.pr is None else args.pr)
    if pr < 1 or not re.fullmatch(r'[A-Za-z0-9-]+/[A-Za-z0-9_.-]+', args.repo):
        parser.error('أدخل رقم PR موجبًا ومستودعًا بصيغة OWNER/REPO.')
    stamp = datetime.now(timezone.utc).strftime('%Y%m%d-%H%M%S-%fZ')
    path = args.output if args.output is not None else Path(f'pr-{pr}-checks-{stamp}.txt')
    try:
        with path.open('x', encoding='utf-8') as report:
            with redirect_stdout(Tee(sys.stdout, report)), redirect_stderr(Tee(sys.stderr, report)):
                code = run_report(args, pr)
    except FileExistsError:
        print(f'الملف موجود بالفعل: {path}. اختر اسمًا آخر.', file=sys.stderr)
        return 2
    except OSError as exc:
        print(f'تعذّر حفظ التقرير في {path}: {exc}', file=sys.stderr)
        return 2
    print(f'تم حفظ التقرير: {path.resolve()}')
    return code


def run_report(args, pr):
    if not shutil.which('gh'):
        print('ثبّت GitHub CLI وسجّل الدخول عبر gh auth login.', file=sys.stderr)
        return 2
    try:
        result = gh('pr', 'checks', str(pr), '--repo', args.repo,
                    '--json', 'bucket,state,name,workflow,event,link')
        checks = json.loads(result.stdout)
        if result.returncode not in (0, 1, 8) or not isinstance(checks, list) or not all(isinstance(c, dict) for c in checks):
            raise ValueError('Unexpected check response')
    except subprocess.TimeoutExpired:
        print('انتهت مهلة جلب الفحوصات.', file=sys.stderr)
        return 2
    except (ValueError, OSError):
        print('تعذّر جلب الفحوصات. تأكّد من تسجيل الدخول وصلاحية قراءة المستودع.', file=sys.stderr)
        if 'result' in locals() and result.stderr.strip():
            print(result.stderr.strip(), file=sys.stderr)
        return 2
    if not checks:
        print('لا توجد فحوصات ظاهرة لهذا الـPR الآن.')
        return 8
    print(f'{args.repo} | PR #{pr} | {len(checks)} فحصًا')
    counts = Counter()
    failures = []
    for c in checks:
        bucket = c.get('bucket')
        bucket = bucket if bucket in LABELS else 'unknown'
        counts[bucket] += 1
        link = c.get('link') or ''
        title = ' / '.join(filter(None, (c.get('workflow'), c.get('name')))) or 'فحص بلا اسم'
        event = f" [{c['event']}]" if c.get('event') else ''
        print(f"[{LABELS[bucket]}] {title}{event} ({c.get('state') or '?'})")
        if link:
            print(f'  {link}')
        if bucket == 'fail':
            failures.append((title, link, job_id(link, args.repo)))
    print('\nالملخص: ' + ' | '.join(f'{label}: {counts[key]}' for key, label in LABELS.items()))
    if failures and not args.no_logs:
        print('\nسجلات الخطوات الفاشلة:', flush=True)
        jobs = list(dict.fromkeys(job for _, _, job in failures if job))
        with ThreadPoolExecutor(max_workers=4) as pool:
            logs = dict(zip(jobs, pool.map(lambda job: failed_log(job, args.repo), jobs)))
        shown = set()
        for title, link, job in failures:
            if job and job in shown:
                continue
            if job:
                shown.add(job)
            print(f'\n{title}\n{link}')
            print(logs[job] if job else 'لا يوجد رابط مهمة GitHub Actions لهذا الفحص؛ افتح رابط الفحص إن توفر.')
    if counts['fail'] or counts['cancel']:
        return 1
    if counts['unknown']:
        return 2
    return 8 if counts['pending'] else 0


if __name__ == '__main__':
    sys.exit(main())
