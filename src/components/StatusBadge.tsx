import type { OrderStatus } from '../lib/types'
import { STATUS_LABEL } from '../lib/types'

const COLORS: Record<OrderStatus, string> = {
  pending_deposit: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/40',
  deposit_marked: 'bg-blue-500/15 text-blue-400 border-blue-500/40',
  deposit_confirmed: 'bg-purple-500/15 text-purple-300 border-purple-500/40',
  paid: 'bg-shwa/15 text-shwa border-shwa/40',
  completed: 'bg-shwa/25 text-shwa border-shwa',
  cancelled: 'bg-red-500/15 text-red-400 border-red-500/40',
}

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-medium ${COLORS[status]}`}
    >
      {STATUS_LABEL[status]}
    </span>
  )
}
