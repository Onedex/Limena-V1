/**
 * Marketplace Adapter Architecture (Tahap Lanjutan).
 *
 * All external marketplace API integrations MUST be opt-in with official
 * partner credentials and explicit authorization. No adapter claims automatic
 * synchronization while its API credentials are unconfigured or pending approval.
 */

export type AdapterIntegrationStatus =
  | 'MANUAL_ONLY'
  | 'NOT_INTEGRATED'
  | 'CONFIGURED';

export interface MarketplaceAdapterStatus {
  providerCode: string;
  displayName: string;
  integrationStatus: AdapterIntegrationStatus;
  autoSyncSupported: boolean;
  requiresOfficialApiApproval: boolean;
  capabilities: {
    listingSync: boolean;
    priceUpdate: boolean;
    orderPull: boolean;
    inventorySync: boolean;
  };
  notice: string;
}

export interface MarketplaceSyncResult {
  ok: false;
  providerCode: string;
  mode: 'MANUAL_ONLY';
  message: string;
}

export interface MarketplaceAdapter {
  readonly providerCode: string;
  readonly displayName: string;
  readonly requiresOfficialApiApproval: boolean;
  isConfigured(): boolean;
  getStatus(): MarketplaceAdapterStatus;
  syncListing(input: {
    externalUrl?: string | null;
    channelPriceIdr?: number | null;
    isListed: boolean;
  }): Promise<MarketplaceSyncResult>;
  fetchOrders(): Promise<MarketplaceSyncResult>;
}

function createManualStubAdapter(params: {
  providerCode: string;
  displayName: string;
  requiresOfficialApiApproval: boolean;
  notice: string;
}): MarketplaceAdapter {
  return {
    providerCode: params.providerCode,
    displayName: params.displayName,
    requiresOfficialApiApproval: params.requiresOfficialApiApproval,
    isConfigured: () => false,
    getStatus: () => ({
      providerCode: params.providerCode,
      displayName: params.displayName,
      integrationStatus: params.requiresOfficialApiApproval
        ? 'NOT_INTEGRATED'
        : 'MANUAL_ONLY',
      autoSyncSupported: false,
      requiresOfficialApiApproval: params.requiresOfficialApiApproval,
      capabilities: {
        listingSync: false,
        priceUpdate: false,
        orderPull: false,
        inventorySync: false,
      },
      notice: params.notice,
    }),
    syncListing: async () => ({
      ok: false,
      providerCode: params.providerCode,
      mode: 'MANUAL_ONLY',
      message: `API resmi ${params.displayName} belum terintegrasi. Perbarui harga dan status listing secara manual.`,
    }),
    fetchOrders: async () => ({
      ok: false,
      providerCode: params.providerCode,
      mode: 'MANUAL_ONLY',
      message: `Sinkronisasi order otomatis ${params.displayName} belum tersedia. Catat transaksi secara manual.`,
    }),
  };
}

export const MARKETPLACE_ADAPTERS: readonly MarketplaceAdapter[] = [
  createManualStubAdapter({
    providerCode: 'TOKOPEDIA',
    displayName: 'Tokopedia Official Store',
    requiresOfficialApiApproval: true,
    notice:
      'Mode manual aktif. Sinkronisasi otomatis memerlukan kredensial resmi API Tokopedia dan persetujuan mitra.',
  }),
  createManualStubAdapter({
    providerCode: 'SHOPEE',
    displayName: 'Shopee Mall / Official',
    requiresOfficialApiApproval: true,
    notice:
      'Mode manual aktif. Sinkronisasi otomatis memerlukan otorisasi Shopee Open Platform resmi.',
  }),
  createManualStubAdapter({
    providerCode: 'GRAMEDIA',
    displayName: 'Gramedia / Distributor Nasional',
    requiresOfficialApiApproval: true,
    notice:
      'Mode manual aktif. Belum ada integrasi API distributor aktif; unggah URL produk dan laporan penjualan secara manual.',
  }),
  createManualStubAdapter({
    providerCode: 'CUSTOM_MANUAL',
    displayName: 'Kanal Eksternal Manual',
    requiresOfficialApiApproval: false,
    notice:
      'Dikelola manual sepenuhnya oleh admin: tautan produk, harga kanal, status ketersediaan, dan pencatatan order.',
  }),
];

export function listMarketplaceAdapterStatuses(): MarketplaceAdapterStatus[] {
  return MARKETPLACE_ADAPTERS.map((adapter) => adapter.getStatus());
}

export function getMarketplaceAdapter(providerCode: string): MarketplaceAdapter | null {
  const normalized = providerCode.trim().toUpperCase();
  return (
    MARKETPLACE_ADAPTERS.find((a) => a.providerCode === normalized) ?? null
  );
}
