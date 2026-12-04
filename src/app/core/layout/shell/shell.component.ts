import { A11yModule } from '@angular/cdk/a11y';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  ConnectivityIndicatorComponent,
  DataStateBadgeComponent,
  StatusBadgeComponent,
} from '../../../shared/components';
import { environment } from '../../../../environments/environment';
import { ALERTS_API, AUTH_API, EXPEDITION_API } from '../../api/api-tokens';
import { UserRole } from '../../models';
import { AlertSoundService } from '../../services/alert-sound.service';
import { ThemeService } from '../../services/theme.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;
  roles?: UserRole[];
}

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [
    A11yModule,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatMenuModule,
    MatTooltipModule,
    ConnectivityIndicatorComponent,
    StatusBadgeComponent,
    DataStateBadgeComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
})
export class ShellComponent {
  protected readonly expeditionApi = inject(EXPEDITION_API);
  protected readonly alertsApi = inject(ALERTS_API);
  protected readonly authApi = inject(AUTH_API);
  protected readonly soundService = inject(AlertSoundService);
  protected readonly themeService = inject(ThemeService);
  private readonly router = inject(Router);

  protected readonly demoToolsEnabled = environment.demoTools;
  protected readonly useMocks = environment.useMocks;

  protected readonly sidebarCollapsed = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly notificationsOpen = signal(false);

  protected readonly expedition = this.expeditionApi.expedition;
  protected readonly user = computed(
    () =>
      this.authApi.currentUser() ?? {
        id: 'guest',
        name: 'Invité',
        email: '',
        role: 'EXPLORER' as const,
        initials: '?',
        simulated: false,
      }
  );
  protected readonly alerts = this.alertsApi.activeAlerts;
  protected readonly alertsCount = computed(() => this.alerts().length);
  protected readonly criticalModalAlert = this.alertsApi.criticalUnacknowledged;
  protected readonly localTime = signal<string>(
    new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' }).format(new Date())
  );

  private readonly allNavItems: NavItem[] = [
    { label: 'Cockpit', route: '/dashboard', icon: 'dashboard' },
    { label: 'Carte', route: '/map', icon: 'map' },
    { label: 'Météo', route: '/weather', icon: 'wb_sunny' },
    { label: 'Santé', route: '/health', icon: 'monitor_heart' },
    { label: 'Vigilance', route: '/vigilance', icon: 'psychology' },
    { label: 'Alertes', route: '/alerts', icon: 'notifications_active' },
    { label: 'Ressources', route: '/resources', icon: 'water_drop' },
    { label: 'Sorties & Checklist', route: '/outings', icon: 'hiking' },
    { label: 'Robots', route: '/robots', icon: 'smart_toy' },
    { label: 'QG', route: '/remote', icon: 'support_agent', roles: ['REMOTE_OPERATOR', 'ADMIN'] },
    { label: 'Démo', route: '/demo', icon: 'science', roles: ['ADMIN'] },
    { label: 'Réglages', route: '/settings', icon: 'settings' },
  ];

  protected readonly visibleNavItems = computed(() => {
    const role = this.user().role;
    return this.allNavItems.filter((item) => {
      if (item.route === '/demo' && !this.demoToolsEnabled) {
        return false;
      }
      return !item.roles || item.roles.includes(role);
    });
  });

  protected readonly roleLabel = computed(() => {
    switch (this.user().role) {
      case 'ADMIN':
        return 'Administrateur';
      case 'REMOTE_OPERATOR':
        return 'Opérateur QG';
      default:
        return 'Explorateur';
    }
  });

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  toggleDrawer(): void {
    this.drawerOpen.update((v) => !v);
  }

  closeDrawer(): void {
    this.drawerOpen.set(false);
  }

  toggleNotifications(): void {
    this.notificationsOpen.update((v) => !v);
  }

  closeNotifications(): void {
    this.notificationsOpen.set(false);
  }

  switchRole(role: UserRole): void {
    if (environment.useMocks) {
      this.authApi.loginAsDemo(role);
    }
  }

  logout(): void {
    this.authApi.logout();
    void this.router.navigate(['/login']);
  }

  goToLogin(): void {
    void this.router.navigate(['/login']);
  }

  goToAlerts(): void {
    this.notificationsOpen.set(false);
    void this.router.navigate(['/alerts']);
  }

  acknowledgeCritical(id: string): void {
    this.alertsApi.acknowledgeAlert(id);
  }

  formatTime(iso: string): string {
    return new Intl.DateTimeFormat('fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  }
}
