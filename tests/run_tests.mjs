#!/usr/bin/env node
// tests/run_tests.mjs — 校验器负例集（零依赖）。全过才说明契约可执行。
import { mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { samplingBucket } from '../scripts/verify_receipt.mjs';

const T = resolve('tests/_tmp');
rmSync(T, { recursive: true, force: true });
mkdirSync(T, { recursive: true });
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');
const write = (p, s) => { writeFileSync(p, s); return p; };
const CANARY = 'C-test01';
const TARGET = write(join(T, 'a.mjs'), 'export const x = 1;\n');
const EXTRA = write(join(T, 'b.mjs'), 'export const y = 2;\n');

const ROSTER = write(join(T, 'roster.json'), JSON.stringify({
  clis: ['channel-a'],
  families: { famA: ['code-x', 'code-y', 'code-z'], famB: ['audit-x'], famC: ['audit-second'] },
}));
const WITNESSES = write(join(T, 'witnesses.json'), JSON.stringify({ allowFirst: ['node'] }));

let seq = 0;
function makeReceipt(over = {}, patchRaw = null) {
  const r = {
    reviewer: 'audit-x', executor: 'code-x', author: 'code-x', reviewer_kind: 'external',
    verdict: 'pass', blockers: [], scope: 'full-text', canary: CANARY,
    reviewed: { [TARGET]: sha(TARGET) },
    run: { task_id: 'T-' + (++seq), cli: 'channel-a', raw_sha256: '' },
    raw_path: join(T, 'raw.txt'),
    ...over,
  };
  const emitRaw = () => {
    const p = {};
    for (const k of Object.keys(r)) {
      if (k === 'run' || k === 'raw_path') continue;
      p[k] = r[k];
    }
    p.run = { ...r.run, raw_sha256: undefined };
    const text = JSON.stringify(patchRaw ? patchRaw(p) : p);
    write(r.raw_path, text);
    r.run.raw_sha256 = sha(r.raw_path);
    return text;
  };
  emitRaw();
  const bucket = samplingBucket([TARGET]);
  if (bucket === 0 && !r.second_reviewer) {
    r.second_reviewer = 'audit-second';
    emitRaw();
  }
  return r;
}
function runXt(receipt, { files = [TARGET], flags = [], noWitness = true, noRoster = false } = {}) {
  const rp = write(join(T, 'r.json'), JSON.stringify(receipt));
  const extra = noWitness ? [] : ['--witnesses', WITNESSES];
  const roster = noRoster ? [] : ['--roster', ROSTER];
  const res = spawnSync(process.execPath, ['scripts/verify_receipt.mjs', '--receipt', rp,
    '--files', files.join(','), '--canary', CANARY, '--ledger', join(T, 'ledger.json'),
    ...roster, ...extra, ...flags], { encoding: 'utf8' });
  return { code: res.status, out: (res.stdout || res.stderr || '').trim() };
}
const cases = [];
function chk(name, want, wantCode, fn) {
  const r = fn();
  const ok = r.code === want && (!wantCode || r.out.includes(wantCode));
  cases.push({ name, ok, code: r.code, out: r.out.split('\n')[0] });
}

chk('pass_baseline', 0, 'PASS', () => runXt(makeReceipt()));
chk('not_pass_exit4', 4, 'NO-LAUNCH', () => runXt(makeReceipt({ verdict: 'conditional', conditions: ['x'] })));
chk('conditional_no_conditions', 3, 'conditional_without_conditions', () => runXt(makeReceipt({ verdict: 'conditional' })));
chk('pass_with_blockers', 3, 'pass_with_blockers', () => runXt(makeReceipt({ blockers: ['x'] })));
chk('bad_scope', 3, 'bad_scope', () => runXt(makeReceipt({ scope: 'everything' })));
chk('sha_mismatch', 3, 'reviewed_sha_mismatch', () => {
  const tamper = write(join(T, 'c.mjs'), 'export const z = 3;\n');
  const digest = sha(tamper);
  write(tamper, 'export const z = 999;\n');   // 回执之后被改动 → 产物漂移
  return runXt(makeReceipt({ reviewed: { [tamper]: digest } }), { files: [tamper] });
});
chk('not_covered', 3, 'reviewed_not_covered', () => runXt(makeReceipt(), { files: [TARGET, EXTRA] }));
chk('sampling_dodged_extra', 3, 'sampling_dodged', () => {
  const r = makeReceipt({ reviewed: { [TARGET]: sha(TARGET), [EXTRA]: sha(EXTRA) } });
  return runXt(r, { files: [TARGET] });   // 回执多报一条，抽样的 files 基准不变
});
chk('raw_without_canary', 3, 'raw_without_canary', () => runXt(makeReceipt({}, (p) => ({ ...p, canary: 'nope' }))));
chk('raw_missing_key', 3, 'receipt_not_from_raw', () => runXt(makeReceipt({}, (p) => { delete p.reviewer_kind; return p; })));
chk('raw_changed_verdict', 3, 'receipt_not_from_raw:verdict', () => runXt(makeReceipt({}, (p) => ({ ...p, verdict: 'fail' }))));
chk('not_external', 3, 'reviewer_not_external', () => runXt(makeReceipt({ reviewer_kind: 'builtin' }), { flags: ['--require-external'] }));
chk('same_family', 3, 'reviewer_same_family', () => runXt(makeReceipt({ reviewer: 'code-y', author: 'code-z' }), { flags: ['--require-external'] }));
chk('cli_out_of_roster', 3, 'run_cli_not_in_roster', () => runXt(makeReceipt({ run: { task_id: 'T-x1', cli: 'channel-z', raw_sha256: '' } })));
chk('fail_without_next_plan', 3, 'fail_without_next_plan', () => runXt(makeReceipt({ verdict: 'fail', blockers: ['b'] }), { noWitness: false }));
chk('fail_without_witnesses', 3, 'witnesses_required', () => runXt(makeReceipt({ verdict: 'fail', blockers: ['b'], next_plan: {
  root_cause: 'x', changes: ['c'], witness_argv: ['node', 't.mjs'], regression_scope: 'y', out_of_scope: 'z' } })));
chk('witness_not_approved', 3, 'next_plan_witness_not_approved', () => runXt(makeReceipt({ verdict: 'fail', blockers: ['b'], next_plan: {
  root_cause: 'x', changes: ['c'], witness_argv: ['echo', 'hi'], regression_scope: 'y', out_of_scope: 'z' } }), { noWitness: false }));

chk('roster_required', 3, 'roster_required', () => runXt(makeReceipt(), { noRoster: true }));
chk('raw_extra_key', 3, 'receipt_not_from_raw:extra_key', () => runXt(makeReceipt({}, (p) => ({ ...p, ghost_note: 'raw 里有、回执里没有' }))));
chk('allow_extra_ok', 0, 'PASS', () => runXt(makeReceipt({ reviewed: { [TARGET]: sha(TARGET), [EXTRA]: sha(EXTRA) } }),
  { files: [TARGET], flags: ['--allow-extra', EXTRA] }));
chk('allow_extra_still_guards', 3, 'sampling_dodged', () => runXt(makeReceipt({ reviewed: { [TARGET]: sha(TARGET), [EXTRA]: sha(EXTRA) } }),
  { files: [TARGET], flags: ['--allow-extra', join(T, 'other.mjs')] }));

const replay = makeReceipt();
chk('first_use_ok', 0, 'PASS', () => runXt(replay));
chk('replay_blocked', 3, 'receipt_replayed', () => runXt(replay));
chk('ledger_corrupt', 3, 'ledger_unreadable', () => { write(join(T, 'ledger.json'), '{oops'); return runXt(makeReceipt()); });

const bad = cases.filter((c) => !c.ok);
for (const c of cases) console.log((c.ok ? 'PASS ' : 'FAIL ') + c.name.padEnd(26) + 'rc=' + c.code + '  ' + c.out);
console.log(bad.length ? 'FAILED ' + bad.length + '/' + cases.length : 'ALL PASS ' + cases.length + '/' + cases.length);
process.exit(bad.length ? 1 : 0);
