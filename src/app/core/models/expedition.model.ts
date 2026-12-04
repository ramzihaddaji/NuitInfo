export * from './alert.model';
export * from './common.model';

import { Alert } from './alert.model';
import { ConnectivityState, StatusLevel } from './common.model';

export type AlertItem = Alert;

export interface ExpeditionSummary {
  id: string;
  name: string;
  sector: string;
  dayNumber: number;
  globalStatus: StatusLevel;
  ambientTempC: number;
  connectivity: ConnectivityState;
  lastSyncAt: string;
  simulated: boolean;
}
