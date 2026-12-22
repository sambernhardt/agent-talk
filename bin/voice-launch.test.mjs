import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

const run = (args, pace = 'invalid') => spawnSync(process.execPath, ['bin/agent-talk.mjs', ...args], {
  encoding: 'utf8', env: {...process.env, AGENT_TALK_VOICE_PACE: pace},
});

test('the voice CLI advertises and accepts --pace as the only public pace setting', () => {
  const help = run(['--help']).stdout;
  assert.match(help, /--pace slow\|normal\|fast/);
  assert.doesNotMatch(help, /AGENT_TALK_VOICE_PACE/);
  const result = run(['--pace','fast']);
  assert.match(result.stderr, /interactive terminal/);
  assert.doesNotMatch(result.stderr, /Unknown argument|must be slow/);
});

test('the voice CLI rejects invalid, missing, or repeated pace values before starting', () => {
  for (const args of [['--pace','1.2'], ['--pace'], ['--pace','fast','--pace','slow']]) {
    const result = run(args, 'normal');
    assert.equal(result.status,1);
    assert.match(result.stderr, /--pace/);
    assert.doesNotMatch(result.stderr, /interactive terminal/);
  }
});

test('the public CLI ignores inherited values for the internal relay setting', () => {
  assert.match(run([]).stderr, /interactive terminal/);
});
