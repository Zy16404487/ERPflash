import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { ElMessage } from "element-plus";

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: "/login",
      name: "Login",
      component: () => import("@/views/auth/Login.vue"),
      meta: { public: true },
    },
    {
      path: "/",
      component: () => import("@/components/layout/AppLayout.vue"),
      children: [
        {
          path: "",
          name: "Dashboard",
          component: () => import("@/views/dashboard/Index.vue"),
          meta: { permission: "dashboard" },
        },
        {
          path: "base-data/materials",
          name: "Materials",
          component: () => import("@/views/baseData/Materials.vue"),
          meta: { permission: "materials" },
        },
        {
          path: "base-data/boms",
          name: "BOMs",
          component: () => import("@/views/baseData/BOMs.vue"),
          meta: { permission: "boms" },
        },
        {
          path: "base-data/partners",
          name: "Partners",
          component: () => import("@/views/baseData/Partners.vue"),
          meta: { permission: "partners" },
        },
        {
          path: "base-data/warehouses",
          name: "Warehouses",
          component: () => import("@/views/baseData/Warehouses.vue"),
          meta: { permission: "warehouses" },
        },
        {
          path: "base-data/employees",
          name: "Employees",
          component: () => import("@/views/baseData/Employees.vue"),
          meta: { permission: "employees" },
        },
        {
          path: "purchase/orders",
          name: "PurchaseOrders",
          component: () => import("@/views/purchase/Orders.vue"),
          meta: { permission: "purchase" },
        },
        {
          path: "sales/orders",
          name: "SalesOrders",
          component: () => import("@/views/sales/Orders.vue"),
          meta: { permission: "sales" },
        },
        {
          path: "inventory/balances",
          name: "InventoryBalances",
          component: () => import("@/views/inventory/Balances.vue"),
          meta: { permission: "inventory" },
        },
        {
          path: "production/orders",
          name: "ProductionOrders",
          component: () => import("@/views/production/Orders.vue"),
          meta: { permission: "production" },
        },
        {
          path: "mrp/index",
          name: "MrpIndex",
          component: () => import("@/views/mrp/Index.vue"),
          meta: { permission: "production" },
        },
        {
          path: "finance/vouchers",
          name: "Vouchers",
          component: () => import("@/views/finance/Vouchers.vue"),
          meta: { permission: "finance" },
        },
        {
          path: "finance/reports",
          name: "FinanceReports",
          component: () => import("@/views/finance/Reports.vue"),
          meta: { permission: "finance" },
        },
        {
          path: "outsource/orders",
          name: "OutsourceOrders",
          component: () => import("@/views/outsource/Orders.vue"),
          meta: { permission: "outsource" },
        },
        {
          path: "export/documents",
          name: "ExportDocuments",
          component: () => import("@/views/foreignTrade/Documents.vue"),
          meta: { permission: "export" },
        },
        {
          path: "approval/inbox",
          name: "ApprovalInbox",
          component: () => import("@/views/approval/Inbox.vue"),
          meta: { permission: "approval" },
        },
        {
          path: "system/users",
          name: "SystemUsers",
          component: () => import("@/views/system/Users.vue"),
          meta: { permission: "users" },
        },
        {
          path: "system/roles",
          name: "SystemRoles",
          component: () => import("@/views/system/Roles.vue"),
          meta: { permission: "roles" },
        },
        {
          path: "migration/index",
          name: "Migration",
          component: () => import("@/views/migration/Index.vue"),
          meta: { permission: "migration" },
        },
        {
          path: "migration/kingdee",
          name: "KingdeeSync",
          component: () => import("@/views/migration/Kingdee.vue"),
          meta: { permission: "kingdee" },
        },
        {
          path: "license",
          name: "License",
          component: () => import("@/views/license/Index.vue"),
          meta: { public: true },
        },
      ],
    },
  ],
});

// Auth & permission guard
router.beforeEach((to, _from, next) => {
  const token = localStorage.getItem("accessToken");

  // Public routes (login page)
  if (to.meta.public) {
    next();
    return;
  }

  // Not logged in
  if (!token) {
    next("/login");
    return;
  }

  // Check route permission
  const requiredPermission = to.meta.permission as string | undefined;
  if (requiredPermission) {
    const authStore = useAuthStore();
    // If permissions not loaded yet (e.g. page refresh), allow navigation
    // The sidebar will already filter; this is defense-in-depth
    if (authStore.permissions.length > 0) {
      const hasPerm = authStore.permissions.some((code) =>
        code.startsWith(requiredPermission + ".")
      );
      if (!hasPerm) {
        ElMessage.warning("您没有访问该模块的权限");
        next("/");
        return;
      }
    }
  }

  next();
});

export default router;
