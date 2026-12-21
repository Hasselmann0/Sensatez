import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthPort, NotificationPort, SessionStoragePort } from '../../domain/ports/ports.tokens';
import { AuthStore } from './auth.store';
import { InspectionStore } from './inspection.store';

describe('AuthStore (sensatez-vistoria-ui)', () => {
  const sessionSignal = signal<{ token: string; expiresAt: string; fullName: string; email: string } | null>(
    {
      token: 'tok-1',
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      fullName: 'Vistoriador',
      email: 'v@sensatez.com.br'
    }
  );
  const sessionStorageMock = {
    session: sessionSignal.asReadonly(),
    saveSession: vi.fn(),
    getSession: vi.fn(),
    getToken: vi.fn(),
    clear: vi.fn(() => sessionSignal.set(null))
  };
  const inspectionStoreMock = {
    clearAllPendingUploads: vi.fn(),
    clearSelectedInspection: vi.fn()
  };
  const notificationMock = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        AuthStore,
        { provide: AuthPort, useValue: { login: vi.fn() } },
        { provide: SessionStoragePort, useValue: sessionStorageMock },
        { provide: NotificationPort, useValue: notificationMock },
        { provide: InspectionStore, useValue: inspectionStoreMock }
      ]
    });
  });

  it('clears pending uploads and selected inspection on logout', () => {
    const store = TestBed.inject(AuthStore);
    const onSuccess = vi.fn();

    expect(store.isAuthenticated()).toBe(true);
    store.logout(onSuccess);

    expect(inspectionStoreMock.clearAllPendingUploads).toHaveBeenCalledTimes(1);
    expect(inspectionStoreMock.clearSelectedInspection).toHaveBeenCalledTimes(1);
    expect(sessionStorageMock.clear).toHaveBeenCalledTimes(1);
    expect(store.isAuthenticated()).toBe(false);
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });
});
