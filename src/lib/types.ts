export type Asset = 'ETH' | 'USDC' | 'USDT'
export type Network = 'base' | 'solana'
export type MomoProvider = 'airtel' | 'mtn' | 'zamtel'

export type OrderStatus =
  | 'pending_deposit'
  | 'deposit_marked'
  | 'deposit_confirmed'
  | 'paid'
  | 'completed'
  | 'cancelled'

export interface Profile {
  id: string
  full_name: string | null
  phone: string | null
  is_admin: boolean
}

export interface Settings {
  id: number
  rate_eth_zmw: number
  rate_usdc_zmw: number
  rate_usdt_zmw: number
  wallet_base: string | null
  wallet_solana: string | null
  min_zmw: number
  max_zmw: number
  live: boolean
  updated_at: string
}

export interface Order {
  id: string
  user_id: string
  asset: Asset
  network: Network
  amount_crypto: number
  rate_zmw: number
  amount_zmw: number
  momo_provider: MomoProvider
  momo_number: string
  momo_name: string
  deposit_address: string
  tx_hash: string | null
  payout_ref: string | null
  status: OrderStatus
  created_at: string
  updated_at: string
}

export interface OrderEvent {
  id: string
  order_id: string
  actor: 'user' | 'admin' | 'system'
  action: string
  note: string | null
  created_at: string
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_deposit: 'Awaiting your deposit',
  deposit_marked: 'Deposit sent, awaiting confirmation',
  deposit_confirmed: 'Crypto received, payout in progress',
  paid: 'Kwacha sent, confirm receipt',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export const MOMO_LABEL: Record<MomoProvider, string> = {
  airtel: 'Airtel Money',
  mtn: 'MTN Mobile Money',
  zamtel: 'Zamtel Kwacha',
}

export const NETWORK_LABEL: Record<Network, string> = {
  base: 'Base',
  solana: 'Solana',
}

export function assetNetworks(asset: Asset): Network[] {
  return asset === 'ETH' ? ['base'] : ['base', 'solana']
}

export function rateFor(settings: Settings, asset: Asset): number {
  if (asset === 'ETH') return settings.rate_eth_zmw
  if (asset === 'USDC') return settings.rate_usdc_zmw
  return settings.rate_usdt_zmw
}

export function fmtZmw(n: number): string {
  return 'K ' + n.toLocaleString('en-ZM', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}
