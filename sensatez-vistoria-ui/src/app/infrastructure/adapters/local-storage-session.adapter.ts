import { Injectable, signal } from '@angular/core';
import { AuthenticatedUser } from '../../domain/models/auth.model';
import { SessionStoragePort } from '../../domain/ports/session-storage.port';

const AUTH_STORAGE_KEY = 'sensatez_vistoria_auth_session';

@Injectable({ providedIn: 'root' })
export class LocalStorageSessionAdapter extends SessionStoragePort {
  private readonly _session = signal<AuthenticatedUser | null>(this.readFromStorage());
  override readonly session = this._session.asReadonly();

  override saveSession(session: AuthenticatedUser): void {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
    this._session.set(session);
  }

  override getSession(): AuthenticatedUser | null {
    const current = this.readFromStorage();
    if (!current && this._session() !== null) {
      this._session.set(null);
    }
    return current;
  }

  override getToken(): string | null {
    return this.getSession()?.token ?? null;
  }

  override clear(): void {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    this._session.set(null);
  }

  private readFromStorage(): AuthenticatedUser | null {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as AuthenticatedUser;
      if (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now()) {
        localStorage.removeItem(AUTH_STORAGE_KEY);
        return null;
      }
      return parsed;
    } catch {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
  }
}
