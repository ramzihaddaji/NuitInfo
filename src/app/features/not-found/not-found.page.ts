import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-not-found-page',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="min-h-[60vh] flex items-center justify-center p-4">
      <div class="cockpit-card max-w-md w-full p-8 text-center">
        <span class="font-mono-num text-5xl font-bold text-[var(--primary)]">404</span>
        <h1 class="font-display text-2xl font-bold text-[var(--text)] mt-2 mb-2">
          Secteur introuvable
        </h1>
        <p class="text-sm text-[var(--text-muted)] mb-6">
          Cette coordonnée ne correspond à aucun module du cockpit Explorer Assistant.
        </p>
        <a
          routerLink="/dashboard"
          class="touch-target inline-flex items-center justify-center gap-2 px-5 rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold text-sm no-underline"
        >
          <span class="material-symbols-outlined text-lg" aria-hidden="true">dashboard</span>
          <span>Retour au Tableau de bord</span>
        </a>
      </div>
    </div>
  `,
})
export class NotFoundPage {}
