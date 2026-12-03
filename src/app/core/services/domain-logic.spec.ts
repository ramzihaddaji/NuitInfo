import { isPositionStale } from './mock/mock-locations.service';
import { computeRecommendedWaterLiters, generateOutingPack } from './mock/mock-outings.service';
import { computeAutonomyDays, computeAutonomyHours } from './mock/mock-resources.service';
import { computeTaskStatus } from './mock/mock-tasks.service';
import { isVigilanceStale, validateVigilanceWeights } from './mock/mock-vigilance.service';

describe('Logique métier Explorer Assistant', () => {
  describe('Générateur de paquetage (Sorties)', () => {
    it('calcule correctement l eau recommandée selon durée, chaleur (>40°C) et difficulté', () => {
      // 4h, 35°C (pas de bonus), EASY (x1) => 4 * 0.5 * 1 = 2L
      expect(computeRecommendedWaterLiters(4, 35, 'EASY')).toBe(2);
      // 4h, 43°C (+0.25 bonus), EXTREME (x1.5) => 4 * 0.75 * 1.5 = 4.5L
      expect(computeRecommendedWaterLiters(4, 43, 'EXTREME')).toBe(4.5);
    });

    it('ajoute le kit QrX16 lorsque le mode WITH_QRX16 est choisi', () => {
      const packFoot = generateOutingPack(3, 38, 'MODERATE', 'ON_FOOT');
      const pack4x4 = generateOutingPack(3, 38, 'MODERATE', 'WITH_QRX16');
      expect(pack4x4.length).toBe(packFoot.length + 1);
      expect(pack4x4.some((i) => i.id === 'pk-qrx16')).toBe(true);
    });
  });

  describe('Calcul statut EN_RETARD (Tâches)', () => {
    it('retourne EN_RETARD si échéance dépassée et non FAIT', () => {
      const now = 1_000_000;
      const pastIso = new Date(now - 60_000).toISOString();
      const futureIso = new Date(now + 60_000).toISOString();

      expect(computeTaskStatus({ status: 'A_FAIRE', dueAt: pastIso }, now)).toBe('EN_RETARD');
      expect(computeTaskStatus({ status: 'A_FAIRE', dueAt: futureIso }, now)).toBe('A_FAIRE');
      expect(computeTaskStatus({ status: 'FAIT', dueAt: pastIso }, now)).toBe('FAIT');
    });
  });

  describe('Détection de données mobiles périmées', () => {
    it('détecte une position GPS ou un score de vigilance périmé', () => {
      const now = 1_000_000;
      const oldIso = new Date(now - 20 * 60_000).toISOString();
      const freshIso = new Date(now - 2 * 60_000).toISOString();

      expect(isPositionStale(oldIso, 15, now)).toBe(true);
      expect(isPositionStale(freshIso, 15, now)).toBe(false);
      expect(isVigilanceStale(oldIso, 5, now)).toBe(true);
      expect(isVigilanceStale(freshIso, 5, now)).toBe(false);
    });
  });

  describe('Calcul d autonomie des ressources', () => {
    it('calcule autonomie en heures et jours et gère la consommation nulle', () => {
      expect(computeAutonomyHours(12, 12)).toBe(24);
      expect(computeAutonomyDays(10, 2)).toBe(5);
      expect(computeAutonomyHours(10, 0)).toBeNull();
    });
  });

  describe('Validation des poids de vigilance', () => {
    it('accepte uniquement une somme égale à 100', () => {
      expect(
        validateVigilanceWeights({
          reaction: 35,
          activity: 25,
          gait: 15,
          alertResponsiveness: 15,
          physiology: 10,
        })
      ).toBe(true);

      expect(
        validateVigilanceWeights({
          reaction: 40,
          activity: 25,
          gait: 15,
          alertResponsiveness: 15,
          physiology: 10,
        })
      ).toBe(false);
    });
  });
});
