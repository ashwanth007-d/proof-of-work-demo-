import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, Briefcase, HardHat, Loader2, ShieldCheck, UserCheck } from 'lucide-react';
import { apiRequest } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { SampleDataBadge } from '../components/StatusBadge.jsx';

const TRADE_OPTIONS = [
  'Electrician',
  'Plumber',
  'Welder',
  'Mechanic',
  'HVAC Technician',
  'Mason / Construction'
];

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'worker';
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [role, setRole] = useState(
    ['worker', 'contractor', 'employer'].includes(initialRole) ? initialRole : 'worker'
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [occupation, setOccupation] = useState('Electrician');
  const [yearsExperience, setYearsExperience] = useState('2');
  const [selfSkillsInput, setSelfSkillsInput] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [tradeLicenseNo, setTradeLicenseNo] = useState('');

  const [demoAccounts, setDemoAccounts] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const { login, register } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    apiRequest('/auth/demo-accounts')
      .then((res) => setDemoAccounts(res.accounts || []))
      .catch(() => {});
  }, []);

  const redirectForRole = (userRole) => {
    if (userRole === 'worker') navigate('/worker');
    else if (userRole === 'contractor') navigate('/contractor');
    else navigate('/scan');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const user = await login(email, password);
        redirectForRole(user.role);
      } else {
        const selfReportedSkills = selfSkillsInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const user = await register({
          email,
          password,
          role,
          fullName,
          phone,
          city,
          occupation,
          yearsExperience: Number(yearsExperience) || 0,
          selfReportedSkills,
          companyName,
          tradeLicenseNo
        });
        redirectForRole(user.role);
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login(demoEmail, 'DemoPass123!');
      redirectForRole(user.role);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="card-elevated overflow-hidden">
        <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`min-h-11 rounded-xl text-sm font-bold transition ${
              mode === 'login' ? 'bg-navy-900 text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`min-h-11 rounded-xl text-sm font-bold transition ${
              mode === 'register' ? 'bg-navy-900 text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {mode === 'register' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                Select Your Role
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'worker', label: 'Worker', icon: UserCheck },
                  { id: 'contractor', label: 'Contractor', icon: HardHat },
                  { id: 'employer', label: 'Employer', icon: Briefcase }
                ].map((r) => {
                  const Icon = r.icon;
                  const active = role === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRole(r.id)}
                      className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border p-2 text-xs font-bold transition ${
                        active
                          ? 'border-electric-600 bg-sky-50 text-electric-600'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ravi Kumar"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-electric-500 focus:outline-none"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-electric-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-navy-900">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="min-h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-electric-500 focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-navy-900">City / Region</label>
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Pune, MH"
                    className="min-h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-electric-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-navy-900">
                    Phone (kept off-chain)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98000 00000"
                    className="min-h-12 w-full rounded-xl border border-slate-200 px-3.5 text-sm focus:border-electric-500 focus:outline-none"
                  />
                </div>
              </div>

              {role === 'worker' && (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-navy-900">
                      Primary Trade / Occupation
                    </label>
                    <div className="flex flex-wrap gap-1.5 pb-2">
                      {TRADE_OPTIONS.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setOccupation(t)}
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                            occupation === t
                              ? 'bg-navy-900 text-white'
                              : 'border border-slate-200 bg-white text-slate-700'
                          }`}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={occupation}
                      onChange={(e) => setOccupation(e.target.value)}
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm focus:border-electric-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-900">
                        Years of Experience
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="60"
                        value={yearsExperience}
                        onChange={(e) => setYearsExperience(e.target.value)}
                        className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-navy-900">
                        Self-Reported Skills (comma-separated)
                      </label>
                      <input
                        type="text"
                        value={selfSkillsInput}
                        onChange={(e) => setSelfSkillsInput(e.target.value)}
                        placeholder="e.g. House Wiring, Inverter Setup"
                        className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}

              {role === 'contractor' && (
                <div className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/50 p-3.5">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-900">
                      Company / Contracting Firm Name
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. Apex Electrical & Infra Co."
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-navy-900">
                      Trade License / Registration No.
                    </label>
                    <input
                      type="text"
                      required
                      value={tradeLicenseNo}
                      onChange={(e) => setTradeLicenseNo(e.target.value)}
                      placeholder="e.g. MH-ELEC-CL1-88412"
                      className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm uppercase"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Identity verification is required after registration before you can issue credentials.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-electric-600 px-4 text-sm font-bold text-white hover:bg-electric-500 disabled:opacity-60"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? 'Sign In' : 'Create Skill Passport Account'}
          </button>
        </form>
      </div>

      {/* Clearly Labeled Sample Demo Accounts */}
      {demoAccounts.length > 0 && (
        <section className="card-elevated p-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-navy-900">Quick Sign-In: Sample Demo Accounts</h2>
                <SampleDataBadge />
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Pre-loaded sample personas for testing the MVP workflow (password: DemoPass123!).
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {demoAccounts
              .filter((a) => a.role !== 'admin')
              .map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  disabled={submitting}
                  onClick={() => handleDemoLogin(acc.email)}
                  className="flex flex-col items-start gap-1 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition hover:border-electric-500 hover:bg-sky-50/40"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy-900">{acc.fullName}</span>
                    <span className="rounded-md bg-navy-900 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                      {acc.role}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-600">
                    {acc.occupation ||
                      acc.companyName ||
                      'Employer QR Verification View'}
                  </span>
                  {acc.verificationStatus && (
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
                        acc.verificationStatus === 'verified' ? 'text-teal-700' : 'text-amber-700'
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      Status: {acc.verificationStatus}
                    </span>
                  )}
                </button>
              ))}
          </div>
        </section>
      )}
    </div>
  );
}
