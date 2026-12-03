import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ConnectivityState } from '../../../core/models/expedition.model';

@Component({
  selector: 'app-connectivity-indicator',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      (click)="toggled.emit()"
      class="touch-target inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold border status-transition cursor-pointer"
      [class]="containerClasses()"
      [attr.aria-label]="'Connectivité : ' + label() + '. Dernière synchro : ' + lastSync()"
      title="Cliquer pour simuler un changement de connectivité"
    >
      <span class="material-symbols-outlined text-[17px] leading-none" aria-hidden="true">
        {{ icon() }}
      </span>
      <span class="flex flex-col items-start leading-tight text-left">
        <span class="uppercase tracking-wide">{{ label() }}</span>
        <span class="text-[10px] font-normal opacity-85 hidden sm:inline">
          Synchro : {{ lastSync() }}
        </span>
      </span>
    </button>
  `,
})
export class ConnectivityIndicatorComponent {
  readonly state = input.required<ConnectivityState>();
  readonly lastSync = input.required<string>();
  readonly toggled = output<void>();

  protected readonly label = computed(() => {
    switch (this.state()) {
      case 'ONLINE':
        return 'EN LIGNE';
      case 'OFFLINE':
        return 'HORS LIGNE';
      case 'SYNCING':
        return 'SYNC EN COURS';
    }
  });

  protected readonly icon = computed(() => {
    switch (this.state()) {
      case 'ONLINE':
        return 'wifi';
      case 'OFFLINE':
        return 'wifi_off';
      case 'SYNCING':
        return 'sync';
    }
  });

  protected readonly containerClasses = computed(() => {
    switch (this.state()) {
      case 'ONLINE':
        return 'bg-[var(--ok-bg)] text-[var(--ok)] border-[var(--ok)]/40';
      case 'OFFLINE':
        return 'bg-[var(--critical-bg)] text-[var(--critical)] border-[var(--critical)]/45';
      case 'SYNCING':
        return 'bg-[var(--warn-bg)] text-[var(--warn)] border-[var(--warn)]/45';
    }
  });
}
