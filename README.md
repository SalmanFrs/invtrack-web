# InvTrack Web

Frontend single-page application (SPA) for the **InvTrack Multi-Warehouse Inventory Management System**, providing real-time stock monitoring, atomic stock mutations, inter-branch transfers, and role-based access control.

![React 19.3](https://img.shields.io/badge/React%2019.3-087EA4?style=for-the-badge&logo=react&logoColor=white)
![TypeScript 7.0](https://img.shields.io/badge/TypeScript%207.0-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite 8.4](https://img.shields.io/badge/Vite%208.4-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS 4.3](https://img.shields.io/badge/Tailwind%20CSS%204.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![React Router 7.18](https://img.shields.io/badge/React%20Router%207.18-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white)
![Axios 1.21](https://img.shields.io/badge/Axios%201.21-5A29E4?style=for-the-badge&logo=axios&logoColor=white)

---

## Key Features

- **Authentication & Role-Based Demo Access:** Sanctum Bearer token authentication with 1-click demo profile auto-fill (`Super Admin`, `Warehouse Lead`, `Warehouse Staff`) and dynamic UI scoping.
- **Enterprise Dashboard:** Real-time KPI summary cards, critical low-stock alerts, and a recent stock mutations ledger.
- **Warehouse Stock & Atomic Mutations:** Live inventory monitoring, stock health filters, CSV export, and a **Record Stock Mutation** modal (`inbound`, `outbound`, `adjustment`) with live projected balance preview.
- **Stock Mutation History:** Append-only audit trail with multi-criteria filtering, `before → delta → after` flow display, CSV audit export, and a read-only detail modal.
- **Inter-Branch Transfers:** Full transfer lifecycle (`requested` → `in_transit` → `received` / `rejected`), visual route indicators, role-gated approval/receipt actions, and a slide-over **Create Transfer Drawer** with live source stock validation.
- **Product Catalog & Branches/RBAC:** Master CRUD for products, categories, and warehouses (role-restricted), plus an RBAC roles & permissions directory.
- **UI/UX:** Default Light Mode with class-based Dark Mode toggle, responsive sidebar/topbar navigation, and lazy-loaded route code splitting.

---

## Tech Stack

- **Framework:** React 19 + TypeScript
- **Build Tool:** Vite
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`)
- **Routing:** React Router v7
- **HTTP Client:** Axios
- **Icons:** Lucide React
- **Linting:** Oxlint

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

## Getting Started

### Prerequisites

- **Node.js** (v18+ recommended) and **npm**
- A running instance of the [**invtrack-api**](https://github.com/SalmanFrs/invtrack-api) backend

### Local Setup

1. **Clone the repository:**

   ```bash
   git clone https://github.com/SalmanFrs/invtrack-web.git
   cd invtrack-web
   ```

2. **Install dependencies:**

   ```bash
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

5. **Build & Lint:**
   ```bash
   npm run build
   npm run lint
   ```

### Seeded Demo Accounts

All seeded demo accounts use the password `password123`:

| Email                     | Role              | Access Scope                                                           |
| :------------------------ | :---------------- | :--------------------------------------------------------------------- |
| `admin@invtrack.test`     | `Super Admin`     | Full system access across all warehouses, catalog, transfers, and RBAC |
| `lead.jkt@invtrack.test`  | `Warehouse Lead`  | Branch-scoped management, stock mutations, and transfer approvals      |
| `staff.bdg@invtrack.test` | `Warehouse Staff` | Branch-scoped stock viewing, basic mutations, and transfer requests    |

---

## Related Repository

- **Backend API:** [https://github.com/SalmanFrs/invtrack-api](https://github.com/SalmanFrs/invtrack-api)
