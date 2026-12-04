import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AUTH_API, AuthApi } from '../../core/api/api-tokens';
import { UserProfile } from '../../core/models';
import { SignupPage } from './signup.page';

describe('SignupPage', () => {
  let mockAuth: AuthApi;
  let registerSpy: ReturnType<
    typeof vi.fn<(email: string, password: string, displayName: string) => Promise<UserProfile>>
  >;

  beforeEach(async () => {
    registerSpy = vi.fn();
    mockAuth = {
      currentUser: signal<UserProfile | null>(null),
      isAuthenticated: signal(false),
      token: signal<string | null>(null),
      login: vi.fn(),
      register: registerSpy,
      logout: vi.fn(),
      loginAsDemo: vi.fn(),
      me: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [SignupPage],
      providers: [
        provideRouter([]),
        { provide: AUTH_API, useValue: mockAuth },
      ],
    }).compileComponents();
  });

  it('blocks submission when required fields are invalid', async () => {
    const fixture = TestBed.createComponent(SignupPage);
    fixture.detectChanges();

    await fixture.componentInstance.onSubmit();
    fixture.detectChanges();

    expect(registerSpy).not.toHaveBeenCalled();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Veuillez saisir votre nom complet.');
    expect(el.textContent).toContain('Veuillez saisir une adresse email valide.');
  });

  it('shows mismatch error when password and confirmPassword differ', async () => {
    const fixture = TestBed.createComponent(SignupPage);
    fixture.detectChanges();

    const page = fixture.componentInstance as unknown as {
      form: {
        setValue: (v: {
          displayName: string;
          email: string;
          password: string;
          confirmPassword: string;
        }) => void;
      };
      onSubmit: () => Promise<void>;
    };

    page.form.setValue({
      displayName: 'Amira Benali',
      email: 'amira@namib.org',
      password: 'password123',
      confirmPassword: 'differentPassword',
    });

    await page.onSubmit();
    fixture.detectChanges();

    expect(registerSpy).not.toHaveBeenCalled();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Les mots de passe ne correspondent pas.');
  });

  it('displays conflict error under email field on HTTP 409', async () => {
    registerSpy.mockRejectedValue(
      new HttpErrorResponse({
        status: 409,
        statusText: 'Conflict',
        error: {
          title: 'Conflit métier',
          status: 409,
          detail: 'Cet email est déjà utilisé',
        },
      })
    );

    const fixture = TestBed.createComponent(SignupPage);
    fixture.detectChanges();

    const page = fixture.componentInstance as unknown as {
      form: {
        setValue: (v: {
          displayName: string;
          email: string;
          password: string;
          confirmPassword: string;
        }) => void;
      };
      onSubmit: () => Promise<void>;
    };

    page.form.setValue({
      displayName: 'Amira Benali',
      email: 'explorer@namib.org',
      password: 'password123',
      confirmPassword: 'password123',
    });

    await page.onSubmit();
    fixture.detectChanges();

    expect(registerSpy).toHaveBeenCalledWith('explorer@namib.org', 'password123', 'Amira Benali');
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Cet email est déjà utilisé');
  });

  it('navigates to /dashboard after successful signup', async () => {
    const router = TestBed.inject(Router);
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    registerSpy.mockResolvedValue({
      id: 'u-10',
      name: 'Amira Benali',
      email: 'amira@namib.org',
      role: 'EXPLORER',
      initials: 'AB',
      simulated: false,
    } satisfies UserProfile);

    const fixture = TestBed.createComponent(SignupPage);
    fixture.detectChanges();

    const page = fixture.componentInstance as unknown as {
      form: {
        setValue: (v: {
          displayName: string;
          email: string;
          password: string;
          confirmPassword: string;
        }) => void;
      };
      onSubmit: () => Promise<void>;
    };

    page.form.setValue({
      displayName: 'Amira Benali',
      email: 'amira@namib.org',
      password: 'password123',
      confirmPassword: 'password123',
    });

    await page.onSubmit();

    expect(registerSpy).toHaveBeenCalledWith('amira@namib.org', 'password123', 'Amira Benali');
    expect(navigateSpy).toHaveBeenCalledWith(['/dashboard']);
  });

  it('maps 400 ProblemDetail field errors onto form controls', async () => {
    registerSpy.mockRejectedValue(
      new HttpErrorResponse({
        status: 400,
        statusText: 'Bad Request',
        error: {
          title: 'Erreur de validation',
          status: 400,
          errors: {
            password: 'Le mot de passe doit contenir au moins 8 caractères',
          },
        },
      })
    );

    const fixture = TestBed.createComponent(SignupPage);
    fixture.detectChanges();

    const page = fixture.componentInstance as unknown as {
      form: {
        setValue: (v: {
          displayName: string;
          email: string;
          password: string;
          confirmPassword: string;
        }) => void;
      };
      onSubmit: () => Promise<void>;
    };

    page.form.setValue({
      displayName: 'Amira Benali',
      email: 'amira@namib.org',
      password: 'password123',
      confirmPassword: 'password123',
    });

    await page.onSubmit();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Le mot de passe doit contenir au moins 8 caractères');
  });
});
