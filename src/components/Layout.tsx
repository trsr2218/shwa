import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import logo from '../assets/app logo.jpg'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-shwa text-black' : 'text-gray-300 hover:text-shwa'
  }`

export default function Layout() {
  const { session, profile, signOut } = useAuth()
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-panel2 bg-ink/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2">
            <img src={logo} alt="SHWA" className="h-9 w-9 rounded-lg object-cover" />
            <div className="leading-tight">
              <span className="block text-lg font-extrabold tracking-wide">
                SH<span className="text-shwa">WA</span>
              </span>
              <span className="block text-[10px] uppercase tracking-widest text-gray-400">
                Swap. Convert. Cash Out.
              </span>
            </div>
          </Link>
          <nav className="flex items-center gap-1">
            {session ? (
              <>
                <NavLink to="/app" end className={navClass}>
                  New Swap
                </NavLink>
                <NavLink to="/app/orders" className={navClass}>
                  My Orders
                </NavLink>
                {profile?.is_admin && (
                  <>
                    <NavLink to="/admin" end className={navClass}>
                      Admin
                    </NavLink>
                    <NavLink to="/admin/settings" className={navClass}>
                      Rates
                    </NavLink>
                  </>
                )}
                <button
                  onClick={signOut}
                  className="ml-2 rounded-lg border border-panel2 px-3 py-1.5 text-sm text-gray-400 hover:text-white"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg bg-shwa px-4 py-1.5 text-sm font-bold text-black hover:bg-shwa-dark"
              >
                Get Started
              </Link>
            )}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 pb-16">
        <Outlet />
      </main>
      <footer className="border-t border-panel2 py-6 text-center text-xs text-gray-500">
        SHWA by Diyama Solutions. Fast. Secure. Reliable. Your money, your country.
      </footer>
    </div>
  )
}
