import { useQuery } from '@tanstack/react-query'

import { assetClasses as assetClassesApi } from '@/lib/api'
import type { AssetClassAllocation } from '@/types'

/** Shared allocation read for the Assets page and its dialogs. */
export function useAssetClasses() {
  return useQuery<AssetClassAllocation>({
    queryKey: ['asset-classes'],
    queryFn: () => assetClassesApi.list(),
  })
}
