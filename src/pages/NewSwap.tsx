import { FormEvent, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import type { Asset, MomoProvider, Network, Settings } from '../lib/types'
import { MOMO_LABEL, NETWORK_LABEL, fmtZmw, rateFor } from '../lib/types'

const ASSETS: Asset[] = ['USDC']
const NETWORKS: Network[] = ['base']
const PROVIDERS: MomoProvider[] = ['airtel', 'mtn', 'zamtel']

export default function NewSwap() {
  const { session, profile } = useAuth()
  const navigate = useNavigate()
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [asset, setAsset] = useState<Asset>('USDC')
  const [network, setNetwork] = useState<Network>('base')
  const [amount, setAmount] = useState('')
  const [provider, setProvider] = useState<MomoProvider>('airtel')
  const [momoNumber, setMomoNumber] = useState('')
  const [momoName, setMomoName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    supabase
      .from('settings')
      .select('*')
      .eq('id', 1)
      .single()
      .then(({ data, error }) => {
        if (error) setLoadError('Could not load current rates. Please refresh.')
        else setSettings(data as Settings)
      })
  }, [])

  useEffect(() => {
    if (profile) {
      setMomoNumber((v) => v || profile.phone || '')
      setMomoName((v) => v || profile.full_name || '')
    }
  }, [profile])

  useEffect(() => {
    if (!NETWORKS.includes(network)) setNetwork('base')
  }, [asset])

  const rate = settings ? rateFor(settings, asset) : 0
  const amountNum = parseFloat(amount) || 0
  const zmw = useMemo(() => amountNum * rate, [amountNum, rate])
  const depositAddress = settings
    ? network === 'base'
      ? settings.wallet_base
      : settings.wallet_solana
    : null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!settings || !session) return
    setError(null)
    if (!settings.live) {
      setError('Swaps are paused right now. Please try again later.')
      return
    }
    if (!depositAddress) {
      setError('This network is not available right now. Please choose another network.')
      return
    }
    if (zmw < settings.min_zmw || zmw > settings.max_zmw) {
      setError(
        `Order value must be between ${fmtZmw(settings.min_zmw)} and ${fmtZmw(settings.max_zmw)}.`,
      )
      return
    }
    setBusy(true)
    try {
      const { data, error } = await supabase
        .from('orders')
        .insert({
          user_id: session.user.id,
          asset,
          network,
          amount_crypto: amountNum,
          rate_zmw: rate,
          amount_zmw: zmw,
          momo_provider: provider,
          momo_number: momoNumber,
          momo_name: momoName,
          deposit_address: depositAddress,
          status: 'pending_deposit',
        })
        .select('id')
        .single()
      if (error) throw error
      await supabase.from('order_events').insert({
        order_id: data.id,
        actor: 'user',
        action: 'order_created',
        note: `${amountNum} ${asset} on ${NETWORK_LABEL[network]} at ${fmtZmw(rate)} per ${asset}`,
      })
      navigate(`/app/orders/${data.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the order. Please try again.')
      setBusy(false)
    }
  }

  if (loadError) return <p className="mt-12 text-center text-red-400">{loadError}</p>
  if (!settings) return <p className="mt-12 text-center text-shwa">Loading rates...</p>

  return (
    <div className="mx-auto mt-8 max-w-lg">
      <h1 className="mb-1 text-2xl font-extrabold">New Swap</h1>
      <p className="mb-6 text-sm text-gray-400">
        Crypto to Kwacha at today's rate. The rate locks when you create the order.
      </p>
      {!settings.live && (
        <div className="mb-4 rounded-xl border border-yellow-600 bg-yellow-500/10 p-3 text-sm text-yellow-400">
          Swaps are currently paused by the SHWA team. You can look around but new orders are
          disabled.
        </div>
      )}
      <form onSubmit={submit} className="space-y-5 rounded-2xl border border-panel2 bg-panel p-6">
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">You send</label>
          <div className="flex gap-2">
            {ASSETS.map((a) => (
              <button
                type="button"
                key={a}
                onClick={() => setAsset(a)}
                className={`flex-1 rounded-xl border py-2.5 font-bold transition ${
                  asset === a
                    ? 'border-shwa bg-shwa/15 text-shwa'
                    : 'border-panel2 text-gray-400 hover:border-gray-500'
                }`}
              >
                {a}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Network</label>
          <div className="flex gap-2">
            {NETWORKS.map((n) => (
              <button
                type="button"
                key={n}
                onClick={() => setNetwork(n)}
                className={`flex-1 rounded-xl border py-2.5 font-bold transition ${
                  network === n
                    ? 'border-shwa bg-shwa/15 text-shwa'
                    : 'border-panel2 text-gray-400 hover:border-gray-500'
                }`}
              >
                {NETWORK_LABEL[n]}
              </button>
            ))}
          </div>
          <p className="mt-1 text-xs text-gray-500">
            Send USDC on the Base network only. Other networks are not supported.
          </p>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">Amount ({asset})</label>
          <input
            required
            type="number"
            step="any"
            min="0"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 text-lg outline-none focus:border-shwa"
          />
          <div className="mt-2 flex items-center justify-between rounded-xl bg-panel2 px-4 py-3">
            <span className="text-sm text-gray-400">
              Rate: {fmtZmw(rate)} / {asset}
            </span>
            <span className="text-lg font-extrabold text-shwa">{fmtZmw(zmw)}</span>
          </div>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-300">You receive on</label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as MomoProvider)}
            className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 outline-none focus:border-shwa"
          >
            {PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {MOMO_LABEL[p]}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <input
            required
            placeholder="Mobile money number"
            value={momoNumber}
            onChange={(e) => setMomoNumber(e.target.value)}
            className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 outline-none focus:border-shwa"
          />
          <input
            required
            placeholder="Registered name"
            value={momoName}
            onChange={(e) => setMomoName(e.target.value)}
            className="w-full rounded-xl border border-panel2 bg-ink px-4 py-3 outline-none focus:border-shwa"
          />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button
          disabled={busy || !settings.live}
          className="w-full rounded-xl bg-shwa py-3.5 font-extrabold text-black hover:bg-shwa-dark disabled:opacity-50"
        >
          {busy ? 'Creating order...' : `Swap ${asset} to Kwacha`}
        </button>
        <p className="text-center text-xs text-gray-500">
          Limits: {fmtZmw(settings.min_zmw)} to {fmtZmw(settings.max_zmw)} per order
        </p>
      </form>
    </div>
  )
}
