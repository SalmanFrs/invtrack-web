export interface WarehouseRef {
  id: number;
  code: string;
  name: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  roles: string[];
  warehouse_id?: number | null;
  warehouse?: WarehouseRef | null;
}
