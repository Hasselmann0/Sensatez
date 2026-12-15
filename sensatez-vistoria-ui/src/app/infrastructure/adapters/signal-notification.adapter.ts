import { Injectable, inject } from '@angular/core';
import { NotificationStore } from '../../application/stores/notification.store';
import { NotificationPort } from '../../domain/ports/notification.port';

@Injectable({ providedIn: 'root' })
export class SignalNotificationAdapter extends NotificationPort {
  private readonly notificationStore = inject(NotificationStore);

  override success(message: string, title?: string): void {
    this.notificationStore.success(message, title);
  }

  override error(message: string, title?: string): void {
    this.notificationStore.error(message, title);
  }

  override warning(message: string, title?: string): void {
    this.notificationStore.warning(message, title);
  }

  override info(message: string, title?: string): void {
    this.notificationStore.info(message, title);
  }
}
