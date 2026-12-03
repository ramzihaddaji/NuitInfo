import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-section-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div>
        <h2 class="font-display text-xl sm:text-2xl font-bold text-[var(--text)] m-0 leading-tight">
          {{ title() }}
        </h2>
        @if (subtitle()) {
          <p class="text-sm text-[var(--text-muted)] mt-0.5 mb-0">
            {{ subtitle() }}
          </p>
        }
      </div>
      <div class="flex items-center gap-2">
        <ng-content />
      </div>
    </div>
  `,
})
export class SectionHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
}
