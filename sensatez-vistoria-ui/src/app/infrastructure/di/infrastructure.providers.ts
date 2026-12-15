import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  AuthPort,
  InspectionPort,
  NotificationPort,
  SessionStoragePort
} from '../../domain/ports/ports.tokens';
import { HttpAuthAdapter } from '../adapters/http-auth.adapter';
import { HttpInspectionAdapter } from '../adapters/http-inspection.adapter';
import { LocalStorageSessionAdapter } from '../adapters/local-storage-session.adapter';
import { SignalNotificationAdapter } from '../adapters/signal-notification.adapter';

export function provideInfrastructureAdapters(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: AuthPort, useExisting: HttpAuthAdapter },
    { provide: InspectionPort, useExisting: HttpInspectionAdapter },
    { provide: SessionStoragePort, useExisting: LocalStorageSessionAdapter },
    { provide: NotificationPort, useExisting: SignalNotificationAdapter }
  ]);
}
