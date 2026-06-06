import { Request, Response, NextFunction } from "express";
import { AuthRequest } from "../../middleware/auth";
import * as mrpService from "./mrp.service";

export async function calculateMrp(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { soIds } = req.body;
    const result = await mrpService.runMrpCalculation(req.companyId!, soIds);
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}

export async function generatePo(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { supplierGroups, warehouseId } = req.body;
    const orders = await mrpService.generatePurchaseOrders(
      req.companyId!, req.userId!, supplierGroups, warehouseId,
    );
    res.json({ success: true, data: orders });
  } catch (err) { next(err); }
}

export async function autoCreateMo(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { soId } = req.body;
    const orders = await mrpService.autoCreateProductionOrders(
      req.companyId!, soId, req.userId!,
    );
    res.json({ success: true, data: orders });
  } catch (err) { next(err); }
}

export async function previewBom(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const { materialId, quantity } = req.body;
    const result = await mrpService.previewBomRequirements(
      req.companyId!, materialId, quantity,
    );
    res.json({ success: true, data: result });
  } catch (err) { next(err); }
}
