import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  FolderKanban,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Search,
  Sun,
  Truck,
  User,
  Warehouse,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useTheme } from "../contexts/ThemeContext";

const NAV_ITEMS = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutGrid },
  { to: "/warehouse-stock", label: "Warehouse Stock", icon: Warehouse },
  { to: "/stock-mutations", label: "Stock Mutations", icon: ArrowLeftRight },
  { to: "/transfers", label: "Inter-Branch Transfers", icon: Truck },
  { to: "/products", label: "Product Catalog", icon: FolderKanban },
  { to: "/warehouses", label: "Branches & Users", icon: Building2 },
];

export function DashboardLayout() {
  const { user, logout, hasRole } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const primaryRole = user?.roles?.[0] ?? "staff";
  const roleLabel =
    primaryRole === "super_admin"
      ? "Super Admin"
      : primaryRole === "warehouse_lead"
        ? "Warehouse Lead"
        : "Staff";

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface dark:bg-slate-950 text-on-surface dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-40 lg:hidden"
        />
      )}

      {/* Fixed Sidebar (240px) */}
      <aside
        className={`fixed left-0 top-0 h-full w-[240px] bg-surface-container-low dark:bg-slate-900 border-r border-slate-200/70 dark:border-slate-800 z-50 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex flex-col">
          {/* Brand Header */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-primary-container flex items-center justify-center text-white shadow-sm">
                <Boxes className="w-4.5 h-4.5" />
              </div>
              <span className="text-base font-bold tracking-tight text-on-surface dark:text-white">
                InvTrack
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-semibold">
                v1.0
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1 rounded-lg text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="flex flex-col gap-1 px-2.5 mt-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-primary-container text-white shadow-sm"
                        : "text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-high dark:hover:bg-slate-800 hover:text-on-surface dark:hover:text-white"
                    }`
                  }
                >
                  <Icon className="w-4.5 h-4.5 shrink-0" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Bottom User Profile & Logout */}
        <div className="p-2.5 border-t border-slate-200/60 dark:border-slate-800">
          <div className="p-2.5 rounded-xl bg-surface-container dark:bg-slate-800/80 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative shrink-0">
                <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center text-white">
                  <User className="w-4 h-4" />
                </div>
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-secondary ring-2 ring-surface-container dark:ring-slate-800" />
              </div>
              <div className="min-w-0 flex flex-col">
                <span className="text-[13px] font-semibold text-on-surface dark:text-white truncate">
                  {user?.name ?? "User"}
                </span>
                <span className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate">
                  {roleLabel}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg text-on-surface-variant dark:text-slate-400 hover:bg-error-container hover:text-on-error-container dark:hover:bg-red-950/60 dark:hover:text-red-300 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="lg:pl-[240px] flex flex-col min-h-screen">
        {/* Topbar */}
        <header className="sticky top-0 h-16 bg-surface/85 dark:bg-slate-950/85 backdrop-blur-xl border-b border-slate-200/70 dark:border-slate-800 z-30 flex items-center justify-between px-4 lg:px-6 gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-xl text-on-surface-variant hover:bg-surface-container-high dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Active Warehouse Scope Pill */}
            <div className="flex items-center gap-2 bg-surface-container dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200/60 dark:border-slate-700">
              <Building2 className="w-4 h-4 text-primary dark:text-indigo-400 shrink-0" />
              <span className="text-[13px] font-medium text-on-surface dark:text-slate-100 truncate max-w-[200px] sm:max-w-xs">
                {hasRole("super_admin")
                  ? "All Warehouses (Global View)"
                  : user?.warehouse
                    ? `${user.warehouse.name} (${user.warehouse.code})`
                    : "Assigned Warehouse"}
              </span>
            </div>
          </div>

          {/* Search Bar (Desktop) */}
          <div className="hidden md:flex flex-1 max-w-md mx-4">
            <div className="relative w-full flex items-center">
              <Search className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                placeholder="Search SKU, product, or reference..."
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    const val = (e.target as HTMLInputElement).value.trim();
                    if (val)
                      navigate(`/products?search=${encodeURIComponent(val)}`);
                  }
                }}
                className="w-full bg-surface-container-low dark:bg-slate-900 text-on-surface dark:text-slate-100 placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-4 py-2 rounded-xl border border-slate-200/60 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary-container/30 transition-all"
              />
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-container/70 dark:bg-emerald-950/70 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              <span>API Live</span>
            </div>

            <a
              href="https://github.com/SalmanFrs/invtrack-web"
              target="_blank"
              rel="noopener noreferrer"
              title="GitHub Repository"
              className="p-2 rounded-xl text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors"
            >
              <svg
                aria-hidden="true"
                className="w-4.5 h-4.5 fill-current"
                viewBox="0 0 24 24"
              >
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
            </a>

            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="p-2 rounded-xl text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {isDark ? (
                <Sun className="w-4.5 h-4.5" />
              ) : (
                <Moon className="w-4.5 h-4.5" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
