import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="cockpit-card p-8 text-center flex flex-col items-center justify-center gap-3"
      role="region"
      [attr.aria-label]="title()"
    >
      <div
        class="w-12 h-12 rounded-full bg-[var(--surface)] flex items-center justify-center text-[var(--primary)]"
      >
        <span class="material-symbols-outlined text-2xl" aria-hidden="true">{{ icon() }}</span>
      </div>
      <h3 class="font-display text-lg font-bold text-[var(--text)] m-0">{{ title() }}</h3>
      @if (message()) {
        <p class="text-sm text-[var(--text-muted)] max-w-md m-0">{{ message() }}</p>
      }
      <div class="mt-2">
        <ng-content />
      </div>
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<string>('inbox');
  readonly title = input.required<string>();
  readonly message = input<string>();
}
