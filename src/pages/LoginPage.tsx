import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  ArrowRight,
  Boxes,
  Eye,
  EyeOff,
  Forklift,
  GitFork,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ScanBarcode,
  Shield,
  ShieldCheck,
  UserCog,
  Warehouse,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";

const DEMO_ROLES = [
  {
    key: "super_admin",
    title: "Super Admin",
    badge: "HQ Master Access",
    description:
      "Full cross-facility ledger reconcile, global telemetry, and audit trail logs",
    email: "admin@invtrack.test",
    password: "password123",
    icon: UserCog,
    badgeClass:
      "bg-primary-fixed text-on-primary-fixed-variant dark:bg-indigo-950 dark:text-indigo-300",
    iconBgClass:
      "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-white",
    arrowHoverClass: "group-hover:text-primary",
  },
  {
    key: "warehouse_lead",
    title: "Warehouse Lead",
    badge: "Jakarta Central (WH-JKT-01)",
    description:
      "Transfer approvals, dispatch queue, and branch stock mutation controls",
    email: "lead.jkt@invtrack.test",
    password: "password123",
    icon: Forklift,
    badgeClass:
      "bg-secondary-fixed text-on-secondary-fixed-variant dark:bg-emerald-950 dark:text-emerald-300",
    iconBgClass:
      "bg-secondary/15 text-secondary group-hover:bg-secondary group-hover:text-white",
    arrowHoverClass: "group-hover:text-secondary",
  },
  {
    key: "staff",
    title: "Warehouse Staff",
    badge: "Bandung Branch (WH-BDG-01)",
    description:
      "Stock mutations, transfer requests, and incoming shipment verification",
    email: "staff.bdg@invtrack.test",
    password: "password123",
    icon: ScanBarcode,
    badgeClass:
      "bg-tertiary-fixed text-on-tertiary-fixed dark:bg-sky-950 dark:text-sky-300",
    iconBgClass:
      "bg-tertiary/15 text-tertiary group-hover:bg-tertiary group-hover:text-white",
    arrowHoverClass: "group-hover:text-tertiary",
  },
] as const;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("admin@invtrack.test");
  const [password, setPassword] = useState("password123");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<string>("super_admin");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSelectDemo = (role: (typeof DEMO_ROLES)[number]) => {
    setEmail(role.email);
    setPassword(role.password);
    setSelectedRole(role.key);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await login(email, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;

        if (!err.response) {
          setError(
            "Cannot reach the InvTrack API server. Please check if the backend is running.",
          );
        } else if (status && status >= 500) {
          setError(
            "Server is currently unavailable (database or service error). Please try again later.",
          );
        } else {
          const msg =
            err.response.data?.message ||
            err.response.data?.errors?.email?.[0] ||
            "Unable to sign in. Please verify your credentials.";
          setError(msg);
        }
      } else {
        setError("Unexpected error occurred. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-surface dark:bg-slate-950 text-on-surface dark:text-slate-100">
      {/* LEFT 50%: BRANDING & TELEMETRY PANEL */}
      <div className="relative w-full lg:w-1/2 bg-inverse-surface text-inverse-on-surface flex flex-col justify-between gap-8 lg:gap-10 p-8 lg:p-12 overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.035] pointer-events-none"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.7) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-primary-container/20 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-secondary/20 rounded-full blur-3xl pointer-events-none" />

        {/* Top Header */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary-container flex items-center justify-center shadow-lg shadow-primary-container/30">
              <Boxes className="w-6 h-6 text-white" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-white">
                  InvTrack
                </span>
                <span className="px-2 py-0.5 rounded-full bg-primary-fixed/20 text-inverse-primary text-[11px] font-semibold border border-primary-fixed/30">
                  v1.0 Enterprise
                </span>
              </div>
              <span className="text-xs text-outline-variant">
                Multi-Warehouse Operations
              </span>
            </div>
          </div>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-ping" />
            <span className="text-[11px] font-semibold text-secondary-fixed tracking-wider uppercase">
              API Connected
            </span>
          </div>
        </div>

        {/* Center Content */}
        <div className="relative z-10 my-10 lg:my-0 flex flex-col gap-8 max-w-xl">
          <div className="flex flex-col gap-3">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-md bg-secondary-fixed/10 text-secondary-fixed text-[11px] font-semibold">
              <Warehouse className="w-3.5 h-3.5" />
              <span>Multi-Branch Distribution Mesh</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-white leading-tight">
              Multi-Branch Supply Chain &amp; Inventory Control
            </h1>
            <p className="text-base text-outline-variant leading-relaxed">
              Transaction-safe stock mutations, immutable audit trails, and
              approval-driven inter-warehouse transfers across all regional
              hubs.
            </p>
          </div>

          {/* Live Transfer Topology */}
          <div className="p-4 sm:p-6 rounded-xl bg-white/5 border border-white/10 backdrop-blur-md shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-2 pb-2 mb-2">
              <div className="flex items-center gap-2">
                <GitFork className="w-4 h-4 text-secondary-fixed shrink-0" />
                <span className="text-[13px] font-semibold text-white tracking-wide">
                  Inter-Warehouse Transfer Flow
                </span>
              </div>
              <span className="text-xs font-medium text-outline-variant tabular-data shrink-0">
                WH-JKT-01 → WH-BDG-01
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 my-4 px-1 sm:px-6">
              {/* Node 1: Origin */}
              <div className="flex flex-col items-center text-center shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-100 mb-1.5">
                  WH-JKT-01
                </span>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-800 border-2 border-indigo-500 flex items-center justify-center shadow-sm">
                  <span className="w-3 h-3 rounded-full bg-emerald-300" />
                </div>
                <span className="text-[11px] text-slate-300 mt-1.5">
                  Origin Stock
                </span>
              </div>

              {/* Connector 1 */}
              <div className="flex-1 border-t border-dashed border-slate-600/70 mx-1" />

              {/* Node 2: In Transit */}
              <div className="flex flex-col items-center text-center shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-emerald-300 mb-1.5">
                  IN TRANSIT
                </span>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg bg-slate-900 border-2 border-emerald-300 flex items-center justify-center text-emerald-300 font-bold text-sm shadow-sm">
                  ⇄
                </div>
                <span className="text-[11px] text-slate-300 mt-1.5">
                  Row-Locked
                </span>
              </div>

              {/* Connector 2 */}
              <div className="flex-1 border-t border-dashed border-slate-600/70 mx-1" />

              {/* Node 3: Destination */}
              <div className="flex flex-col items-center text-center shrink-0">
                <span className="text-[11px] sm:text-xs font-semibold text-slate-100 mb-1.5">
                  WH-BDG-01
                </span>
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-800 border-2 border-indigo-500 flex items-center justify-center shadow-sm">
                  <span className="w-3 h-3 rounded-full bg-indigo-300" />
                </div>
                <span className="text-[11px] text-slate-300 mt-1.5">
                  Inbound Queue
                </span>
              </div>
            </div>

            <div className="mt-2 pt-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-outline-variant tabular-data">
              <span className="inline-flex items-center gap-1.5 text-secondary-fixed">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed" />
                Atomic DB Transactions Enabled
              </span>
              <span>RBAC Warehouse Scoping Active</span>
            </div>
          </div>

          {/* Metric Trio */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[11px] font-semibold text-outline-variant uppercase tracking-wider">
                RBAC Roles
              </span>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-bold text-white tabular-data">
                  3
                </span>
                <span className="inline-flex items-center text-secondary-fixed text-[11px] font-semibold">
                  <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed mr-1" />{" "}
                  Scoped
                </span>
              </div>
              <span className="mt-1 block text-xs text-outline-variant">
                Admin, Lead &amp; Staff
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[11px] font-semibold text-outline-variant uppercase tracking-wider">
                Concurrency
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-white">ACID</span>
              </div>
              <span className="mt-1 block text-xs text-secondary-fixed">
                Pessimistic Lock
              </span>
            </div>

            <div className="p-3.5 rounded-xl bg-white/5 border border-white/10">
              <span className="text-[11px] font-semibold text-outline-variant uppercase tracking-wider">
                Audit Trail
              </span>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-bold text-white tabular-data">
                  100%
                </span>
              </div>
              <span className="mt-1 block text-xs text-outline-variant">
                Immutable Ledger
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="relative z-10 pt-6 flex flex-col items-center gap-3 text-center sm:flex-row sm:items-center sm:justify-between text-outline-variant">
          <div className="flex flex-wrap justify-center sm:justify-start items-center gap-4 text-xs font-medium whitespace-nowrap">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-secondary-fixed" /> Sanctum
              Token
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-primary-fixed" /> Spatie RBAC
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-tertiary-fixed" /> PostgreSQL
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs text-outline-variant">
            <a
              href="https://invtrack-api.vercel.app/docs/api"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-white transition-colors"
            >
              InvTrack REST API
            </a>
            <span className="text-white/20">•</span>
            <span className="inline-flex items-center gap-2">
              <svg
                aria-hidden="true"
                className="w-3.5 h-3.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <a
                href="https://github.com/SalmanFrs/invtrack-web"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                Web
              </a>
              <span className="text-white/20">/</span>
              <a
                href="https://github.com/SalmanFrs/invtrack-api"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition-colors"
              >
                API
              </a>
            </span>
          </div>
        </div>
      </div>

      {/* RIGHT 50%: AUTHENTICATION & DEMO ACCESS */}
      <div className="w-full lg:w-1/2 bg-surface-container-lowest dark:bg-slate-900 flex flex-col justify-center items-center px-6 py-12 lg:px-14 overflow-y-auto">
        <div className="w-full max-w-lg flex flex-col gap-6">
          {/* Header */}
          <div className="flex flex-col gap-2">
            <div className="inline-flex items-center gap-2 self-start px-2.5 py-1 rounded-md bg-surface-container dark:bg-indigo-950/60 text-primary dark:text-indigo-300 text-[11px] font-semibold tracking-wider uppercase">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Enterprise Portal</span>
            </div>
            <h2 className="text-2xl lg:text-[28px] font-bold text-on-surface dark:text-white tracking-tight">
              Welcome back
            </h2>
            <p className="text-sm text-on-surface-variant dark:text-slate-400">
              Sign in with your account credentials or select a demo profile
              below to test role-based warehouse scoping.
            </p>
          </div>

          {/* Error Alert */}
          {error && (
            <div className="p-3.5 rounded-xl bg-error-container dark:bg-red-950/60 border border-error/20 text-on-error-container dark:text-red-200 text-sm font-medium">
              {error}
            </div>
          )}

          {/* Login Form */}
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="workEmail"
                className="text-[13px] font-semibold text-on-surface dark:text-slate-200"
              >
                Work Email
              </label>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 absolute left-3.5 text-outline pointer-events-none" />
                <input
                  id="workEmail"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@invtrack.test"
                  className="w-full pl-10 pr-4 py-2.5 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-outline rounded-xl text-sm border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/25 transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="passwordInput"
                className="text-[13px] font-semibold text-on-surface dark:text-slate-200"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <Lock className="w-4 h-4 absolute left-3.5 text-outline pointer-events-none" />
                <input
                  id="passwordInput"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-10 pr-11 py-2.5 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-outline rounded-xl text-sm border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/25 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  title="Toggle password visibility"
                  className="absolute right-3 text-outline hover:text-on-surface dark:hover:text-white p-1 rounded-md transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full mt-2 py-3 px-5 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-60 text-white text-[13px] font-semibold tracking-wide flex items-center justify-center gap-2 transition-all shadow-md shadow-primary-container/25 active:scale-[0.99] cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative my-1 flex justify-center">
            <span className="px-3.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-outline dark:text-slate-300 text-[11px] font-semibold uppercase tracking-wider">
              Quick Demo Access • Role Simulations
            </span>
          </div>

          {/* Demo Role Cards */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Select a seeded profile to test dynamic RBAC permissions:
              </span>
              <span className="text-[11px] font-semibold text-primary dark:text-indigo-400">
                1-Click Fill
              </span>
            </div>

            {DEMO_ROLES.map((role) => {
              const Icon = role.icon;
              const isSelected = selectedRole === role.key;

              return (
                <button
                  key={role.key}
                  type="button"
                  onClick={() => handleSelectDemo(role)}
                  className={`text-left p-3.5 rounded-xl transition-all group flex items-start justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? "bg-surface-container dark:bg-slate-800 ring-2 ring-primary-container"
                      : "bg-surface-container-low dark:bg-slate-800/60 hover:bg-surface-container dark:hover:bg-slate-800"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${role.iconBgClass}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[13px] font-semibold text-on-surface dark:text-white">
                          {role.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${role.badgeClass}`}
                        >
                          {role.badge}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant dark:text-slate-400 line-clamp-1">
                        {role.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className={`w-4 h-4 text-outline shrink-0 mt-2 transition-all group-hover:translate-x-0.5 ${role.arrowHoverClass}`}
                  />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
