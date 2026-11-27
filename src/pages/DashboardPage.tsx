import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeftRight,
  ChevronRight,
  Layers,
  Loader2,
  Package,
  PlusSquare,
  RefreshCw,
  Truck,
} from "lucide-react";
import { api } from "../lib/api";

interface LowStockItem {
  id: number;
  quantity: number;
  min_stock: number;
  product?: { id: number; sku: string; name: string; unit?: string };
  warehouse?: { id: number; code: string; name: string };
}

interface RecentMutation {
  id: number;
  type:
    | "inbound"
    | "outbound"
    | "adjustment"
    | "transfer_in"
    | "transfer_out"
    | string;
  qty_change: number;
  stock_before: number;
  stock_after: number;
  reference_no?: string | null;
  notes?: string | null;
  created_at: string;
  product?: { sku: string; name: string; unit?: string };
  warehouse?: { code: string; name: string };
  user?: { name: string };
}

interface DashboardSummary {
  total_warehouses: number;
  total_products: number;
  total_stock_quantity: number;
  low_stock_count: number;
  pending_transfers_count: number;
  low_stock_items: LowStockItem[];
  recent_mutations: RecentMutation[];
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mutationFilter, setMutationFilter] = useState<
    "all" | "inbound" | "outbound" | "transfer"
  >("all");

  const fetchDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get("/dashboard/summary");
      const payload = res.data.data ?? res.data;
      const summary = payload.summary ?? payload.kpi ?? payload;

      setData({
        total_warehouses: Number(summary.total_warehouses ?? 0),
        total_products: Number(summary.total_products ?? 0),
        total_stock_quantity: Number(summary.total_stock_quantity ?? 0),
        low_stock_count: Number(summary.low_stock_count ?? 0),
        pending_transfers_count: Number(summary.pending_transfers_count ?? 0),
        low_stock_items: payload.low_stock_items ?? [],
        recent_mutations: payload.recent_mutations ?? [],
      });
    } catch {
      setError("Failed to load dashboard telemetry. Check API connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  const filteredMutations = (data?.recent_mutations ?? []).filter((m) => {
    if (mutationFilter === "all") return true;
    if (mutationFilter === "transfer") return m.type.includes("transfer");
    return m.type === mutationFilter;
  });

  const formatDate = (iso: string) => {
    return new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getTypeBadge = (type: string) => {
    if (type === "inbound" || type === "transfer_in") {
      return "bg-secondary-container text-on-secondary-container dark:bg-emerald-950 dark:text-emerald-300";
    }
    if (type === "outbound" || type === "transfer_out") {
      return "bg-tertiary-fixed text-on-tertiary-fixed dark:bg-sky-950 dark:text-sky-300";
    }
    return "bg-primary-fixed text-on-primary-fixed-variant dark:bg-indigo-950 dark:text-indigo-300";
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[60vh] gap-2.5 text-on-surface-variant dark:text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin text-primary-container" />
        <span className="text-sm font-medium">
          Loading enterprise telemetry...
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* Page Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Enterprise Inventory Overview
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              Sync Active
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            Real-time multi-branch stock telemetry and mutation auditing across
            your accessible warehouses
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={fetchDashboard}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <Link
            to="/transfers"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 transition-colors"
          >
            <ArrowLeftRight className="w-4 h-4" />
            <span>Inter-Branch Transfer</span>
          </Link>

          <Link
            to="/warehouse-stock"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-white text-[13px] font-semibold shadow-sm transition-colors"
          >
            <PlusSquare className="w-4 h-4" />
            <span>Record Stock Mutation</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-error-container dark:bg-red-950/60 text-on-error-container dark:text-red-200 text-sm font-medium">
          {error}
        </div>
      )}

      {/* 1. Top KPI Row (4 Equal Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Total Active SKUs */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Total Active SKUs
            </span>
            <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-indigo-950/70 flex items-center justify-center text-primary dark:text-indigo-400">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {(data?.total_products ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400">
            <span>Across {data?.total_warehouses ?? 0} warehouse(s)</span>
            <span className="text-secondary dark:text-emerald-400 font-semibold">
              Catalog Active
            </span>
          </div>
        </div>

        {/* KPI 2: Total Stock Units */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Total Stock Units
            </span>
            <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-indigo-950/70 flex items-center justify-center text-primary dark:text-indigo-400">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {(data?.total_stock_quantity ?? 0).toLocaleString()}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400">
            <span>Physical inventory on hand</span>
            <span className="font-medium">Verified</span>
          </div>
        </div>

        {/* KPI 3: Low-Stock Alerts */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-error" />
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Low-Stock Alerts
            </span>
            <span className="px-2 py-0.5 rounded-full bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-300 text-[11px] font-semibold">
              Requires Reorder
            </span>
          </div>
          <div className="my-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-error dark:text-red-400 tabular-data">
              {data?.low_stock_count ?? 0}
            </span>
            <span className="text-[13px] text-on-surface-variant dark:text-slate-400">
              items flagged
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-error dark:text-red-400 font-medium">
            <span>Below minimum safety threshold</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>

        {/* KPI 4: Pending Transfers */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Pending Transfers
            </span>
            <div className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-sky-950/70 flex items-center justify-center text-tertiary dark:text-sky-400">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="my-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {data?.pending_transfers_count ?? 0}
            </span>
            <span className="text-[13px] text-on-surface-variant dark:text-slate-400">
              active shipments
            </span>
          </div>
          <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400">
            <span>Requested or in-transit</span>
            <Link
              to="/transfers"
              className="px-2 py-0.5 rounded bg-surface-container-high dark:bg-sky-950 text-tertiary dark:text-sky-300 text-[11px] font-semibold hover:underline"
            >
              Manage
            </Link>
          </div>
        </div>
      </div>

      {/* 2. Middle Two-Column Grid: Recent Ledger + Critical Low-Stock Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left (8 cols): Recent Stock Mutations Ledger */}
        <div className="lg:col-span-8 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
            <div>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Recent Stock Mutations
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                Immutable audit log for inbound, outbound, adjustments, and
                transfers
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center bg-surface-container-low dark:bg-slate-800 p-1 rounded-xl self-start">
              {(["all", "inbound", "outbound", "transfer"] as const).map(
                (tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setMutationFilter(tab)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${
                      mutationFilter === tab
                        ? "bg-surface-container-lowest dark:bg-slate-700 text-on-surface dark:text-white shadow-xs"
                        : "text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                  <th className="py-2.5 px-3 rounded-l-lg">Time</th>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">Warehouse</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 rounded-r-lg">Operator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                {filteredMutations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="py-8 text-center text-xs text-on-surface-variant dark:text-slate-400"
                    >
                      No stock mutations recorded for this filter yet.
                    </td>
                  </tr>
                ) : (
                  filteredMutations.map((m) => (
                    <tr
                      key={m.id}
                      className="hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3 text-xs text-on-surface-variant dark:text-slate-400 whitespace-nowrap tabular-data">
                        {formatDate(m.created_at)}
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-[13px] font-medium text-on-surface dark:text-slate-100">
                          {m.product?.name ?? "—"}
                        </div>
                        <div className="text-[11px] font-semibold text-primary dark:text-indigo-400 tabular-data">
                          {m.product?.sku}{" "}
                          {m.reference_no ? `• ${m.reference_no}` : ""}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs text-on-surface dark:text-slate-300">
                        {m.warehouse?.code ?? "—"}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${getTypeBadge(
                            m.type,
                          )}`}
                        >
                          {m.type.replace("_", " ")}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-3 text-right text-[13px] font-bold tabular-data ${
                          m.qty_change > 0
                            ? "text-secondary dark:text-emerald-400"
                            : "text-error dark:text-red-400"
                        }`}
                      >
                        {m.qty_change > 0 ? `+${m.qty_change}` : m.qty_change}
                      </td>
                      <td className="py-3 px-3 text-xs text-on-surface-variant dark:text-slate-300">
                        {m.user?.name ?? "System"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-auto pt-4 flex justify-end">
            <Link
              to="/stock-mutations"
              className="text-xs font-semibold text-primary dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5"
            >
              View full audit trail <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right (4 cols): Critical Low-Stock Queue */}
        <div className="lg:col-span-4 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-semibold text-on-surface dark:text-white">
                  Critical Low-Stock
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-300 text-[11px] font-semibold">
                  {data?.low_stock_count ?? 0}
                </span>
              </div>
              <Link
                to="/warehouse-stock?low_stock=true"
                className="text-xs font-semibold text-primary dark:text-indigo-400 hover:underline flex items-center"
              >
                View All <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex flex-col gap-2.5">
              {(data?.low_stock_items ?? []).length === 0 ? (
                <div className="p-6 rounded-xl bg-surface-container-low dark:bg-slate-800/50 text-center text-xs text-on-surface-variant dark:text-slate-400">
                  All warehouse stock levels are healthy.
                </div>
              ) : (
                data?.low_stock_items.map((item) => {
                  const pct =
                    item.min_stock > 0
                      ? Math.min(
                          100,
                          Math.round((item.quantity / item.min_stock) * 100),
                        )
                      : 0;
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/60 hover:bg-surface-container dark:hover:bg-slate-800 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-primary dark:text-indigo-400 tabular-data">
                            {item.product?.sku ?? "SKU"}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-surface-container-highest dark:bg-slate-700 text-on-surface-variant dark:text-slate-300 text-[10px] font-semibold">
                            {item.warehouse?.code ?? "WH"}
                          </span>
                        </div>
                        <Link
                          to="/warehouse-stock"
                          className="px-2 py-0.5 rounded-lg bg-surface-container-lowest dark:bg-slate-900 hover:bg-primary-container hover:text-white text-primary dark:text-indigo-300 text-[11px] font-semibold shadow-xs transition-colors"
                        >
                          + Restock
                        </Link>
                      </div>
                      <div className="text-[13px] font-medium text-on-surface dark:text-slate-100 truncate mt-1">
                        {item.product?.name ?? "Unknown Product"}
                      </div>
                      <div className="mt-2">
                        <div className="flex justify-between items-center text-xs mb-1 tabular-data">
                          <span className="text-error dark:text-red-400 font-semibold">
                            {item.quantity} {item.product?.unit ?? "units"}
                          </span>
                          <span className="text-on-surface-variant dark:text-slate-400">
                            Min: {item.min_stock}
                          </span>
                        </div>
                        <div className="w-full bg-surface-container-high dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-error h-full rounded-full transition-all"
                            style={{ width: `${Math.max(pct, 6)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
