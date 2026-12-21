import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPort, NotificationPort, SessionStoragePort } from '../../../domain/ports/ports.tokens';
import { AuthStore } from './auth.store';

describe('AuthStore (sensatez-ui)', () => {
  const authPortMock = { login: vi.fn() };
  const sessionStorageMock = {
    getSession: vi.fn().mockReturnValue(null),
    saveSession: vi.fn(),
    getToken: vi.fn(),
    clear: vi.fn()
  };
  const notificationMock = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorageMock.getSession.mockReturnValue(null);
    TestBed.configureTestingModule({
      providers: [
        AuthStore,
        { provide: AuthPort, useValue: authPortMock },
        { provide: SessionStoragePort, useValue: sessionStorageMock },
        { provide: NotificationPort, useValue: notificationMock }
      ]
    });
  });

  it('persists session and updates authentication signal on login', () => {
    const response = {
      token: 'jwt-valid',
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
      fullName: 'Admin Sensatez',
      email: 'admin@sensatez.com.br'
    };
    authPortMock.login.mockReturnValue(of(response));

    const store = TestBed.inject(AuthStore);
    const onSuccess = vi.fn();

    expect(store.isAuthenticated()).toBe(false);
    store.login({ email: response.email, password: 'secret' }, onSuccess);

    expect(store.isAuthenticated()).toBe(true);
    expect(store.user()).toEqual(response);
    expect(sessionStorageMock.saveSession).toHaveBeenCalledWith(response);
    expect(onSuccess).toHaveBeenCalledWith(response);

    store.logout();
    expect(store.isAuthenticated()).toBe(false);
    expect(sessionStorageMock.clear).toHaveBeenCalledTimes(1);
  });
});
