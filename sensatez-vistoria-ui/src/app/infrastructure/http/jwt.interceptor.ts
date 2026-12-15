import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { SessionStoragePort } from '../../domain/ports/session-storage.port';

function matchApiRequest(url: string): { isApiUrl: boolean; isLoginUrl: boolean } {
  try {
    const requestUrl = new URL(url, window.location.origin);
    const apiUrl = new URL(environment.apiUrl, window.location.origin);
    const apiBasePath = apiUrl.pathname.replace(/\/+$/, '');
    const reqPath = requestUrl.pathname.replace(/\/+$/, '');

    const isApiUrl =
      requestUrl.origin === apiUrl.origin &&
      (reqPath === apiBasePath || requestUrl.pathname.startsWith(`${apiBasePath}/`));

    const isLoginUrl = isApiUrl && reqPath === `${apiBasePath}/auth/login`;
    return { isApiUrl, isLoginUrl };
  } catch {
    return { isApiUrl: false, isLoginUrl: false };
  }
}

export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const sessionStorage = inject(SessionStoragePort);
  const token = sessionStorage.getToken();

  const { isApiUrl, isLoginUrl } = matchApiRequest(req.url);

  // Nunca anexar Authorization: Bearer em URLs externas (ex.: Presigned URLs do Cloudflare R2)
  if (token && isApiUrl && !isLoginUrl) {
    const authReq = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(authReq);
  }

  return next(req);
};
