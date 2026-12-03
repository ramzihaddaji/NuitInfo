import { BaseEntity } from './common.model';

export type AlertType =
  | 'HEALTH_ALERT'
  | 'TEMPERATURE_ALERT'
  | 'WATER_ALERT'
  | 'BATTERY_ALERT'
  | 'ROBOT_ALERT'
  | 'GPS_ALERT'
  | 'EMERGENCY_SOS';

export type AlertSeverity = 'INFO' | 'WARNING' | 'CRITICAL';

export type AlertWorkflowStatus = 'ACTIVE' | 'ACKNOWLEDGED' | 'RESOLVED';

export interface Alert extends BaseEntity {
  ruleId?: string;
  type: AlertType;
  severity: AlertSeverity;
  status: AlertWorkflowStatus;
  title: string;
  message: string;
  recommendedAction?: string;
  sourceLabel: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export type RuleOperator = '>' | '>=' | '<' | '<=' | '==' | '!=';

export interface RuleConditionLeaf {
  field: string;
  op: RuleOperator;
  value: number | string | boolean;
}

export interface RuleConditionGroup {
  all?: Array<RuleConditionLeaf | RuleConditionGroup>;
  any?: Array<RuleConditionLeaf | RuleConditionGroup>;
}

export interface AlertRule {
  id: string;
  level: AlertSeverity;
  type: AlertType;
  title: string;
  conditions: RuleConditionGroup;
  message: string;
  recommendedAction: string;
}

export interface AlertSettings {
  soundEnabled: boolean;
  volume: number; // 0 to 1
  antiRepeatMinutes: number;
  browserNotificationsEnabled: boolean;
}
