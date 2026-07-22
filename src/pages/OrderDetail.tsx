import { FormEvent, useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Order, OrderEvent } from '../lib/types'
import { MOMO_LABEL, NETWORK_LABEL, fmtZmw } from '../lib/types'
import StatusBadge from '../components/StatusBadge'

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 border-b border-panel2 py-2 text-sm last:border-0">
      <span className="text-gray-400">{label}</span>
      <span className="break-all text-right font-medium">{value}</span>
    </div>
  )
}

export default function OrderDetail() {
  const { id } = useParams()
  const { profile } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [events, setEvents] = useState<OrderEvent[]>([])
  const [txHash, setTxHash] = useState('')
  const [payoutRef, setPayoutRef] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const isAdmin = Boolean(profile?.is_admin)

  const load = useCallback(async () => {
    if (!id) return
    const [{ data: o }, { data: ev }] = await Promise.all([
      supabase.from('orders').select('*').eq('id', id).single(),
      supabase.from('order_events').select('*').eq('order_id', id).order('created_at'),
    ])
    setOrder(o as Order | null)
    setEvents((ev as OrderEvent[]) ?? [])
  }, [id])

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [load])

  async function transition(
    status: Order['status'],
    action: string,
    note: string | null,
    extra: Partial<Order> = {},
  ) {
    if (!order) return
    setBusy(true)
    setError(null)
    try {
      const { error: e1 } = await supabase
        .from('orders')
        .update({ status, ...extra })
        .eq('id', order.id)
      if (e1) throw e1
      const { error: e2 } = await supabase.from('order_events').insert({
        order_id: order.id,
        actor: isAdmin ? 'admin' : 'user',
        action,
        note,
      })
      if (e2) throw e2
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Update failed. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  function markSent(e: FormEvent) {
    e.preventDefault()
    transition('deposit_marked', 'deposit_marked', `Tx hash: ${txHash}`, { tx_hash: txHash })
  }

  function adminPaid(e: FormEvent) {
    e.preventDefault()
    transition('paid', 'kwacha_sent', `Mobile money ref: ${payoutRef}`, { payout_ref: payoutRef })
  }

  async function copyAddress() {
    if (!order) return
    await navigator.clipboard.writeText(order.deposit_address)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  if (!order) return <p className="mt-12 text-center text-shwa">Loading order...</p>

  return (
    <div className="mx-auto mt-8 max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold">
          Order <span className="text-gray-500">#{order.id.slice(0, 8)}</span>
        </h1>
        <StatusBadge status={order.status} />
      </div>

      <div className="rounded-2xl border border-panel2 bg-panel p-5">
        <Row label="You send" value={`${order.amount_crypto} ${order.asset} on ${NETWORK_LABEL[order.network]}`} />
        <Row label="Locked rate" value={`${fmtZmw(order.rate_zmw)} per ${order.asset}`} />
        <Row label="You receive" value={fmtZmw(order.amount_zmw)} />
        <Row
          label="Payout to"
          value={`${MOMO_LABEL[order.momo_provider]} ${order.momo_number} (${order.momo_name})`}
        />
        {order.tx_hash && <Row label="Your tx hash" value={order.tx_hash} />}
        {order.payout_ref && <Row label="Payout reference" value={order.payout_ref} />}
        <Row label="Created" value={new Date(order.created_at).toLocaleString()} />
      </div>

      {order.status === 'pending_deposit' && (
        <div className="mt-4 rounded-2xl border border-shwa/40 bg-panel p-5">
          <h2 className="mb-2 font-bold text-shwa">Step 1: Send your crypto</h2>
          <p className="mb-3 text-sm text-gray-300">
            Send exactly <b>{order.amount_crypto} {order.asset}</b> on{' '}
            <b>{NETWORK_LABEL[order.network]}</b> to this SHWA address. Sending on the wrong
            network can lose your funds.
          </p>
          <div className="flex items-center gap-2 rounded-xl bg-ink p-3">
            <code className="flex-1 break-all text-sm text-shwa">{order.deposit_address}</code>
            <button
              onClick={copyAddress}
              className="shrink-0 rounded-lg bg-shwa px-3 py-1.5 text-xs font-bold text-black"
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          {!isAdmin && (
            <form onSubmit={markSent} className="mt-4 space-y-3">
              <input
                required
                placeholder="Paste your transaction hash here"
                value={txHash}
                onChange={(e) => setTxHash(e.target.value)}
                className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 text-sm outline-none focus:border-shwa"
              />
              <button
                disabled={busy}
                className="w-full rounded-xl bg-shwa py-3 font-bold text-black hover:bg-shwa-dark disabled:opacity-50"
              >
                I have sent the crypto
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => transition('cancelled', 'cancelled_by_user', 'Cancelled before deposit')}
                className="w-full rounded-xl border border-red-500/40 py-2.5 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
              >
                Cancel this order
              </button>
            </form>
          )}
        </div>
      )}

      {order.status === 'deposit_marked' && !isAdmin && (
        <div className="mt-4 rounded-2xl border border-blue-500/40 bg-panel p-5 text-sm text-gray-300">
          The SHWA team is verifying your deposit. This usually takes a few minutes. This page
          refreshes automatically.
        </div>
      )}

      {order.status === 'deposit_confirmed' && !isAdmin && (
        <div className="mt-4 rounded-2xl border border-purple-500/40 bg-panel p-5 text-sm text-gray-300">
          Your crypto has been received. Your Kwacha is on the way to{' '}
          {MOMO_LABEL[order.momo_provider]} {order.momo_number}.
        </div>
      )}

      {order.status === 'paid' && !isAdmin && (
        <div className="mt-4 rounded-2xl border border-shwa/40 bg-panel p-5">
          <h2 className="mb-2 font-bold text-shwa">Final step: Confirm you received your money</h2>
          <p className="mb-3 text-sm text-gray-300">
            We sent {fmtZmw(order.amount_zmw)} to {MOMO_LABEL[order.momo_provider]}{' '}
            {order.momo_number}
            {order.payout_ref ? ` (ref ${order.payout_ref})` : ''}. Check your phone, then confirm
            below to close this order.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              transition('completed', 'receipt_confirmed', 'User confirmed Kwacha received')
            }
            className="w-full rounded-xl bg-shwa py-3 font-bold text-black hover:bg-shwa-dark disabled:opacity-50"
          >
            I received my Kwacha, close order
          </button>
        </div>
      )}

      {order.status === 'completed' && (
        <div className="mt-4 rounded-2xl border border-shwa bg-shwa/10 p-5 text-center">
          <p className="text-lg font-extrabold text-shwa">Conversion completed</p>
          <p className="mt-1 text-sm text-gray-300">
            This record is your receipt. You can screenshot or print this page as evidence.
          </p>
          <button
            onClick={() => window.print()}
            className="mt-3 rounded-xl border border-shwa px-4 py-2 text-sm font-bold text-shwa"
          >
            Print / Save receipt
          </button>
        </div>
      )}

      {isAdmin && order.status !== 'completed' && order.status !== 'cancelled' && (
        <div className="mt-4 rounded-2xl border border-yellow-500/40 bg-panel p-5">
          <h2 className="mb-3 font-bold text-yellow-400">Admin actions</h2>
          {order.status === 'deposit_marked' && (
            <button
              disabled={busy}
              onClick={() =>
                transition(
                  'deposit_confirmed',
                  'deposit_confirmed',
                  'SHWA confirmed the crypto deposit was received',
                )
              }
              className="w-full rounded-xl bg-shwa py-3 font-bold text-black disabled:opacity-50"
            >
              Confirm crypto received
            </button>
          )}
          {order.status === 'deposit_confirmed' && (
            <form onSubmit={adminPaid} className="space-y-3">
              <input
                required
                placeholder="Mobile money transaction reference"
                value={payoutRef}
                onChange={(e) => setPayoutRef(e.target.value)}
                className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 text-sm outline-none focus:border-shwa"
              />
              <button
                disabled={busy}
                className="w-full rounded-xl bg-shwa py-3 font-bold text-black disabled:opacity-50"
              >
                Mark Kwacha sent ({fmtZmw(order.amount_zmw)})
              </button>
            </form>
          )}
          {(order.status === 'pending_deposit' || order.status === 'deposit_marked') && (
            <button
              disabled={busy}
              onClick={() => transition('cancelled', 'cancelled_by_admin', 'Cancelled by admin')}
              className="mt-3 w-full rounded-xl border border-red-500/40 py-2.5 text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
            >
              Cancel order
            </button>
          )}
        </div>
      )}

      {error && <p className="mt-3 text-sm text-red-400">{error}</p>}

      <div className="mt-6">
        <h2 className="mb-3 font-bold">Transaction record</h2>
        <div className="space-y-0 rounded-2xl border border-panel2 bg-panel p-5">
          {events.map((ev) => (
            <div key={ev.id} className="border-b border-panel2 py-2.5 text-sm last:border-0">
              <div className="flex justify-between gap-3">
                <span className="font-medium capitalize">
                  {ev.action.split('_').join(' ')}{' '}
                  <span className="text-xs uppercase text-gray-500">({ev.actor})</span>
                </span>
                <span className="shrink-0 text-xs text-gray-500">
                  {new Date(ev.created_at).toLocaleString()}
                </span>
              </div>
              {ev.note && <p className="mt-0.5 break-all text-xs text-gray-400">{ev.note}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
