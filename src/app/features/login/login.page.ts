import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AUTH_API } from '../../core/api/api-tokens';
import { UserRole } from '../../core/models';
import { DataStateBadgeComponent } from '../../shared/components';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [ReactiveFormsModule, DataStateBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative min-h-screen flex items-center justify-center p-6 overflow-hidden"
      style="background: linear-gradient(160deg, #2D1914 0%, #7C331D 38%, #C2603A 68%, #E0A030 100%);"
    >
      <!-- Dunes SVG en arrière-plan (sans image externe) -->
      <svg
        class="absolute bottom-0 inset-x-0 w-full h-56 pointer-events-none opacity-35"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          fill="#1C1D2B"
          d="M0,224L120,208C240,192,480,160,720,176C960,192,1200,256,1320,288L1440,320L1440,320L0,320Z"
        />
        <path
          fill="#3B2A20"
          fill-opacity="0.7"
          d="M0,272L180,240C360,208,720,272,1080,250C1260,239,1350,213,1440,200L1440,320L0,320Z"
        />
      </svg>

      <div class="relative z-10 cockpit-card max-w-lg w-full p-7 sm:p-9 shadow-2xl">
        <div class="flex items-center justify-between gap-2 mb-2">
          <span class="inline-flex items-center gap-2 text-[var(--primary)] font-display font-bold tracking-wider uppercase text-sm">
            <span class="material-symbols-outlined text-xl" aria-hidden="true">explore</span>
            <span>Secteur Namib • Naukluft</span>
          </span>
          <app-data-state-badge state="SIMULATED" />
        </div>

        <h1 class="font-display text-3xl font-bold tracking-wider uppercase text-[var(--text)] mt-1 mb-1">
          EXPLORER ASSISTANT
        </h1>
        <p class="text-sm text-[var(--text-muted)] mb-6">
          Connexion simulée — Accès au cockpit d'expédition et au QG Star Command.
        </p>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4" novalidate>
          <div class="flex flex-col gap-1">
            <label for="login-email" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Email de mission
            </label>
            <input
              id="login-email"
              type="email"
              formControlName="email"
              placeholder="amira.benali@namib-mission.org"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="text-xs font-medium text-[var(--critical)]">
                Veuillez saisir une adresse email valide.
              </span>
            }
          </div>

          <div class="flex flex-col gap-1">
            <label for="login-password" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Mot de passe
            </label>
            <input
              id="login-password"
              type="password"
              formControlName="password"
              placeholder="••••••••"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="text-xs font-medium text-[var(--critical)]">
                Mot de passe requis (4 caractères minimum).
              </span>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="touch-target mt-1 w-full rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-display font-bold text-base uppercase tracking-wider border-0 cursor-pointer"
          >
            {{ submitting() ? 'Connexion…' : 'Se connecter' }}
          </button>
        </form>

        <!-- Comptes de démo -->
        <div class="mt-6 pt-5 border-t border-[var(--border)]">
          <div class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-3">
            Connexion rapide (comptes de démo simulés)
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              (click)="loginDemo('EXPLORER')"
              class="touch-target px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:border-[var(--primary)] border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold cursor-pointer flex flex-col items-center justify-center"
            >
              <span>EXPLORER</span>
              <span class="text-[10px] font-normal text-[var(--text-muted)]">Dr. Amira B.</span>
            </button>

            <button
              type="button"
              (click)="loginDemo('REMOTE_OPERATOR')"
              class="touch-target px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:border-[var(--primary)] border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold cursor-pointer flex flex-col items-center justify-center"
            >
              <span>REMOTE_OPERATOR</span>
              <span class="text-[10px] font-normal text-[var(--text-muted)]">QG Star Command</span>
            </button>

            <button
              type="button"
              (click)="loginDemo('ADMIN')"
              class="touch-target px-3 py-2 rounded-[var(--radius-sm)] bg-[var(--surface)] hover:border-[var(--primary)] border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold cursor-pointer flex flex-col items-center justify-center"
            >
              <span>ADMIN</span>
              <span class="text-[10px] font-normal text-[var(--text-muted)]">Démo & Config</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
})
export class LoginPage {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AUTH_API);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);

  protected readonly form = this.fb.nonNullable.group({
    email: ['amira.benali@namib-mission.org', [Validators.required, Validators.email]],
    password: ['namib2026', [Validators.required, Validators.minLength(4)]],
  });

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    const { email, password } = this.form.getRawValue();
    const user = await this.authApi.login(email, password);
    this.submitting.set(false);
    this.redirectByRole(user.role);
  }

  loginDemo(role: UserRole): void {
    const user = this.authApi.loginAsDemo(role);
    this.redirectByRole(user.role);
  }

  private redirectByRole(role: UserRole): void {
    if (role === 'REMOTE_OPERATOR') {
      void this.router.navigate(['/remote']);
    } else {
      void this.router.navigate(['/dashboard']);
    }
  }
}
