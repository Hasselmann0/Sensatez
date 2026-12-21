import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { signal } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../application/use-cases/auth/auth.store';
import { authGuard } from './auth.guard';

describe('authGuard (sensatez-ui)', () => {
  it('allows navigation when user is authenticated', () => {
    const authStoreMock = { isAuthenticated: signal(true) };
    const routerMock = { createUrlTree: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: authStoreMock },
        { provide: Router, useValue: routerMock }
      ]
    });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(result).toBe(true);
    expect(routerMock.createUrlTree).not.toHaveBeenCalled();
  });

  it('redirects to /login when user is not authenticated', () => {
    const fakeTree = { toString: () => '/login' } as UrlTree;
    const authStoreMock = { isAuthenticated: signal(false) };
    const routerMock = { createUrlTree: vi.fn().mockReturnValue(fakeTree) };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: authStoreMock },
        { provide: Router, useValue: routerMock }
      ]
    });

    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    expect(result).toBe(fakeTree);
    expect(routerMock.createUrlTree).toHaveBeenCalledWith(['/login']);
  });
});
