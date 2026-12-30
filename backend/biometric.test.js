import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOMETRIC_TOKEN_TTL_DAYS,
  biometricTokenExpiry,
  generateBiometricToken,
  hashBiometricToken,
} from './utils/biometric.js';

test('el token biométrico es opaco, único y de 32 bytes', () => {
  const first = generateBiometricToken();
  const second = generateBiometricToken();

  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
});

test('solo se guarda el hash: es estable y no contiene el token', () => {
  const token = generateBiometricToken();
  const hash = hashBiometricToken(token);

  assert.match(hash, /^[a-f0-9]{64}$/);
  assert.equal(hash, hashBiometricToken(token));
  assert.notEqual(hash, token);
  assert.notEqual(hash, hashBiometricToken(generateBiometricToken()));
});

test('la caducidad de la credencial usa el TTL configurado', () => {
  const before = Date.now();
  const expiresAt = biometricTokenExpiry().getTime();
  const expected = before + BIOMETRIC_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000;

  assert.ok(expiresAt >= expected);
  assert.ok(expiresAt <= Date.now() + BIOMETRIC_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
});
