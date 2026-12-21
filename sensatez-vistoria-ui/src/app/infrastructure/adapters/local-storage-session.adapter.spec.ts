import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageSessionAdapter } from './local-storage-session.adapter';

describe('LocalStorageSessionAdapter (sensatez-vistoria-ui)', () => {
  let adapter: LocalStorageSessionAdapter;

  beforeEach(() => {
    localStorage.clear();
    adapter = new LocalStorageSessionAdapter();
  });

  it('updates reactive session signal on save, expiry, and clear', () => {
    const valid = {
      token: 'tok-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      fullName: 'Vistoriador',
      email: 'v@sensatez.com.br'
    };

    adapter.saveSession(valid);
    expect(adapter.session()).toEqual(valid);
    expect(adapter.getToken()).toBe('tok-1');

    adapter.clear();
    expect(adapter.session()).toBeNull();
    expect(adapter.getToken()).toBeNull();
  });

  it('invalidates expired session and clears signal on getSession', () => {
    adapter.saveSession({
      token: 'old',
      expiresAt: new Date(Date.now() - 5_000).toISOString(),
      fullName: 'Vistoriador',
      email: 'v@sensatez.com.br'
    });

    expect(adapter.getSession()).toBeNull();
    expect(adapter.session()).toBeNull();
  });
});
