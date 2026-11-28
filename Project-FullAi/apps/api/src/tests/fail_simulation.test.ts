import { test } from 'node:test';
import assert from 'node:assert/strict';

// P11 CI red-path simulation: this test fails on purpose so the pipeline
// stops at the `test` job and `build` / `deploy-preview` never run.
// Remove this file in Wave 3 (green path).
test('P11 CI red-path simulation: deliberately failing test blocks build and deploy', () => {
  assert.equal(1 + 1, 3, 'deliberate failure for the P11 red-path simulation');
});
