import { Injectable, signal } from '@angular/core';

export interface NotificationMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationStore {
  private readonly _messages = signal<NotificationMessage[]>([]);
  readonly messages = this._messages.asReadonly();

  success(message: string, title = 'Sucesso'): void {
    this.push({ type: 'success', title, message });
  }

  error(message: string, title = 'Atenção'): void {
    this.push({ type: 'error', title, message });
  }

  warning(message: string, title = 'Validação'): void {
    this.push({ type: 'warning', title, message });
  }

  info(message: string, title = 'Informação'): void {
    this.push({ type: 'info', title, message });
  }

  dismiss(id: string): void {
    this._messages.update(list => list.filter(item => item.id !== id));
  }

  private push(item: Omit<NotificationMessage, 'id'>): void {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this._messages.update(list => [...list, { ...item, id }]);
    setTimeout(() => this.dismiss(id), 5500);
  }
}
