import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import {
  NotificationMessage,
  NotificationStore
} from '../../../application/stores/notification.store';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (notificationStore.messages().length > 0) {
      <aside
        aria-live="polite"
        aria-label="Notificações"
        class="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md flex flex-col gap-2 pointer-events-none"
      >
        @for (toast of notificationStore.messages(); track toast.id) {
          <div
            role="status"
            class="pointer-events-auto flex items-start gap-3 pl-3.5 pr-1.5 py-2.5 rounded-[14px] bg-[var(--dark-elevated)]/95 backdrop-blur-md border shadow-xl shadow-black/40"
            [class]="containerBorderClass(toast.type)"
          >
            <span
              class="mt-1.5 size-2.5 rounded-full shrink-0"
              [class]="dotClass(toast.type)"
            ></span>

            <div class="flex-1 min-w-0 py-0.5">
              @if (toast.title) {
                <p class="font-display text-[12px] font-bold tracking-[0.02em] leading-4" [class]="titleClass(toast.type)">
                  {{ toast.title }}
                </p>
              }
              <p class="font-body text-[13px] leading-4.5 text-[var(--dark-text)] break-words">
                {{ toast.message }}
              </p>
            </div>

            <button
              type="button"
              (click)="notificationStore.dismiss(toast.id)"
              aria-label="Fechar notificação"
              class="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[var(--dark-muted)] hover:text-[var(--dark-text)] hover:bg-[var(--dark-card)] active:scale-95 transition shrink-0"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        }
      </aside>
    }
  `
})
export class ToastContainerComponent {
  readonly notificationStore = inject(NotificationStore);

  containerBorderClass(type: NotificationMessage['type']): string {
    switch (type) {
      case 'success':
        return 'border-[#10B981]/40';
      case 'error':
        return 'border-[#EF4444]/45';
      case 'warning':
        return 'border-[#F59E0B]/45';
      case 'info':
      default:
        return 'border-[#D4A872]/40';
    }
  }

  dotClass(type: NotificationMessage['type']): string {
    switch (type) {
      case 'success':
        return 'bg-[var(--status-bom)]';
      case 'error':
        return 'bg-[var(--status-ruim)]';
      case 'warning':
        return 'bg-[var(--status-regular)]';
      case 'info':
      default:
        return 'bg-[var(--brand-gold)]';
    }
  }

  titleClass(type: NotificationMessage['type']): string {
    switch (type) {
      case 'success':
        return 'text-[var(--status-bom)]';
      case 'error':
        return 'text-[var(--status-ruim)]';
      case 'warning':
        return 'text-[var(--status-regular)]';
      case 'info':
      default:
        return 'text-[var(--brand-gold)]';
    }
  }
}
