#!/usr/bin/env python3
"""Formal release gate. Does not independently execute or attest software tests."""
import json, sys
from pathlib import Path
ROOT = Path(__file__).resolve().parent
STATE = ROOT / 'state'

def main():
    errors = []
    try:
        required = json.loads((ROOT / 'ACCEPTANCE.json').read_text(encoding='utf-8'))['required_checks']
        result = json.loads((STATE / 'RESULTS.json').read_text(encoding='utf-8'))
        rows = result['checks']
        if not isinstance(rows, list) or not all(isinstance(x, dict) for x in rows):
            raise ValueError('checks must be an array of objects')
        ids = [x['id'] for x in rows]
        if not all(isinstance(x, str) and x for x in ids):
            raise ValueError('invalid check ID')
        if len(ids) != len(set(ids)):
            errors.append('duplicate check IDs')
        by_id = {x['id']: x for x in rows}
        for item in required:
            if item['id'] not in by_id:
                errors.append(f"{item['id']}: missing")
        for r in rows:
            cid = r['id']
            if r.get('status') != 'PASS':
                errors.append(f'{cid}: not PASS')
            if not isinstance(r.get('command'), str) or not r['command'].strip():
                errors.append(f'{cid}: missing command or reproducible procedure')
            ev = r.get('evidence')
            if not isinstance(ev, list) or not ev:
                errors.append(f'{cid}: missing evidence'); continue
            for name in ev:
                if not isinstance(name, str) or not name.strip():
                    errors.append(f'{cid}: invalid evidence path'); continue
                path = (STATE / name).resolve()
                if not path.is_relative_to((STATE / 'evidence').resolve()) or not path.is_file() or path.stat().st_size == 0:
                    errors.append(f'{cid}: missing/empty/outside evidence: {name}')
        for key in ('critical_open','high_open','mandatory_skipped','failed_tests'):
            if type(result.get(key)) is not int or result[key] != 0:
                errors.append(f'{key}: must equal integer 0')
        if type(result.get('passed_tests')) is not int or result['passed_tests'] <= 0:
            errors.append('passed_tests: positive integer required')
        for key in ('version','tested_revision','local_start_command','verified_local_url'):
            if not isinstance(result.get(key), str) or not result[key].strip():
                errors.append(f'{key}: required')
        if not str(result.get('verified_local_url','')).startswith(('http://localhost:', 'http://127.0.0.1:', 'http://[::1]:')):
            errors.append('verified_local_url: expected local HTTP URL')
    except (OSError, ValueError, KeyError, TypeError) as exc:
        errors.append(str(exc))
    if errors:
        print('NOT READY — formal gate failed')
        for e in errors: print('-', e)
        return 1
    print(f'FORMAL GATE PASS — {len(required)} mandatory checks present; {len(rows)} total checks reported PASS.')
    print('Evidence files exist. Actual execution, quality and authenticity require independent review.')
    return 0

if __name__ == '__main__':
    sys.exit(main())
