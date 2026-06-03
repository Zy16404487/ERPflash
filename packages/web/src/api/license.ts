import client from "./client";

export interface LicenseStatus {
  valid: boolean;
  status: "none" | "trial" | "active" | "grace" | "expired" | "trial_expired";
  reason: string;
  plan: string | null;
  endDate: string | null;
  daysRemaining: number;
  inGracePeriod: boolean;
  graceDaysRemaining?: number;
  features: string[];
}

export interface PlanInfo {
  name: string;
  label: string;
  maxUsers: number;
  price: number;
  features: string[];
}

export const licenseApi = {
  getStatus: () => client.get<{ success: boolean; data: LicenseStatus }>("/license/status"),

  getPlans: () => client.get<{ success: boolean; data: Record<string, PlanInfo> }>("/license/plans"),

  activate: (licenseKey: string) =>
    client.post("/license/activate", { licenseKey }),

  renew: (durationMonths: number) =>
    client.post("/license/renew", { durationMonths }),

  getAuditLogs: () =>
    client.get("/license/audit-logs"),
};
