import { Signal } from '@angular/core';
import { AuthenticatedUser } from '../models/auth.model';

export abstract class SessionStoragePort {
  abstract readonly session: Signal<AuthenticatedUser | null>;
  abstract saveSession(session: AuthenticatedUser): void;
  abstract getSession(): AuthenticatedUser | null;
  abstract getToken(): string | null;
  abstract clear(): void;
}
