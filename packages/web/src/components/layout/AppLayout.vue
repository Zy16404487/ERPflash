<template>
  <el-container class="app-layout">
    <el-aside width="220px" class="app-sidebar">
      <div class="logo">
        <h2>ERPflash</h2>
        <span class="company-name">{{ authStore.company?.name }}</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409EFF"
      >
        <el-menu-item index="/" v-if="hasMenuPermission('dashboard')">
          <el-icon><HomeFilled /></el-icon>
          <span>首页</span>
        </el-menu-item>

        <el-sub-menu index="base-data" v-if="hasAnyMenuPermission(['materials','boms','partners','warehouses','employees'])">
          <template #title>
            <el-icon><Document /></el-icon>
            <span>基础资料</span>
          </template>
          <el-menu-item index="/base-data/materials" v-if="hasMenuPermission('materials')">物料管理</el-menu-item>
          <el-menu-item index="/base-data/boms" v-if="hasMenuPermission('boms')">BOM 管理</el-menu-item>
          <el-menu-item index="/base-data/partners" v-if="hasMenuPermission('partners')">客户/供应商</el-menu-item>
          <el-menu-item index="/base-data/warehouses" v-if="hasMenuPermission('warehouses')">仓库管理</el-menu-item>
          <el-menu-item index="/base-data/employees" v-if="hasMenuPermission('employees')">员工管理</el-menu-item>
        </el-sub-menu>

        <el-menu-item index="/purchase/orders" v-if="hasMenuPermission('purchase')">
          <el-icon><ShoppingCart /></el-icon>
          <span>采购管理</span>
        </el-menu-item>

        <el-menu-item index="/sales/orders" v-if="hasMenuPermission('sales')">
          <el-icon><Sell /></el-icon>
          <span>销售管理</span>
        </el-menu-item>

        <el-menu-item index="/inventory/balances" v-if="hasMenuPermission('inventory')">
          <el-icon><Box /></el-icon>
          <span>库存管理</span>
        </el-menu-item>

        <el-menu-item index="/production/orders" v-if="hasMenuPermission('production')">
          <el-icon><Setting /></el-icon>
          <span>生产管理</span>
        </el-menu-item>

        <el-menu-item index="/mrp/index" v-if="hasMenuPermission('production')">
          <el-icon><TrendCharts /></el-icon>
          <span>MRP 物料计划</span>
        </el-menu-item>

        <el-sub-menu index="finance" v-if="hasMenuPermission('finance')">
          <template #title>
            <el-icon><Money /></el-icon>
            <span>财务管理</span>
          </template>
          <el-menu-item index="/finance/vouchers" v-if="hasMenuPermission('finance')">记账凭证</el-menu-item>
          <el-menu-item index="/finance/reports" v-if="hasMenuPermission('finance')">财务报表</el-menu-item>
        </el-sub-menu>

        <el-menu-item index="/outsource/orders" v-if="hasMenuPermission('outsource')">
          <el-icon><Connection /></el-icon>
          <span>委外加工</span>
        </el-menu-item>

        <el-menu-item index="/export/documents" v-if="hasMenuPermission('export')">
          <el-icon><Ship /></el-icon>
          <span>出口单据</span>
        </el-menu-item>

        <el-menu-item index="/approval/inbox" v-if="hasMenuPermission('approval')">
          <el-icon><Check /></el-icon>
          <span>审批中心</span>
        </el-menu-item>

        <el-sub-menu index="system" v-if="hasAnyMenuPermission(['users','roles','migration','kingdee'])">
          <template #title>
            <el-icon><Tools /></el-icon>
            <span>系统管理</span>
          </template>
          <el-menu-item index="/system/users" v-if="hasMenuPermission('users')">用户管理</el-menu-item>
          <el-menu-item index="/system/roles" v-if="hasMenuPermission('roles')">角色权限</el-menu-item>
          <el-menu-item index="/migration/index" v-if="hasMenuPermission('migration')">数据迁移</el-menu-item>
          <el-menu-item index="/migration/kingdee" v-if="hasMenuPermission('kingdee')">金蝶同步</el-menu-item>
          <el-menu-item index="/license" v-if="authStore.user?.isSuperAdmin">许可证管理</el-menu-item>
        </el-sub-menu>

        <el-menu-item index="/license" v-if="authStore.user?.isSuperAdmin && !hasAnyMenuPermission(['users','roles','migration','kingdee'])">
          <el-icon><Key /></el-icon>
          <span>许可证管理</span>
        </el-menu-item>
      </el-menu>
      <div class="version-tag">v2.1.0</div>
    </el-aside>

    <el-container>
      <el-header class="app-header">
        <div class="header-left">
          <span class="welcome">欢迎，{{ authStore.user?.realName }}</span>
        </div>
        <div class="header-right">
          <el-tag
            v-if="licenseTag"
            :type="licenseTag.type"
            size="small"
            style="margin-right: 12px; cursor: pointer"
            @click="$router.push('/license')"
          >
            {{ licenseTag.text }}
          </el-tag>
          <el-button text @click="handleLogout">退出登录</el-button>
        </div>
      </el-header>
      <el-main>
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, ref, onMounted } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth";
import { licenseApi } from "@/api/license";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const activeMenu = computed(() => route.path);

// License status badge
const licenseTag = ref<{ type: string; text: string } | null>(null);

async function loadLicenseBadge() {
  try {
    const { data } = await licenseApi.getStatus();
    const s = data.data;
    if (s.status === "trial") {
      licenseTag.value = { type: "primary", text: "试用 " + s.daysRemaining + " 天" };
    } else if (s.status === "grace") {
      licenseTag.value = { type: "warning", text: "宽限期 " + (s.graceDaysRemaining || 0) + " 天" };
    } else if (s.status === "expired" || s.status === "trial_expired") {
      licenseTag.value = { type: "danger", text: "已到期" };
    } else if (s.daysRemaining <= 30 && s.daysRemaining > 0) {
      licenseTag.value = { type: "warning", text: "剩余 " + s.daysRemaining + " 天" };
    } else {
      licenseTag.value = null;
    }
  } catch {
    licenseTag.value = null;
  }
}

onMounted(() => {
  loadLicenseBadge();
});

/** 判断当前用户是否有某模块的查看权限 */
function hasMenuPermission(category: string): boolean {
  return authStore.permissions.some((code) => code.startsWith(category + "."));
}

/** 判断当前用户是否至少拥有列表中任一模块的权限 */
function hasAnyMenuPermission(categories: string[]): boolean {
  return categories.some((cat) => hasMenuPermission(cat));
}

function handleLogout() {
  authStore.logout();
  router.push("/login");
}
</script>

<style scoped>
.app-layout { height: 100vh; }
.app-sidebar { background-color: #304156; overflow-y: auto; position: relative; }
.logo { padding: 20px 16px; text-align: center; border-bottom: 1px solid #4a5a6a; }
.logo h2 { color: #fff; margin: 0; font-size: 20px; }
.company-name { color: #bfcbd9; font-size: 12px; }
.app-header {
  background: #fff;
  border-bottom: 1px solid #e6e6e6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}
.app-header .welcome { color: #666; }
.el-menu { border-right: none; }
.version-tag {
  position: absolute;
  bottom: 12px;
  left: 0;
  right: 0;
  text-align: center;
  color: #6b7b8d;
  font-size: 12px;
  letter-spacing: 1px;
}
</style>
