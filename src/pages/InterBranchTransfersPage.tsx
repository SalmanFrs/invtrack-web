import { useEffect, useMemo, useState, type FormEvent } from "react";
import axios from "axios";
import {
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Loader2,
  MapPin,
  Package,
  Plus,
  PlusCircle,
  RefreshCw,
  Route,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Truck,
  Warehouse as WarehouseIcon,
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
}

interface InventoryItem {
  id: number;
  warehouse_id: number;
  product_id: number;
  quantity: number;
}

interface TransferItem {
  id: number;
  product_id: number;
  quantity: number;
  product?: Product;
}

interface StockTransfer {
  id: number;
  transfer_no: string;
  from_warehouse_id: number;
  to_warehouse_id: number;
  status: "requested" | "in_transit" | "received" | "rejected" | string;
  notes?: string | null;
  created_at: string;
  approved_at?: string | null;
  received_at?: string | null;
  from_warehouse?: Warehouse;
  to_warehouse?: Warehouse;
  requester?: { id: number; name: string };
  requested_by_user?: { id: number; name: string };
  approver?: { id: number; name: string } | null;
  approved_by_user?: { id: number; name: string } | null;
  items?: TransferItem[];
}

interface DraftLineItem {
  product_id: string;
  quantity: number;
}

type StatusTab = "all" | "requested" | "in_transit" | "received" | "rejected";

export function InterBranchTransfersPage() {
  const { user, hasRole } = useAuth();
  const isSuperAdmin = hasRole("super_admin");
  const isLead = hasRole("warehouse_lead");

  const [transfers, setTransfers] = useState<StockTransfer[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [inventories, setInventories] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [statusTab, setStatusTab] = useState<StatusTab>("all");
  const [search, setSearch] = useState("");

  // Row action loading state
  const [actionLoadingId, setActionLoadingId] = useState<number | null>(null);

  // Detail Modal
  const [detailTransfer, setDetailTransfer] = useState<StockTransfer | null>(
    null,
  );

  // Create Transfer Slide-Over Drawer State
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fromWarehouseId, setFromWarehouseId] = useState("");
  const [toWarehouseId, setToWarehouseId] = useState("");
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<DraftLineItem[]>([
    { product_id: "", quantity: 10 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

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

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [trfRes, whRes, prodRes, invRes] = await Promise.all([
        api.get("/stock-transfers"),
        api.get("/warehouses"),
        api.get("/products"),
        api.get("/inventories"),
      ]);
      setTransfers(extractList<StockTransfer>(trfRes.data));
      setWarehouses(extractList<Warehouse>(whRes.data));
      setProducts(extractList<Product>(prodRes.data));
      setInventories(extractList<InventoryItem>(invRes.data));
    } catch {
      setError("Failed to load inter-branch transfers. Check API connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Summary Metrics
  const stats = useMemo(() => {
    let requested = 0;
    let inTransit = 0;
    let received = 0;
    let rejected = 0;
    let totalUnits = 0;

    for (const t of transfers) {
      if (t.status === "requested") requested++;
      else if (t.status === "in_transit") inTransit++;
      else if (t.status === "received") received++;
      else if (t.status === "rejected") rejected++;

      const itemsSum = (t.items ?? []).reduce(
        (acc, item) => acc + item.quantity,
        0,
      );
      totalUnits += itemsSum;
    }

    return {
      all: transfers.length,
      requested,
      inTransit,
      received,
      rejected,
      totalUnits,
    };
  }, [transfers]);

  // Filtered transfers
  const filteredTransfers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transfers.filter((t) => {
      if (statusTab !== "all" && t.status !== statusTab) return false;
      if (!q) return true;
      const trfNo = t.transfer_no?.toLowerCase() ?? "";
      const fromCode = t.from_warehouse?.code?.toLowerCase() ?? "";
      const toCode = t.to_warehouse?.code?.toLowerCase() ?? "";
      const fromName = t.from_warehouse?.name?.toLowerCase() ?? "";
      const toName = t.to_warehouse?.name?.toLowerCase() ?? "";
      const itemMatch = (t.items ?? []).some(
        (i) =>
          i.product?.sku?.toLowerCase().includes(q) ||
          i.product?.name?.toLowerCase().includes(q),
      );
      return (
        trfNo.includes(q) ||
        fromCode.includes(q) ||
        toCode.includes(q) ||
        fromName.includes(q) ||
        toName.includes(q) ||
        itemMatch
      );
    });
  }, [transfers, statusTab, search]);

  // Open Create Drawer
  const openCreateDrawer = () => {
    setDrawerError(null);
    const defaultFrom =
      (!isSuperAdmin && user?.warehouse_id
        ? user.warehouse_id.toString()
        : "") ||
      warehouses[0]?.id?.toString() ||
      "";
    const defaultTo =
      warehouses.find((w) => w.id.toString() !== defaultFrom)?.id?.toString() ||
      "";

    setFromWarehouseId(defaultFrom);
    setToWarehouseId(defaultTo);
    setNotes("");
    setDraftItems([
      { product_id: products[0]?.id?.toString() || "", quantity: 10 },
    ]);
    setDrawerOpen(true);
  };

  // Helper: get available stock at selected source warehouse
  const getAvailableStock = (
    warehouseIdStr: string,
    productIdStr: string,
  ): number => {
    if (!warehouseIdStr || !productIdStr) return 0;
    const found = inventories.find(
      (inv) =>
        inv.warehouse_id === Number(warehouseIdStr) &&
        inv.product_id === Number(productIdStr),
    );
    return found?.quantity ?? 0;
  };

  // Draft item handlers
  const addDraftLine = () => {
    const usedIds = new Set(draftItems.map((d) => d.product_id));
    const nextProd =
      products.find((p) => !usedIds.has(p.id.toString())) ?? products[0];
    setDraftItems((prev) => [
      ...prev,
      { product_id: nextProd?.id?.toString() || "", quantity: 5 },
    ]);
  };

  const removeDraftLine = (index: number) => {
    setDraftItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const updateDraftLine = (index: number, patch: Partial<DraftLineItem>) => {
    setDraftItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item)),
    );
  };

  const totalDraftUnits = draftItems.reduce(
    (sum, i) => sum + (Number(i.quantity) || 0),
    0,
  );

  // Submit new transfer request
  const handleCreateTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setDrawerError(null);

    if (!fromWarehouseId || !toWarehouseId) {
      setDrawerError("Please select both source and destination warehouses.");
      return;
    }
    if (fromWarehouseId === toWarehouseId) {
      setDrawerError("Source and destination warehouses must be different.");
      return;
    }
    const validItems = draftItems.filter((i) => i.product_id && i.quantity > 0);
    if (validItems.length === 0) {
      setDrawerError("Add at least one product with a valid quantity.");
      return;
    }

    setSubmitting(true);
    try {
      await api.post("/stock-transfers", {
        from_warehouse_id: Number(fromWarehouseId),
        to_warehouse_id: Number(toWarehouseId),
        notes: notes.trim() || undefined,
        items: validItems.map((i) => ({
          product_id: Number(i.product_id),
          quantity: Number(i.quantity),
        })),
      });

      setDrawerOpen(false);
      setSuccessMsg("Transfer request submitted and awaiting source approval.");
      setTimeout(() => setSuccessMsg(null), 4000);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const errors = err.response?.data?.errors;
        const firstErr =
          errors && typeof errors === "object"
            ? Object.values(errors).flat()[0]
            : null;
        setDrawerError(
          (firstErr as string) ||
            err.response?.data?.message ||
            "Failed to create transfer request.",
        );
      } else {
        setDrawerError("Unexpected error while submitting transfer.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Lifecycle Actions: Approve, Reject, Receive
  const handleTransferAction = async (
    transferId: number,
    action: "approve" | "reject" | "receive",
  ) => {
    setActionLoadingId(transferId);
    setError(null);
    try {
      await api.post(`/stock-transfers/${transferId}/${action}`);
      const labelMap = {
        approve: "Transfer approved and dispatched (In-Transit).",
        reject: "Transfer request rejected.",
        receive: "Transfer received and destination inventory updated.",
      };
      setSuccessMsg(labelMap[action]);
      setTimeout(() => setSuccessMsg(null), 4000);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message || `Failed to ${action} transfer.`,
        );
      } else {
        setError(`Unexpected error while trying to ${action} transfer.`);
      }
    } finally {
      setActionLoadingId(null);
    }
  };

  // Permission helpers
  const canApproveOrReject = (t: StockTransfer) => {
    if (t.status !== "requested") return false;
    if (isSuperAdmin) return true;
    return isLead && user?.warehouse_id === t.from_warehouse_id;
  };

  const canReceive = (t: StockTransfer) => {
    if (t.status !== "in_transit") return false;
    if (isSuperAdmin) return true;
    return user?.warehouse_id === t.to_warehouse_id;
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case "requested":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-container dark:bg-indigo-950/70 text-primary dark:text-indigo-300 text-[11px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-primary dark:bg-indigo-400 animate-pulse" />
            Requested
          </span>
        );
      case "in_transit":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-tertiary-fixed dark:bg-sky-950 text-tertiary dark:text-sky-300 text-[11px] font-semibold">
            <Truck className="w-3.5 h-3.5" />
            In-Transit
          </span>
        );
      case "received":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-fixed dark:bg-emerald-950 text-secondary dark:text-emerald-300 text-[11px] font-semibold">
            <CheckCheck className="w-3.5 h-3.5" />
            Received
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container dark:bg-red-950 text-on-error-container dark:text-red-300 text-[11px] font-semibold">
            <Ban className="w-3.5 h-3.5" />
            Rejected
          </span>
        );
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Inter-Branch Transfers
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container/70 dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              {stats.inTransit} In-Transit
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            Manage approval-driven stock shipments and receipts between
            warehouse locations.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-container hover:bg-primary text-white text-[13px] font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>New Transfer Request</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-secondary-container/70 dark:bg-emerald-950/70 border border-secondary/20 text-on-secondary-container dark:text-emerald-200 text-sm font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-error-container dark:bg-red-950/60 text-on-error-container dark:text-red-200 text-sm font-medium">
          {error}
        </div>
      )}

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Active Shipments
            </span>
            <div className="w-9 h-9 rounded-xl bg-tertiary-fixed dark:bg-sky-950 text-tertiary dark:text-sky-400 flex items-center justify-center">
              <Truck className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {stats.inTransit}
            </span>
            <span className="text-sm font-semibold text-tertiary dark:text-sky-400">
              In-Transit
            </span>
          </div>
          <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
            Awaiting destination receipt
          </span>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Awaiting Authorization
            </span>
            <div className="w-9 h-9 rounded-xl bg-surface-container dark:bg-indigo-950 text-primary dark:text-indigo-400 flex items-center justify-center">
              <Clock className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {stats.requested}
            </span>
            <span className="text-sm font-semibold text-primary dark:text-indigo-400">
              Requested
            </span>
          </div>
          <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
            Requires source warehouse approval
          </span>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Completed Transfers
            </span>
            <div className="w-9 h-9 rounded-xl bg-secondary-container dark:bg-emerald-950 text-secondary dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {stats.received}
            </span>
            <span className="text-sm font-semibold text-secondary dark:text-emerald-400">
              Received
            </span>
          </div>
          <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
            Reconciled to destination stock
          </span>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[13px] font-medium text-on-surface-variant dark:text-slate-400">
              Total Freight Volume
            </span>
            <div className="w-9 h-9 rounded-xl bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-400 flex items-center justify-center">
              <Package className="w-4.5 h-4.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold text-on-surface dark:text-white tabular-data">
              {stats.totalUnits.toLocaleString()}
            </span>
            <span className="text-sm text-on-surface-variant dark:text-slate-400">
              Units
            </span>
          </div>
          <span className="text-xs text-on-surface-variant dark:text-slate-400 mt-1 block">
            Across {stats.all} transfer manifest(s)
          </span>
        </div>
      </div>

      {/* Status Tabs & Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-3.5 rounded-xl shadow-xs">
        <div className="flex items-center gap-1 overflow-x-auto">
          {(
            [
              { key: "all", label: "All Transfers", count: stats.all },
              { key: "requested", label: "Requested", count: stats.requested },
              {
                key: "in_transit",
                label: "In-Transit",
                count: stats.inTransit,
              },
              { key: "received", label: "Received", count: stats.received },
              { key: "rejected", label: "Rejected", count: stats.rejected },
            ] as const
          ).map((tab) => {
            const active = statusTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusTab(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 cursor-pointer ${
                  active
                    ? "bg-primary-container text-white shadow-xs"
                    : "text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 hover:text-on-surface dark:hover:text-white"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-data ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-300"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 lg:max-w-xs">
          <Search className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by TRF#, SKU, or warehouse..."
            className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-3 py-2 rounded-xl border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20 transition-all"
          />
        </div>
      </div>

      {/* Transfer Data Table */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[980px]">
            <thead>
              <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">Transfer No. &amp; Created</th>
                <th className="py-3 px-4 min-w-[280px]">Route Visual</th>
                <th className="py-3 px-4">Items Summary</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                      Loading transfer manifests...
                    </span>
                  </td>
                </tr>
              ) : filteredTransfers.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    No inter-branch transfers found for this filter.
                  </td>
                </tr>
              ) : (
                filteredTransfers.map((t) => {
                  const items = t.items ?? [];
                  const totalQty = items.reduce(
                    (sum, i) => sum + i.quantity,
                    0,
                  );
                  const isBusy = actionLoadingId === t.id;

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* Transfer No */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center text-primary dark:text-indigo-400 shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => setDetailTransfer(t)}
                              className="text-xs font-bold text-primary dark:text-indigo-400 hover:underline tabular-data cursor-pointer"
                            >
                              {t.transfer_no}
                            </button>
                            <div className="text-[11px] text-on-surface-variant dark:text-slate-400 tabular-data">
                              {formatDate(t.created_at)}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Route Visual */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex flex-col">
                            <span className="px-1.5 py-0.5 rounded bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-[11px] font-bold tabular-data w-fit">
                              {t.from_warehouse?.code ??
                                `WH-${t.from_warehouse_id}`}
                            </span>
                            <span className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate max-w-[100px]">
                              {t.from_warehouse?.name}
                            </span>
                          </div>

                          <div className="flex-1 flex items-center min-w-[90px]">
                            <div
                              className={`h-[2px] flex-1 ${
                                t.status === "received"
                                  ? "bg-secondary dark:bg-emerald-500"
                                  : t.status === "in_transit"
                                    ? "bg-tertiary dark:bg-sky-500"
                                    : t.status === "rejected"
                                      ? "bg-error/40"
                                      : "bg-slate-200 dark:bg-slate-700"
                              }`}
                            />
                            <div
                              className={`w-6 h-6 rounded-full flex items-center justify-center mx-1 shrink-0 ${
                                t.status === "received"
                                  ? "bg-secondary text-white"
                                  : t.status === "in_transit"
                                    ? "bg-tertiary text-white animate-pulse"
                                    : t.status === "rejected"
                                      ? "bg-error-container text-error"
                                      : "bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-400"
                              }`}
                            >
                              {t.status === "received" ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : t.status === "in_transit" ? (
                                <Truck className="w-3.5 h-3.5" />
                              ) : t.status === "rejected" ? (
                                <X className="w-3.5 h-3.5" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" />
                              )}
                            </div>
                            <div
                              className={`h-[2px] flex-1 ${
                                t.status === "received"
                                  ? "bg-secondary dark:bg-emerald-500"
                                  : "bg-slate-200 dark:bg-slate-700"
                              }`}
                            />
                            <ArrowRight className="w-3.5 h-3.5 text-slate-400 -ml-1 shrink-0" />
                          </div>

                          <div className="flex flex-col items-end">
                            <span className="px-1.5 py-0.5 rounded bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white text-[11px] font-bold tabular-data w-fit">
                              {t.to_warehouse?.code ??
                                `WH-${t.to_warehouse_id}`}
                            </span>
                            <span className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate max-w-[100px]">
                              {t.to_warehouse?.name}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Items Summary */}
                      <td className="py-3.5 px-4">
                        <div className="text-xs font-semibold text-on-surface dark:text-white tabular-data">
                          {items.length} SKU(s) • {totalQty.toLocaleString()}{" "}
                          units
                        </div>
                        <button
                          type="button"
                          onClick={() => setDetailTransfer(t)}
                          className="text-[11px] text-primary dark:text-indigo-400 hover:underline font-medium mt-0.5 cursor-pointer"
                        >
                          View manifest items
                        </button>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {renderStatusBadge(t.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          {canApproveOrReject(t) && (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleTransferAction(t.id, "approve")
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary-container hover:bg-primary disabled:opacity-50 text-white text-[11px] font-semibold shadow-xs transition-colors cursor-pointer"
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Send className="w-3.5 h-3.5" />
                                )}
                                <span>Approve &amp; Ship</span>
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleTransferAction(t.id, "reject")
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-surface-container dark:bg-slate-800 hover:bg-error-container hover:text-on-error-container dark:hover:bg-red-950 text-error dark:text-red-400 text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </>
                          )}

                          {canReceive(t) && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                handleTransferAction(t.id, "receive")
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-secondary hover:opacity-90 disabled:opacity-50 text-white text-[11px] font-semibold shadow-xs transition-colors cursor-pointer"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Package className="w-3.5 h-3.5" />
                              )}
                              <span>Confirm Receipt</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => setDetailTransfer(t)}
                            title="Inspect Manifest"
                            className="p-1.5 rounded-lg bg-surface-container dark:bg-slate-800 hover:bg-surface-container-high dark:hover:bg-slate-700 text-on-surface-variant dark:text-slate-300 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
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
      </div>

      {/* CREATE TRANSFER SLIDE-OVER DRAWER (Right-Side 600px) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
          <aside className="w-full max-w-[600px] h-full bg-surface-container-lowest dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
            {/* Drawer Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-on-surface dark:text-white tracking-tight">
                    Create Inter-Branch Transfer
                  </h2>
                  <span className="px-2 py-0.5 rounded-full bg-primary-fixed dark:bg-indigo-950 text-on-primary-fixed dark:text-indigo-300 text-[10px] font-semibold">
                    Draft Manifest
                  </span>
                </div>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                  Draft a multi-item stock movement request between regional
                  warehouses
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="p-1.5 rounded-lg text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Drawer Form */}
            <form
              onSubmit={handleCreateTransfer}
              className="flex-1 flex flex-col overflow-hidden"
            >
              <div className="p-6 space-y-5 flex-1 overflow-y-auto">
                {drawerError && (
                  <div className="p-3 rounded-xl bg-error-container dark:bg-red-950/70 text-on-error-container dark:text-red-200 text-xs font-medium">
                    {drawerError}
                  </div>
                )}

                {/* Section 1: Route Selection */}
                <div className="bg-surface-container-low/70 dark:bg-slate-800/50 p-4 rounded-xl space-y-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant dark:text-slate-400">
                    <Route className="w-4 h-4 text-primary dark:text-indigo-400" />
                    <span>Transfer Routing &amp; Hub Assignment</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                    {/* Source */}
                    <div className="sm:col-span-5 flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between">
                        <span>Source Warehouse</span>
                        <span className="text-[10px] text-primary dark:text-indigo-400">
                          DISPATCH
                        </span>
                      </label>
                      <div className="flex items-center gap-2 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2">
                        <WarehouseIcon className="w-4 h-4 text-primary dark:text-indigo-400 shrink-0" />
                        <select
                          required
                          disabled={!isSuperAdmin}
                          value={fromWarehouseId}
                          onChange={(e) => {
                            const val = e.target.value;
                            setFromWarehouseId(val);
                            if (val === toWarehouseId) {
                              const alt = warehouses.find(
                                (w) => w.id.toString() !== val,
                              );
                              setToWarehouseId(alt?.id?.toString() || "");
                            }
                          }}
                          className="w-full bg-transparent text-xs font-semibold text-on-surface dark:text-white outline-none disabled:opacity-70"
                        >
                          {warehouses.map((w) => (
                            <option
                              key={w.id}
                              value={w.id}
                              className="dark:bg-slate-900"
                            >
                              {w.code} — {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Arrow */}
                    <div className="hidden sm:flex sm:col-span-1 justify-center pt-5">
                      <div className="w-7 h-7 rounded-full bg-primary-fixed dark:bg-indigo-950 text-primary dark:text-indigo-300 flex items-center justify-center">
                        <ArrowRight className="w-4 h-4" />
                      </div>
                    </div>

                    {/* Destination */}
                    <div className="sm:col-span-5 flex flex-col gap-1">
                      <label className="text-[11px] font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between">
                        <span>Destination</span>
                        <span className="text-[10px] text-secondary dark:text-emerald-400">
                          RECEIVING
                        </span>
                      </label>
                      <div className="flex items-center gap-2 bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-2.5 py-2">
                        <MapPin className="w-4 h-4 text-secondary dark:text-emerald-400 shrink-0" />
                        <select
                          required
                          value={toWarehouseId}
                          onChange={(e) => setToWarehouseId(e.target.value)}
                          className="w-full bg-transparent text-xs font-semibold text-on-surface dark:text-white outline-none"
                        >
                          <option
                            value=""
                            disabled
                            className="dark:bg-slate-900"
                          >
                            Select destination...
                          </option>
                          {warehouses
                            .filter((w) => w.id.toString() !== fromWarehouseId)
                            .map((w) => (
                              <option
                                key={w.id}
                                value={w.id}
                                className="dark:bg-slate-900"
                              >
                                {w.code} — {w.name}
                              </option>
                            ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Notes */}
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] font-semibold text-on-surface dark:text-slate-200">
                      Transfer Notes / Shipment Remark (Optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Weekly buffer replenishment for destination branch"
                      className="w-full bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-on-surface dark:text-white placeholder:text-slate-400 text-xs px-3 py-2 rounded-xl outline-none focus:border-primary-container"
                    />
                  </div>
                </div>

                {/* Section 2: Dynamic Line Items */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-on-surface dark:text-white">
                        Items to Transfer
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-300 text-[11px] font-semibold">
                        {draftItems.length} Line(s)
                      </span>
                    </div>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {draftItems.map((line, idx) => {
                      const avail = getAvailableStock(
                        fromWarehouseId,
                        line.product_id,
                      );
                      const exceeds = line.quantity > avail;

                      return (
                        <div
                          key={idx}
                          className="p-3 bg-surface-container-lowest dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center gap-2.5"
                        >
                          <div className="flex-1 min-w-0">
                            <select
                              required
                              value={line.product_id}
                              onChange={(e) =>
                                updateDraftLine(idx, {
                                  product_id: e.target.value,
                                })
                              }
                              className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium px-2.5 py-2 rounded-lg outline-none"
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
                            <div className="mt-1 flex items-center justify-between text-[11px] tabular-data">
                              <span
                                className={
                                  exceeds
                                    ? "text-error dark:text-red-400 font-semibold"
                                    : "text-secondary dark:text-emerald-400 font-medium"
                                }
                              >
                                Available at source: {avail}
                              </span>
                              {exceeds && (
                                <span className="text-error dark:text-red-400 font-semibold">
                                  Exceeds stock
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <input
                              type="number"
                              required
                              min={1}
                              value={line.quantity}
                              onChange={(e) =>
                                updateDraftLine(idx, {
                                  quantity: Math.max(
                                    1,
                                    parseInt(e.target.value, 10) || 1,
                                  ),
                                })
                              }
                              className="w-20 text-center bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-bold py-2 rounded-lg outline-none tabular-data"
                            />
                            <button
                              type="button"
                              disabled={draftItems.length === 1}
                              onClick={() => removeDraftLine(idx)}
                              className="p-2 rounded-lg text-on-surface-variant dark:text-slate-400 hover:text-error hover:bg-error-container/30 disabled:opacity-30 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={addDraftLine}
                    className="w-full py-2.5 rounded-xl bg-primary-fixed/50 dark:bg-indigo-950/60 hover:bg-primary-fixed dark:hover:bg-indigo-950 text-primary dark:text-indigo-300 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Another Product</span>
                  </button>
                </div>

                {/* Compliance Note */}
                <div className="p-3.5 rounded-xl bg-surface-container dark:bg-slate-800/70 flex items-start gap-2.5">
                  <ShieldCheck className="w-4.5 h-4.5 text-primary dark:text-indigo-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
                    Stock at the source warehouse will be deducted atomically
                    once approved &amp; dispatched, and credited to the
                    destination upon receipt confirmation.
                  </p>
                </div>
              </div>

              {/* Sticky Drawer Footer */}
              <div className="px-6 py-4 bg-surface-container-low dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-on-surface dark:text-white tabular-data">
                    {draftItems.length} SKU(s),{" "}
                    {totalDraftUnits.toLocaleString()} Units
                  </div>
                  <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                    Status will start as Requested
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    className="px-4 py-2 rounded-xl bg-surface-container-highest dark:bg-slate-700 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-white text-xs font-semibold shadow-sm cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Transfer</span>
                        <Send className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
          </aside>
        </div>
      )}

      {/* TRANSFER MANIFEST DETAIL MODAL */}
      {detailTransfer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-on-surface dark:text-white tabular-data">
                  {detailTransfer.transfer_no}
                </h2>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {detailTransfer.from_warehouse?.name} →{" "}
                  {detailTransfer.to_warehouse?.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailTransfer(null)}
                className="p-1 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Status
                </span>
                {renderStatusBadge(detailTransfer.status)}
              </div>
              <div className="flex items-center justify-between">
                <span className="text-on-surface-variant dark:text-slate-400">
                  Created At
                </span>
                <span className="font-semibold text-on-surface dark:text-white tabular-data">
                  {new Date(detailTransfer.created_at).toLocaleString("en-GB")}
                </span>
              </div>
              {detailTransfer.notes && (
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200">
                  <div className="text-[10px] uppercase text-on-surface-variant dark:text-slate-400 mb-1">
                    Notes
                  </div>
                  {detailTransfer.notes}
                </div>
              )}

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant dark:text-slate-400 mb-2">
                  Manifest Line Items
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {(detailTransfer.items ?? []).map((item) => (
                    <div
                      key={item.id}
                      className="px-3.5 py-2.5 flex items-center justify-between bg-surface-container-lowest dark:bg-slate-900"
                    >
                      <div>
                        <div className="font-bold text-primary dark:text-indigo-400 tabular-data">
                          {item.product?.sku ?? `PROD-${item.product_id}`}
                        </div>
                        <div className="text-on-surface dark:text-slate-200">
                          {item.product?.name ?? "Product"}
                        </div>
                      </div>
                      <span className="font-bold text-on-surface dark:text-white tabular-data">
                        {item.quantity} {item.product?.unit ?? "pcs"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 bg-surface-container-low dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setDetailTransfer(null)}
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
