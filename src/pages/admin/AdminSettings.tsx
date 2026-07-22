import { FormEvent, useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import type { Settings } from '../../lib/types'

export default function AdminSettings() {
  const [s, setS] = useState<Settings | null>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('settings')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data }) => setS(data as Settings))
  }, [])

  async function save(e: FormEvent) {
    e.preventDefault()
    if (!s) return
    setBusy(true)
    setMsg(null)
    setError(null)
    const { error } = await supabase
      .from('settings')
      .update({
        rate_eth_zmw: s.rate_eth_zmw,
        rate_usdc_zmw: s.rate_usdc_zmw,
        rate_usdt_zmw: s.rate_usdt_zmw,
        wallet_base: s.wallet_base,
        wallet_solana: s.wallet_solana,
        min_zmw: s.min_zmw,
        max_zmw: s.max_zmw,
        live: s.live,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
    if (error) setError(error.message)
    else setMsg('Settings saved. New orders will use these values immediately.')
    setBusy(false)
  }

  if (!s) return <p className="mt-12 text-center text-shwa">Loading settings...</p>

  const num = (v: string) => parseFloat(v) || 0

  return (
    <div className="mx-auto mt-8 max-w-lg">
      <h1 className="mb-1 text-2xl font-extrabold">Admin: Rates and Wallets</h1>
      <p className="mb-6 text-sm text-gray-400">
        Rates are ZMW per 1 unit of the asset. Existing orders keep their locked rate.
      </p>
      <form onSubmit={save} className="space-y-5 rounded-2xl border border-panel2 bg-panel p-6">
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-400">
            USDC rate (ZMW per 1 USDC)
          </label>
          <input
            type="number"
            step="any"
            min="0"
            value={s.rate_usdc_zmw}
            onChange={(e) => setS({ ...s, rate_usdc_zmw: num(e.target.value) })}
            className="w-full rounded-xl border border-panel2 bg-ink px-3 py-2.5 outline-none focus:border-shwa"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-gray-400">
            USDC deposit address (Base network)
          </label>
          <input
            value={s.wallet_base ?? ''}
            onChange={(e) => setS({ ...s, wallet_base: e.target.value.trim() || null })}
            placeholder="0x..."
            className="w-full rounded-xl border border-panel2 bg-ink px-3 py-2.5 font-mono text-sm outline-none focus:border-shwa"
          />
          <p className="mt-1 text-xs text-gray-500">
            All customer deposits are sent to this address. Double check it before saving.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-400">
              Minimum order (ZMW)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={s.min_zmw}
              onChange={(e) => setS({ ...s, min_zmw: num(e.target.value) })}
              className="w-full rounded-xl border border-panel2 bg-ink px-3 py-2.5 outline-none focus:border-shwa"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-gray-400">
              Maximum order (ZMW)
            </label>
            <input
              type="number"
              step="any"
              min="0"
              value={s.max_zmw}
              onChange={(e) => setS({ ...s, max_zmw: num(e.target.value) })}
              className="w-full rounded-xl border border-panel2 bg-ink px-3 py-2.5 outline-none focus:border-shwa"
            />
          </div>
        </div>
        <label className="flex items-center gap-3 rounded-xl bg-panel2 px-4 py-3">
          <input
            type="checkbox"
            checked={s.live}
            onChange={(e) => setS({ ...s, live: e.target.checked })}
            className="h-5 w-5 accent-[#a3e635]"
          />
          <span className="text-sm">
            <b>Swaps live.</b> Untick to pause all new orders instantly.
          </span>
        </label>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {msg && <p className="text-sm text-shwa">{msg}</p>}
        <button
          disabled={busy}
          className="w-full rounded-xl bg-shwa py-3 font-extrabold text-black hover:bg-shwa-dark disabled:opacity-50"
        >
          {busy ? 'Saving...' : 'Save settings'}
        </button>
      </form>
    </div>
  )
}
