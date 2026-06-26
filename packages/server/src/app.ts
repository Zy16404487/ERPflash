import "express-async-errors";
import express from "express";
import cors from "cors";
import { errorHandler } from "./middleware/errorHandler";
import { licenseGuard } from "./middleware/licenseGuard";
import authRoutes from "./modules/auth/auth.routes";
import companyRoutes from "./modules/company/company.routes";
import userRoutes from "./modules/user/user.routes";
import materialRoutes from "./modules/material/material.routes";
import bomRoutes from "./modules/material/bom.routes";
import partnerRoutes from "./modules/partner/partner.routes";
import warehouseRoutes from "./modules/warehouse/warehouse.routes";
import employeeRoutes from "./modules/employee/employee.routes";
import purchaseRoutes from "./modules/purchase/purchase.routes";
import salesRoutes from "./modules/sales/sales.routes";
import inventoryRoutes from "./modules/inventory/inventory.routes";
import productionRoutes from "./modules/production/production.routes";
import approvalRoutes from "./modules/approval/approval.routes";
import outsourceRoutes from "./modules/outsource/outsource.routes";
import financeRoutes from "./modules/finance/finance.routes";
import exportRoutes from "./modules/foreignTrade/export.routes";
import kingdeeRoutes from "./modules/kingdee/kingdee.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import migrationRoutes from "./modules/migration/migration.routes";
import mrpRoutes from "./modules/mrp/mrp.routes";
import licenseRoutes from "./modules/license/license.routes";

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "ERPflash server is running" });
});

// License guard — checks subscription before allowing API access
app.use(licenseGuard);

// Routes
app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/license", licenseRoutes);
app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/companies", companyRoutes);
app.use("/api/v1/users", userRoutes);
app.use("/api/v1/materials", materialRoutes);
app.use("/api/v1/boms", bomRoutes);
app.use("/api/v1/partners", partnerRoutes);
app.use("/api/v1/warehouses", warehouseRoutes);
app.use("/api/v1/employees", employeeRoutes);
app.use("/api/v1/purchase", purchaseRoutes);
app.use("/api/v1/sales", salesRoutes);
app.use("/api/v1/inventory", inventoryRoutes);
app.use("/api/v1/production", productionRoutes);
app.use("/api/v1/approval", approvalRoutes);
app.use("/api/v1/outsource", outsourceRoutes);
app.use("/api/v1/finance", financeRoutes);
app.use("/api/v1/export", exportRoutes);
app.use("/api/v1/kingdee", kingdeeRoutes);
app.use("/api/v1/migration", migrationRoutes);
app.use("/api/v1/mrp", mrpRoutes);

// Error handling
app.use(errorHandler);

export default app;
