import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthApi } from '../../api/api-tokens';
import { UserProfile, UserRole } from '../../models';

const SESSION_USER_KEY = 'explorer_auth_user';
const SESSION_TOKEN_KEY = 'explorer_auth_token';

interface LoginResponseDto {
  token: string;
  user: UserProfile;
}

@Injectable({ providedIn: 'root' })
export class HttpAuthService implements AuthApi {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  private readonly _currentUser = signal<UserProfile | null>(this.readStoredUser());
  private readonly _token = signal<string | null>(this.readStoredToken());

  readonly currentUser = this._currentUser.asReadonly();
  readonly token = this._token.asReadonly();
  readonly isAuthenticated = computed(
    () => this._currentUser() !== null && this._token() !== null
  );

  constructor() {
    if (this._token()) {
      void this.refreshMe().catch(() => {
        // 401 is handled by authInterceptor; ignore transient offline errors on startup
      });
    }
  }

  async login(email: string, password: string): Promise<UserProfile> {
    const res = await firstValueFrom(
      this.http.post<LoginResponseDto>(`${this.baseUrl}/api/auth/login`, {
        email,
        password,
      })
    );
    this.persistSession(res.token, res.user);
    return res.user;
  }

  async register(email: string, password: string, displayName: string): Promise<UserProfile> {
    const res = await firstValueFrom(
      this.http.post<LoginResponseDto>(`${this.baseUrl}/api/auth/register`, {
        email,
        password,
        displayName,
      })
    );
    this.persistSession(res.token, res.user);
    return res.user;
  }

  loginAsDemo(_role: UserRole): UserProfile {
    throw new Error('Utilisez login() avec les comptes de démo en mode HTTP.');
  }

  logout(): void {
    const currentToken = this._token();
    if (currentToken) {
      this.http.post<void>(`${this.baseUrl}/api/auth/logout`, {}).subscribe({
        error: () => {
          // Ignorer les erreurs réseau lors de la déconnexion locale
        },
      });
    }
    this._currentUser.set(null);
    this._token.set(null);
    try {
      sessionStorage.removeItem(SESSION_USER_KEY);
      sessionStorage.removeItem(SESSION_TOKEN_KEY);
    } catch {
      // Ignorer les restrictions de stockage
    }
  }

  me(): UserProfile | null {
    return this._currentUser();
  }

  async refreshMe(): Promise<UserProfile | null> {
    if (!this._token()) return null;
    const user = await firstValueFrom(
      this.http.get<UserProfile>(`${this.baseUrl}/api/auth/me`)
    );
    this._currentUser.set(user);
    try {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } catch {
      // Ignorer
    }
    return user;
  }

  private persistSession(token: string, user: UserProfile): void {
    this._token.set(token);
    this._currentUser.set(user);
    try {
      sessionStorage.setItem(SESSION_TOKEN_KEY, token);
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } catch {
      // Ignorer les restrictions de stockage
    }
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
