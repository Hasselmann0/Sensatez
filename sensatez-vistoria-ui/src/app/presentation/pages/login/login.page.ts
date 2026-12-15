import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthStore } from '../../../application/stores/auth.store';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-dvh flex flex-col justify-between px-5 py-8 bg-[var(--dark-bg)]">
      <div class="flex-1 flex flex-col justify-center max-w-sm w-full mx-auto gap-7">
        <!-- Brand Header -->
        <header class="flex flex-col items-center text-center gap-3.5">
          <div
            class="size-14 rounded-[16px] bg-[var(--dark-elevated)] border border-[var(--brand-gold)] flex items-center justify-center shadow-lg shadow-black/40"
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path
                d="M3 10L12 3L21 10V20A1 1 0 0 1 20 21H4A1 1 0 0 1 3 20V10Z"
                stroke="#D4A872"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="M9 21V13H15V21"
                stroke="#D4A872"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </div>

          <div class="flex flex-col gap-1">
            <h1 class="font-display text-[15px] font-bold tracking-[0.16em] text-[var(--brand-gold)]">
              SENSATEZ IMÓVEIS
            </h1>
            <p class="font-body text-[12px] font-semibold tracking-[0.12em] text-[var(--dark-muted)]">
              VISTORIAS MOBILE
            </p>
          </div>
        </header>

        <!-- Login Card -->
        <section class="p-5 rounded-[20px] bg-[var(--dark-card)] border border-[var(--dark-border)] shadow-2xl shadow-black/40">
          <div class="mb-5">
            <h2 class="font-display text-[20px] font-bold tracking-[-0.01em] text-[var(--dark-text)]">
              Entrar no App
            </h2>
            <p class="font-body text-[13px] text-[var(--dark-muted)] mt-1">
              Acesse com sua conta de vistoriador para gerenciar laudos em campo.
            </p>
          </div>

          <form [formGroup]="form" (ngSubmit)="submit()" novalidate class="flex flex-col gap-4">
            <div class="flex flex-col gap-1.5">
              <label for="login-email" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                E-mail
              </label>
              <input
                id="login-email"
                type="email"
                formControlName="email"
                autocomplete="email"
                inputmode="email"
                placeholder="nome@sensatezimoveis.com.br"
                class="min-h-[48px] w-full px-3.5 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
              />
              @if (showError('email')) {
                <p class="text-[12px] text-[var(--status-ruim)]">
                  Informe um e-mail válido.
                </p>
              }
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="login-password" class="font-body text-[12px] font-semibold text-[var(--dark-muted)]">
                Senha
              </label>
              <div class="relative flex items-center">
                <input
                  id="login-password"
                  [type]="showPassword() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  class="min-h-[48px] w-full pl-3.5 pr-12 rounded-[12px] bg-[var(--dark-elevated)] border border-[var(--dark-border)] text-[14px] text-[var(--dark-text)] placeholder:text-[var(--dark-muted)]/60 focus:outline-none focus:border-[var(--brand-gold)] transition"
                />
                <button
                  type="button"
                  (click)="togglePasswordVisibility()"
                  [attr.aria-label]="showPassword() ? 'Ocultar senha' : 'Mostrar senha'"
                  class="absolute right-0.5 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-[10px] text-[var(--dark-muted)] hover:text-[var(--dark-text)] transition"
                >
                  @if (showPassword()) {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  } @else {
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  }
                </button>
              </div>
              @if (showError('password')) {
                <p class="text-[12px] text-[var(--status-ruim)]">
                  Informe sua senha.
                </p>
              }
            </div>

            <button
              type="submit"
              [disabled]="authStore.loading()"
              class="mt-2 min-h-[48px] w-full px-4 rounded-[12px] bg-[var(--brand-gold)] hover:bg-[var(--brand-gold-dark)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--dark-bg)] font-display text-[15px] font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              @if (authStore.loading()) {
                <svg class="animate-spin size-5 text-[var(--dark-bg)]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="3" />
                  <path class="opacity-85" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
                </svg>
                <span>Entrando...</span>
              } @else {
                <span>Entrar</span>
              }
            </button>
          </form>
        </section>
      </div>

      <footer class="text-center pt-6">
        <p class="font-body text-[11px] text-[var(--dark-muted)]">
          Sensatez Imóveis • Laudo Técnico de Vistoria
        </p>
      </footer>
    </div>
  `
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly authStore = inject(AuthStore);

  readonly showPassword = signal(false);
  readonly submitted = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]]
  });

  togglePasswordVisibility(): void {
    this.showPassword.update(value => !value);
  }

  showError(controlName: 'email' | 'password'): boolean {
    const control = this.form.controls[controlName];
    return control.invalid && (control.touched || this.submitted());
  }

  submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password } = this.form.getRawValue();
    this.authStore.login({ email: email.trim(), password }, () => {
      void this.router.navigateByUrl('/vistorias');
    });
  }
}
