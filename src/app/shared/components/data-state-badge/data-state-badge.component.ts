import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataState } from '../../../core/models/expedition.model';

@Component({
  selector: 'app-data-state-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      class="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium tracking-wide uppercase border status-transition"
      [class]="classes()"
      [attr.aria-label]="'État des données : ' + text()"
    >
      <span class="material-symbols-outlined text-[13px] leading-none" aria-hidden="true">
        {{ icon() }}
      </span>
      <span>{{ text() }}</span>
    </span>
  `,
})
export class DataStateBadgeComponent {
  readonly state = input<DataState>('SIMULATED');

  protected readonly text = computed(() => {
    switch (this.state()) {
      case 'LOCAL':
        return 'LOCAL';
      case 'PENDING':
        return 'EN ATTENTE';
      case 'SYNCED':
        return 'SYNCHRONISÉ';
      case 'STALE':
        return 'DONNÉES ANCIENNES';
      case 'SIMULATED':
        return 'SIMULÉ';
    }
  });

  protected readonly icon = computed(() => {
    switch (this.state()) {
      case 'LOCAL':
        return 'save';
      case 'PENDING':
        return 'schedule_send';
      case 'SYNCED':
        return 'cloud_done';
      case 'STALE':
        return 'history';
      case 'SIMULATED':
        return 'science';
    }
  });

  protected readonly classes = computed(() => {
    switch (this.state()) {
      case 'LOCAL':
        return 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border-strong)]';
      case 'PENDING':
        return 'bg-[var(--warn-bg)] text-[var(--warn)] border-[var(--warn)]/40';
      case 'SYNCED':
        return 'bg-[var(--ok-bg)] text-[var(--ok)] border-[var(--ok)]/40';
      case 'STALE':
        return 'bg-[var(--warn-bg)] text-[var(--warn)] border-[var(--warn)]/45';
      case 'SIMULATED':
        return 'bg-[var(--info-bg)] text-[var(--info)] border-[var(--info)]/35';
    }
  });
}
