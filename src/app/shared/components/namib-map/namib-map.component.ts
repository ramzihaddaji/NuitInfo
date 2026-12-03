import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { GeoPosition } from '../../../core/models';

@Component({
  selector: 'app-namib-map',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative w-full rounded-[var(--radius)] overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
      @if (tileOfflineWarning()) {
        <div
          class="px-3 py-1.5 bg-[var(--warn-bg)] text-[var(--warn)] border-b border-[var(--warn)]/40 text-xs font-semibold flex items-center gap-2"
          role="status"
        >
          <span class="material-symbols-outlined text-[16px]" aria-hidden="true">wifi_off</span>
          <span>Tuiles carte indisponibles (hors ligne) — Marqueurs et trace GPS actifs sur fond neutre.</span>
        </div>
      }
      <div
        #mapEl
        class="w-full z-0"
        [style.height]="height()"
        aria-label="Carte tactique secteur Namib"
      ></div>
    </div>
  `,
})
export class NamibMapComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  readonly positions = input.required<GeoPosition[]>();
  readonly history = input<GeoPosition[]>([]);
  readonly height = input<string>('420px');
  readonly interactive = input<boolean>(true);
  readonly isOffline = input<boolean>(false);

  protected readonly tileOfflineWarning = signal(false);

  private map: L.Map | null = null;
  private markersLayer: L.LayerGroup | null = null;
  private trackLayer: L.Polyline | null = null;

  constructor() {
    effect(() => {
      const posList = this.positions();
      const hist = this.history();
      if (this.map && this.markersLayer) {
        this.renderMarkers(posList);
        this.renderTrack(hist);
      }
    });

    effect(() => {
      if (this.isOffline()) {
        this.tileOfflineWarning.set(true);
      }
    });

    this.destroyRef.onDestroy(() => {
      this.map?.remove();
    });
  }

  ngAfterViewInit(): void {
    const el = this.mapEl().nativeElement;
    this.map = L.map(el, {
      center: [-24.71, 15.308],
      zoom: 14,
      zoomControl: this.interactive(),
      dragging: this.interactive(),
      scrollWheelZoom: this.interactive(),
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    });

    tileLayer.on('tileerror', () => {
      this.tileOfflineWarning.set(true);
    });

    tileLayer.addTo(this.map);

    this.markersLayer = L.layerGroup().addTo(this.map);
    this.renderMarkers(this.positions());
    this.renderTrack(this.history());
  }

  private renderMarkers(posList: GeoPosition[]): void {
    if (!this.markersLayer) return;
    this.markersLayer.clearLayers();

    for (const pos of posList) {
      const icon = this.createDivIcon(pos.entityType);
      const marker = L.marker([pos.latitude, pos.longitude], { icon });
      marker.bindTooltip(`${pos.label} (${pos.latitude.toFixed(4)}, ${pos.longitude.toFixed(4)})`);
      marker.addTo(this.markersLayer);
    }
  }

  private renderTrack(hist: GeoPosition[]): void {
    if (!this.map) return;
    if (this.trackLayer) {
      this.trackLayer.remove();
      this.trackLayer = null;
    }
    if (hist.length < 2) return;
    const latlngs: L.LatLngExpression[] = hist.map((p) => [p.latitude, p.longitude]);
    this.trackLayer = L.polyline(latlngs, {
      color: '#C2603A',
      weight: 3,
      dashArray: '6, 6',
    }).addTo(this.map);
  }

  private createDivIcon(type: GeoPosition['entityType']): L.DivIcon {
    const config: Record<GeoPosition['entityType'], { bg: string; label: string }> = {
      EXPLORER: { bg: '#C2603A', label: 'EXP' },
      BASE_CAMP: { bg: '#4F8A5B', label: 'CAMP' },
      ROBOT_4X4: { bg: '#2F7F86', label: 'QrX16' },
      ROBOT_SENSOR: { bg: '#D9A441', label: 'CH19' },
    };
    const c = config[type];
    return L.divIcon({
      className: 'custom-namib-marker',
      html: `<div style="background:${c.bg};color:#fff;font-family:var(--font-mono);font-size:10px;font-weight:700;padding:3px 6px;border-radius:999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);white-space:nowrap;">${c.label}</div>`,
      iconSize: [44, 24],
      iconAnchor: [22, 12],
    });
  }
}
