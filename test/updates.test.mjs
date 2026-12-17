import test from 'node:test';
import assert from 'node:assert/strict';
import { newerVersion, checkRelease } from '../src/updates.mjs';
import { voiceImage } from '../src/images.mjs';

test('Release versions use numerical comparison and reject prerelease/executable input', () => {
  assert.equal(newerVersion('v0.10.0', '0.9.9'), true);
  assert.equal(newerVersion('v0.1.0'), false);
  assert.equal(newerVersion('v0.0.9'), false);
  assert.equal(newerVersion('1.0.0-rc.1'), false);
  assert.equal(newerVersion('https://untrusted.invalid/run'), false);
});

test('Release check handles a new, missing, rate-limited or untrusted release', async () => {
  assert.deepEqual(await checkRelease('example/fictional-project', async () => ({ status: 404 })), { state: 'current', version: '0.3.0' });
  const result = await checkRelease('example/fictional-project', async (url, options) => {
    assert.match(url, /^https:\/\/api\.github\.com\/repos\//);
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.redirect, 'error');
    return { ok: true, json: async () => ({ tag_name: 'v0.4.0' }) };
  });
  assert.equal(result.state, 'available');
  await assert.rejects(checkRelease('example/fictional-project', async () => ({ status: 403, ok: false })));
  await assert.rejects(checkRelease('example/fictional-project', async () => ({ ok: true, json: async () => ({ draft: true, tag_name: 'v9.0.0' }) })));
});

test('Voice keys reflect observed state without displaying control labels', () => {
  assert.notEqual(voiceImage('voice', { dictation: 'idle' }), voiceImage('voice', { dictation: 'recording' }));
  assert.notEqual(voiceImage('mute', { live: true }), voiceImage('mute', { live: true, muted: true }));
  for (const kind of ['voice','live','mute','interrupt','speed','cancel-dictation','updates']) assert.doesNotMatch(voiceImage(kind, {}), /<text[ >]/);
});
