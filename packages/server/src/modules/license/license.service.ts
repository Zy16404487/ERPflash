import crypto from "crypto";
import db from "../../config/database";
import { config } from "../../config";
import { AppError } from "../../middleware/errorHandler";

// AES-256-GCM encrypt/decrypt for license keys
const ALGORITHM = "aes-256-gcm";
const KEY = crypto.scryptSync(config.license.secret, "erpflash-salt", 32);

function encryptLicense(plaintext: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, KEY, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  // Pack as: iv(16) + tag(16) + encrypted
  const packed = Buffer.concat([iv, tag, encrypted]);
  return packed.toString("base64url");
}

function decryptLicense(packed: string): string {
  const buf = Buffer.from(packed, "base64url");
  if (buf.length < 32) {
    throw new AppError(400, "无效的许可证密钥格式");
  }
  const iv = buf.subarray(0, 16);
  const tag = buf.subarray(16, 32);
  const encrypted = buf.subarray(32);
  const decipher = crypto.createDecipheriv(ALGORITHM, KEY, iv);
  decipher.setAuthTag(tag);
  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

// License key generation & validation
export interface LicensePayload {
  companyId: string;
  companyCode: string;
  plan: "basic" | "professional" | "enterprise";
  durationMonths: number;
  maxUsers: number;
  issuedAt: string;
}

/** Generate encrypted license key */
export function generateLicenseKey(payload: LicensePayload): string {
  const token = {
    cid: payload.companyId,
    code: payload.companyCode,
    plan: payload.plan,
    dur: payload.durationMonths,
    max: payload.maxUsers,
    iat: payload.issuedAt,
    nonce: crypto.randomBytes(8).toString("hex"),
  };
  const packed = encryptLicense(JSON.stringify(token));
  return "ERP1-" + packed;
}

/** Decode and validate license key */
export function decodeLicenseKey(key: string): LicensePayload {
  // Remove prefix (everything after "ERP1-" is the base64url data)
  const data = key.startsWith("ERP1-") ? key.slice(5) : key;
  const json = decryptLicense(data);
  const obj = JSON.parse(json);
  if (!obj.cid || !obj.plan || !obj.dur) {
    throw new AppError(400, "许可证密钥内容无效");
  }
  return {
    companyId: obj.cid,
    companyCode: obj.code,
    plan: obj.plan,
    durationMonths: obj.dur,
    maxUsers: obj.max || 10,
    issuedAt: obj.iat,
  };
}

// Plan definitions
export const PLANS: Record<
  string,
  { name: string; label: string; maxUsers: number; price: number; features: string[] }
> = {
  basic: {
    name: "basic",
    label: "基础版",
    maxUsers: 5,
    price: 4999,
    features: ["采购管理", "销售管理", "库存管理", "基础资料", "审批中心"],
  },
  professional: {
    name: "professional",
    label: "专业版",
    maxUsers: 20,
    price: 9999,
    features: [
      "采购管理", "销售管理", "库存管理", "基础资料", "审批中心",
      "生产管理", "委外加工", "BOM管理", "财务管理", "出口单据",
    ],
  },
  enterprise: {
    name: "enterprise",
    label: "企业版",
    maxUsers: 100,
    price: 29999,
    features: [
      "采购管理", "销售管理", "库存管理", "基础资料", "审批中心",
      "生产管理", "委外加工", "BOM管理", "财务管理", "出口单据",
      "金蝶同步", "数据迁移", "API接口", "专属技术支持",
    ],
  },
};

// Database operations
export async function getLicense(companyId: string) {
  const lic = await db("licenses").where({ company_id: companyId }).first();
  return lic || null;
}

export async function activateLicense(
  companyId: string,
  licenseKey: string,
  operatorId: string
) {
  const payload = decodeLicenseKey(licenseKey);

  if (payload.companyId !== companyId) {
    throw new AppError(400, "此许可证密钥不匹配当前公司");
  }

  const plan = PLANS[payload.plan];
  if (!plan) {
    throw new AppError(400, "未知计划: " + payload.plan);
  }

  const now = new Date();
  const nowISO = now.toISOString();
  const startDate = nowISO.split("T")[0];
  const endDate = new Date(now);
  endDate.setMonth(endDate.getMonth() + payload.durationMonths);
  const endStr = endDate.toISOString().split("T")[0];

  const { v4: uuidv4 } = require("uuid");
  const existing = await db("licenses").where({ company_id: companyId }).first();
  const licenseId = existing ? existing.id : uuidv4();

  const row = {
    company_id: companyId,
    license_key: licenseKey,
    plan: payload.plan,
    status: "active",
    max_users: payload.maxUsers,
    start_date: startDate,
    end_date: endStr,
    features: JSON.stringify(plan.features),
    activated_by: operatorId,
    updated_at: nowISO,
  };

  if (existing) {
    await db("licenses").where({ id: existing.id }).update(row);
  } else {
    await db("licenses").insert({ id: licenseId, ...row, created_at: nowISO });
  }

  await db("license_audit_logs").insert({
    id: uuidv4(),
    company_id: companyId,
    license_id: licenseId,
    action: "activate",
    detail: "激活" + plan.label + "计划，有效期至" + endStr,
    operator_id: operatorId,
    created_at: nowISO,
  });

  return db("licenses").where({ id: licenseId }).first();
}

export async function renewLicense(
  companyId: string,
  durationMonths: number,
  operatorId: string
) {
  const lic = await db("licenses").where({ company_id: companyId }).first();
  if (!lic) throw new AppError(404, "未找到许可证记录");

  const curEnd = new Date(lic.end_date);
  const from = curEnd > new Date() ? curEnd : new Date();
  const newEnd = new Date(from);
  newEnd.setMonth(newEnd.getMonth() + durationMonths);
  const endStr = newEnd.toISOString().split("T")[0];

  await db("licenses").where({ id: lic.id }).update({
    status: "active",
    end_date: endStr,
    updated_at: new Date().toISOString(),
  });

  const { v4: uuidv4 } = require("uuid");
  await db("license_audit_logs").insert({
    id: uuidv4(),
    company_id: companyId,
    license_id: lic.id,
    action: "renew",
    detail: "续费" + durationMonths + "个月，有效期至" + endStr,
    operator_id: operatorId,
    created_at: new Date().toISOString(),
  });

  return db("licenses").where({ id: lic.id }).first();
}

export async function checkLicenseStatus(companyId: string) {
  const lic = await db("licenses").where({ company_id: companyId }).first();

  if (!lic) {
    return {
      valid: false, status: "none", reason: "未找到许可证",
      plan: null, endDate: null, daysRemaining: 0,
      inGracePeriod: false, features: [],
    };
  }

  const now = new Date();
  const endDate = new Date(lic.end_date);
  const daysRemaining = Math.ceil(
    (endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  const graceDays = lic.grace_period_days || config.license.gracePeriodDays;

  let parsedFeatures: string[] = [];
  try { parsedFeatures = JSON.parse(lic.features || "[]"); } catch { /* */ }

  const base = {
    plan: lic.plan,
    endDate: lic.end_date,
    daysRemaining,
    features: parsedFeatures,
  };

  // Trial period
  if (lic.status === "trial") {
    if (daysRemaining < 0) {
      return { ...base, valid: false, status: "trial_expired",
        reason: "试用期已到期，请购买正式许可证", inGracePeriod: false, features: [] };
    }
    return { ...base, valid: true, status: "trial",
      reason: "试用中，剩余" + daysRemaining + "天", inGracePeriod: false };
  }

  // Active within validity period
  if (lic.status === "active" && daysRemaining >= 0) {
    return { ...base, valid: true, status: "active",
      reason: "许可证有效", inGracePeriod: false };
  }

  // Active but expired - within grace period
  if (lic.status === "active" && daysRemaining < 0 && Math.abs(daysRemaining) <= graceDays) {
    return { ...base, valid: true, status: "grace",
      reason: "许可证已到期，剩余" + (graceDays + daysRemaining) + "天宽限期",
      inGracePeriod: true, graceDaysRemaining: graceDays + daysRemaining };
  }

  // In grace period
  if (lic.status === "grace") {
    if (Math.abs(daysRemaining) > graceDays) {
      await db("licenses").where({ id: lic.id }).update({ status: "expired" });
      return { ...base, valid: false, status: "expired",
        reason: "宽限期已过，请续费", inGracePeriod: false, features: [] };
    }
    return { ...base, valid: true, status: "grace",
      reason: "宽限期中，剩余" + (graceDays + daysRemaining) + "天",
      inGracePeriod: true, graceDaysRemaining: graceDays + daysRemaining };
  }

  // Expired beyond grace
  if (lic.status === "active" && daysRemaining < 0) {
    await db("licenses").where({ id: lic.id }).update({ status: "expired" });
  }

  return { ...base, valid: false, status: "expired",
    reason: "许可证已到期，请续费", inGracePeriod: false, features: [] };
}

export async function getLicenseAuditLogs(companyId: string) {
  return db("license_audit_logs")
    .where({ company_id: companyId })
    .orderBy("created_at", "desc")
    .limit(50);
}
