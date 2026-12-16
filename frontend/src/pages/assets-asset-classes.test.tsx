import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'

import AssetsPage from '@/pages/assets'
import { renderWithProviders, t } from '@/test/utils'
import type { Asset, AssetClassAllocation } from '@/types'

const api = vi.hoisted(() => ({
  assets: {
    list: vi.fn(),
    archivedCount: vi.fn(),
    portfolioTrend: vi.fn(),
    portfolioInvested: vi.fn(),
    update: vi.fn(),
  },
  assetClasses: { list: vi.fn() },
  assetGroups: { list: vi.fn() },
  accounts: { list: vi.fn() },
  currencies: { list: vi.fn() },
  fxRates: { status: vi.fn() },
}))
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }))

vi.mock('@/lib/api', () => api)
vi.mock('sonner', () => ({ toast }))
vi.mock('@/hooks/use-display-locale', () => ({
  useDisplayLocale: () => 'en-US',
  useDateLocale: () => 'en-US',
}))
vi.mock('@/hooks/use-privacy-mode', () => ({
  usePrivacyMode: () => ({ mask: (value: string) => value, privacyMode: false }),
}))
vi.mock('@/hooks/use-timezone', () => ({ useEffectiveTimezone: () => 'UTC' }))
vi.mock('@/contexts/auth-context', () => ({
  useAuth: () => ({ user: { is_superuser: false, preferences: { currency_display: 'USD' } } }),
}))
vi.mock('@/contexts/workspace-context', () => ({
  useWorkspace: () => ({
    canWrite: true,
    canManage: false,
    current: { id: 'workspace-1', default_currency: 'BRL' },
  }),
}))
vi.mock('@/contexts/collection-filter-context', () => ({
  useCollectionFilter: () => ({ activeWalletIds: null }),
}))
vi.mock('@/lib/page-chat-context', () => ({
  useRegisterPageChatContext: () => {},
}))

const holding: Asset = {
  id: 'asset-1',
  user_id: 'user-1',
  name: 'Apple Inc.',
  type: 'stock',
  currency: 'USD',
  units: 2,
  valuation_method: 'market_price',
  purchase_date: null,
  purchase_price: null,
  sell_date: null,
  sell_price: null,
  is_sold: false,
  growth_type: null,
  growth_rate: null,
  growth_frequency: null,
  growth_start_date: null,
  is_archived: false,
  position: 0,
  current_value: 400,
  current_value_primary: 400,
  gain_loss: null,
  gain_loss_primary: null,
  value_count: 0,
  source: 'manual',
  connection_id: null,
  isin: null,
  maturity_date: null,
  group_id: null,
  asset_class_id: null,
  asset_class_source: null,
  ticker: 'AAPL',
  ticker_exchange: null,
  last_price: 200,
  last_price_at: null,
  logo_url: null,
  provider_value_date: null,
  average_price: 150,
  total_invested: 300,
  realized_gain: null,
  transaction_count: 1,
}

const allocation: AssetClassAllocation = {
  classes: [{
    id: 'class-equities',
    user_id: 'user-1',
    name: 'Equities',
    icon: 'trending-up',
    color: '#0EA5E9',
    target_percentage: '70.00',
    position: 0,
    source: 'manual',
    asset_count: 0,
    current_value_primary: 0,
    actual_percentage: 0,
  }],
  total_value_primary: 400,
  unclassified_value_primary: 400,
  unclassified_percentage: 100,
}

beforeEach(() => {
  vi.clearAllMocks()
  api.assets.list.mockResolvedValue([holding])
  api.assets.archivedCount.mockResolvedValue({ count: 0, by_wallet: {}, ungrouped: 0 })
  api.assets.portfolioTrend.mockResolvedValue({ assets: [], trend: [], total: 400 })
  api.assets.portfolioInvested.mockResolvedValue([])
  api.assets.update.mockResolvedValue({ ...holding, asset_class_id: 'class-equities' })
  api.assetClasses.list.mockResolvedValue(allocation)
  api.assetGroups.list.mockResolvedValue([])
  api.accounts.list.mockResolvedValue([])
  api.currencies.list.mockResolvedValue([])
  api.fxRates.status.mockResolvedValue({ configured: false })
})

describe('Asset classes on the Assets page', () => {
  it('shows the allocation card and assigns a holding without opening provider-owned edit controls', async () => {
    const { user } = renderWithProviders(<AssetsPage />)

    expect(await screen.findByText('Equities')).toBeVisible()
    expect(screen.getByTestId('asset-classes-card')).toBeVisible()
    expect(screen.getByTestId('asset-class-unclassified-row')).toHaveTextContent('$400.00')
    await user.click(await screen.findByText('Apple Inc.'))

    const select = await screen.findByRole('combobox', {
      name: t('assets.assetClassAssignmentLabel'),
    })
    expect(within(select).getByRole('option', { name: t('assets.assetClassNone') })).toBeVisible()
    await user.selectOptions(select, 'class-equities')

    await waitFor(() => expect(api.assets.update).toHaveBeenCalledWith(
      'asset-1',
      { asset_class_id: 'class-equities' },
    ))
    expect(toast.success).toHaveBeenCalledWith(t('assets.assetClassAssigned'))
  })
})
