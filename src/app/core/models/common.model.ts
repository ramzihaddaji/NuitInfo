export type EntitySource = 'WEB' | 'MOBILE' | 'ROBOT' | 'SIMULATED';

export type SyncState = 'LOCAL' | 'PENDING' | 'SYNCED';

export type DataState = SyncState | 'SIMULATED' | 'STALE';

export interface BaseEntity {
  /** Identifiant unique UUID v4 */
  id: string;
  /** Horodatage création ISO 8601 UTC */
  createdAt: string;
  /** Horodatage mise à jour ISO 8601 UTC */
  updatedAt: string;
  /** Origine de la donnée */
  source: EntitySource;
  /** État de synchronisation hors ligne */
  syncState: SyncState;
}

export type StatusLevel = 'OK' | 'WARNING' | 'CRITICAL' | 'INFO';

export type ConnectivityState = 'ONLINE' | 'OFFLINE' | 'SYNCING';

export type UserRole = 'ADMIN' | 'EXPLORER' | 'REMOTE_OPERATOR';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  initials: string;
  simulated: boolean;
}
