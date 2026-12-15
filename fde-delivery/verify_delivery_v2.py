#!/usr/bin/env python3
"""Extended formal release gate for FDE SAP Discovery Intelligence 2.0 (50 checks)."""
import json, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
STATE = ROOT / 'state'

def main():
    errors = []
    try:
        req_v1 = json.loads((ROOT / 'ACCEPTANCE.json').read_text(encoding='utf-8'))['required_checks']
        req_v2 = json.loads((ROOT / 'ACCEPTANCE_V2.json').read_text(encoding='utf-8'))['v2_checks']
        all_required = req_v1 + req_v2
        result = json.loads((STATE / 'RESULTS_V2.json').read_text(encoding='utf-8'))
        rows = result['checks']
        ids = [x['id'] for x in rows]
        if len(ids) != len(set(ids)):
            errors.append('duplicate check IDs')
        by_id = {x['id']: x for x in rows}
        for item in all_required:
            if item['id'] not in by_id:
                errors.append(f"{item['id']}: missing")
        for r in rows:
            cid = r['id']
            if r.get('status') != 'PASS':
                errors.append(f'{cid}: not PASS')
            ev = r.get('evidence', [])
            if not ev:
                errors.append(f'{cid}: missing evidence')
                continue
            for name in ev:
                p = (STATE / name).resolve()
                if not p.is_relative_to((STATE / 'evidence').resolve()) or not p.is_file() or p.stat().st_size == 0:
                    errors.append(f'{cid}: invalid evidence {name}')
        for key in ('critical_open', 'high_open', 'mandatory_skipped', 'failed_tests'):
            if result.get(key) != 0:
                errors.append(f'{key}: must be 0')
        if int(result.get('passed_tests', 0)) <= 0:
            errors.append('passed_tests: must be > 0')
    except Exception as exc:
        errors.append(str(exc))

    if errors:
        print('NOT READY V2 — extended gate failed')
        for e in errors:
            print('-', e)
        return 1
    print(f'EXTENDED GATE PASS — {len(all_required)} mandatory checks (30 v1 + 20 v2) reported PASS.')
    return 0

if __name__ == '__main__':
    sys.exit(main())
