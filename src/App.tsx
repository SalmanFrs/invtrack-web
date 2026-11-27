import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import { DashboardLayout } from "./components/DashboardLayout";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);
const WarehouseStockPage = lazy(() =>
  import("./pages/WarehouseStockPage").then((m) => ({
    default: m.WarehouseStockPage,
  })),
);
const StockMutationHistoryPage = lazy(() =>
  import("./pages/StockMutationHistoryPage").then((m) => ({
    default: m.StockMutationHistoryPage,
  })),
);
const InterBranchTransfersPage = lazy(() =>
  import("./pages/InterBranchTransfersPage").then((m) => ({
    default: m.InterBranchTransfersPage,
  })),
);
const ProductCatalogPage = lazy(() =>
  import("./pages/ProductCatalogPage").then((m) => ({
    default: m.ProductCatalogPage,
  })),
);
const BranchesUsersPage = lazy(() =>
  import("./pages/BranchesUsersPage").then((m) => ({
    default: m.BranchesUsersPage,
  })),
);

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface dark:bg-slate-950 text-on-surface-variant text-sm">
      Loading workspace...
    </div>
  );
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token, isLoading } = useAuth();
  if (isLoading) return <PageLoader />;
  return token ? <>{children}</> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                element={
                  <ProtectedRoute>
                    <DashboardLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route
                  path="/warehouse-stock"
                  element={<WarehouseStockPage />}
                />
                <Route
                  path="/stock-mutations"
                  element={<StockMutationHistoryPage />}
                />
                <Route
                  path="/transfers"
                  element={<InterBranchTransfersPage />}
                />
                <Route path="/products" element={<ProductCatalogPage />} />
                <Route path="/warehouses" element={<BranchesUsersPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
