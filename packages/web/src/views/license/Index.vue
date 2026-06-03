<template>
  <div class="license-page">
    <!-- 许可证状态卡片 -->
    <el-card class="status-card" :class="statusClass">
      <template #header>
        <div class="card-header">
          <span>📋 系统许可证</span>
          <el-tag :type="tagType" size="large">{{ statusLabel }}</el-tag>
        </div>
      </template>

      <div v-if="licenseStatus" class="status-body">
        <el-row :gutter="24">
          <el-col :span="6">
            <div class="stat-item">
              <div class="stat-label">当前套餐</div>
              <div class="stat-value">{{ planLabel }}</div>
            </div>
          </el-col>
          <el-col :span="6">
            <div class="stat-item">
              <div class="stat-label">到期日期</div>
              <div class="stat-value">{{ licenseStatus.endDate || '-' }}</div>
            </div>
          </el-col>
          <el-col :span="6">
            <div class="stat-item" :class="{ 'text-danger': licenseStatus.daysRemaining <= 30 }">
              <div class="stat-label">剩余天数</div>
              <div class="stat-value">
                <span v-if="licenseStatus.daysRemaining < 0" class="text-danger">已过期 {{ Math.abs(licenseStatus.daysRemaining) }} 天</span>
                <span v-else>{{ licenseStatus.daysRemaining }} 天</span>
              </div>
            </div>
          </el-col>
          <el-col :span="6">
            <div class="stat-item">
              <div class="stat-label">状态说明</div>
              <div class="stat-value stat-reason">{{ licenseStatus.reason }}</div>
            </div>
          </el-col>
        </el-row>

        <!-- 宽限期警告 -->
        <el-alert
          v-if="licenseStatus.inGracePeriod"
          title="许可证处于宽限期"
          :description="`请在 ${licenseStatus.graceDaysRemaining} 天内续费，到期后系统将无法使用`"
          type="warning"
          show-icon
          :closable="false"
          style="margin-top: 16px"
        />

        <!-- 到期警告 -->
        <el-alert
          v-if="!licenseStatus.valid && licenseStatus.status === 'expired'"
          title="许可证已到期"
          description="系统已被锁定，请联系管理员续费后继续使用"
          type="error"
          show-icon
          :closable="false"
          style="margin-top: 16px"
        />

        <!-- 试用期提示 -->
        <el-alert
          v-if="licenseStatus.status === 'trial'"
          title="试用版"
          :description="'您正在使用30天试用版，剩余 ' + licenseStatus.daysRemaining + ' 天。试用到期后可购买正式许可证'"
          type="info"
          show-icon
          :closable="false"
          style="margin-top: 16px"
        />
      </div>
    </el-card>

    <!-- 套餐计划对比 -->
    <el-card class="plans-card" v-if="plans">
      <template #header>
        <span>💼 套餐计划</span>
      </template>
      <el-row :gutter="16">
        <el-col :span="8" v-for="plan in planList" :key="plan.name">
          <el-card class="plan-item" :class="{ 'plan-active': licenseStatus?.plan === plan.name }" shadow="hover">
            <div class="plan-header">
              <h3>{{ plan.label }}</h3>
              <div class="plan-price">
                <span class="price">¥{{ plan.price.toLocaleString() }}</span>
                <span class="unit">/年</span>
              </div>
            </div>
            <el-divider />
            <ul class="plan-features">
              <li v-for="f in plan.features" :key="f">
                <el-icon color="#67C23A"><Check /></el-icon>
                {{ f }}
              </li>
            </ul>
            <div class="plan-footer">
              <span class="max-users">最多 {{ plan.maxUsers }} 个用户</span>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </el-card>

    <!-- 激活 & 续费操作 -->
    <el-card class="action-card" v-if="isSuperAdmin">
      <template #header>
        <span>🔑 许可证管理</span>
      </template>

      <el-tabs v-model="activeTab">
        <!-- 激活新许可证 -->
        <el-tab-pane label="激活许可证" name="activate">
          <el-form :inline="true">
            <el-form-item label="许可证密钥">
              <el-input
                v-model="licenseKey"
                placeholder="ERP1-..."
                style="width: 420px"
                clearable
              />
            </el-form-item>
            <el-form-item>
              <el-button type="primary" :loading="activating" @click="handleActivate">
                激活
              </el-button>
            </el-form-item>
          </el-form>
          <div class="hint">
            输入从ERPflash运营方获取的许可证密钥，激活后将立即生效
          </div>
        </el-tab-pane>

        <!-- 续费 -->
        <el-tab-pane label="续费" name="renew">
          <el-form :inline="true">
            <el-form-item label="续费月数">
              <el-select v-model="renewMonths" style="width: 140px">
                <el-option :value="1" label="1 个月" />
                <el-option :value="3" label="3 个月" />
                <el-option :value="6" label="6 个月" />
                <el-option :value="12" label="12 个月（推荐）" />
                <el-option :value="24" label="24 个月" />
                <el-option :value="36" label="36 个月" />
              </el-select>
            </el-form-item>
            <el-form-item>
              <el-button type="success" :loading="renewing" @click="handleRenew">
                确认续费
              </el-button>
            </el-form-item>
          </el-form>
        </el-tab-pane>

        <!-- 审计日志 -->
        <el-tab-pane label="操作日志" name="logs">
          <el-table :data="auditLogs" stripe size="small" max-height="300">
            <el-table-column prop="action" label="操作" width="100">
              <template #default="{ row }">
                <el-tag v-if="row.action === 'activate'" type="success" size="small">激活</el-tag>
                <el-tag v-else-if="row.action === 'renew'" type="primary" size="small">续费</el-tag>
                <span v-else>{{ row.action }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="detail" label="详情" min-width="250" />
            <el-table-column prop="created_at" label="时间" width="180" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { ElMessage } from "element-plus";
import { licenseApi, type LicenseStatus, type PlanInfo } from "@/api/license";
import { useAuthStore } from "@/stores/auth";

const authStore = useAuthStore();
const isSuperAdmin = computed(() => authStore.user?.isSuperAdmin ?? false);

const licenseStatus = ref<LicenseStatus | null>(null);
const plans = ref<Record<string, PlanInfo> | null>(null);
const auditLogs = ref<any[]>([]);
const licenseKey = ref("");
const renewMonths = ref(12);
const activeTab = ref("activate");
const activating = ref(false);
const renewing = ref(false);

const statusClass = computed(() => {
  if (!licenseStatus.value) return "";
  const s = licenseStatus.value.status;
  if (s === "active") return "status-active";
  if (s === "trial") return "status-trial";
  if (s === "grace") return "status-grace";
  return "status-expired";
});

const statusLabel = computed(() => {
  if (!licenseStatus.value) return "加载中";
  const map: Record<string, string> = {
    active: "已激活",
    trial: "试用中",
    grace: "宽限期",
    expired: "已到期",
    trial_expired: "试用到期",
    none: "未激活",
  };
  return map[licenseStatus.value.status] || licenseStatus.value.status;
});

const tagType = computed(() => {
  if (!licenseStatus.value) return "info";
  const map: Record<string, string> = {
    active: "success",
    trial: "primary",
    grace: "warning",
    expired: "danger",
    trial_expired: "danger",
    none: "info",
  };
  return map[licenseStatus.value.status] || "info";
});

const planLabel = computed(() => {
  if (!licenseStatus.value?.plan) return "-";
  const labels: Record<string, string> = { basic: "基础版", professional: "专业版", enterprise: "企业版" };
  return labels[licenseStatus.value.plan] || licenseStatus.value.plan;
});

const planList = computed(() => {
  if (!plans.value) return [];
  return Object.values(plans.value);
});

async function loadStatus() {
  try {
    const { data } = await licenseApi.getStatus();
    licenseStatus.value = data.data;
  } catch {
    licenseStatus.value = null;
  }
}

async function loadPlans() {
  try {
    const { data } = await licenseApi.getPlans();
    plans.value = data.data;
  } catch { /* */ }
}

async function loadAuditLogs() {
  if (!isSuperAdmin.value) return;
  try {
    const { data } = await licenseApi.getAuditLogs();
    auditLogs.value = data.data || [];
  } catch { /* */ }
}

async function handleActivate() {
  if (!licenseKey.value.trim()) {
    ElMessage.warning("请输入许可证密钥");
    return;
  }
  activating.value = true;
  try {
    await licenseApi.activate(licenseKey.value.trim());
    ElMessage.success("许可证激活成功！");
    licenseKey.value = "";
    await loadStatus();
    await loadAuditLogs();
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || "激活失败");
  } finally {
    activating.value = false;
  }
}

async function handleRenew() {
  renewing.value = true;
  try {
    await licenseApi.renew(renewMonths.value);
    ElMessage.success("续费成功！");
    await loadStatus();
    await loadAuditLogs();
  } catch (err: any) {
    ElMessage.error(err.response?.data?.message || "续费失败");
  } finally {
    renewing.value = false;
  }
}

onMounted(() => {
  loadStatus();
  loadPlans();
  loadAuditLogs();
});
</script>

<style scoped>
.license-page {
  padding: 20px;
  max-width: 1200px;
  margin: 0 auto;
}

.status-card {
  margin-bottom: 20px;
}
.status-card.status-active { border-left: 4px solid #67C23A; }
.status-card.status-trial { border-left: 4px solid #409EFF; }
.status-card.status-grace { border-left: 4px solid #E6A23C; }
.status-card.status-expired { border-left: 4px solid #F56C6C; }

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.stat-item {
  text-align: center;
  padding: 8px;
}
.stat-label {
  font-size: 13px;
  color: #909399;
  margin-bottom: 6px;
}
.stat-value {
  font-size: 20px;
  font-weight: bold;
  color: #303133;
}
.stat-reason {
  font-size: 14px !important;
  font-weight: normal !important;
  color: #606266 !important;
}
.text-danger { color: #F56C6C !important; }

.plans-card {
  margin-bottom: 20px;
}

.plan-item {
  text-align: center;
  border: 2px solid transparent;
  transition: border-color 0.3s;
}
.plan-item.plan-active {
  border-color: #409EFF;
  background: #ecf5ff;
}
.plan-header h3 {
  margin: 0 0 8px;
  font-size: 18px;
}
.plan-price {
  margin: 8px 0;
}
.price {
  font-size: 28px;
  font-weight: bold;
  color: #F56C6C;
}
.unit {
  font-size: 14px;
  color: #909399;
}
.plan-features {
  list-style: none;
  padding: 0;
  text-align: left;
}
.plan-features li {
  padding: 6px 0;
  font-size: 14px;
  color: #606266;
}
.plan-footer {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #ebeef5;
}
.max-users {
  font-size: 13px;
  color: #909399;
}

.action-card {
  margin-bottom: 20px;
}

.hint {
  margin-top: 8px;
  font-size: 12px;
  color: #909399;
}
</style>
