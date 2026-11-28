/** Jalur production: COMPLAINT_USERS berisi kata sandi nyata; mode demo nonaktif. */
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.COMPLAINT_USERS = JSON.stringify([
  { id: 'off-1', username: 'petugas', name: 'Petugas A', role: 'officer', password: 'rahasia-panjang-uji-123' },
]);

test('dengan COMPLAINT_USERS: kata sandi diperiksa, mode demo mati', async () => {
  const { authenticate, demoAccountsEnabled } = await import('./users');
  assert.equal(demoAccountsEnabled(), false);
  assert.equal(authenticate('petugas', 'rahasia-panjang-uji-123')?.id, 'off-1');
  assert.equal(authenticate('petugas', 'apa saja'), null);
  assert.equal(authenticate('regulator', 'apa saja'), null);
});
