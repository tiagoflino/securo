import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Layers, Pencil, Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'

import { CategoryIcon } from '@/components/category-icon'
import { ColorField } from '@/components/color-field'
import { DeleteConfirmationDialog } from '@/components/delete-confirmation-dialog'
import { IconPicker } from '@/components/icon-picker'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { assetClasses as assetClassesApi } from '@/lib/api'
import { assignedTargetPercentage, targetPercentage } from '@/lib/asset-classes'
import { assetErrorMessage } from '@/lib/asset-error-message'
import { formatCurrency } from '@/lib/format'
import type { AssetClass, AssetClassAllocation } from '@/types'

const DEFAULT_CLASS_COLOR = '#0EA5E9'
const DEFAULT_CLASS_ICON = 'layers'

function percentageLabel(value: number): string {
  return `${value.toFixed(value % 1 === 0 ? 0 : 2)}%`
}

function barWidth(value: number): string {
  return `${Math.max(0, Math.min(100, value))}%`
}

interface AssetClassAllocationCardProps {
  allocation: AssetClassAllocation | undefined
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  currency: string
  locale: string
  mask: (value: string) => string
  canWrite: boolean
  onManage: () => void
}

/**
 * Current allocation against the workspace's optional class targets.
 * "Unclassified" is a real slice so every displayed percentage reconciles
 * with the whole portfolio.
 */
export function AssetClassAllocationCard({
  allocation,
  isLoading,
  isError,
  onRetry,
  currency,
  locale,
  mask,
  canWrite,
  onManage,
}: AssetClassAllocationCardProps) {
  const { t } = useTranslation()
  const classes = allocation?.classes ?? []
  const assigned = assignedTargetPercentage(classes)
  const remaining = Math.max(0, 100 - assigned)

  if (!isLoading && !isError && !allocation) return null

  return (
    <section className="rounded-xl border border-border bg-card shadow-sm" data-testid="asset-classes-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex min-w-0 items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Layers size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-foreground">{t('assets.assetClassesTitle')}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">{t('assets.assetClassesDescription')}</p>
          </div>
        </div>
        {canWrite && (
          <Button type="button" variant="outline" size="sm" onClick={onManage}>
            <Pencil size={14} className="me-1.5" />
            {t('assets.assetClassesManage')}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-12 rounded-lg" />
          ))}
        </div>
      ) : isError ? (
        <div role="status" className="flex items-center justify-between gap-3 px-4 py-4 text-sm">
          <span className="text-muted-foreground">{t('assets.assetClassesLoadError')}</span>
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {t('common.retry')}
          </Button>
        </div>
      ) : classes.length === 0 && !(allocation?.total_value_primary ?? 0) ? (
        <div className="px-4 py-6 text-center">
          <p className="text-sm text-muted-foreground">{t('assets.assetClassesEmpty')}</p>
          {canWrite && (
            <Button type="button" size="sm" className="mt-3" onClick={onManage}>
              <Plus size={14} className="me-1.5" />
              {t('assets.assetClassNew')}
            </Button>
          )}
        </div>
      ) : (
        <>
          <div className="divide-y divide-border">
            {classes.map((item) => {
              const target = targetPercentage(item)
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                  data-testid="asset-class-allocation-row"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <CategoryIcon icon={item.icon} color={item.color} size="sm" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{item.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {t('assets.assetClassCount', { count: item.asset_count })}
                      </div>
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-sm font-semibold tabular-nums text-foreground">
                      {mask(formatCurrency(item.current_value_primary, currency, locale))}
                    </div>
                    <div className="text-[11px] tabular-nums text-muted-foreground">
                      {t('assets.assetClassActual', { percentage: percentageLabel(item.actual_percentage) })}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 sm:min-w-28 sm:text-end">
                    <div className="text-xs font-medium tabular-nums text-foreground">
                      {target == null
                        ? t('assets.assetClassesNoTarget')
                        : t('assets.assetClassTarget', { percentage: percentageLabel(target) })}
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full"
                        style={{ width: barWidth(item.actual_percentage), backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                </div>
              )
            })}

            {(allocation?.unclassified_percentage ?? 0) > 0 && (
              <div
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 bg-muted/20 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
                data-testid="asset-class-unclassified-row"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <CategoryIcon icon="circle-help" color="#6B7280" size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-foreground">{t('assets.assetClassesUnclassified')}</div>
                    <div className="text-[11px] text-muted-foreground">{t('assets.assetClassesUnclassifiedHint')}</div>
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-sm font-semibold tabular-nums text-foreground">
                    {mask(formatCurrency(allocation?.unclassified_value_primary ?? 0, currency, locale))}
                  </div>
                  <div className="text-[11px] tabular-nums text-muted-foreground">
                    {t('assets.assetClassActual', {
                      percentage: percentageLabel(allocation?.unclassified_percentage ?? 0),
                    })}
                  </div>
                </div>
                <div className="col-span-2 text-xs text-muted-foreground sm:col-span-1 sm:min-w-28 sm:text-end">
                  {t('assets.assetClassesNoTarget')}
                </div>
              </div>
            )}
          </div>

          {classes.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2 text-[11px] text-muted-foreground">
              <span>{t('assets.assetClassesTargetAssigned', { percentage: percentageLabel(assigned) })}</span>
              {remaining > 0 && (
                <span>{t('assets.assetClassesTargetRemaining', { percentage: percentageLabel(remaining) })}</span>
              )}
            </div>
          )}
        </>
      )}
    </section>
  )
}

interface AssetClassSelectProps {
  value: string
  classes: AssetClass[]
  disabled?: boolean
  id?: string
  onChange: (value: string | null) => void
}

export function AssetClassSelect({ value, classes, disabled, id, onChange }: AssetClassSelectProps) {
  const { t } = useTranslation()
  return (
    <select
      className="w-full rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
      value={value}
      id={id}
      disabled={disabled}
      aria-label={t('assets.assetClassAssignmentLabel')}
      onChange={(event) => onChange(event.target.value || null)}
    >
      <option value="">{t('assets.assetClassNone')}</option>
      {classes.map((item) => (
        <option key={item.id} value={item.id}>{item.name}</option>
      ))}
    </select>
  )
}

interface AssetClassManagerDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  classes: AssetClass[]
}

interface ClassForm {
  id: string | null
  name: string
  icon: string
  color: string
  target: string
}

function blankForm(): ClassForm {
  return {
    id: null,
    name: '',
    icon: DEFAULT_CLASS_ICON,
    color: DEFAULT_CLASS_COLOR,
    target: '',
  }
}

export function AssetClassManagerDialog({
  open,
  onOpenChange,
  classes,
}: AssetClassManagerDialogProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [form, setForm] = useState<ClassForm | null>(null)
  const [colorValid, setColorValid] = useState(true)
  const [deleting, setDeleting] = useState<AssetClass | null>(null)

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['asset-classes'] })
    queryClient.invalidateQueries({ queryKey: ['assets'] })
  }

  const createMutation = useMutation({
    mutationFn: (item: ClassForm) => assetClassesApi.create({
      name: item.name.trim(),
      icon: item.icon,
      color: item.color,
      target_percentage: item.target === '' ? null : Number(item.target),
    }),
    onSuccess: () => {
      refresh()
      setForm(null)
      toast.success(t('assets.assetClassCreated'))
    },
    onError: (error) => toast.error(assetErrorMessage(error, t('common.error'))),
  })

  const updateMutation = useMutation({
    mutationFn: (item: ClassForm) => assetClassesApi.update(item.id!, {
      name: item.name.trim(),
      icon: item.icon,
      color: item.color,
      target_percentage: item.target === '' ? null : Number(item.target),
    }),
    onSuccess: () => {
      refresh()
      setForm(null)
      toast.success(t('assets.assetClassUpdated'))
    },
    onError: (error) => toast.error(assetErrorMessage(error, t('common.error'))),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => assetClassesApi.delete(id),
    onSuccess: () => {
      refresh()
      setDeleting(null)
      toast.success(t('assets.assetClassDeleted'))
    },
    onError: (error) => toast.error(assetErrorMessage(error, t('common.error'))),
  })

  const otherTargets = useMemo(
    () => classes.reduce(
      (total, item) => total + (item.id === form?.id ? 0 : (targetPercentage(item) ?? 0)),
      0,
    ),
    [classes, form?.id],
  )
  const availableTarget = Math.max(0, 100 - otherTargets)
  const parsedTarget = form?.target === '' ? null : Number(form?.target)
  const targetTooHigh = parsedTarget != null
    && (!Number.isFinite(parsedTarget) || parsedTarget < 0 || parsedTarget > availableTarget + 0.0001)
  const formPending = createMutation.isPending || updateMutation.isPending

  const changeOpen = (nextOpen: boolean) => {
    if (!nextOpen && formPending) return
    if (!nextOpen) {
      setForm(null)
      setDeleting(null)
    }
    onOpenChange(nextOpen)
  }

  const startEdit = (item: AssetClass) => {
    setColorValid(true)
    setForm({
      id: item.id,
      name: item.name,
      icon: item.icon,
      color: item.color,
      target: item.target_percentage == null ? '' : String(Number(item.target_percentage)),
    })
  }

  const save = () => {
    if (!form || !form.name.trim() || !colorValid || targetTooHigh) return
    if (form.id) updateMutation.mutate(form)
    else createMutation.mutate(form)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl" showCloseButton={!formPending}>
          <DialogHeader>
            <DialogTitle>{t('assets.assetClassesManage')}</DialogTitle>
            <DialogDescription>{t('assets.assetClassesDescription')}</DialogDescription>
          </DialogHeader>

          {form ? (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="asset-class-name">{t('assets.name')}</Label>
                <Input
                  id="asset-class-name"
                  value={form.name}
                  maxLength={100}
                  placeholder={t('assets.assetClassNamePlaceholder')}
                  onChange={(event) => setForm({ ...form, name: event.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="asset-class-target">{t('assets.assetClassTargetLabel')}</Label>
                  <div className="relative">
                    <Input
                      id="asset-class-target"
                      type="number"
                      min="0"
                      max="100"
                      step="0.01"
                      value={form.target}
                      className="pe-8"
                      aria-invalid={targetTooHigh}
                      onChange={(event) => setForm({ ...form, target: event.target.value })}
                    />
                    <span className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">%</span>
                  </div>
                  <p className={`text-xs ${targetTooHigh ? 'text-destructive' : 'text-muted-foreground'}`}>
                    {targetTooHigh
                      ? t('assets.assetClassTargetTooHigh', { available: percentageLabel(availableTarget) })
                      : t('assets.assetClassTargetHint', { available: percentageLabel(availableTarget) })}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label>{t('groups.color')}</Label>
                  <ColorField
                    value={form.color}
                    onChange={(color) => setForm({ ...form, color })}
                    onValidityChange={setColorValid}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t('groups.icon')}</Label>
                <IconPicker
                  value={form.icon}
                  color={form.color}
                  onChange={(icon) => setForm({ ...form, icon })}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setForm(null)} disabled={formPending}>
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  onClick={save}
                  disabled={!form.name.trim() || !colorValid || targetTooHigh || formPending}
                >
                  {t('common.save')}
                </Button>
              </DialogFooter>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-muted-foreground">
                  {t('assets.assetClassesTargetAssigned', { percentage: percentageLabel(assignedTargetPercentage(classes)) })}
                </p>
                <Button type="button" size="sm" onClick={() => {
                  setColorValid(true)
                  setForm(blankForm())
                }}>
                  <Plus size={14} className="me-1.5" />
                  {t('assets.assetClassNew')}
                </Button>
              </div>

              {classes.length === 0 ? (
                <p className="rounded-lg border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
                  {t('assets.assetClassesEmpty')}
                </p>
              ) : (
                <div className="divide-y divide-border rounded-lg border border-border">
                  {classes.map((item) => (
                    <div key={item.id} className="flex items-center gap-3 px-3 py-2.5">
                      <CategoryIcon icon={item.icon} color={item.color} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-medium text-foreground">{item.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {t('assets.assetClassCount', { count: item.asset_count })}
                          {' · '}
                          {targetPercentage(item) == null
                            ? t('assets.assetClassesNoTarget')
                            : t('assets.assetClassTarget', {
                                percentage: percentageLabel(targetPercentage(item)!),
                              })}
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${t('common.edit')}: ${item.name}`}
                        onClick={() => startEdit(item)}
                      >
                        <Pencil size={15} />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`${t('common.delete')}: ${item.name}`}
                        onClick={() => setDeleting(item)}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
                  {t('common.close')}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <DeleteConfirmationDialog
        open={!!deleting}
        title={t('assets.assetClassDeleteTitle')}
        description={t('assets.assetClassDeleteDescription', { name: deleting?.name })}
        isPending={deleteMutation.isPending}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && deleteMutation.mutate(deleting.id)}
      />
    </>
  )
}
