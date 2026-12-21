import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageSessionAdapter } from './local-storage-session.adapter';

describe('LocalStorageSessionAdapter', () => {
  let adapter: LocalStorageSessionAdapter;

  beforeEach(() => {
    localStorage.clear();
    adapter = new LocalStorageSessionAdapter();
  });

  it('saves and retrieves a valid session', () => {
    const session = {
      token: 'jwt-123',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      fullName: 'Admin',
      email: 'admin@sensatez.com.br'
    };

    adapter.saveSession(session);

    expect(adapter.getSession()).toEqual(session);
    expect(adapter.getToken()).toBe('jwt-123');
  });

  it('clears and returns null when session is expired', () => {
    adapter.saveSession({
      token: 'expired-jwt',
      expiresAt: new Date(Date.now() - 10_000).toISOString(),
      fullName: 'Admin',
      email: 'admin@sensatez.com.br'
    });

    expect(adapter.getSession()).toBeNull();
    expect(adapter.getToken()).toBeNull();
    expect(localStorage.getItem('sensatez_auth_session')).toBeNull();
  });

  it('clears storage gracefully when JSON is corrupted', () => {
    localStorage.setItem('sensatez_auth_session', '{invalid-json');

    expect(adapter.getSession()).toBeNull();
    expect(localStorage.getItem('sensatez_auth_session')).toBeNull();
  });
});
