import client from "./client";

export interface OrderStatusBreakdown {
  draft: number;
  pending: number;
  approved: number;
  completed: number;
  inProgress?: number;
}

export interface DashboardStats {
  materialCount: number;
  purchaseOrderCount: number;
  salesOrderCount: number;
  pendingApprovalCount: number;
  bomCount: number;
  partnerCount: number;
  warehouseCount: number;
  employeeCount: number;
  productionOrderCount: number;
  outsourceOrderCount: number;
  totalInventoryQty: number;
  monthPurchaseAmount: number;
  monthSalesAmount: number;
  orderStatusDistribution: {
    purchase: OrderStatusBreakdown;
    sales: OrderStatusBreakdown;
    production: OrderStatusBreakdown;
  };
  recentActivities: Array<{
    id: string;
    type: string;
    status: string;
    time: string;
  }>;
}

export function fetchStats() {
  return client.get<{ success: boolean; data: DashboardStats; message: string }>("/dashboard/stats");
}
