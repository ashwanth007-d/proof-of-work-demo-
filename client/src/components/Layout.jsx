import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  HardHat,
  LogIn,
  LogOut,
  QrCode,
  ShieldCheck,
  UserCheck,
  Wallet
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useWallet } from '../context/WalletContext.jsx';

export function Layout({ children }) {
  const { user, logout, saveWalletAddress } = useAuth();
  const { account, isAmoy, connectWallet, connecting } = useWallet();
  const location = useLocation();
  const navigate = useNavigate();

  const handleWalletClick = async () => {
    const addr = await connectWallet();
    if (addr && user && user.walletAddress !== addr) {
      saveWalletAddress(addr).catch(() => {});
    }
  };

  const navItems = [
    { to: '/scan', label: 'Scan QR', icon: QrCode },
    ...(user?.role === 'worker'
      ? [{ to: '/worker', label: 'My Passport', icon: UserCheck }]
      : []),
    ...(user?.role === 'contractor'
      ? [{ to: '/contractor', label: 'Contractor', icon: HardHat }]
      : []),
    ...(user?.role === 'employer'
      ? [{ to: '/scan', label: 'Verify', icon: Briefcase }]
      : []),
    ...(!user
      ? [{ to: '/auth', label: 'Sign In', icon: LogIn }]
      : [])
  ];

  // Deduplicate nav items by path
  const uniqueNav = navItems.filter(
    (item, idx, arr) => arr.findIndex((x) => x.to === item.to) === idx
  );

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900">
      <header className="sticky top-0 z-40 border-b border-navy-800/80 bg-navy-900 text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-linear-to-br from-electric-500 to-teal-500 text-white shadow-xs">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold tracking-tight leading-none sm:text-base">
                Proof-of-Real-Work
              </p>
              <p className="mt-0.5 text-[10px] font-medium text-teal-300 sm:text-[11px]">
                Proof of Work, Not Proof of Paper
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleWalletClick}
              disabled={connecting}
              className="hidden min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15 sm:inline-flex"
              title="Connect MetaMask on Polygon Amoy"
            >
              <Wallet className="h-3.5 w-3.5 text-teal-300" />
              {account
                ? `${account.slice(0, 6)}...${account.slice(-4)}${isAmoy ? ' • Amoy' : ''}`
                : connecting
                ? 'Connecting...'
                : 'Connect Wallet'}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (user.role === 'worker') navigate('/worker');
                    else if (user.role === 'contractor') navigate('/contractor');
                    else navigate('/scan');
                  }}
                  className="rounded-xl bg-white/10 px-3 py-1.5 text-left text-xs hover:bg-white/15"
                >
                  <span className="block font-semibold text-white max-w-28 truncate">
                    {user.fullName}
                  </span>
                  <span className="block text-[10px] uppercase tracking-wider text-sky-300">
                    {user.role}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    navigate('/');
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 text-slate-300 hover:bg-white/10 hover:text-white"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-electric-500 px-3.5 text-xs font-bold text-white hover:bg-electric-600"
              >
                <LogIn className="h-3.5 w-3.5" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-24 pt-5 sm:pb-12">{children}</main>

      {/* Mobile-first bottom navigation bar */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md sm:hidden">
        <div className="mx-auto flex max-w-md items-center justify-around px-2 pt-1.5">
          <Link
            to="/"
            className={`flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
              location.pathname === '/' ? 'text-electric-600' : 'text-slate-500'
            }`}
          >
            <ShieldCheck className="h-5 w-5" />
            Home
          </Link>

          {uniqueNav.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to + item.label}
                to={item.to}
                className={`flex min-w-16 flex-col items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-semibold ${
                  active ? 'text-electric-600' : 'text-slate-500'
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
