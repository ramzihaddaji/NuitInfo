import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { StatusLevel } from '../../../core/models/expedition.model';

@Component({
  selector: 'app-gauge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'linear') {
      <div class="w-full">
        <div class="flex items-baseline justify-between gap-2 mb-1.5">
          @if (label()) {
            <span class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {{ label() }}
            </span>
          }
          <span class="font-mono-num text-sm font-bold text-[var(--text)]">
            {{ value() }}{{ unit() ? ' ' + unit() : '' }}
            <span class="text-xs font-normal text-[var(--text-muted)]">({{ percentage() }}%)</span>
          </span>
        </div>
        <div
          class="w-full h-3 rounded-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden"
          role="progressbar"
          [attr.aria-valuenow]="value()"
          [attr.aria-valuemin]="min()"
          [attr.aria-valuemax]="max()"
          [attr.aria-label]="label() ?? 'Jauge'"
        >
          <div
            class="h-full rounded-full status-transition"
            [style.width.%]="percentage()"
            [style.background-color]="barColor()"
          ></div>
        </div>
      </div>
    } @else {
      <div class="inline-flex flex-col items-center gap-1.5">
        <div class="relative w-24 h-24 flex items-center justify-center">
          <svg class="w-24 h-24 -rotate-90" viewBox="0 0 96 96" aria-hidden="true">
            <circle
              cx="48"
              cy="48"
              r="40"
              fill="none"
              stroke="var(--surface)"
              stroke-width="8"
            />
            <circle
              cx="48"
              cy="48"
              r="40"
              fill="none"
              [attr.stroke]="barColor()"
              stroke-width="8"
              stroke-linecap="round"
              [attr.stroke-dasharray]="circumference"
              [attr.stroke-dashoffset]="dashOffset()"
              class="status-transition"
            />
          </svg>
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span class="font-mono-num text-lg font-bold text-[var(--text)] leading-none">
              {{ value() }}
            </span>
            @if (unit()) {
              <span class="text-[11px] text-[var(--text-muted)] mt-0.5">{{ unit() }}</span>
            }
          </div>
        </div>
        @if (label()) {
          <span class="text-xs font-medium text-[var(--text-muted)] text-center">{{ label() }}</span>
        }
      </div>
    }
  `,
})
export class GaugeComponent {
  readonly value = input.required<number>();
  readonly min = input<number>(0);
  readonly max = input<number>(100);
  readonly unit = input<string>('%');
  readonly label = input<string>();
  readonly variant = input<'linear' | 'circular'>('linear');
  /** Seuils bas par défaut (ex. batterie/eau : < warnThreshold = WARN, < criticalThreshold = CRITICAL). */
  readonly warnThreshold = input<number>(35);
  readonly criticalThreshold = input<number>(15);
  /** Si true, les seuils sont inversés (ex. température élevée = critique). */
  readonly invertThresholds = input<boolean>(false);

  protected readonly circumference = 2 * Math.PI * 40;

  protected readonly percentage = computed(() => {
    const min = this.min();
    const max = this.max();
    const span = max - min || 1;
    const raw = ((this.value() - min) / span) * 100;
    return Math.max(0, Math.min(100, Math.round(raw)));
  });

  protected readonly dashOffset = computed(() => {
    return this.circumference * (1 - this.percentage() / 100);
  });

  protected readonly computedStatus = computed<StatusLevel>(() => {
    const pct = this.percentage();
    if (this.invertThresholds()) {
      if (pct >= this.criticalThreshold()) return 'CRITICAL';
      if (pct >= this.warnThreshold()) return 'WARNING';
      return 'OK';
    }
    if (pct <= this.criticalThreshold()) return 'CRITICAL';
    if (pct <= this.warnThreshold()) return 'WARNING';
    return 'OK';
  });

  protected readonly barColor = computed(() => {
    switch (this.computedStatus()) {
      case 'CRITICAL':
        return 'var(--critical)';
      case 'WARNING':
        return 'var(--warn)';
      default:
        return 'var(--ok)';
    }
  });
}
