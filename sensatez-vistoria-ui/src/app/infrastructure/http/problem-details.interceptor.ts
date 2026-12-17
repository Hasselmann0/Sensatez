import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ProblemDetails } from '../../domain/models/problem-details.model';
import { NotificationPort, SessionStoragePort } from '../../domain/ports/ports.tokens';

export const SKIP_ERROR_TOAST = new HttpContextToken<boolean>(() => false);

export function extractProblemMessage(
  err: HttpErrorResponse,
  fallback = 'Ocorreu um erro inesperado ao processar a solicitação.'
): string {
  const problem = err.error as ProblemDetails | string | undefined;

  if (typeof problem === 'string' && problem.trim().length > 0) {
    return problem;
  }

  if (problem && typeof problem === 'object') {
    if (problem.errors?.length) {
      return problem.errors.map(item => item.mensagem).join(' • ');
    }
    if (problem.detail) {
      return problem.detail;
    }
    if (problem.title) {
      return problem.title;
    }
  }

  return fallback;
}

function isTrustedApiRequest(url: string): boolean {
  try {
    const requestUrl = new URL(url, window.location.origin);
    const apiUrl = new URL(environment.apiUrl, window.location.origin);
    const apiBasePath = apiUrl.pathname.replace(/\/+$/, '');
    const reqPath = requestUrl.pathname.replace(/\/+$/, '');

    return (
      requestUrl.origin === apiUrl.origin &&
      (reqPath === apiBasePath || requestUrl.pathname.startsWith(`${apiBasePath}/`))
    );
  } catch {
    return false;
  }
}

export const problemDetailsInterceptor: HttpInterceptorFn = (req, next) => {
  const notification = inject(NotificationPort);
  const router = inject(Router);
  const sessionStorage = inject(SessionStoragePort);

  const isApiUrl = isTrustedApiRequest(req.url);
  const skipErrorToast = req.context.get(SKIP_ERROR_TOAST);

  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      const problem =
        err.error && typeof err.error === 'object' ? (err.error as ProblemDetails) : undefined;

      if (err.status === 401 && isApiUrl) {
        sessionStorage.clear();
        notification.error(
          extractProblemMessage(err, 'E-mail ou senha inválidos, ou sessão expirada.'),
          'Não autorizado'
        );
        if (!router.url.startsWith('/login')) {
          router.navigate(['/login']);
        }
      } else if (skipErrorToast) {
        return throwError(() => err);
      } else if (err.status === 400) {
        notification.warning(
          extractProblemMessage(err, 'Verifique os dados informados.'),
          problem?.title || 'Dados inválidos'
        );
      } else if (err.status === 404 || err.status === 409 || err.status === 422) {
        notification.error(
          extractProblemMessage(err, 'Violação de regra de negócio ou recurso não encontrado.'),
          problem?.title || 'Operação bloqueada'
        );
      } else if (err.status === 429) {
        notification.warning(
          extractProblemMessage(err, 'Muitas requisições em sequência. Aguarde alguns instantes.'),
          'Limite atingido'
        );
      } else if (err.status === 0) {
        notification.error(
          'Não foi possível conectar ao servidor. Verifique sua conexão e tente novamente.',
          'Sem conexão'
        );
      } else {
        notification.error(extractProblemMessage(err), problem?.title || 'Erro na operação');
      }

      return throwError(() => err);
    })
  );
};
