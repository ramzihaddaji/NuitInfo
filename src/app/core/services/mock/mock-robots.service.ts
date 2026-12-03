import { Injectable, inject } from '@angular/core';
import { RobotsApi } from '../../api/api-tokens';
import { Qrx16AssistanceState, SimulationStore } from './simulation.store';

@Injectable({ providedIn: 'root' })
export class MockRobotsService implements RobotsApi {
  private readonly store = inject(SimulationStore);

  readonly robots = this.store.robots.asReadonly();
  readonly telemetry = this.store.robotTelemetry.asReadonly();
  readonly qrx16AssistanceState = this.store.qrx16AssistanceState.asReadonly();
  readonly snakeDetected = this.store.ch2019SnakeDetected.asReadonly();

  requestQrx16Assistance(): void {
    const isOffline = this.store.connectivity() === 'OFFLINE';
    this.store.qrx16AssistanceState.set('SENT_LOCAL');

    setTimeout(() => {
      if (isOffline) {
        this.store.qrx16AssistanceState.set('PENDING');
      } else {
        this.store.qrx16AssistanceState.set('ACCEPTED');
      }
    }, 800);
  }

  setQrx16AssistanceState(state: Qrx16AssistanceState): void {
    this.store.qrx16AssistanceState.set(state);
  }
}
