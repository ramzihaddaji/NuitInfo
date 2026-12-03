import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusLevel } from '../../../core/models/expedition.model';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide uppercase border status-transition"
      [class]="badgeClasses()"
      [attr.aria-label]="'Statut : ' + displayLabel()"
      role="status"
    >
      <span class="material-symbols-outlined text-[15px] leading-none" aria-hidden="true">
        {{ iconName() }}
      </span>
      <span>{{ displayLabel() }}</span>
    </span>
  `,
})
export class StatusBadgeComponent {
  readonly status = input.required<StatusLevel>();
  readonly label = input<string>();

  protected readonly iconName = computed(() => {
    switch (this.status()) {
      case 'OK':
        return 'check_circle';
      case 'WARNING':
        return 'warning';
      case 'CRITICAL':
        return 'error';
      case 'INFO':
        return 'info';
    }
  });

  protected readonly displayLabel = computed(() => {
    if (this.label()) return this.label()!;
    switch (this.status()) {
      case 'OK':
        return 'NOMINAL';
      case 'WARNING':
        return 'VIGILANCE';
      case 'CRITICAL':
        return 'CRITIQUE';
      case 'INFO':
        return 'INFO';
    }
  });

  protected readonly badgeClasses = computed(() => {
    switch (this.status()) {
      case 'OK':
        return 'bg-[var(--ok-bg)] text-[var(--ok)] border-[var(--ok)]/40';
      case 'WARNING':
        return 'bg-[var(--warn-bg)] text-[var(--warn)] border-[var(--warn)]/45';
      case 'CRITICAL':
        return 'bg-[var(--critical-bg)] text-[var(--critical)] border-[var(--critical)]/45';
      case 'INFO':
        return 'bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/40';
    }
  });
}
