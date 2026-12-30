import type {Unit} from '../../domain/types';
import {t, type TFunction} from '../../i18n';

export function unitLabel(unit: Unit, translate: TFunction, count = 1): string {
  return unit === 'unit' || unit === 'pack' ? translate(`units.${unit}`, {count}) : unit;
}

export function formatQuantity(value: number, unit: Unit, translate: TFunction = t): string {
  return `${value} ${unitLabel(unit, translate, value)}`;
}
