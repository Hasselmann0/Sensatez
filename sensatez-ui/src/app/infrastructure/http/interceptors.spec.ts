import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationPort, SessionStoragePort } from '../../domain/ports/ports.tokens';
import { environment } from '../../../environments/environment';
import { jwtInterceptor } from './jwt.interceptor';
import { problemDetailsInterceptor } from './problem-details.interceptor';

describe('HTTP Interceptors (sensatez-ui)', () => {
  let http: HttpClient;
  let httpTesting: HttpTestingController;
  let sessionStorageMock: { getToken: ReturnType<typeof vi.fn>; clear: ReturnType<typeof vi.fn> };
  let notificationMock: {
    error: ReturnType<typeof vi.fn>;
    warning: ReturnType<typeof vi.fn>;
    success: ReturnType<typeof vi.fn>;
    info: ReturnType<typeof vi.fn>;
  };
  let routerMock: { url: string; navigate: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    sessionStorageMock = {
      getToken: vi.fn().mockReturnValue('token-abc'),
      clear: vi.fn()
    };
    notificationMock = {
      error: vi.fn(),
      warning: vi.fn(),
      success: vi.fn(),
      info: vi.fn()
    };
    routerMock = {
      url: '/dashboard',
      navigate: vi.fn()
    };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([jwtInterceptor, problemDetailsInterceptor])),
        provideHttpClientTesting(),
        { provide: SessionStoragePort, useValue: sessionStorageMock },
        { provide: NotificationPort, useValue: notificationMock },
        { provide: Router, useValue: routerMock }
      ]
    });

    http = TestBed.inject(HttpClient);
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  it('attaches Bearer token to API requests and skips /auth/login and external URLs', () => {
    http.get(`${environment.apiUrl}/owners`).subscribe();
    const apiReq = httpTesting.expectOne(`${environment.apiUrl}/owners`);
    expect(apiReq.request.headers.get('Authorization')).toBe('Bearer token-abc');
    apiReq.flush([]);

    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe();
    const loginReq = httpTesting.expectOne(`${environment.apiUrl}/auth/login`);
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({});

    http.get('https://r2.external.example/upload').subscribe();
    const extReq = httpTesting.expectOne('https://r2.external.example/upload');
    expect(extReq.request.headers.has('Authorization')).toBe(false);
    extReq.flush({});
  });

  it('clears session and redirects to /login on 401 error', () => {
    let errored = false;
    http.get(`${environment.apiUrl}/owners`).subscribe({
      error: () => {
        errored = true;
      }
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/owners`);
    req.flush({ detail: 'Sessão expirada' }, { status: 401, statusText: 'Unauthorized' });

    expect(errored).toBe(true);
    expect(sessionStorageMock.clear).toHaveBeenCalledTimes(1);
    expect(routerMock.navigate).toHaveBeenCalledWith(['/login']);
    expect(notificationMock.error).toHaveBeenCalled();
  });

  it('displays validation warnings on 400 ProblemDetails with errors array', () => {
    http.post(`${environment.apiUrl}/owners`, {}).subscribe({ error: () => undefined });

    const req = httpTesting.expectOne(`${environment.apiUrl}/owners`);
    req.flush(
      {
        title: 'Dados inválidos',
        errors: [
          { campo: 'Document', mensagem: 'CPF inválido' },
          { campo: 'FullName', mensagem: 'Nome obrigatório' }
        ]
      },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(notificationMock.warning).toHaveBeenCalledWith(
      'CPF inválido • Nome obrigatório',
      'Dados inválidos'
    );
  });
});
