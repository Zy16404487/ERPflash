import { defineStore } from "pinia";
import { ref, computed } from "vue";

interface UserInfo {
  id: string;
  username: string;
  realName: string;
  isSuperAdmin: boolean;
}

interface CompanyInfo {
  id: string;
  code: string;
  name: string;
  currency: string;
}

export const useAuthStore = defineStore("auth", () => {
  const user = ref<UserInfo | null>(null);
  const company = ref<CompanyInfo | null>(null);
  const token = ref(localStorage.getItem("accessToken") || "");

  // Restore permissions from localStorage on page refresh
  function loadPermissions(): string[] {
    try {
      const raw = localStorage.getItem("permissions");
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }
  const permissions = ref<string[]>(loadPermissions());

  const isLoggedIn = computed(() => !!token.value);

  function hasPermission(code: string): boolean {
    return permissions.value.includes(code);
  }

  function setAuth(data: {
    accessToken: string;
    refreshToken: string;
    user: UserInfo;
    company: CompanyInfo;
    permissions: { code: string }[];
  }) {
    token.value = data.accessToken;
    user.value = data.user;
    company.value = data.company;
    const permCodes = data.permissions.map((p) => p.code);
    permissions.value = permCodes;
    localStorage.setItem("accessToken", data.accessToken);
    localStorage.setItem("refreshToken", data.refreshToken);
    localStorage.setItem("permissions", JSON.stringify(permCodes));
    localStorage.setItem("user", JSON.stringify(data.user));
    localStorage.setItem("company", JSON.stringify(data.company));
  }

  function logout() {
    token.value = "";
    user.value = null;
    company.value = null;
    permissions.value = [];
    localStorage.clear();
  }

  // Also restore user/company on refresh
  function restoreSession() {
    if (token.value && !user.value) {
      try {
        const userRaw = localStorage.getItem("user");
        const companyRaw = localStorage.getItem("company");
        if (userRaw) user.value = JSON.parse(userRaw);
        if (companyRaw) company.value = JSON.parse(companyRaw);
      } catch {
        // Ignore parse errors
      }
    }
  }
  restoreSession();

  return { user, company, permissions, token, isLoggedIn, hasPermission, setAuth, logout };
});
