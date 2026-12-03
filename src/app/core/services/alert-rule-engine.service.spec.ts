import { AlertRule } from '../models';
import { AlertRuleEngineService } from './alert-rule-engine.service';

describe('AlertRuleEngineService', () => {
  let engine: AlertRuleEngineService;

  const sampleRules: AlertRule[] = [
    {
      id: 'storm',
      level: 'WARNING',
      type: 'TEMPERATURE_ALERT',
      title: 'Orage',
      conditions: { all: [{ field: 'weather.gust3h', op: '>', value: 60 }] },
      message: 'Risque orage',
      recommendedAction: 'Sécuriser le camp',
    },
    {
      id: 'heatstroke',
      level: 'CRITICAL',
      type: 'HEALTH_ALERT',
      title: 'Coup de chaleur',
      conditions: {
        all: [
          { field: 'physio.bodyTemp', op: '>', value: 38.5 },
          { field: 'camp.temp', op: '>', value: 45 },
        ],
      },
      message: 'Risque coup de chaleur',
      recommendedAction: 'Chercher l ombre',
    },
    {
      id: 'low_battery_robot',
      level: 'WARNING',
      type: 'BATTERY_ALERT',
      title: 'Batterie robot faible',
      conditions: {
        any: [
          { field: 'robots.qrx16.battery', op: '<=', value: 20 },
          { field: 'robots.ch2019.battery', op: '<', value: 20 },
        ],
      },
      message: 'Risque batterie faible',
      recommendedAction: 'Recharger',
    },
    {
      id: 'snake_detected',
      level: 'CRITICAL',
      type: 'ROBOT_ALERT',
      title: 'Serpent',
      conditions: {
        all: [{ field: 'robots.ch2019.snakeDetected', op: '==', value: true }],
      },
      message: 'Risque faune',
      recommendedAction: 'Éviter la zone',
    },
  ];

  beforeEach(() => {
    engine = new AlertRuleEngineService();
  });

  it('évalue correctement les conditions ALL et trie CRITICAL avant WARNING', () => {
    const context = {
      physio: { bodyTemp: 38.9 },
      camp: { temp: 46.2 },
      weather: { gust3h: 65 },
      robots: { qrx16: { battery: 75 }, ch2019: { battery: 60, snakeDetected: false } },
    };

    const triggered = engine.evaluateRules(sampleRules, context, 10, 1_000_000);
    expect(triggered.map((r) => r.id)).toEqual(['heatstroke', 'storm']);
    expect(triggered[0].level).toBe('CRITICAL');
  });

  it('évalue correctement les conditions ANY', () => {
    const context = {
      robots: { qrx16: { battery: 20 }, ch2019: { battery: 80 } },
    };
    const triggered = engine.evaluateRules(sampleRules, context, 10, 1_000_000);
    expect(triggered.map((r) => r.id)).toEqual(['low_battery_robot']);
  });

  it('applique la durée anti-répétition puis autorise un nouveau déclenchement', () => {
    const context = {
      robots: { ch2019: { snakeDetected: true } },
    };
    const first = engine.evaluateRules(sampleRules, context, 10, 1_000_000);
    expect(first.length).toBe(1);

    // 5 minutes plus tard -> bloqué par anti-répétition
    const second = engine.evaluateRules(sampleRules, context, 10, 1_000_000 + 5 * 60_000);
    expect(second.length).toBe(0);

    // 11 minutes plus tard -> autorisé à nouveau
    const third = engine.evaluateRules(sampleRules, context, 10, 1_000_000 + 11 * 60_000);
    expect(third.length).toBe(1);
  });

  it('gère les champs manquants sans lever d exception', () => {
    const triggered = engine.evaluateRules(sampleRules, {}, 10, 1_000_000);
    expect(triggered).toEqual([]);
  });
});
