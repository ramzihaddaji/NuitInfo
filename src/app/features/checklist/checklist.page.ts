import { ChangeDetectionStrategy, Component } from '@angular/core';
import { EmptyStateComponent, SectionHeaderComponent } from '../../shared/components';

@Component({
  selector: 'app-checklist-page',
  standalone: true,
  imports: [SectionHeaderComponent, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-section-header
      title="Checklist de mission"
      subtitle="Tâches du jour et vérifications de départ (Lot 5)"
    />
    <app-empty-state
      icon="checklist"
      title="Module Checklist (Lot 5)"
      message="Les listes de vérification (eau, GPS, radio, robots, énergie) avec CRUD et filtres seront intégrées au Lot 5."
    />
  `,
})
export class ChecklistPage {}
