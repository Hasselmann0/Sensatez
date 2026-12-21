import { HttpClient, HttpContext, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../../environments/environment';
import { NotificationPort, SessionStoragePort } from '../../domain/ports/ports.tokens';
import { jwtInterceptor } from './jwt.interceptor';
import {
  SKIP_ERROR_TOAST,
  extractProblemMessage,
  problemDetailsInterceptor
} from './problem-details.interceptor';

describe('HTTP Interceptors (sensatez-vistoria-ui)', () => {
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
      getToken: vi.fn().mockReturnValue('vistoria-jwt'),
      clear: vi.fn()
    };
    notificationMock = {
      error: vi.fn(),
      warning: vi.fn(),
      success: vi.fn(),
      info: vi.fn()
    };
    routerMock = {
      url: '/vistorias',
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

  it('attaches Bearer token only to API URLs and never leaks it to presigned R2 URLs or login', () => {
    http.get(`${environment.apiUrl}/inspections`).subscribe();
    const apiReq = httpTesting.expectOne(`${environment.apiUrl}/inspections`);
    expect(apiReq.request.headers.get('Authorization')).toBe('Bearer vistoria-jwt');
    apiReq.flush([]);

    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe();
    const loginReq = httpTesting.expectOne(`${environment.apiUrl}/auth/login`);
    expect(loginReq.request.headers.has('Authorization')).toBe(false);
    loginReq.flush({});

    http.put('https://bucket.r2.cloudflarestorage.com/inspections/1/photo.webp', 'bytes').subscribe();
    const r2Req = httpTesting.expectOne(
      'https://bucket.r2.cloudflarestorage.com/inspections/1/photo.webp'
    );
    expect(r2Req.request.headers.has('Authorization')).toBe(false);
    r2Req.flush({});
  });

  it('does NOT clear user session when an external R2 URL responds with 401', () => {
    http.put('https://bucket.r2.cloudflarestorage.com/expired-presigned', 'bytes').subscribe({
      error: () => undefined
    });

    const r2Req = httpTesting.expectOne(
      'https://bucket.r2.cloudflarestorage.com/expired-presigned'
    );
    r2Req.flush('Signature expired', { status: 401, statusText: 'Unauthorized' });

    expect(sessionStorageMock.clear).not.toHaveBeenCalled();
    expect(routerMock.navigate).not.toHaveBeenCalled();
  });

  it('respects SKIP_ERROR_TOAST for non-401 errors', () => {
    const context = new HttpContext().set(SKIP_ERROR_TOAST, true);
    http.get(`${environment.apiUrl}/inspections/1`, { context }).subscribe({
      error: () => undefined
    });

    const req = httpTesting.expectOne(`${environment.apiUrl}/inspections/1`);
    req.flush({ detail: 'Falha temporária' }, { status: 503, statusText: 'Service Unavailable' });

    expect(notificationMock.error).not.toHaveBeenCalled();
    expect(notificationMock.warning).not.toHaveBeenCalled();
  });

  it('extractProblemMessage prioritizes errors array, then detail, then title, then fallback', () => {
    const withErrors = new HttpErrorResponse({
      error: { errors: [{ mensagem: 'Erro A' }, { mensagem: 'Erro B' }], detail: 'Ignored' }
    });
    expect(extractProblemMessage(withErrors)).toBe('Erro A • Erro B');

    const withDetail = new HttpErrorResponse({ error: { detail: 'Detalhe', title: 'Título' } });
    expect(extractProblemMessage(withDetail)).toBe('Detalhe');

    const withEmpty = new HttpErrorResponse({ error: null });
    expect(extractProblemMessage(withEmpty, 'Fallback')).toBe('Fallback');
  });
});
