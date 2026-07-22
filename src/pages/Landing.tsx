import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import ad1 from '../assets/app add.jpg'
import ad2 from '../assets/app add two.jpg'

const steps = [
  { n: '1', t: 'Create a swap', d: 'Enter the amount of USDC you want to convert. You see the exact Kwacha you will receive before you commit.' },
  { n: '2', t: 'Send your crypto', d: 'Send to the SHWA deposit address shown on your order, then paste your transaction hash as proof.' },
  { n: '3', t: 'We confirm and pay', d: 'Once your deposit lands, we send Kwacha to your Airtel Money, MTN MoMo or Zamtel Kwacha at the locked rate.' },
  { n: '4', t: 'Confirm and done', d: 'You confirm receipt in the app. The full transaction record is saved as evidence for both sides.' },
]

export default function Landing() {
  const { session } = useAuth()
  const cta = session ? '/app' : '/auth'
  return (
    <div>
      <section className="grid items-center gap-8 py-12 md:grid-cols-2">
        <div>
          <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">
            From Crypto to <span className="text-shwa">Kwacha</span>.
            <br />
            That's SH<span className="text-shwa">WA</span>.
          </h1>
          <p className="mt-4 max-w-md text-gray-300">
            Swap USDC on Base straight to your mobile money. Fast, secure and reliable. Your
            money, your country.
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              to={cta}
              className="rounded-xl bg-shwa px-6 py-3 font-bold text-black hover:bg-shwa-dark"
            >
              Start Swapping
            </Link>
            <a
              href="#how"
              className="rounded-xl border border-panel2 px-6 py-3 font-medium text-gray-300 hover:border-shwa hover:text-shwa"
            >
              How it works
            </a>
          </div>
          <div className="mt-8 flex gap-6 text-sm text-gray-400">
            <span>USDC on Base</span>
            <span>Rates locked upfront</span>
            <span>Airtel / MTN / Zamtel</span>
          </div>
        </div>
        <img src={ad2} alt="SHWA: from crypto to Kwacha" className="rounded-2xl shadow-2xl shadow-shwa/10" />
      </section>

      <section id="how" className="py-12">
        <h2 className="mb-8 text-center text-3xl font-extrabold">
          How it <span className="text-shwa">works</span>
        </h2>
        <div className="grid gap-4 md:grid-cols-4">
          {steps.map((s) => (
            <div key={s.n} className="rounded-2xl border border-panel2 bg-panel p-5">
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-shwa font-extrabold text-black">
                {s.n}
              </div>
              <h3 className="mb-1 font-bold">{s.t}</h3>
              <p className="text-sm text-gray-400">{s.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid items-center gap-8 py-12 md:grid-cols-2">
        <img src={ad1} alt="SHWA app" className="rounded-2xl shadow-2xl shadow-shwa/10" />
        <div>
          <h2 className="text-3xl font-extrabold">
            Cash out in <span className="text-shwa">minutes</span>, not days
          </h2>
          <ul className="mt-4 space-y-3 text-gray-300">
            <li>• Rates locked the moment you create your order</li>
            <li>• Payouts direct to Airtel Money, MTN MoMo and Zamtel Kwacha</li>
            <li>• Every step recorded with a timestamped receipt you can keep</li>
            <li>• Real humans confirming every transaction</li>
          </ul>
          <Link
            to={cta}
            className="mt-6 inline-block rounded-xl bg-shwa px-6 py-3 font-bold text-black hover:bg-shwa-dark"
          >
            Get Started
          </Link>
        </div>
      </section>
    </div>
  )
}
