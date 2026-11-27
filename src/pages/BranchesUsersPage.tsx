import { useEffect, useMemo, useState, type FormEvent } from "react";
import axios from "axios";
import {
  Building2,
  CheckCircle2,
  Edit3,
  Globe,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trash2,
  UserCheck,
  Warehouse as WarehouseIcon,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Warehouse {
  id: number;
  code: string;
  name: string;
  address?: string | null;
}

interface InventoryItem {
  id: number;
  warehouse_id: number;
  product_id: number;
  quantity: number;
}

const RBAC_DIRECTORY = [
  {
    name: "Super Admin",
    email: "admin@invtrack.test",
    role: "super_admin",
    roleLabel: "Super Admin",
    scope: "All Warehouses (Global Access)",
    permissions:
      "Full CRUD on Warehouses, Products, Categories, Stock Mutations & Transfers",
    badgeClass:
      "bg-primary-fixed text-primary dark:bg-indigo-950 dark:text-indigo-300",
  },
  {
    name: "Jakarta Warehouse Lead",
    email: "lead.jkt@invtrack.test",
    role: "warehouse_lead",
    roleLabel: "Warehouse Lead",
    scope: "WH-JKT-01 — Jakarta Central Warehouse",
    permissions:
      "Manage Products/Categories, Approve/Reject Outbound Transfers, Record Mutations",
    badgeClass:
      "bg-tertiary-fixed text-tertiary dark:bg-sky-950 dark:text-sky-300",
  },
  {
    name: "Bandung Warehouse Staff",
    email: "staff.bdg@invtrack.test",
    role: "staff",
    roleLabel: "Staff Operator",
    scope: "WH-BDG-01 — Bandung Branch Warehouse",
    permissions:
      "Record Stock Mutations, Request Transfers, Confirm Incoming Receipts",
    badgeClass:
      "bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300",
  },
];

export function BranchesUsersPage() {
  const { user, hasRole } = useAuth();
  const isSuperAdmin = hasRole("super_admin");

  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventories, setInventories] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Warehouse Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingWh, setEditingWh] = useState<Warehouse | null>(null);
  const [whCode, setWhCode] = useState("");
  const [whName, setWhName] = useState("");
  const [whAddress, setWhAddress] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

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
      const [whRes, invRes] = await Promise.all([
        api.get("/warehouses"),
        api.get("/inventories"),
      ]);
      setWarehouses(extractList<Warehouse>(whRes.data));
      setInventories(extractList<InventoryItem>(invRes.data));
    } catch {
      setError("Failed to load warehouse facilities.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const statsByWarehouse = useMemo(() => {
    const map = new Map<number, { skuCount: number; totalUnits: number }>();
    for (const inv of inventories) {
      const prev = map.get(inv.warehouse_id) ?? { skuCount: 0, totalUnits: 0 };
      prev.skuCount += 1;
      prev.totalUnits += inv.quantity;
      map.set(inv.warehouse_id, prev);
    }
    return map;
  }, [inventories]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  const openCreateWh = () => {
    setEditingWh(null);
    setWhCode("");
    setWhName("");
    setWhAddress("");
    setModalError(null);
    setModalOpen(true);
  };

  const openEditWh = (wh: Warehouse) => {
    setEditingWh(wh);
    setWhCode(wh.code);
    setWhName(wh.name);
    setWhAddress(wh.address ?? "");
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveWarehouse = async (e: FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      const payload = {
        code: whCode.trim().toUpperCase(),
        name: whName.trim(),
        address: whAddress.trim() || null,
      };
      if (editingWh) {
        await api.put(`/warehouses/${editingWh.id}`, payload);
        showToast(`Warehouse ${payload.code} updated.`);
      } else {
        await api.post("/warehouses", payload);
        showToast(`Warehouse ${payload.code} created.`);
      }
      setModalOpen(false);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const errors = err.response?.data?.errors;
        const firstErr =
          errors && typeof errors === "object"
            ? Object.values(errors).flat()[0]
            : null;
        setModalError(
          (firstErr as string) ||
            err.response?.data?.message ||
            "Failed to save warehouse.",
        );
      } else {
        setModalError("Unexpected error while saving warehouse.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteWarehouse = async (wh: Warehouse) => {
    if (!window.confirm(`Delete warehouse "${wh.code} — ${wh.name}"?`)) return;
    try {
      await api.delete(`/warehouses/${wh.id}`);
      showToast(`Warehouse ${wh.code} deleted.`);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            "Cannot delete warehouse (may have existing stock or transfers).",
        );
      }
    }
  };

  return (
    <div className="flex flex-col gap-8 max-w-[1440px] mx-auto">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Branches &amp; Access Control
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              {warehouses.length} Operational Facilities
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            Manage warehouse locations and review role-based access control
            (RBAC) scoping.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={openCreateWh}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-white text-[13px] font-semibold shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Warehouse</span>
            </button>
          )}
        </div>
      </div>

      {/* Alerts */}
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

      {/* TOP SECTION: WAREHOUSE FACILITIES GRID */}
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-base font-semibold text-on-surface dark:text-white">
            Warehouse Facilities
          </h2>
          <p className="text-xs text-on-surface-variant dark:text-slate-400">
            Physical distribution hubs managing stock inventory and inter-branch
            transfers
          </p>
        </div>

        {loading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-on-surface-variant dark:text-slate-400">
            <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
            <span>Loading warehouse nodes...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {warehouses.map((wh) => {
              const st = statsByWarehouse.get(wh.id) ?? {
                skuCount: 0,
                totalUnits: 0,
              };
              const isAssigned = user?.warehouse_id === wh.id;

              return (
                <div
                  key={wh.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl p-5 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-semibold text-on-surface dark:text-white truncate">
                          {wh.name}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-bold tabular-data shrink-0">
                          {wh.code}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[10px] font-semibold shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400" />
                        {isAssigned ? "Your Hub" : "Active"}
                      </span>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary-fixed dark:bg-indigo-950 flex items-center justify-center shrink-0 text-primary dark:text-indigo-400">
                        <WarehouseIcon className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-start gap-1 text-on-surface-variant dark:text-slate-400 text-xs">
                          <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{wh.address || "No address specified"}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <div className="flex items-center gap-3 text-xs tabular-data">
                      <span className="font-semibold text-on-surface dark:text-slate-200">
                        {st.skuCount} SKUs
                      </span>
                      <span className="text-on-surface-variant dark:text-slate-400">
                        {st.totalUnits.toLocaleString()} units
                      </span>
                    </div>

                    {isSuperAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditWh(wh)}
                          title="Edit Warehouse"
                          className="p-1.5 rounded-lg text-on-surface-variant dark:text-slate-400 hover:text-primary dark:hover:text-indigo-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteWarehouse(wh)}
                          title="Delete Warehouse"
                          className="p-1.5 rounded-lg text-on-surface-variant dark:text-slate-400 hover:text-error dark:hover:text-red-400 hover:bg-error-container/30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BOTTOM SECTION: RBAC DIRECTORY & PERMISSIONS MATRIX */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden flex flex-col">
        <div className="p-5 bg-surface-container-low/70 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary dark:text-indigo-400" />
            <h2 className="text-base font-semibold text-on-surface dark:text-white">
              RBAC Roles &amp; Seeded Accounts Directory
            </h2>
          </div>
          <span className="text-xs text-on-surface-variant dark:text-slate-400">
            Enforced via Spatie Laravel Permission
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">Account</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Warehouse Scope</th>
                <th className="py-3 px-5">Permissions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {RBAC_DIRECTORY.map((acc) => {
                const isCurrent = user?.email === acc.email;
                return (
                  <tr
                    key={acc.email}
                    className={`transition-colors ${
                      isCurrent
                        ? "bg-primary-fixed/20 dark:bg-indigo-950/30"
                        : "hover:bg-surface-container-low/50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full bg-primary-container text-white flex items-center justify-center font-bold text-xs shrink-0">
                          {acc.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-on-surface dark:text-white flex items-center gap-1.5">
                            <span>{acc.name}</span>
                            {isCurrent && (
                              <span className="px-1.5 py-0.5 rounded bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[10px] font-semibold">
                                Current Session
                              </span>
                            )}
                          </div>
                          <div className="text-on-surface-variant dark:text-slate-400 tabular-data">
                            {acc.email}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${acc.badgeClass}`}
                      >
                        {acc.role === "super_admin" ? (
                          <Shield className="w-3 h-3" />
                        ) : (
                          <UserCheck className="w-3 h-3" />
                        )}
                        {acc.roleLabel}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-on-surface dark:text-slate-200 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {acc.role === "super_admin" ? (
                          <Globe className="w-3.5 h-3.5 text-primary dark:text-indigo-400" />
                        ) : (
                          <Building2 className="w-3.5 h-3.5 text-on-surface-variant dark:text-slate-400" />
                        )}
                        {acc.scope}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-on-surface-variant dark:text-slate-400">
                      {acc.permissions}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT WAREHOUSE MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                {editingWh
                  ? `Edit Warehouse (${editingWh.code})`
                  : "Add New Warehouse"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveWarehouse}
              className="p-5 flex flex-col gap-3.5 text-xs"
            >
              {modalError && (
                <div className="p-3 rounded-xl bg-error-container dark:bg-red-950/70 text-on-error-container dark:text-red-200 font-medium">
                  {modalError}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Warehouse Code
                </label>
                <input
                  type="text"
                  required
                  value={whCode}
                  onChange={(e) => setWhCode(e.target.value)}
                  placeholder="e.g. WH-SBY-01"
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30 tabular-data uppercase"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Warehouse Name
                </label>
                <input
                  type="text"
                  required
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  placeholder="e.g. Surabaya Distribution Hub"
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Address (Optional)
                </label>
                <textarea
                  rows={2}
                  value={whAddress}
                  onChange={(e) => setWhAddress(e.target.value)}
                  placeholder="Industrial estate / street address..."
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-white font-semibold cursor-pointer"
                >
                  {submitting && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>{editingWh ? "Save Changes" : "Create Warehouse"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
