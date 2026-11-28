# InvTrack Web

[![React](https://img.shields.io/badge/React_19.3-087EA4?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript_7.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite_8.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![React Router](https://img.shields.io/badge/React_Router_7.18-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)](https://reactrouter.com/)
[![Axios](https://img.shields.io/badge/Axios_1.21-5A29E4?style=for-the-badge&logo=axios&logoColor=white)](https://axios-http.com/)

Frontend single-page application (SPA) for the **InvTrack Multi-Warehouse Inventory Management System**, delivering real-time stock monitoring, atomic mutations, inter-branch transfers, and role-based access control.

- 🌐 **Live Application:** [https://invtrack-web.vercel.app](https://invtrack-web.vercel.app)
- 📖 **Backend API Docs (Scramble):** [https://invtrack-api.vercel.app/docs/api](https://invtrack-api.vercel.app/docs/api)
- 📁 **Backend Repository:** [https://github.com/SalmanFrs/invtrack-api](https://github.com/SalmanFrs/invtrack-api)

---

## Project Overview

**InvTrack Web** is the React + TypeScript frontend SPA for the InvTrack multi-branch warehouse platform. It connects to the **InvTrack API** backend using Laravel Sanctum Bearer token authentication to provide branch-scoped inventory operations, immutable stocktake and mutation auditing, and multi-stage inter-branch transfer workflows.

---

## Key Features

- **Authentication & Role-Based Demo Access:** Sanctum Bearer token authentication with 1-click demo profile auto-fill (`Super Admin`, `Warehouse Lead`, `Warehouse Staff`) and dynamic UI scoping.
- **Enterprise Dashboard:** Real-time KPI summary cards, critical low-stock alerts, and a recent stock mutations ledger.
- **Warehouse Stock & Atomic Mutations:** Live inventory monitoring, stock health filters, CSV export, and a **Record Stock Mutation** modal (`inbound`, `outbound`, `adjustment`) with live projected balance preview.
- **Stock Mutation History:** Append-only audit trail with multi-criteria filtering, `before → delta → after` flow display, CSV audit export, and a read-only detail modal.
- **Inter-Branch Transfers:** Full transfer lifecycle (`requested` → `in_transit` → `received` / `rejected`), visual route indicators, role-gated approval/receipt actions, and a slide-over **Create Transfer Drawer** with live source stock validation.
- **Product Catalog & Branches/RBAC:** Master CRUD for products, categories, and warehouses (role-restricted), plus an RBAC roles & permissions directory.
- **UI/UX & Performance:** Default Light Mode with class-based Dark Mode toggle, responsive sidebar/topbar navigation, and lazy-loaded route code splitting.

---

## Project Structure

```text
src/
├── assets/                 # Static images and SVG assets
├── components/
│   └── DashboardLayout.tsx # Responsive sidebar, topbar, and theme toggle
├── contexts/
│   ├── AuthContext.tsx     # Sanctum token auth state & role/permission helpers
│   └── ThemeContext.tsx    # Light/Dark mode class-based theme state
├── lib/
│   └── api.ts              # Configured Axios instance & auth interceptors
├── pages/
│   ├── BranchesUsersPage.tsx
│   ├── DashboardPage.tsx
│   ├── InterBranchTransfersPage.tsx
│   ├── LoginPage.tsx
│   ├── ProductCatalogPage.tsx
│   ├── StockMutationHistoryPage.tsx
│   └── WarehouseStockPage.tsx
├── types/
│   └── auth.ts             # Shared TypeScript interfaces for auth & RBAC
├── App.tsx                 # Route definitions with lazy-loaded pages
├── index.css               # Tailwind CSS entry & custom theme tokens
└── main.tsx                # Application bootstrap
```

---

## Local Setup

1. **Prerequisites:**
   - **Node.js** (v18+ recommended) and **npm**
   - A running instance of the [**invtrack-api**](https://github.com/SalmanFrs/invtrack-api) backend

2. **Clone & install dependencies:**

   ```bash
   git clone https://github.com/SalmanFrs/invtrack-web.git
   cd invtrack-web
   npm install
   ```

3. **Configure environment variables:**

   ```bash
   cp .env.example .env
   ```

   Ensure `.env` points to your local API server:

   ```env
   VITE_API_URL=http://127.0.0.1:8000/api
   ```

4. **Start the development server:**

   ```bash
   npm run dev
   ```

5. **Build & lint:**
   ```bash
   npm run build
   npm run lint
   ```

---

## Demo Accounts

All seeded demo accounts use the password `password123`:

| Role             | Email                     | Assigned Warehouse    |
| :--------------- | :------------------------ | :-------------------- |
| `super_admin`    | `admin@invtrack.test`     | All Warehouses        |
| `warehouse_lead` | `lead.jkt@invtrack.test`  | Jakarta (`WH-JKT-01`) |
| `staff`          | `staff.bdg@invtrack.test` | Bandung (`WH-BDG-01`) |

---

## Deployment

- **Frontend Hosting:** Deployed on **Vercel** as a static SPA with `vercel.json` rewrite rules for client-side routing.
- **Backend API:** Connected to the Laravel REST API hosted on **Vercel** (`https://invtrack-api.vercel.app/api`).
