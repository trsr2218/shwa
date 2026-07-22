import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Order } from '../lib/types'
import { NETWORK_LABEL, fmtZmw } from '../lib/types'
import StatusBadge from '../components/StatusBadge'

export default function Orders() {
  const { session } = useAuth()
  const [orders, setOrders] = useState<Order[] | null>(null)

  useEffect(() => {
    if (!session) return
    supabase
      .from('orders')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => setOrders((data as Order[]) ?? []))
  }, [session?.user.id])

  return (
    <div className="mt-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">My Orders</h1>
        <Link
          to="/app"
          className="rounded-xl bg-shwa px-4 py-2 text-sm font-bold text-black hover:bg-shwa-dark"
        >
          New Swap
        </Link>
      </div>
      {orders === null ? (
        <p className="text-shwa">Loading...</p>
      ) : orders.length === 0 ? (
        <p className="text-gray-400">No orders yet. Create your first swap to get started.</p>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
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
                <p className="text-sm text-gray-400">{new Date(o.created_at).toLocaleString()}</p>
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
