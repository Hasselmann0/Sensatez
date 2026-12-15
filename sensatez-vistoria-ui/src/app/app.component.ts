import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastContainerComponent } from './presentation/components/toast-container/toast-container.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastContainerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh w-full max-w-md mx-auto bg-[var(--dark-bg)] text-[var(--dark-text)] flex flex-col relative">
      <app-toast-container />
      <router-outlet />
    </div>
  `
})
export class AppComponent {}
