import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AUTH_API } from '../api/api-tokens';
import { UserRole } from '../models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AUTH_API);
  const router = inject(Router);
  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login']);
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AUTH_API);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return true;
  }
  const role = auth.currentUser()?.role;
  return router.createUrlTree([role === 'REMOTE_OPERATOR' ? '/remote' : '/dashboard']);
};

export function roleGuard(allowedRoles: UserRole[]): CanActivateFn {
  return () => {
    const auth = inject(AUTH_API);
    const router = inject(Router);
    const user = auth.currentUser();
    if (!user) {
      return router.createUrlTree(['/login']);
    }
    if (allowedRoles.includes(user.role)) {
      return true;
    }
    return router.createUrlTree(['/dashboard']);
  };
}
