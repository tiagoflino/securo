import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'

import {
  AssetClassAllocationCard,
  AssetClassManagerDialog,
  AssetClassSelect,
} from '@/components/asset-classes'
import { assignedTargetPercentage } from '@/lib/asset-classes'
import { formatCurrency } from '@/lib/format'
import { renderWithProviders, t } from '@/test/utils'
import type { AssetClass, AssetClassAllocation } from '@/types'

const api = vi.hoisted(() => ({
  assetClasses: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))

vi.mock('@/lib/api', () => api)
vi.mock('sonner', () => ({ toast }))

const equities: AssetClass = {
  id: 'class-equities',
  user_id: 'user-1',
  name: 'Equities',
  icon: 'trending-up',
  color: '#0EA5E9',
  target_percentage: '70.00',
  position: 0,
  source: 'manual',
  asset_count: 3,
  current_value_primary: 650,
  actual_percentage: 65,
}

const fixedIncome: AssetClass = {
  ...equities,
  id: 'class-fixed-income',
  name: 'Fixed income',
  icon: 'landmark',
  color: '#22C55E',
  target_percentage: '20.00',
  position: 1,
  asset_count: 1,
  current_value_primary: 250,
  actual_percentage: 25,
}

const allocation: AssetClassAllocation = {
  classes: [equities, fixedIncome],
  total_value_primary: 1000,
  unclassified_value_primary: 100,
  unclassified_percentage: 10,
}

const cardProps = {
  allocation,
  isLoading: false,
  isError: false,
  onRetry: vi.fn(),
  currency: 'BRL',
  locale: 'en-US',
  mask: (value: string) => value,
  canWrite: true,
  onManage: vi.fn(),
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('AssetClassAllocationCard', () => {
  it('shows actual allocation, targets and every unclassified holding', () => {
    renderWithProviders(<AssetClassAllocationCard {...cardProps} />)

    expect(screen.getByRole('heading', { name: t('assets.assetClassesTitle') })).toBeVisible()
    expect(screen.getByText('Equities')).toBeVisible()
    expect(screen.getByText('Fixed income')).toBeVisible()
    expect(screen.getByText(t('assets.assetClassActual', { percentage: '65%' }))).toBeVisible()
    expect(screen.getByText(t('assets.assetClassTarget', { percentage: '70%' }))).toBeVisible()
    expect(screen.getByTestId('asset-class-unclassified-row')).toHaveTextContent(
      t('assets.assetClassesUnclassified'),
    )
    expect(screen.getByTestId('asset-class-unclassified-row')).toHaveTextContent(
      formatCurrency(100, 'BRL', 'en-US'),
    )
    expect(screen.getByText(t('assets.assetClassesTargetAssigned', { percentage: '90%' }))).toBeVisible()
    expect(screen.getByText(t('assets.assetClassesTargetRemaining', { percentage: '10%' }))).toBeVisible()
  })

  it('sums only explicit targets', () => {
    expect(assignedTargetPercentage([equities, { ...fixedIncome, target_percentage: null }])).toBe(70)
  })

  it('only offers management to a writer', () => {
    const { rerender } = renderWithProviders(<AssetClassAllocationCard {...cardProps} canWrite={false} />)
    expect(screen.queryByRole('button', { name: t('assets.assetClassesManage') })).not.toBeInTheDocument()

    rerender(<AssetClassAllocationCard {...cardProps} canWrite />)
    expect(screen.getByRole('button', { name: t('assets.assetClassesManage') })).toBeVisible()
  })
})

describe('AssetClassSelect', () => {
  it('keeps an explicit no-class choice and lists the workspace classes', async () => {
    const onChange = vi.fn()
    const { user } = renderWithProviders(
      <AssetClassSelect value={equities.id} classes={allocation.classes} onChange={onChange} />,
    )

    const select = screen.getByRole('combobox', { name: t('assets.assetClassAssignmentLabel') })
    expect(select).toHaveValue(equities.id)
    expect(within(select).getByRole('option', { name: t('assets.assetClassNone') })).toBeVisible()
    expect(within(select).getByRole('option', { name: 'Fixed income' })).toBeVisible()

    await user.selectOptions(select, '')
    expect(onChange).toHaveBeenCalledWith(null)
  })
})

describe('AssetClassManagerDialog', () => {
  it('creates a class with its optional target', async () => {
    api.assetClasses.create.mockResolvedValue({ ...equities, id: 'class-new', name: 'Cash' })
    const { user } = renderWithProviders(
      <AssetClassManagerDialog open onOpenChange={() => {}} classes={[]} />,
    )

    await user.click(screen.getByRole('button', { name: t('assets.assetClassNew') }))
    await user.type(screen.getByLabelText(t('assets.name')), 'Cash')
    await user.type(screen.getByLabelText(t('assets.assetClassTargetLabel')), '10')
    await user.click(screen.getByRole('button', { name: t('common.save') }))

    await waitFor(() => expect(api.assetClasses.create).toHaveBeenCalledWith({
      name: 'Cash',
      icon: 'layers',
      color: '#0EA5E9',
      target_percentage: 10,
    }))
    expect(toast.success).toHaveBeenCalledWith(t('assets.assetClassCreated'))
  })

  it('blocks a target above the space left by the other classes', async () => {
    const { user } = renderWithProviders(
      <AssetClassManagerDialog open onOpenChange={() => {}} classes={[equities]} />,
    )

    await user.click(screen.getByRole('button', { name: t('assets.assetClassNew') }))
    await user.type(screen.getByLabelText(t('assets.name')), 'Cash')
    await user.type(screen.getByLabelText(t('assets.assetClassTargetLabel')), '31')

    expect(screen.getByRole('button', { name: t('common.save') })).toBeDisabled()
    expect(screen.getByText(t('assets.assetClassTargetTooHigh', { available: '30%' }))).toBeVisible()
    expect(api.assetClasses.create).not.toHaveBeenCalled()
  })

  it('edits a class without sending the fields it did not change separately', async () => {
    api.assetClasses.update.mockResolvedValue({ ...equities, name: 'Global equities' })
    const { user } = renderWithProviders(
      <AssetClassManagerDialog open onOpenChange={() => {}} classes={[equities]} />,
    )

    await user.click(screen.getByRole('button', { name: `${t('common.edit')}: Equities` }))
    const name = screen.getByLabelText(t('assets.name'))
    await user.clear(name)
    await user.type(name, 'Global equities')
    await user.click(screen.getByRole('button', { name: t('common.save') }))

    await waitFor(() => expect(api.assetClasses.update).toHaveBeenCalledWith('class-equities', {
      name: 'Global equities',
      icon: 'trending-up',
      color: '#0EA5E9',
      target_percentage: 70,
    }))
    expect(toast.success).toHaveBeenCalledWith(t('assets.assetClassUpdated'))
  })

  it('confirms before deleting a class', async () => {
    api.assetClasses.delete.mockResolvedValue(undefined)
    const { user } = renderWithProviders(
      <AssetClassManagerDialog open onOpenChange={() => {}} classes={[equities]} />,
    )

    await user.click(screen.getByRole('button', { name: `${t('common.delete')}: Equities` }))
    expect(api.assetClasses.delete).not.toHaveBeenCalled()

    const dialogs = screen.getAllByRole('dialog')
    await user.click(within(dialogs.at(-1)!).getByRole('button', { name: t('common.delete') }))

    await waitFor(() => expect(api.assetClasses.delete).toHaveBeenCalledWith('class-equities'))
    expect(toast.success).toHaveBeenCalledWith(t('assets.assetClassDeleted'))
  })
})
