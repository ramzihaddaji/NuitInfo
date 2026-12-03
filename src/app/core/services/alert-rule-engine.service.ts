import { Injectable } from '@angular/core';
import {
  AlertRule,
  AlertSeverity,
  RuleConditionGroup,
  RuleConditionLeaf,
  RuleOperator,
} from '../models';

const SEVERITY_PRIORITY: Record<AlertSeverity, number> = {
  CRITICAL: 3,
  WARNING: 2,
  INFO: 1,
};

@Injectable({ providedIn: 'root' })
export class AlertRuleEngineService {
  private readonly lastTriggeredMs = new Map<string, number>();

  /**
   * Évalue un ensemble de règles contre un contexte télémétrique typé.
   * Respecte la priorité CRITICAL > WARNING > INFO et l'anti-répétition.
   */
  evaluateRules(
    rules: AlertRule[],
    context: Record<string, unknown>,
    antiRepeatMinutes = 10,
    nowMs = Date.now()
  ): AlertRule[] {
    const cooldownMs = Math.max(0, antiRepeatMinutes) * 60_000;
    const matched: AlertRule[] = [];

    for (const rule of rules) {
      const last = this.lastTriggeredMs.get(rule.id);
      if (last !== undefined && nowMs - last < cooldownMs) {
        continue;
      }

      if (this.evaluateGroup(rule.conditions, context)) {
        this.lastTriggeredMs.set(rule.id, nowMs);
        matched.push(rule);
      }
    }

    return matched.sort(
      (a, b) => SEVERITY_PRIORITY[b.level] - SEVERITY_PRIORITY[a.level]
    );
  }

  resetCooldowns(): void {
    this.lastTriggeredMs.clear();
  }

  evaluateGroup(group: RuleConditionGroup, context: Record<string, unknown>): boolean {
    if (group.all && group.all.length > 0) {
      return group.all.every((node) => this.evaluateNode(node, context));
    }
    if (group.any && group.any.length > 0) {
      return group.any.some((node) => this.evaluateNode(node, context));
    }
    return false;
  }

  private evaluateNode(
    node: RuleConditionLeaf | RuleConditionGroup,
    context: Record<string, unknown>
  ): boolean {
    if ('field' in node) {
      return this.evaluateLeaf(node, context);
    }
    return this.evaluateGroup(node, context);
  }

  private evaluateLeaf(
    leaf: RuleConditionLeaf,
    context: Record<string, unknown>
  ): boolean {
    const actual = this.resolvePath(context, leaf.field);
    if (actual === undefined || actual === null) {
      return false;
    }
    return this.compare(actual, leaf.op, leaf.value);
  }

  private resolvePath(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((acc, key) => {
      if (acc !== null && typeof acc === 'object' && key in acc) {
        return (acc as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
  }

  private compare(
    actual: unknown,
    op: RuleOperator,
    expected: number | string | boolean
  ): boolean {
    switch (op) {
      case '>':
        return typeof actual === 'number' && typeof expected === 'number' && actual > expected;
      case '>=':
        return typeof actual === 'number' && typeof expected === 'number' && actual >= expected;
      case '<':
        return typeof actual === 'number' && typeof expected === 'number' && actual < expected;
      case '<=':
        return typeof actual === 'number' && typeof expected === 'number' && actual <= expected;
      case '==':
        return actual === expected;
      case '!=':
        return actual !== expected;
    }
  }
}
