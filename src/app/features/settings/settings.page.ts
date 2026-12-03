import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ALERTS_API } from '../../core/api/api-tokens';
import { AlertSoundService } from '../../core/services/alert-sound.service';
import { SectionHeaderComponent, StatusBadgeComponent } from '../../shared/components';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule, SectionHeaderComponent, StatusBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Réglages du cockpit"
      subtitle="Alertes sonores (Web Audio API), notifications navigateur et anti-répétition"
    />

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <!-- Audio & Web Audio API -->
      <section class="cockpit-card p-5 flex flex-col gap-4" aria-labelledby="audio-settings-title">
        <div class="flex items-center justify-between gap-2">
          <h3 id="audio-settings-title" class="font-display text-lg font-bold m-0 text-[var(--text)]">
            Alertes sonores (Web Audio API)
          </h3>
          @if (soundService.audioUnlocked()) {
            <app-status-badge status="OK" label="SON ACTIF" />
          } @else {
            <app-status-badge status="WARNING" label="GESTE REQUIS" />
          }
        </div>

        <p class="text-sm text-[var(--text-muted)] m-0">
          Les navigateurs bloquent l'audio automatique tant qu'aucune action utilisateur n'a eu lieu.
          Si le son est bloqué, un bandeau visuel clignotant lent prend le relais.
        </p>

        <div class="flex flex-wrap gap-3">
          <button
            type="button"
            (click)="unlockAudio()"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--primary)] text-[var(--primary-contrast)] font-semibold text-sm border-0 cursor-pointer inline-flex items-center gap-2"
          >
            <span class="material-symbols-outlined text-lg" aria-hidden="true">volume_up</span>
            <span>Activer le son</span>
          </button>

          <button
            type="button"
            (click)="testAudio()"
            class="touch-target px-4 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] font-semibold text-sm cursor-pointer inline-flex items-center gap-2"
          >
            <span class="material-symbols-outlined text-lg" aria-hidden="true">play_arrow</span>
            <span>Tester le son</span>
          </button>
        </div>

        @if (testFeedback()) {
          <p class="text-xs font-medium text-[var(--info)] m-0">{{ testFeedback() }}</p>
        }

        <label class="flex items-center justify-between gap-4 pt-2 border-t border-[var(--border)] cursor-pointer">
          <span class="text-sm font-medium text-[var(--text)]">Activer les bips d'alerte</span>
          <input
            type="checkbox"
            [ngModel]="settings().soundEnabled"
            (ngModelChange)="alertsApi.updateSettings({ soundEnabled: $event })"
            class="w-5 h-5 accent-[var(--primary)]"
          />
        </label>

        <div class="flex flex-col gap-1.5">
          <div class="flex justify-between text-sm">
            <span class="font-medium text-[var(--text)]">Volume sonore</span>
            <span class="font-mono-num font-bold text-[var(--text)]">
              {{ Math.round(settings().volume * 100) }} %
            </span>
          </div>
          <input
            type="range"
            min="0.1"
            max="1"
            step="0.05"
            [ngModel]="settings().volume"
            (ngModelChange)="alertsApi.updateSettings({ volume: +$event })"
            aria-label="Volume des alertes sonores"
            class="w-full accent-[var(--primary)]"
          />
        </div>
      </section>

      <!-- Anti-répétition & Notifications navigateur -->
      <section class="cockpit-card p-5 flex flex-col gap-4" aria-labelledby="rules-settings-title">
        <h3 id="rules-settings-title" class="font-display text-lg font-bold m-0 text-[var(--text)]">
          Règles & Notifications navigateur
        </h3>

        <div class="flex flex-col gap-1.5">
          <label for="anti-repeat-input" class="text-sm font-medium text-[var(--text)]">
            Durée d'anti-répétition d'une même règle (minutes)
          </label>
          <input
            id="anti-repeat-input"
            type="number"
            min="1"
            max="120"
            [ngModel]="settings().antiRepeatMinutes"
            (ngModelChange)="alertsApi.updateSettings({ antiRepeatMinutes: +$event || 10 })"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] font-mono-num text-sm w-36"
          />
          <span class="text-xs text-[var(--text-muted)]">
            Par défaut : 10 minutes. Empêche le redéclenchement en boucle d'une règle active.
          </span>
        </div>

        <div class="pt-3 border-t border-[var(--border)] flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-sm font-medium text-[var(--text)]">Notification API navigateur</span>
            <span class="font-mono-num text-xs uppercase px-2 py-0.5 rounded bg-[var(--surface)] text-[var(--text-muted)]">
              {{ soundService.notificationPermission() }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <button
              type="button"
              (click)="requestBrowserNotif()"
              class="touch-target px-4 rounded-[var(--radius)] bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] font-semibold text-sm cursor-pointer inline-flex items-center gap-2"
            >
              <span class="material-symbols-outlined text-lg" aria-hidden="true">notifications</span>
              <span>Demander la permission</span>
            </button>

            <label class="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                [ngModel]="settings().browserNotificationsEnabled"
                (ngModelChange)="alertsApi.updateSettings({ browserNotificationsEnabled: $event })"
                class="w-5 h-5 accent-[var(--primary)]"
              />
              <span>Notifications actives</span>
            </label>
          </div>
        </div>
      </section>
    </div>
  `,
})
export class SettingsPage {
  protected readonly alertsApi = inject(ALERTS_API);
  protected readonly soundService = inject(AlertSoundService);
  protected readonly Math = Math;

  protected readonly settings = this.alertsApi.settings;
  protected readonly testFeedback = signal<string>('');

  async unlockAudio(): Promise<void> {
    const ok = await this.soundService.unlockAudio();
    this.testFeedback.set(
      ok
        ? 'Audio déverrouillé via Web Audio API.'
        : 'Impossible d activer l audio sur ce navigateur (repli visuel actif).'
    );
  }

  async testAudio(): Promise<void> {
    const ok = await this.soundService.testSound(this.settings().volume);
    this.testFeedback.set(
      ok
        ? 'Bip de test CRITICAL émis.'
        : 'Audio bloqué par le navigateur : le bandeau visuel clignotant sera utilisé.'
    );
  }

  async requestBrowserNotif(): Promise<void> {
    await this.soundService.requestBrowserNotificationPermission();
  }
}
