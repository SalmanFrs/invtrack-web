import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  CheckCircle2,
  Download,
  Edit3,
  FolderKanban,
  Layers,
  Loader2,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";

interface Category {
  id: number;
  name: string;
  description?: string | null;
}

interface Product {
  id: number;
  sku: string;
  name: string;
  unit: string;
  category_id: number;
  description?: string | null;
  category?: Category | null;
}

interface InventoryItem {
  id: number;
  warehouse_id: number;
  product_id: number;
  quantity: number;
  min_stock: number;
}

export function ProductCatalogPage() {
  const { hasRole } = useAuth();
  const canManage = hasRole("super_admin") || hasRole("warehouse_lead");
  const [searchParams] = useSearchParams();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [inventories, setInventories] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [selectedCategoryId, setSelectedCategoryId] = useState("");

  // Product Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [prodSku, setProdSku] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodUnit, setProdUnit] = useState("pcs");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodDesc, setProdDesc] = useState("");
  const [prodSubmitting, setProdSubmitting] = useState(false);
  const [prodModalError, setProdModalError] = useState<string | null>(null);

  // Category Modal State
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catSubmitting, setCatSubmitting] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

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
      const [prodRes, catRes, invRes] = await Promise.all([
        api.get("/products"),
        api.get("/categories"),
        api.get("/inventories"),
      ]);
      setProducts(extractList<Product>(prodRes.data));
      setCategories(extractList<Category>(catRes.data));
      setInventories(extractList<InventoryItem>(invRes.data));
    } catch {
      setError("Failed to load product catalog. Please check API connection.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Sync topbar search query param
  useEffect(() => {
    const q = searchParams.get("search");
    if (q !== null) setSearch(q);
  }, [searchParams]);

  // Stock aggregation per product
  const stockByProduct = useMemo(() => {
    const map = new Map<
      number,
      { totalQty: number; hubs: number; hasLow: boolean }
    >();
    for (const inv of inventories) {
      const prev = map.get(inv.product_id) ?? {
        totalQty: 0,
        hubs: 0,
        hasLow: false,
      };
      prev.totalQty += inv.quantity;
      if (inv.quantity > 0) prev.hubs += 1;
      if (inv.quantity <= inv.min_stock) prev.hasLow = true;
      map.set(inv.product_id, prev);
    }
    return map;
  }, [inventories]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategoryId && p.category_id !== Number(selectedCategoryId)) {
        return false;
      }
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.description?.toLowerCase().includes(q) ?? false) ||
        (p.category?.name?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, search, selectedCategoryId]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Product Modal Handlers
  const openCreateProduct = () => {
    setEditingProduct(null);
    setProdSku("");
    setProdName("");
    setProdUnit("pcs");
    setProdCategoryId(categories[0]?.id?.toString() ?? "");
    setProdDesc("");
    setProdModalError(null);
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProdSku(p.sku);
    setProdName(p.name);
    setProdUnit(p.unit || "pcs");
    setProdCategoryId(p.category_id?.toString() ?? "");
    setProdDesc(p.description ?? "");
    setProdModalError(null);
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setProdModalError(null);
    setProdSubmitting(true);

    try {
      const payload = {
        sku: prodSku.trim(),
        name: prodName.trim(),
        unit: prodUnit.trim(),
        category_id: Number(prodCategoryId),
        description: prodDesc.trim() || null,
      };

      if (editingProduct) {
        await api.put(`/products/${editingProduct.id}`, payload);
        showToast(`Product ${payload.sku} updated.`);
      } else {
        await api.post("/products", payload);
        showToast(`Product ${payload.sku} created.`);
      }

      setProductModalOpen(false);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const errors = err.response?.data?.errors;
        const firstErr =
          errors && typeof errors === "object"
            ? Object.values(errors).flat()[0]
            : null;
        setProdModalError(
          (firstErr as string) ||
            err.response?.data?.message ||
            "Failed to save product.",
        );
      } else {
        setProdModalError("Unexpected error while saving product.");
      }
    } finally {
      setProdSubmitting(false);
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`Delete product "${p.sku} — ${p.name}"?`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      showToast(`Product ${p.sku} deleted.`);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setError(
          err.response?.data?.message ||
            "Cannot delete product (may be in use).",
        );
      }
    }
  };

  // Category Handlers
  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setCatError(null);
    setCatSubmitting(true);
    try {
      await api.post("/categories", {
        name: catName.trim(),
        description: catDesc.trim() || null,
      });
      setCatName("");
      setCatDesc("");
      showToast("Category added.");
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setCatError(err.response?.data?.message || "Failed to add category.");
      }
    } finally {
      setCatSubmitting(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"?`)) return;
    setCatError(null);
    try {
      await api.delete(`/categories/${cat.id}`);
      showToast(`Category "${cat.name}" deleted.`);
      await fetchAll();
    } catch (err) {
      if (axios.isAxiosError(err)) {
        setCatError(
          err.response?.data?.message ||
            "Cannot delete category with linked products.",
        );
      }
    }
  };

  const handleExportCsv = () => {
    const headers = [
      "SKU",
      "Name",
      "Category",
      "Unit",
      "Global Stock",
      "Active Hubs",
    ];
    const rows = filteredProducts.map((p) => {
      const st = stockByProduct.get(p.id) ?? {
        totalQty: 0,
        hubs: 0,
        hasLow: false,
      };
      return [
        p.sku,
        `"${p.name.replace(/"/g, '""')}"`,
        `"${(p.category?.name ?? "").replace(/"/g, '""')}"`,
        p.unit,
        st.totalQty,
        st.hubs,
      ].join(",");
    });
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `invtrack-product-catalog-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl lg:text-[28px] font-semibold text-on-surface dark:text-white tracking-tight">
              Product Catalog
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container dark:bg-emerald-950 text-on-secondary-container dark:text-emerald-300 text-[11px] font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary dark:bg-emerald-400 animate-pulse" />
              {products.length} SKUs Synced
            </span>
          </div>
          <p className="text-sm text-on-surface-variant dark:text-slate-400">
            Manage global SKUs, product categories, and measurement units across
            all warehouse hubs.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <button
            type="button"
            onClick={fetchAll}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={() => {
                setCatError(null);
                setCatModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
            >
              <Tag className="w-4 h-4 text-primary dark:text-indigo-400" />
              <span>Manage Categories</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredProducts.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-on-surface dark:text-slate-200 text-[13px] font-medium shadow-xs hover:bg-surface-container dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          {canManage && (
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary text-white text-[13px] font-semibold shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          )}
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

      {/* 3 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
              Total Active SKUs
            </span>
            <div className="text-3xl font-bold text-on-surface dark:text-white mt-1 tabular-data">
              {products.length}
            </div>
            <span className="text-xs text-secondary dark:text-emerald-400 font-medium">
              Master catalog items
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-primary-fixed dark:bg-indigo-950 flex items-center justify-center text-primary dark:text-indigo-400">
            <Layers className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
              Master Categories
            </span>
            <div className="text-3xl font-bold text-on-surface dark:text-white mt-1 tabular-data">
              {categories.length}
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400">
              Classification groups
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-tertiary-fixed dark:bg-sky-950 flex items-center justify-center text-tertiary dark:text-sky-400">
            <FolderKanban className="w-5 h-5" />
          </div>
        </div>

        <div className="p-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
              Total Units Across Catalog
            </span>
            <div className="text-3xl font-bold text-on-surface dark:text-white mt-1 tabular-data">
              {inventories
                .reduce((acc, i) => acc + i.quantity, 0)
                .toLocaleString()}
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400">
              Aggregated across accessible hubs
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-secondary-container dark:bg-emerald-950 flex items-center justify-center text-secondary dark:text-emerald-400">
            <Package className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-on-surface-variant dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, product name, category, or spec..."
            className="w-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white placeholder:text-on-surface-variant dark:placeholder:text-slate-500 text-xs pl-9 pr-4 py-2 rounded-xl border border-transparent focus:border-primary-container focus:outline-none focus:ring-2 focus:ring-primary-container/20"
          />
        </div>

        <select
          value={selectedCategoryId}
          onChange={(e) => setSelectedCategoryId(e.target.value)}
          className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-medium px-3 py-2 rounded-xl border border-transparent focus:border-primary-container focus:outline-none cursor-pointer min-w-[180px]"
        >
          <option value="">All Categories ({categories.length})</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Product Data Table */}
      <div className="bg-surface-container-lowest dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-surface-container-low dark:bg-slate-800/70 text-on-surface-variant dark:text-slate-400 text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5">Product SKU</th>
                <th className="py-3 px-4">Product Details</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Unit</th>
                <th className="py-3 px-4 text-right">Global Stock</th>
                <th className="py-3 px-4 text-center">Active Hubs</th>
                {canManage && <th className="py-3 px-5 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {loading ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-container" />
                      Loading product catalog...
                    </span>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={canManage ? 7 : 6}
                    className="py-12 text-center text-xs text-on-surface-variant dark:text-slate-400"
                  >
                    No products match the current filter.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => {
                  const st = stockByProduct.get(p.id) ?? {
                    totalQty: 0,
                    hubs: 0,
                    hasLow: false,
                  };
                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <QrCode className="w-4 h-4 text-on-surface-variant dark:text-slate-500" />
                          <span className="text-xs font-bold text-primary dark:text-indigo-400 tabular-data">
                            {p.sku}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-on-surface dark:text-slate-100 text-[13px]">
                          {p.name}
                        </div>
                        {p.description && (
                          <div className="text-xs text-on-surface-variant dark:text-slate-400 truncate max-w-xs">
                            {p.description}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed dark:bg-indigo-950 text-on-primary-fixed dark:text-indigo-300 text-[11px] font-semibold">
                          {p.category?.name ?? "Uncategorized"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-on-surface dark:text-slate-300">
                        {p.unit}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right tabular-data">
                        <span
                          className={`text-sm font-bold ${
                            st.hasLow
                              ? "text-error dark:text-red-400"
                              : "text-on-surface dark:text-white"
                          }`}
                        >
                          {st.totalQty.toLocaleString()} {p.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-center">
                        <span className="px-2 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-300 text-[11px] font-semibold tabular-data">
                          {st.hubs} Hub(s)
                        </span>
                      </td>
                      {canManage && (
                        <td className="py-3.5 px-5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditProduct(p)}
                              title="Edit Product"
                              className="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-primary dark:hover:text-indigo-400 hover:bg-surface-container dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p)}
                              title="Delete Product"
                              className="p-1.5 text-on-surface-variant dark:text-slate-400 hover:text-error dark:hover:text-red-400 hover:bg-error-container/30 dark:hover:bg-red-950/60 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE / EDIT PRODUCT MODAL */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                {editingProduct
                  ? `Edit Product (${editingProduct.sku})`
                  : "Add New Product"}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="p-1 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="p-5 flex flex-col gap-3.5 text-xs"
            >
              {prodModalError && (
                <div className="p-3 rounded-xl bg-error-container dark:bg-red-950/70 text-on-error-container dark:text-red-200 font-medium">
                  {prodModalError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-on-surface dark:text-slate-200">
                    SKU Code
                  </label>
                  <input
                    type="text"
                    required
                    value={prodSku}
                    onChange={(e) => setProdSku(e.target.value)}
                    placeholder="SKU-1001"
                    className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30 tabular-data"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-semibold text-on-surface dark:text-slate-200">
                    Unit
                  </label>
                  <input
                    type="text"
                    required
                    value={prodUnit}
                    onChange={(e) => setProdUnit(e.target.value)}
                    placeholder="pcs, box, roll"
                    className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. Hydraulic Pressure Sensor 10bar"
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Category
                </label>
                <select
                  required
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(e.target.value)}
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30"
                >
                  <option value="" disabled>
                    Select category...
                  </option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label className="font-semibold text-on-surface dark:text-slate-200">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Technical specifications or notes..."
                  className="bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white p-3 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30 resize-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={prodSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-container hover:bg-primary disabled:opacity-50 text-white font-semibold cursor-pointer"
                >
                  {prodSubmitting && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>
                    {editingProduct ? "Save Changes" : "Create Product"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANAGE CATEGORIES MODAL */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-xs">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Manage Categories
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 rounded-full text-on-surface-variant dark:text-slate-400 hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {catError && (
                <div className="p-3 rounded-xl bg-error-container dark:bg-red-950/70 text-on-error-container dark:text-red-200 font-medium">
                  {catError}
                </div>
              )}

              <form onSubmit={handleCreateCategory} className="flex gap-2">
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="New category name..."
                  className="flex-1 bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white px-3 py-2 rounded-xl outline-none focus:ring-2 focus:ring-primary-container/30"
                />
                <button
                  type="submit"
                  disabled={catSubmitting}
                  className="px-3.5 py-2 rounded-xl bg-primary-container hover:bg-primary text-white font-semibold cursor-pointer"
                >
                  Add
                </button>
              </form>

              <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                {categories.map((c) => (
                  <div
                    key={c.id}
                    className="px-3.5 py-2.5 flex items-center justify-between bg-surface-container-lowest dark:bg-slate-900"
                  >
                    <span className="font-semibold text-on-surface dark:text-slate-200">
                      {c.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(c)}
                      className="p-1 rounded-lg text-on-surface-variant dark:text-slate-400 hover:text-error hover:bg-error-container/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
