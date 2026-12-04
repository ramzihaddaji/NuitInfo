import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { EXPEDITION_API, LOCATIONS_API } from '../../core/api/api-tokens';
import {
  DataStateBadgeComponent,
  SectionHeaderComponent,
  StatusBadgeComponent,
} from '../../shared/components';
import { NamibMapComponent } from '../../shared/components/namib-map/namib-map.component';

@Component({
  selector: 'app-map-page',
  standalone: true,
  imports: [
    FormsModule,
    SectionHeaderComponent,
    NamibMapComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Carte tactique — Secteur Namib (-24.7, 15.3)"
      subtitle="Positions explorateur, camp de base, QrX16 et CH2019 • Source : application mobile (simulée)"
    >
      <div class="flex items-center gap-2">
        <label for="gps-period" class="text-xs font-semibold text-[var(--text-muted)]">Trace :</label>
        <select
          id="gps-period"
          [ngModel]="periodFilter()"
          (ngModelChange)="periodFilter.set($event)"
          class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] text-xs font-semibold"
        >
          <option value="30m">30 min</option>
          <option value="2h">2 heures</option>
          <option value="ALL">Tout l'historique</option>
        </select>
        <app-data-state-badge state="SIMULATED" />
      </div>
    </app-section-header>

    @if (isExplorerGpsStale()) {
      <div
        class="mb-4 p-4 rounded-[var(--radius)] bg-[var(--critical-bg)] border border-[var(--critical)] text-[var(--critical)] flex flex-wrap items-center justify-between gap-3"
        role="alert"
      >
        <div class="flex items-center gap-2 font-semibold text-sm">
          <span class="material-symbols-outlined" aria-hidden="true">gps_off</span>
          <span>DONNÉES MOBILE ABSENTES — Aucune position GPS reçue depuis {{ gpsLostMinutes() }} min (GPS_ALERT).</span>
        </div>
        @if (demoToolsEnabled) {
          <button
            type="button"
            (click)="restoreGpsFix()"
            class="touch-target px-3 rounded-[var(--radius-sm)] bg-[var(--critical)] text-white text-xs font-semibold border-0 cursor-pointer"
          >
            Simuler reprise GPS
          </button>
        }
      </div>
    }

    <div class="grid grid-cols-1 xl:grid-cols-4 gap-6">
      <div class="xl:col-span-3">
        <app-namib-map
          [positions]="locationsApi.positions()"
          [history]="filteredHistory()"
          height="520px"
          [isOffline]="expeditionApi.expedition().connectivity === 'OFFLINE'"
        />
      </div>

      <!-- Panneau latéral coordonnées & précision -->
      <aside class="cockpit-card p-4 flex flex-col gap-4" aria-label="Détails de géolocalisation">
        <div class="flex items-center justify-between">
          <h3 class="font-display text-lg font-bold m-0 text-[var(--text)]">Entités suivies</h3>
          <span class="text-[11px] text-[var(--text-muted)]">
            Synchro {{ expeditionApi.expedition().lastSyncAt }}
          </span>
        </div>

        <div class="flex flex-col gap-3">
          @for (pos of locationsApi.positions(); track pos.id) {
            <div class="p-3 rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] flex flex-col gap-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-bold text-[var(--text)]">{{ pos.label }}</span>
                @if (pos.entityType === 'EXPLORER' && isExplorerGpsStale()) {
                  <app-status-badge status="CRITICAL" label="ABSENT" />
                } @else {
                  <app-status-badge status="OK" label="ACTIF" />
                }
              </div>
              <div class="font-mono-num text-xs text-[var(--text)]">
                {{ pos.latitude.toFixed(5) }}, {{ pos.longitude.toFixed(5) }}
              </div>
              <div class="text-[11px] text-[var(--text-muted)] flex justify-between">
                <span>Précision : ±{{ pos.accuracyM ?? 5 }} m</span>
                <span>{{ pos.source === 'MOBILE' ? 'Mobile (simulé)' : pos.source }}</span>
              </div>
            </div>
          }
        </div>

        @if (demoToolsEnabled) {
          <div class="pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              (click)="simulateGpsLoss()"
              class="touch-target w-full px-3 rounded-[var(--radius-sm)] bg-[var(--warn-bg)] text-[var(--warn)] border border-[var(--warn)]/40 text-xs font-semibold cursor-pointer"
            >
              Simuler perte GPS (&gt; 15 min)
            </button>
          </div>
        }
      </aside>
    </div>
  `,
})
export class MapPage {
  protected readonly locationsApi = inject(LOCATIONS_API);
  protected readonly expeditionApi = inject(EXPEDITION_API);
  protected readonly demoToolsEnabled = environment.demoTools;

  protected readonly explorerPosition = computed(
    () => this.locationsApi.positions().find((p) => p.entityType === 'EXPLORER') ?? null
  );
  protected readonly gpsLostMinutes = computed(() => {
    const pos = this.explorerPosition();
    if (!pos) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(pos.recordedAt).getTime()) / 60_000));
  });
  protected readonly isExplorerGpsStale = computed(() => this.gpsLostMinutes() > 15);

  protected readonly periodFilter = signal<'30m' | '2h' | 'ALL'>('ALL');

  protected readonly filteredHistory = computed(() => {
    const all = this.locationsApi.history();
    const filter = this.periodFilter();
    if (filter === 'ALL') return all;
    const cutoffMs = Date.now() - (filter === '30m' ? 30 : 120) * 60_000;
    return all.filter((p) => new Date(p.recordedAt).getTime() >= cutoffMs);
  });

  simulateGpsLoss(): void {
    const pos = this.explorerPosition();
    if (!pos) return;
    const oldIso = new Date(Date.now() - 20 * 60_000).toISOString();
    this.locationsApi.pushPosition({
      entityId: pos.entityId,
      entityType: pos.entityType,
      label: pos.label,
      latitude: pos.latitude,
      longitude: pos.longitude,
      recordedAt: oldIso,
      source: 'WEB',
      syncState: 'LOCAL',
    });
  }

  restoreGpsFix(): void {
    const pos = this.explorerPosition();
    if (!pos) return;
    this.locationsApi.pushPosition({
      entityId: pos.entityId,
      entityType: pos.entityType,
      label: pos.label,
      latitude: pos.latitude,
      longitude: pos.longitude,
      recordedAt: new Date().toISOString(),
      source: 'WEB',
      syncState: 'LOCAL',
    });
  }
}
