import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  input,
  viewChild,
} from '@angular/core';
import * as echarts from 'echarts';
import type { ECharts, EChartsOption } from 'echarts';

@Component({
  selector: 'app-echart-box',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      #chartContainer
      class="w-full"
      [style.height]="height()"
      role="img"
      [attr.aria-label]="ariaLabel()"
    ></div>
  `,
})
export class EchartBoxComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly container = viewChild.required<ElementRef<HTMLDivElement>>('chartContainer');

  readonly option = input.required<EChartsOption>();
  readonly height = input<string>('260px');
  readonly ariaLabel = input<string>('Graphique de télémétrie');

  private chart: ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    effect(() => {
      const opt = this.option();
      if (this.chart) {
        this.chart.setOption(opt, { notMerge: true });
      }
    });

    this.destroyRef.onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.chart?.dispose();
    });
  }

  ngAfterViewInit(): void {
    const el = this.container().nativeElement;
    this.chart = echarts.init(el);
    this.chart.setOption(this.option());

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        this.chart?.resize();
      });
      this.resizeObserver.observe(el);
    }
  }
}
