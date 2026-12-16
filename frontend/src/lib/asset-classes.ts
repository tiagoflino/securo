import type { AssetClass } from '@/types'

export function targetPercentage(item: AssetClass): number | null {
  if (item.target_percentage == null) return null
  const value = Number(item.target_percentage)
  return Number.isFinite(value) ? value : null
}

export function assignedTargetPercentage(classes: AssetClass[]): number {
  return classes.reduce((total, item) => total + (targetPercentage(item) ?? 0), 0)
}
