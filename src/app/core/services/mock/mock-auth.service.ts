import { Injectable, computed, signal } from '@angular/core';
import { AuthApi } from '../../api/api-tokens';
import { UserProfile, UserRole } from '../../models';

const SESSION_USER_KEY = 'explorer_sim_user';
const SESSION_TOKEN_KEY = 'explorer_sim_token';

const DEMO_ACCOUNTS: Record<UserRole, UserProfile> = {
  EXPLORER: {
    id: 'exp-01',
    name: 'Dr. Amira Benali',
    email: 'amira.benali@namib-mission.org',
    role: 'EXPLORER',
    initials: 'AB',
    simulated: true,
  },
  REMOTE_OPERATOR: {
    id: 'op-01',
    name: 'Karim Mansouri',
    email: 'karim.mansouri@star-command.org',
    role: 'REMOTE_OPERATOR',
    initials: 'KM',
    simulated: true,
  },
  ADMIN: {
    id: 'adm-01',
    name: 'Claire Moreau',
    email: 'claire.moreau@namib-mission.org',
    role: 'ADMIN',
    initials: 'CM',
    simulated: true,
  },
};

@Injectable({ providedIn: 'root' })
export class MockAuthService implements AuthApi {
  private readonly _currentUser = signal<UserProfile | null>(this.readStoredUser());
  private readonly _token = signal<string | null>(this.readStoredToken());

  readonly currentUser = this._currentUser.asReadonly();
  readonly token = this._token.asReadonly();
  readonly isAuthenticated = computed(() => this._currentUser() !== null && this._token() !== null);

  async login(email: string, _password: string, role?: UserRole): Promise<UserProfile> {
    const resolvedRole =
      role ??
      (email.includes('star-command') || email.includes('karim')
        ? 'REMOTE_OPERATOR'
        : email.includes('admin') || email.includes('claire')
          ? 'ADMIN'
          : 'EXPLORER');
    return this.loginAsDemo(resolvedRole);
  }

  async register(email: string, _password: string, displayName: string): Promise<UserProfile> {
    const normalized = email.trim().toLowerCase();
    const parts = displayName.trim().split(/\s+/);
    const initials = parts
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 4) || 'EX';
    const user: UserProfile = {
      id: crypto.randomUUID(),
      name: displayName.trim(),
      email: normalized,
      role: 'EXPLORER',
      initials,
      simulated: true,
    };
    const fakeToken = `SIMULE-JWT-EXPLORER-${Date.now()}`;
    this._currentUser.set(user);
    this._token.set(fakeToken);
    try {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
      sessionStorage.setItem(SESSION_TOKEN_KEY, fakeToken);
    } catch {
      // Ignore storage restrictions
    }
    return user;
  }

  loginAsDemo(role: UserRole): UserProfile {
    const user = DEMO_ACCOUNTS[role];
    const fakeToken = `SIMULE-JWT-${role}-${Date.now()}`;
    this._currentUser.set(user);
    this._token.set(fakeToken);
    try {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
      sessionStorage.setItem(SESSION_TOKEN_KEY, fakeToken);
    } catch {
      // Ignore storage restrictions
    }
    return user;
  }

  logout(): void {
    this._currentUser.set(null);
    this._token.set(null);
    try {
      sessionStorage.removeItem(SESSION_USER_KEY);
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // Ignore storage restrictions
    }
  }

  me(): UserProfile | null {
    return this._currentUser();
  }

  private readStoredUser(): UserProfile | null {
    try {
      const raw = sessionStorage.getItem(SESSION_USER_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  }

  private readStoredToken(): string | null {
    try {
      return sessionStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      return null;
    }
  }
}
