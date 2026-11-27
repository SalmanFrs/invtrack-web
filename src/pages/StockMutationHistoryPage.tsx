import { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Loader2,
  RefreshCw,
  RotateCcw,
  Scale,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Warehouse {
  id: number;
  code: string;
  name: string;
}

interface StockMutation {
  id: number;
  warehouse_id: number;
  product_id: number;
  type:
    | "inbound"
    | "outbound"
    | "adjustment"
    | "transfer_in"
    | "transfer_out"
    | string;
  stock_before: number;
  qty_change: number;
  stock_after: number;
  reference_no?: string | null;
  notes?: string | null;
  created_at: string;
  product?: { id: number; sku: string; name: string; unit?: string };
  warehouse?: { id: number; code: string; name: string };
  user?: { id: number; name: string; email?: string };
}

type TimePreset = "all" | "today" | "7d" | "month";

export function StockMutationHistoryPage() {
  const { hasRole } = useAuth();
  const isSuperAdmin = hasRole("super_admin");

  const [mutations, setMutations] = useState<StockMutation[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [timePreset, setTimePreset] = useState<TimePreset>("all");

  // Pagination (client-side)
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(15);

  // Audit Detail Modal
  const [selectedMutation, setSelectedMutation] =
    useState<StockMutation | null>(null);

  const extractList = <T,>(payload: unknown): T[] => {
    if (Array.isArray(payload)) return payload as T[];
    if (payload && typeof payload === "object") {
      const obj = payload as Record<string, unknown>;
      if (Array.isArray(obj.data)) return obj.data as T[];
      if (obj.data && typeof obj.data === "object") {
        const nested = obj.data as Record<string, unknown>;
        if (Array.isArray(nested.data)) return nested.data as T[];
      }
    }
    return [];
  };

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mutRes, whRes] = await Promise.all([
        api.get("/stock-mutations"),
        api.get("/warehouses"),
      ]);
      setMutations(extractList<StockMutation>(mutRes.data));
      setWarehouses(extractList<Warehouse>(whRes.data));
    } catch {
      setError(
        "Failed to load stock mutation history. Please check API connection.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, selectedWarehouseId, selectedType, timePreset, rowsPerPage]);

  // Filtered mutations
  const filteredMutations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    return mutations.filter((m) => {
      if (
        selectedWarehouseId &&
        m.warehouse_id !== Number(selectedWarehouseId)
      ) {
        return false;
      }
      if (selectedType && m.type !== selectedType) {
        return false;
      }
      if (timePreset !== "all") {
        const created = new Date(m.created_at);
        if (timePreset === "today" && created < startOfToday) return false;
        if (timePreset === "7d" && created < sevenDaysAgo) return false;
        if (timePreset === "month" && created < startOfMonth) return false;
      }
      if (q) {
        const ref = m.reference_no?.toLowerCase() ?? "";
        const sku = m.product?.sku?.toLowerCase() ?? "";
        const prod = m.product?.name?.toLowerCase() ?? "";
        const notes = m.notes?.toLowerCase() ?? "";
        const op = m.user?.name?.toLowerCase() ?? "";
        if (
          !ref.includes(q) &&
          !sku.includes(q) &&
          !prod.includes(q) &&
          !notes.includes(q) &&
          !op.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [mutations, search, selectedWarehouseId, selectedType, timePreset]);

  // Summary Metrics
  const metrics = useMemo(() => {
    let inboundQty = 0;
    let inboundCount = 0;
    let outboundQty = 0;
    let outboundCount = 0;
    let transferQty = 0;
    let transferCount = 0;
    let adjustmentNet = 0;
    let adjustmentCount = 0;

    for (const m of filteredMutations) {
      if (m.type === "inbound") {
        inboundQty += Math.abs(m.qty_change);
        inboundCount++;
      } else if (m.type === "outbound") {
        outboundQty += Math.abs(m.qty_change);
        outboundCount++;
      } else if (m.type === "transfer_in" || m.type === "transfer_out") {
        transferQty += Math.abs(m.qty_change);
        transferCount++;
      } else if (m.type === "adjustment") {
        adjustmentNet += m.qty_change;
        adjustmentCount++;
      }
    }

    return {
      inboundQty,
      inboundCount,
      outboundQty,
      outboundCount,
      transferQty,
      transferCount,
      adjustmentNet,
      adjustmentCount,
    };
  }, [filteredMutations]);

  // Pagination slice
  const totalPages = Math.max(
    1,
    Math.ceil(filteredMutations.length / rowsPerPage),
  );
  const paginatedMutations = useMemo(() => {
    const start = (page - 1) * rowsPerPage;
    return filteredMutations.slice(start, start + rowsPerPage);
  }, [filteredMutations, page, rowsPerPage]);

  const handleResetFilters = () => {
    setSearch("");
    setSelectedWarehouseId("");
    setSelectedType("");
    setTimePreset("all");
  };

  const handleExportCsv = () => {
    const headers = [
      "Timestamp",
      "Reference No",
      "Warehouse",
      "SKU",
      "Product",
      "Type",
      "Stock Before",
      "Qty Change",
      "Stock After",
      "Operator",
      "Notes",
    ];
    const rows = filteredMutations.map((m) =>
      [
        new Date(m.created_at).toISOString(),
        `"${(m.reference_no ?? "").replace(/"/g, '""')}"`,
        m.warehouse?.code ?? "",
        m.product?.sku ?? "",
        `"${(m.product?.name ?? "").replace(/"/g, '""')}"`,
        m.type,
        m.stock_before,
        m.qty_change,
        m.stock_after,
        `"${(m.user?.name ?? "System").replace(/"/g, '""')}"`,
        `"${(m.notes ?? "").replace(/"/g, '""')}"`,
      ].join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invtrack-mutation-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const formatDateParts = (iso: string) => {
    const d = new Date(iso);
    return {
      date: d.toLocaleDateString("en-CA"), // YYYY-MM-DD
      time: d.toLocaleTimeString("en-GB", { hour12: false }),
    };
  };

  const getInitials = (name?: string) => {
    if (!name) return "SY";
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  const renderTypeBadge = (type: string) => {
    switch (type) {
      case "inbound":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
            <ArrowDown className="w-3 h-3" />
            Inbound
          </span>
        );
      case "outbound":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-tertiary-fixed dark:bg-sky-950 text-tertiary dark:text-sky-300 text-[11px] font-semibold">
            <ArrowUp className="w-3 h-3" />
            Outbound
          </span>
        );
      case "transfer_in":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-300 text-[11px] font-semibold">
            <ArrowLeftRight className="w-3 h-3" />
            Transfer In
          </span>
        );
      case "transfer_out":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-300 text-[11px] font-semibold">
            <ArrowLeftRight className="w-3 h-3" />
            Transfer Out
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-300 text-[11px] font-semibold">
            <Scale className="w-3 h-3" />
            Adjustment
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* Header Card */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 lg:p-6 rounded-xl shadow-xs">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Stock Mutation History
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400" />
              Append-Only Ledger
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400 max-w-2xl">
            Immutable audit trail tracking all SKU movements, stocktake
            adjustments, and inter-warehouse transfers across accessible
            facilities.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container dark:hover:bg-slate-700 text-on-surface dark:text-slate-200 text-[13px] font-medium transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredMutations.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-white text-[13px] font-semibold shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Audit Report (CSV)</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-error-container dark:bg-red-950/60 text-on-error-container dark:text-red-200 text-sm font-medium">
          {error}
        </div>
      )}

      {/* 4 Metric Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Inbound */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 rounded-xl shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                Inbound Received
              </span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-2xl font-bold text-secondary dark:text-emerald-400 tabular-data">
                  +{metrics.inboundQty.toLocaleString()}
                </span>
                <span className="text-xs text-on-surface-variant dark:text-slate-400">
                  units
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-400 flex items-center justify-center">
              <ArrowDown className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400">
            {metrics.inboundCount} inbound log(s)
          </div>
        </div>

        {/* Outbound */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 rounded-xl shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                Outbound Dispatched
              </span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-2xl font-bold text-tertiary dark:text-sky-400 tabular-data">
                  -{metrics.outboundQty.toLocaleString()}
                </span>
                <span className="text-xs text-on-surface-variant dark:text-slate-400">
                  units
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-tertiary-fixed dark:bg-sky-950 text-tertiary dark:text-sky-400 flex items-center justify-center">
              <ArrowUp className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400">
            {metrics.outboundCount} outbound log(s)
          </div>
        </div>

        {/* Transfers */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 rounded-xl shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                Inter-Branch Transits
              </span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-2xl font-bold text-primary dark:text-indigo-400 tabular-data">
                  {metrics.transferQty.toLocaleString()}
                </span>
                <span className="text-xs text-on-surface-variant dark:text-slate-400">
                  units
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-400 flex items-center justify-center">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400">
            {metrics.transferCount} transfer movement(s)
          </div>
        </div>

        {/* Adjustments */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5 rounded-xl shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                Stocktake Adjustments
              </span>
              <div className="flex items-baseline gap-1.5 mt-1">
                <span className="text-2xl font-bold text-error dark:text-red-400 tabular-data">
                  {metrics.adjustmentNet > 0
                    ? `+${metrics.adjustmentNet.toLocaleString()}`
                    : metrics.adjustmentNet.toLocaleString()}
                </span>
                <span className="text-xs text-on-surface-variant dark:text-slate-400">
                  net
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-xl bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-400 flex items-center justify-center">
              <Scale className="w-5 h-5" />
            </div>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400">
            {metrics.adjustmentCount} stocktake audit(s)
          </div>
        </div>
      </div>

      {/* Filter Control Bar */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3.5 rounded-xl shadow-xs flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by Reference, SKU, product, operator, or note..."
            className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-3 py-2 rounded-xl border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 transition-all"
          />
        </div>

        {/* Dropdowns & Presets */}
        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <select
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium py-2 px-3 rounded-xl border border-transparent focus:border-primary-container focus:outline-none cursor-pointer"
            >
              <option value="">All Branches</option>
              {warehouses.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.code} — {wh.name}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium py-2 px-3 rounded-xl border border-transparent focus:border-primary-container focus:outline-none cursor-pointer"
          >
            <option value="">All Mutation Types</option>
            <option value="inbound">Inbound (+)</option>
            <option value="outbound">Outbound (-)</option>
            <option value="transfer_in">Transfer In</option>
            <option value="transfer_out">Transfer Out</option>
            <option value="adjustment">Stocktake Adjustment</option>
          </select>

          {/* Time Presets */}
          <div className="flex items-center bg-surface-container-low dark:bg-slate-800 p-1 rounded-xl">
            {(
              [
                { key: "all", label: "All Time" },
                { key: "today", label: "Today" },
                { key: "7d", label: "Last 7D" },
                { key: "month", label: "This Month" },
              ] as const
            ).map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setTimePreset(p.key)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  timePreset === p.key
                    ? "bg-surface-container-lowest dark:bg-slate-700 text-primary dark:text-indigo-300 shadow-xs"
                    : "text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-on-surface-variant dark:text-slate-400 hover:text-primary dark:hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Dense Audit Table */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Reference No.</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4">Item &amp; SKU</th>
                <th className="py-3 px-4 text-center">Type</th>
                <th className="py-3 px-4">Stock Flow Ledger</th>
                <th className="py-3 px-4">Authorized By</th>
                <th className="py-3 px-4">Audit Note</th>
                <th className="py-3 px-4 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                      Loading audit ledger...
                    </span>
                  </td>
                </tr>
              ) : paginatedMutations.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    No stock mutation records match the current filters.
                  </td>
                </tr>
              ) : (
                paginatedMutations.map((m) => {
                  const { date, time } = formatDateParts(m.created_at);
                  const unit = m.product?.unit ?? "pcs";
                  const deltaClass =
                    m.qty_change > 0
                      ? "text-secondary dark:text-emerald-300 bg-secondary-container/40 dark:bg-emerald-950/80"
                      : "text-error dark:text-red-300 bg-error-container/50 dark:bg-red-950/80";

                  return (
                    <tr
                      key={m.id}
                      className="hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap tabular-data">
                        <div className="text-xs font-medium text-on-surface dark:text-slate-200">
                          {date}
                        </div>
                        <div className="text-[11px] text-outline dark:text-slate-400">
                          {time}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {m.reference_no ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary dark:text-indigo-400 tabular-data">
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            {m.reference_no}
                          </span>
                        ) : (
                          <span className="text-xs text-outline dark:text-slate-500">
                            —
                          </span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-[11px] font-semibold">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-indigo-400" />
                          {m.warehouse?.code ?? `WH-${m.warehouse_id}`}
                        </span>
                      </td>

                      <td className="py-3 px-4 min-w-[180px]">
                        <div className="text-xs font-bold text-primary dark:text-indigo-400 tabular-data">
                          {m.product?.sku ?? "—"}
                        </div>
                        <div
                          className="text-xs font-medium text-on-surface dark:text-slate-200 truncate max-w-[200px]"
                          title={m.product?.name}
                        >
                          {m.product?.name ?? "Unknown Product"}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap text-center">
                        {renderTypeBadge(m.type)}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap tabular-data text-xs">
                        <div className="flex items-center gap-1.5">
                          <span className="text-on-surface-variant dark:text-slate-400">
                            {m.stock_before}
                          </span>
                          <span className="text-outline dark:text-slate-500">
                            →
                          </span>
                          <span
                            className={`font-bold px-1.5 py-0.5 rounded ${deltaClass}`}
                          >
                            {m.qty_change > 0
                              ? `+${m.qty_change}`
                              : m.qty_change}
                          </span>
                          <span className="text-outline dark:text-slate-500">
                            →
                          </span>
                          <span className="font-bold text-on-surface dark:text-white">
                            {m.stock_after} {unit}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-300 flex items-center justify-center font-bold text-[11px] shrink-0">
                            {getInitials(m.user?.name)}
                          </div>
                          <span className="text-xs font-medium text-on-surface dark:text-slate-200">
                            {m.user?.name ?? "System"}
                          </span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div
                          className="text-xs text-on-surface-variant dark:text-slate-400 max-w-[160px] truncate"
                          title={m.notes ?? ""}
                        >
                          {m.notes || "—"}
                        </div>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setSelectedMutation(m)}
                          title="View Audit Details"
                          className="p-1.5 rounded-lg text-on-surface-variant dark:text-slate-400 hover:text-primary dark:hover:text-indigo-400 hover:bg-surface-container dark:hover:bg-slate-800 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="px-4 py-3 bg-surface-container-low/60 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-4 text-xs text-on-surface-variant dark:text-slate-400">
            <span>
              Showing{" "}
              <strong className="text-on-surface dark:text-white">
                {filteredMutations.length === 0
                  ? 0
                  : (page - 1) * rowsPerPage + 1}
              </strong>{" "}
              to{" "}
              <strong className="text-on-surface dark:text-white">
                {Math.min(page * rowsPerPage, filteredMutations.length)}
              </strong>{" "}
              of{" "}
              <strong className="text-on-surface dark:text-white">
                {filteredMutations.length}
              </strong>{" "}
              entries
            </span>

            <div className="flex items-center gap-1.5">
              <span>Rows:</span>
              <select
                value={rowsPerPage}
                onChange={(e) => setRowsPerPage(Number(e.target.value))}
                className="bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 outline-none cursor-pointer"
              >
                <option value={15}>15</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-on-surface dark:text-slate-200 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2.5 text-xs font-semibold text-on-surface dark:text-slate-200 tabular-data">
              {page} / {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-on-surface dark:text-slate-200 disabled:opacity-40 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* READ-ONLY AUDIT DETAIL MODAL */}
      {selectedMutation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-secondary dark:text-emerald-400" />
                <h2 className="text-base font-semibold text-on-surface dark:text-white">
                  Mutation Audit Record #{selectedMutation.id}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMutation(null)}
                className="p-1 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-high dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Type
                </span>
                {renderTypeBadge(selectedMutation.type)}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Timestamp
                </span>
                <span className="font-semibold text-on-surface dark:text-white tabular-data">
                  {new Date(selectedMutation.created_at).toLocaleString(
                    "en-GB",
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Reference No.
                </span>
                <span className="font-semibold text-primary dark:text-indigo-400 tabular-data">
                  {selectedMutation.reference_no || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Warehouse
                </span>
                <span className="font-semibold text-on-surface dark:text-white">
                  {selectedMutation.warehouse?.name} (
                  {selectedMutation.warehouse?.code})
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Product
                </span>
                <span className="font-semibold text-on-surface dark:text-white text-right">
                  {selectedMutation.product?.sku} —{" "}
                  {selectedMutation.product?.name}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between tabular-data">
                <div className="text-center">
                  <div className="text-[10px] uppercase text-on-surface-variant dark:text-slate-400">
                    Before
                  </div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    {selectedMutation.stock_before}
                  </div>
                </div>
                <span className="text-outline">→</span>
                <div className="text-center">
                  <div className="text-[10px] uppercase text-on-surface-variant dark:text-slate-400">
                    Delta
                  </div>
                  <div
                    className={`text-sm font-bold ${
                      selectedMutation.qty_change > 0
                        ? "text-secondary dark:text-emerald-400"
                        : "text-error dark:text-red-400"
                    }`}
                  >
                    {selectedMutation.qty_change > 0
                      ? `+${selectedMutation.qty_change}`
                      : selectedMutation.qty_change}
                  </div>
                </div>
                <span className="text-outline">→</span>
                <div className="text-center">
                  <div className="text-[10px] uppercase text-on-surface-variant dark:text-slate-400">
                    After
                  </div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    {selectedMutation.stock_after}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Authorized By
                </span>
                <span className="font-semibold text-on-surface dark:text-white">
                  {selectedMutation.user?.name ?? "System"}
                </span>
              </div>
              <div className="flex flex-col gap-1 pt-1">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Notes
                </span>
                <div className="p-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200">
                  {selectedMutation.notes || "No remarks recorded."}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-surface-container-low dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedMutation(null)}
                className="px-4 py-1.5 rounded-xl bg-primary-container hover:bg-primary text-white text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
