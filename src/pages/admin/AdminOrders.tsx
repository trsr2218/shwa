import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import type { Order, OrderStatus } from '../../lib/types'
import { MOMO_LABEL, NETWORK_LABEL, fmtZmw } from '../../lib/types'
import StatusBadge from '../../components/StatusBadge'

const FILTERS: { key: OrderStatus | 'all' | 'active'; label: string }[] = [
  { key: 'active', label: 'Needs action' },
  { key: 'all', label: 'All' },
  { key: 'pending_deposit', label: 'Awaiting deposit' },
  { key: 'deposit_marked', label: 'Verify deposit' },
  { key: 'deposit_confirmed', label: 'Send Kwacha' },
  { key: 'paid', label: 'Awaiting user confirm' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

export default function AdminOrders() {
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [filter, setFilter] = useState<OrderStatus | 'all' | 'active'>('active')

  async function load() {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .order('created_at', { ascending: false })
    setOrders((data as Order[]) ?? [])
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [])

  const visible = (orders ?? []).filter((o) => {
    if (filter === 'all') return true
    if (filter === 'active') return o.status === 'deposit_marked' || o.status === 'deposit_confirmed'
    return o.status === filter
  })

  return (
    <div className="mt-8">
      <h1 className="mb-4 text-2xl font-extrabold">Admin: Orders</h1>
      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            onClick={() => setFilter(f.key)}
            className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
              filter === f.key
                ? 'border-shwa bg-shwa text-black'
                : 'border-panel2 text-gray-400 hover:border-gray-500'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {orders === null ? (
        <p className="text-shwa">Loading...</p>
      ) : visible.length === 0 ? (
        <p className="text-gray-400">Nothing here right now.</p>
      ) : (
        <div className="space-y-3">
          {visible.map((o) => (
            <Link
              key={o.id}
              to={`/app/orders/${o.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-panel2 bg-panel p-4 transition hover:border-shwa/50"
            >
              <div>
                <p className="font-bold">
                  {o.amount_crypto} {o.asset}{' '}
                  <span className="text-sm font-normal text-gray-400">
                    on {NETWORK_LABEL[o.network]}
                  </span>
                </p>
                <p className="text-sm text-gray-400">
                  {MOMO_LABEL[o.momo_provider]} {o.momo_number} ({o.momo_name})
                </p>
                <p className="text-xs text-gray-500">{new Date(o.created_at).toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-shwa">{fmtZmw(o.amount_zmw)}</p>
                <StatusBadge status={o.status} />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
