import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Boxes,
  CheckCircle2,
  Download,
  FileText,
  History,
  Loader2,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Warehouse {
  id: number;
  code: string;
  name: string;
}

interface Product {
  id: number;
  sku: string;
  name: string;
  unit?: string;
  category?: { id: number; name: string } | null;
}

interface InventoryItem {
  id: number;
  warehouse_id: number;
  product_id: number;
  quantity: number;
  min_stock: number;
  warehouse?: Warehouse;
  product?: Product;
}

type MutationType = "inbound" | "outbound" | "adjustment";
type HealthFilter = "all" | "healthy" | "low" | "out";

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

export function WarehouseStockPage() {
  const { user, hasRole } = useAuth();
  const isSuperAdmin = hasRole("super_admin");
  const [searchParams] = useSearchParams();

  const [inventories, setInventories] = useState<InventoryItem[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>("");
  const [healthFilter, setHealthFilter] = useState<HealthFilter>(
    searchParams.get("low_stock") === "true" ? "low" : "all",
  );

  // Mutation Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [mutationType, setMutationType] = useState<MutationType>("inbound");
  const [formWarehouseId, setFormWarehouseId] = useState<string>("");
  const [formProductId, setFormProductId] = useState<string>("");
  const [formQuantity, setFormQuantity] = useState<number>(10);
  const [formReferenceNo, setFormReferenceNo] = useState("");
  const [formNotes, setFormNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const fetchAllData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const invParams: Record<string, string> = {};
      if (isSuperAdmin && selectedWarehouseId) {
        invParams.warehouse_id = selectedWarehouseId;
      }

      const [invRes, whRes, prodRes] = await Promise.all([
        api.get("/inventories", { params: invParams }),
        api.get("/warehouses"),
        api.get("/products"),
      ]);

      setInventories(extractList<InventoryItem>(invRes.data));
      setWarehouses(extractList<Warehouse>(whRes.data));
      setProducts(extractList<Product>(prodRes.data));
    } catch {
      setError(
        "Failed to load warehouse inventory. Please verify API connection.",
      );
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, selectedWarehouseId]);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  // Health classification helper
  const getHealth = (item: InventoryItem): "out" | "low" | "healthy" => {
    if (item.quantity <= 0) return "out";
    if (item.quantity <= item.min_stock) return "low";
    return "healthy";
  };

  // Summary counts
  const counts = useMemo(() => {
    let healthy = 0;
    let low = 0;
    let out = 0;
    let totalUnits = 0;

    for (const item of inventories) {
      totalUnits += item.quantity;
      const h = getHealth(item);
      if (h === "out") out++;
      else if (h === "low") low++;
      else healthy++;
    }

    return {
      total: inventories.length,
      healthy,
      low,
      out,
      totalUnits,
    };
  }, [inventories]);

  // Filtered rows
  const filteredInventories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventories.filter((item) => {
      const h = getHealth(item);
      if (healthFilter !== "all" && h !== healthFilter) return false;
      if (!q) return true;
      const sku = item.product?.sku?.toLowerCase() ?? "";
      const name = item.product?.name?.toLowerCase() ?? "";
      const wh = item.warehouse?.code?.toLowerCase() ?? "";
      return sku.includes(q) || name.includes(q) || wh.includes(q);
    });
  }, [inventories, healthFilter, search]);

  // Open mutation modal (optionally pre-filled from a table row)
  const openMutationModal = (item?: InventoryItem) => {
    setModalError(null);
    setMutationType("inbound");

    const defaultWhId =
      item?.warehouse_id?.toString() ||
      (!isSuperAdmin && user?.warehouse_id
        ? user.warehouse_id.toString()
        : "") ||
      selectedWarehouseId ||
      warehouses[0]?.id?.toString() ||
      "";

    const defaultProdId =
      item?.product_id?.toString() || products[0]?.id?.toString() || "";

    setFormWarehouseId(defaultWhId);
    setFormProductId(defaultProdId);
    setFormQuantity(10);
    setFormReferenceNo("");
    setFormNotes("");
    setModalOpen(true);
  };

  // Current stock lookup for modal live balance preview
  const currentModalStock = useMemo(() => {
    if (!formWarehouseId || !formProductId) return 0;
    const match = inventories.find(
      (i) =>
        i.warehouse_id === Number(formWarehouseId) &&
        i.product_id === Number(formProductId),
    );
    return match?.quantity ?? 0;
  }, [inventories, formWarehouseId, formProductId]);

  const selectedProductObj = useMemo(
    () => products.find((p) => p.id === Number(formProductId)),
    [products, formProductId],
  );

  const projectedBalance = useMemo(() => {
    const qty = Number.isNaN(formQuantity) ? 0 : formQuantity;
    if (mutationType === "inbound") return currentModalStock + qty;
    if (mutationType === "outbound") return currentModalStock - qty;
    return qty; // adjustment sets absolute physical count
  }, [mutationType, currentModalStock, formQuantity]);

  const projectedDelta = projectedBalance - currentModalStock;

  const handleSubmitMutation = async (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!formProductId) {
      setModalError("Please select a product.");
      return;
    }
    if (isSuperAdmin && !formWarehouseId) {
      setModalError("Please select a target warehouse.");
      return;
    }
    if (mutationType === "outbound" && projectedBalance < 0) {
      setModalError("Outbound quantity exceeds available physical stock.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, unknown> = {
        product_id: Number(formProductId),
        type: mutationType,
        quantity: Number(formQuantity),
      };

      if (formWarehouseId) {
        payload.warehouse_id = Number(formWarehouseId);
      }
      if (formReferenceNo.trim()) {
        payload.reference_no = formReferenceNo.trim();
      }
      if (formNotes.trim()) {
        payload.notes = formNotes.trim();
      }

      await api.post("/inventories/mutate", payload);
      setModalOpen(false);
      setSuccessMessage("Stock mutation recorded and ledger updated.");
      setTimeout(() => setSuccessMessage(null), 4000);
      await fetchAllData();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const errors = err.response?.data?.errors;
        const firstValidationErr =
          errors && typeof errors === "object"
            ? Object.values(errors).flat()[0]
            : null;
        setModalError(
          (firstValidationErr as string) ||
            err.response?.data?.message ||
            "Failed to record stock mutation.",
        );
      } else {
        setModalError("Unexpected error while submitting mutation.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Client-side CSV export
  const handleExportCsv = () => {
    const headers = [
      "SKU",
      "Product",
      "Warehouse Code",
      "Warehouse Name",
      "Quantity",
      "Min Stock",
      "Status",
    ];
    const rows = filteredInventories.map((i) => {
      const h = getHealth(i);
      const status =
        h === "out" ? "Out of Stock" : h === "low" ? "Low Stock" : "Healthy";
      return [
        i.product?.sku ?? "",
        `"${(i.product?.name ?? "").replace(/"/g, '""')}"`,
        i.warehouse?.code ?? "",
        `"${(i.warehouse?.name ?? "").replace(/"/g, '""')}"`,
        i.quantity,
        i.min_stock,
        status,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invtrack-warehouse-stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Warehouse Inventory
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              Live Stock
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            Monitor physical buffer levels and record transaction-safe inbound,
            outbound, or stocktake adjustments.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchAllData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredInventories.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => openMutationModal()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-white text-[13px] font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Record Mutation</span>
          </button>
        </div>
      </div>

      {/* Alerts */}
      {successMessage && (
        <div className="p-3.5 rounded-xl bg-secondary-container/70 dark:bg-emerald-950/70 border border-secondary/20 text-on-secondary-container dark:text-emerald-200 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-error-container dark:bg-red-950/60 text-on-error-container dark:text-red-200 text-sm font-medium">
          {error}
        </div>
      )}

      {/* Quick Stat Metric Bar (3 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
              Total Tracked Lines
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
                {counts.total}
              </span>
              <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                SKU-Warehouse pairs
              </span>
            </div>
            <span className="text-xs text-secondary dark:text-emerald-400 mt-1 block font-medium">
              {counts.healthy} healthy lines
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-primary-fixed dark:bg-indigo-950/80 flex items-center justify-center text-primary dark:text-indigo-400">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
              Low Buffer Alerts
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold text-error dark:text-red-400 tabular-data">
                {counts.low + counts.out}
              </span>
              <span className="text-xs font-medium text-error dark:text-red-400">
                flagged lines
              </span>
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
              {counts.out} out of stock • {counts.low} below min. buffer
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-error-container dark:bg-red-950/80 flex items-center justify-center text-error dark:text-red-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
              Total Physical Units
            </span>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
                {counts.totalUnits.toLocaleString()}
              </span>
              <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                units on hand
              </span>
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
              Across current filter scope
            </span>
          </div>
          <div className="w-11 h-11 rounded-xl bg-secondary-container dark:bg-emerald-950/80 flex items-center justify-center text-secondary dark:text-emerald-400">
            <Package className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter & Search Strip */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Search Input */}
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by SKU, product, or warehouse..."
              className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-3 py-2 rounded-xl border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 transition-all"
            />
          </div>

          {/* Warehouse Filter (Super Admin only) */}
          {isSuperAdmin && (
            <select
              value={selectedWarehouseId}
              onChange={(e) => setSelectedWarehouseId(e.target.value)}
              className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium py-2 px-3 rounded-xl border border-transparent focus:border-primary-container focus:outline-none cursor-pointer"
            >
              <option value="">All Warehouses</option>
              {warehouses.map((wh) => (
                <option key={wh.id} value={wh.id}>
                  {wh.name} ({wh.code})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Status Filter Pills */}
        <div className="flex items-center flex-wrap gap-1 p-1 bg-surface-container-low dark:bg-slate-800 rounded-xl shrink-0">
          {(
            [
              { key: "all", label: `All (${counts.total})`, dot: null },
              {
                key: "healthy",
                label: `Healthy (${counts.healthy})`,
                dot: "bg-secondary dark:bg-emerald-400",
              },
              {
                key: "low",
                label: `Low Stock (${counts.low})`,
                dot: "bg-error dark:bg-red-400",
              },
              {
                key: "out",
                label: `Out (${counts.out})`,
                dot: "bg-outline dark:bg-slate-400",
              },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setHealthFilter(pill.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                healthFilter === pill.key
                  ? "bg-surface-container-lowest dark:bg-slate-700 text-on-surface dark:text-white shadow-xs"
                  : "text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white"
              }`}
            >
              {pill.dot && (
                <span className={`w-1.5 h-1.5 rounded-full ${pill.dot}`} />
              )}
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inventory Data Table */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">SKU Code</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Warehouse</th>
                <th className="py-3 px-4 text-right">Physical Count</th>
                <th className="py-3 px-4 text-right">Min. Buffer</th>
                <th className="py-3 px-4 text-center">Stock Health</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                      Loading inventory records...
                    </span>
                  </td>
                </tr>
              ) : filteredInventories.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    No inventory items match the current filter.
                  </td>
                </tr>
              ) : (
                filteredInventories.map((item) => {
                  const health = getHealth(item);
                  const unit = item.product?.unit ?? "pcs";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-primary dark:text-indigo-400 text-xs tabular-data whitespace-nowrap">
                        {item.product?.sku ?? "—"}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-on-surface dark:text-slate-100 text-[13px]">
                          {item.product?.name ?? "Unknown Product"}
                        </div>
                        {item.product?.category?.name && (
                          <div className="text-xs text-on-surface-variant dark:text-slate-400">
                            {item.product.category.name}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-xs font-semibold tabular-data">
                          {item.warehouse?.code ?? `WH-${item.warehouse_id}`}
                        </span>
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-bold tabular-data ${
                          health === "low"
                            ? "text-error dark:text-red-400"
                            : health === "out"
                              ? "text-on-surface-variant dark:text-slate-500"
                              : "text-on-surface dark:text-white"
                        }`}
                      >
                        {item.quantity.toLocaleString()}{" "}
                        <span className="text-xs font-normal text-on-surface-variant dark:text-slate-400">
                          {unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-on-surface-variant dark:text-slate-400 tabular-data">
                        {item.min_stock.toLocaleString()} {unit}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {health === "healthy" && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400" />
                            Healthy
                          </span>
                        )}
                        {health === "low" && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-300 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-error dark:bg-red-400" />
                            Low Stock
                          </span>
                        )}
                        {health === "out" && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-highest dark:bg-slate-800 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold">
                            <span className="w-1.5 h-1.5 rounded-full bg-outline dark:bg-slate-500" />
                            Out of Stock
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to="/stock-mutations"
                            title="View Mutation History"
                            className="p-1.5 rounded-lg bg-surface-container dark:bg-slate-800 hover:bg-surface-container-highest dark:hover:bg-slate-700 text-on-surface-variant dark:text-slate-300 transition-colors"
                          >
                            <History className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openMutationModal(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary text-white text-[11px] font-semibold shadow-xs transition-colors cursor-pointer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                            Mutate
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 bg-surface-container-low/70 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-800 text-xs text-on-surface-variant dark:text-slate-400 flex items-center justify-between">
          <span>
            Showing{" "}
            <strong className="text-on-surface dark:text-white">
              {filteredInventories.length}
            </strong>{" "}
            of{" "}
            <strong className="text-on-surface dark:text-white">
              {inventories.length}
            </strong>{" "}
            tracked inventory lines
          </span>
        </div>
      </div>

      {/* RECORD STOCK MUTATION MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-[520px] bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
            {/* Modal Header */}
            <div className="px-6 pt-5 pb-4 flex items-start justify-between border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary-fixed dark:bg-indigo-950 flex items-center justify-center text-primary dark:text-indigo-400">
                    <ArrowLeftRight className="w-4 h-4" />
                  </div>
                  <h2 className="text-lg font-semibold text-on-surface dark:text-white tracking-tight">
                    Record Stock Mutation
                  </h2>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 ml-9">
                  Row-locked atomic adjustment recorded to immutable audit trail
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container-high dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4.5 h-4.5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitMutation} className="flex flex-col">
              <div className="p-6 flex flex-col gap-4">
                {modalError && (
                  <div className="p-3 rounded-xl bg-error-container dark:bg-red-950/70 text-on-error-container dark:text-red-200 text-xs font-medium">
                    {modalError}
                  </div>
                )}

                {/* Mutation Type Segmented Control */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                    Mutation Type
                  </label>
                  <div className="grid grid-cols-3 p-1 rounded-xl bg-surface-container dark:bg-slate-800 gap-1">
                    {(
                      [
                        {
                          key: "inbound",
                          label: "Inbound (+)",
                          icon: ArrowDown,
                        },
                        {
                          key: "outbound",
                          label: "Outbound (-)",
                          icon: ArrowUp,
                        },
                        {
                          key: "adjustment",
                          label: "Stocktake Adj.",
                          icon: SlidersHorizontal,
                        },
                      ] as const
                    ).map((seg) => {
                      const Icon = seg.icon;
                      const active = mutationType === seg.key;
                      return (
                        <button
                          key={seg.key}
                          type="button"
                          onClick={() => {
                            setMutationType(seg.key);
                            if (seg.key === "adjustment") {
                              setFormQuantity(currentModalStock);
                            } else if (formQuantity < 1) {
                              setFormQuantity(1);
                            }
                          }}
                          className={`flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? "bg-primary-container text-white shadow-xs"
                              : "text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          <span>{seg.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Warehouse Selector (Super Admin) */}
                {isSuperAdmin && (
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                      Target Warehouse
                    </label>
                    <select
                      required
                      value={formWarehouseId}
                      onChange={(e) => setFormWarehouseId(e.target.value)}
                      className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm px-3 py-2.5 rounded-xl border border-transparent focus:border-primary-container focus:outline-none"
                    >
                      <option value="" disabled>
                        Select warehouse...
                      </option>
                      {warehouses.map((wh) => (
                        <option key={wh.id} value={wh.id}>
                          {wh.name} ({wh.code})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Product Selector */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                      Select Product / SKU
                    </label>
                    <span className="text-xs font-semibold text-secondary dark:text-emerald-400 tabular-data">
                      Current Stock: {currentModalStock}{" "}
                      {selectedProductObj?.unit ?? "pcs"}
                    </span>
                  </div>
                  <select
                    required
                    value={formProductId}
                    onChange={(e) => setFormProductId(e.target.value)}
                    className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm px-3 py-2.5 rounded-xl border border-transparent focus:border-primary-container focus:outline-none"
                  >
                    <option value="" disabled>
                      Select product...
                    </option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} — {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity Stepper + Projected Balance */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                      {mutationType === "adjustment"
                        ? "Actual Physical Count"
                        : "Quantity to Mutate"}
                    </label>
                    <div className="flex items-center bg-surface-container-low dark:bg-slate-800 rounded-xl overflow-hidden border border-transparent focus-within:border-primary-container">
                      <button
                        type="button"
                        onClick={() =>
                          setFormQuantity((q) =>
                            Math.max(
                              mutationType === "adjustment" ? 0 : 1,
                              q - 1,
                            ),
                          )
                        }
                        className="w-10 h-10 flex items-center justify-center text-on-surface-variant dark:text-slate-300 hover:bg-surface-container dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        required
                        min={mutationType === "adjustment" ? 0 : 1}
                        value={formQuantity}
                        onChange={(e) =>
                          setFormQuantity(
                            Math.max(0, parseInt(e.target.value, 10) || 0),
                          )
                        }
                        className="w-full bg-transparent text-center text-base font-bold text-on-surface dark:text-white outline-none py-1.5 tabular-data"
                      />
                      <button
                        type="button"
                        onClick={() => setFormQuantity((q) => q + 1)}
                        className="w-10 h-10 flex items-center justify-center text-on-surface-variant dark:text-slate-300 hover:bg-surface-container dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                      Projected Balance
                    </label>
                    <div
                      className={`h-10 rounded-xl px-3 flex items-center justify-between ${
                        projectedBalance < 0
                          ? "bg-error-container/70 dark:bg-red-950/70"
                          : "bg-secondary-container/50 dark:bg-emerald-950/60"
                      }`}
                    >
                      <span className="text-xs text-on-surface-variant dark:text-slate-300">
                        New Stock
                      </span>
                      <span
                        className={`text-sm font-bold tabular-data ${
                          projectedBalance < 0
                            ? "text-error dark:text-red-400"
                            : "text-secondary dark:text-emerald-400"
                        }`}
                      >
                        {projectedBalance} {selectedProductObj?.unit ?? "pcs"}{" "}
                        <span className="text-[11px] font-semibold">
                          (
                          {projectedDelta >= 0
                            ? `+${projectedDelta}`
                            : projectedDelta}
                          )
                        </span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reference Number */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                    Reference / Waybill Number (Optional)
                  </label>
                  <div className="relative flex items-center">
                    <FileText className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 pointer-events-none" />
                    <input
                      type="text"
                      value={formReferenceNo}
                      onChange={(e) => setFormReferenceNo(e.target.value)}
                      placeholder="e.g. PO-2026-0041 or DO-8812"
                      className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-3 py-2.5 rounded-xl border border-transparent focus:border-primary-container focus:outline-none tabular-data"
                    />
                  </div>
                </div>

                {/* Notes */}
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider">
                    Notes / Remarks (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Receiving inspection details, physical stocktake notes..."
                    className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs p-3 rounded-xl border border-transparent focus:border-primary-container focus:outline-none resize-none"
                  />
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-surface-container-low dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="hidden sm:flex items-center gap-1.5 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold">
                  <ShieldCheck className="w-4 h-4 text-secondary dark:text-emerald-400" />
                  <span>Instant Audit Trail</span>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-surface-container-highest dark:bg-slate-700 hover:bg-surface-container dark:hover:bg-slate-600 text-on-surface dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting || projectedBalance < 0}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-white text-xs font-semibold shadow-sm transition-all cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirm Mutation</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
