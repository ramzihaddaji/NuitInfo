import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { DataState, StatusLevel } from '../../../core/models/expedition.model';
import { DataStateBadgeComponent } from '../data-state-badge/data-state-badge.component';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';

export type MetricTrend = 'up' | 'down' | 'stable';

@Component({
  selector: 'app-metric-card',
  standalone: true,
  imports: [StatusBadgeComponent, DataStateBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      class="cockpit-card p-4 flex flex-col justify-between gap-3 status-transition"
      [attr.aria-label]="title() + ' : ' + value() + ' ' + (unit() ?? '')"
    >
      <div class="flex items-start justify-between gap-2">
        <div class="min-w-0">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] m-0">
            {{ title() }}
          </h3>
          @if (dataState()) {
            <div class="mt-1">
              <app-data-state-badge [state]="dataState()!" />
            </div>
          }
        </div>
        @if (status()) {
          <app-status-badge [status]="status()!" />
        }
      </div>

      <div class="flex items-end justify-between gap-3">
        <div class="flex items-baseline gap-1.5 min-w-0">
          <span class="font-mono-num text-3xl sm:text-4xl font-bold text-[var(--text)] leading-none">
            {{ value() }}
          </span>
          @if (unit()) {
            <span class="text-sm font-medium text-[var(--text-muted)]">{{ unit() }}</span>
          }
        </div>

        @if (sparklinePoints()) {
          <svg
            class="w-20 h-9 shrink-0 overflow-visible"
            viewBox="0 0 80 32"
            aria-hidden="true"
          >
            <polyline
              fill="none"
              [attr.stroke]="sparklineStroke()"
              stroke-width="2.2"
              stroke-linecap="round"
              stroke-linejoin="round"
              [attr.points]="sparklinePoints()"
            />
          </svg>
        }
      </div>

      @if (trend() || subtitle()) {
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs">
          @if (trend()) {
            <span class="inline-flex items-center gap-1 font-medium text-[var(--text-muted)]">
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">
                {{ trendIcon() }}
              </span>
              <span>{{ trendLabel() }}</span>
            </span>
          }
          @if (subtitle()) {
            <span class="text-[var(--text-muted)]">{{ subtitle() }}</span>
          }
        </div>
      }
    </article>
  `,
})
export class MetricCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly unit = input<string>();
  readonly trend = input<MetricTrend>();
  readonly trendText = input<string>();
  readonly status = input<StatusLevel>();
  readonly dataState = input<DataState>('SIMULATED');
  readonly subtitle = input<string>();
  readonly sparkline = input<number[]>();

  protected readonly trendIcon = computed(() => {
    switch (this.trend()) {
      case 'up':
        return 'trending_up';
      case 'down':
        return 'trending_down';
      default:
        return 'trending_flat';
    }
  });

  protected readonly trendLabel = computed(() => {
    if (this.trendText()) return this.trendText()!;
    switch (this.trend()) {
      case 'up':
        return 'En hausse';
      case 'down':
        return 'En baisse';
      default:
        return 'Stable';
    }
  });

  protected readonly sparklineStroke = computed(() => {
    switch (this.status()) {
      case 'CRITICAL':
        return 'var(--critical)';
      case 'WARNING':
        return 'var(--warn)';
      case 'OK':
        return 'var(--ok)';
      default:
        return 'var(--primary)';
    }
  });

  protected readonly sparklinePoints = computed(() => {
    const data = this.sparkline();
    if (!data || data.length < 2) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const width = 80;
    const height = 28;
    const padY = 2;

    return data
      .map((v, idx) => {
        const x = (idx / (data.length - 1)) * width;
        const y = padY + (1 - (v - min) / range) * (height - padY * 2);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  });
}
