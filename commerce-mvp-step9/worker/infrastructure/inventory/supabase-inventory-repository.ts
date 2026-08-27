import { createClient } from '@supabase/supabase-js'
import type { InventoryRepository } from '../../application/inventory/repository'

type InStockRow = {
  variant_id: string
  in_stock: boolean
}

/**
 * Reads availability through `public.variants_in_stock`, the only inventory read
 * path granted to client roles. The inventory tables themselves carry no
 * anon/authenticated privileges, so exact stock counts never leave the server.
 */
export function createSupabaseInventoryRepository(
  supabaseUrl: string,
  supabaseAnonKey: string,
): InventoryRepository {
  const client = createClient(supabaseUrl, supabaseAnonKey)

  return {
    async findInStockVariantIds(variantIds: readonly string[]): Promise<string[]> {
      if (variantIds.length === 0) {
        return []
      }

      const { data, error } = await client.rpc('variants_in_stock', { p_variant_ids: [...variantIds] })

      if (error) throw new Error(`Failed to read variant availability: ${error.message}`)

      // `shared/types/database.types.ts` is still the generated-types placeholder
      // (`Database = never`), so the RPC result is not inferable yet. Regenerating
      // types with `pnpm db:types` makes this cast unnecessary.
      const rows = (data ?? []) as InStockRow[]

      return rows.filter((row) => row.in_stock).map((row) => row.variant_id)
    },
  }
}
