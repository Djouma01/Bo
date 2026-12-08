import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFirebaseAuthError } from './authErrors';

test('treats auth/popup-closed-by-user and auth/cancelled-popup-request as clean user cancellation', () => {
  const closed = parseFirebaseAuthError({
    code: 'auth/popup-closed-by-user',
    message: 'Firebase: Error (auth/popup-closed-by-user).',
  });
  assert.equal(closed.isCancelled, true);
  assert.equal(closed.code, 'auth/popup-closed-by-user');
  assert.match(closed.userMessage, /fermée/i);

  const cancelled = parseFirebaseAuthError(
    new Error('Firebase: Error (auth/cancelled-popup-request).')
  );
  assert.equal(cancelled.isCancelled, true);
  assert.equal(cancelled.code, 'auth/cancelled-popup-request');
});

test('formats popup-blocked, unauthorized-domain, and network errors in French', () => {
  const blocked = parseFirebaseAuthError({ code: 'auth/popup-blocked' });
  assert.equal(blocked.isCancelled, false);
  assert.match(blocked.userMessage, /bloquée/i);

  const domain = parseFirebaseAuthError({ code: 'auth/unauthorized-domain' });
  assert.equal(domain.isCancelled, false);
  assert.match(domain.userMessage, /domaine/i);

  const network = parseFirebaseAuthError({ code: 'auth/network-request-failed' });
  assert.equal(network.isCancelled, false);
  assert.match(network.userMessage, /réseau/i);
});

test('falls back safely on unknown errors', () => {
  const unknown = parseFirebaseAuthError(new Error('Unexpected failure'));
  assert.equal(unknown.isCancelled, false);
  assert.equal(unknown.code, '');
  assert.match(unknown.userMessage, /réessayer/i);
});
