import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AUTH_API } from '../../core/api/api-tokens';
import { extractFieldErrors } from '../../core/interceptors/error.interceptor';

const passwordMatchValidator: ValidatorFn = (
  group: AbstractControl
): ValidationErrors | null => {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!password || !confirmPassword) return null;
  return password === confirmPassword ? null : { passwordMismatch: true };
};

@Component({
  selector: 'app-signup-page',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative min-h-screen flex items-center justify-center p-6 overflow-hidden"
      style="background: linear-gradient(160deg, #2D1914 0%, #7C331D 38%, #C2603A 68%, #E0A030 100%);"
    >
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
        </div>

        <h1 class="font-display text-3xl font-bold tracking-wider uppercase text-[var(--text)] mt-1 mb-1">
          CRÉER UN COMPTE
        </h1>
        <p class="text-sm text-[var(--text-muted)] mb-6">
          Enregistrement d'un nouveau profil explorateur pour accéder au cockpit d'expédition.
        </p>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="flex flex-col gap-4" novalidate>
          <div class="flex flex-col gap-1">
            <label for="signup-display-name" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Nom complet
            </label>
            <input
              id="signup-display-name"
              type="text"
              formControlName="displayName"
              placeholder="Amira Benali"
              autocomplete="name"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.displayName.touched && form.controls.displayName.invalid) {
              <span class="text-xs font-medium text-[var(--critical)]">
                {{ displayNameError() }}
              </span>
            }
          </div>

          <div class="flex flex-col gap-1">
            <label for="signup-email" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Email de mission
            </label>
            <input
              id="signup-email"
              type="email"
              formControlName="email"
              placeholder="amira.benali@namib-mission.org"
              autocomplete="email"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <span class="text-xs font-medium text-[var(--critical)]">
                {{ emailError() }}
              </span>
            }
          </div>

          <div class="flex flex-col gap-1">
            <label for="signup-password" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Mot de passe
            </label>
            <input
              id="signup-password"
              type="password"
              formControlName="password"
              placeholder="••••••••"
              autocomplete="new-password"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <span class="text-xs font-medium text-[var(--critical)]">
                {{ passwordError() }}
              </span>
            }
          </div>

          <div class="flex flex-col gap-1">
            <label for="signup-confirm-password" class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Confirmer le mot de passe
            </label>
            <input
              id="signup-confirm-password"
              type="password"
              formControlName="confirmPassword"
              placeholder="••••••••"
              autocomplete="new-password"
              class="touch-target px-3.5 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-sm"
            />
            @if (form.controls.confirmPassword.touched && (form.controls.confirmPassword.invalid || form.hasError('passwordMismatch'))) {
              <span class="text-xs font-medium text-[var(--critical)]">
                {{ confirmPasswordError() }}
              </span>
            }
          </div>

          <button
            type="submit"
            [disabled]="submitting()"
            class="touch-target mt-1 w-full rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-display font-bold text-base uppercase tracking-wider border-0 cursor-pointer"
          >
            {{ submitting() ? 'Création…' : 'Créer mon compte' }}
          </button>
        </form>

        @if (errorMessage()) {
          <div class="mt-3 p-3 rounded-[var(--radius-sm)] bg-[var(--critical)]/15 border border-[var(--critical)] text-xs font-medium text-[var(--critical)]">
            {{ errorMessage() }}
          </div>
        }

        <div class="mt-6 pt-5 border-t border-[var(--border)] text-center text-sm text-[var(--text-muted)]">
          Déjà un compte ?
          <a
            routerLink="/login"
            class="font-semibold text-[var(--primary)] hover:underline ml-1"
          >
            Se connecter
          </a>
        </div>
      </div>
    </div>
  `,
})
export class SignupPage {
  private readonly fb = inject(FormBuilder);
  private readonly authApi = inject(AUTH_API);
  private readonly router = inject(Router);

  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group(
    {
      displayName: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(8)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordMatchValidator }
  );

  protected displayNameError(): string {
    const ctrl = this.form.controls.displayName;
    if (ctrl.hasError('server')) return String(ctrl.getError('server'));
    if (ctrl.hasError('maxlength')) return '80 caractères maximum.';
    return 'Veuillez saisir votre nom complet.';
  }

  protected emailError(): string {
    const ctrl = this.form.controls.email;
    if (ctrl.hasError('conflict')) return String(ctrl.getError('conflict'));
    if (ctrl.hasError('server')) return String(ctrl.getError('server'));
    return 'Veuillez saisir une adresse email valide.';
  }

  protected passwordError(): string {
    const ctrl = this.form.controls.password;
    if (ctrl.hasError('server')) return String(ctrl.getError('server'));
    return 'Mot de passe requis (8 caractères minimum).';
  }

  protected confirmPasswordError(): string {
    const ctrl = this.form.controls.confirmPassword;
    if (ctrl.hasError('required')) return 'Veuillez confirmer votre mot de passe.';
    if (this.form.hasError('passwordMismatch')) {
      return 'Les mots de passe ne correspondent pas.';
    }
    return '';
  }

  async onSubmit(): Promise<void> {
    if (this.submitting()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { displayName, email, password } = this.form.getRawValue();
    const trimmedName = displayName.trim();
    if (!trimmedName) {
      this.form.controls.displayName.setErrors({ required: true });
      this.form.controls.displayName.markAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    try {
      const user = await this.authApi.register(email.trim(), password, trimmedName);
      if (user.role === 'REMOTE_OPERATOR') {
        void this.router.navigate(['/remote']);
      } else {
        void this.router.navigate(['/dashboard']);
      }
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 409) {
        this.form.controls.email.setErrors({ conflict: 'Cet email est déjà utilisé' });
        this.form.controls.email.markAsTouched();
      } else if (err instanceof HttpErrorResponse && err.status === 400) {
        const fieldErrors = extractFieldErrors(err);
        let mapped = false;
        for (const [field, msg] of Object.entries(fieldErrors)) {
          if (field === 'displayName' || field === 'email' || field === 'password') {
            this.form.controls[field].setErrors({ server: msg });
            this.form.controls[field].markAsTouched();
            mapped = true;
          }
        }
        if (!mapped) {
          this.errorMessage.set('Veuillez vérifier les informations saisies.');
        }
      } else {
        this.errorMessage.set('Inscription impossible (serveur indisponible).');
      }
    } finally {
      this.submitting.set(false);
    }
  }
}
