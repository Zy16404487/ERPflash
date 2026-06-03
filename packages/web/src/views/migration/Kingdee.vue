<template>
  <div class="page">
    <el-card>
      <template #header>金蝶精斗云数据同步</template>

      <el-row :gutter="16">
        <el-col :span="6">
          <el-card shadow="hover" class="sync-card" @click="sync('accounts')">
            <el-icon :size="32"><el-icon-collection /></el-icon>
            <div class="sync-title">会计科目</div>
            <div class="sync-desc">同步科目表</div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover" class="sync-card" @click="sync('vouchers')">
            <el-icon :size="32"><el-icon-document /></el-icon>
            <div class="sync-title">记账凭证</div>
            <div class="sync-desc">同步当月凭证</div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover" class="sync-card" @click="sync('partners')">
            <el-icon :size="32"><el-icon-user /></el-icon>
            <div class="sync-title">业务伙伴</div>
            <div class="sync-desc">同步客户/供应商</div>
          </el-card>
        </el-col>
        <el-col :span="6">
          <el-card shadow="hover" class="sync-card" @click="sync('arap')">
            <el-icon :size="32"><el-icon-money /></el-icon>
            <div class="sync-title">应收应付</div>
            <div class="sync-desc">同步未结往来</div>
          </el-card>
        </el-col>
      </el-row>

      <el-divider />

      <div class="section-title">同步日志</div>
      <el-table :data="logs" border v-loading="logsLoading">
        <el-table-column prop="sync_type" label="类型" width="80">
          <template #default="{ row }">{{ typeMap[row.sync_type] || row.sync_type }}</template>
        </el-table-column>
        <el-table-column prop="sync_action" label="操作" width="70" />
        <el-table-column prop="source_id" label="源ID" width="150" />
        <el-table-column prop="status" label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="row.status === 'success' ? 'success' : 'danger'">{{ row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="error_message" label="错误信息" min-width="200" />
        <el-table-column prop="synced_at" label="同步时间" width="160" />
      </el-table>
      <div style="margin-top:12px">
        <el-button @click="loadLogs" :loading="logsLoading">刷新日志</el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { ElMessage } from "element-plus";
import * as api from "@/api/kingdee";

const logs = ref<any[]>([]);
const logsLoading = ref(false);

const typeMap: Record<string, string> = {
  account: "科目", voucher: "凭证", partner: "伙伴", ar_ap: "应收应付",
};

async function sync(type: string) {
  try {
    let res;
    switch (type) {
      case "accounts": res = await api.syncAccounts(); break;
      case "vouchers": res = await api.syncVouchers(); break;
      case "partners": res = await api.syncPartners(); break;
      case "arap": res = await api.syncArAp(); break;
    }
    ElMessage.success(res!.data.message || "同步完成");
    loadLogs();
  } catch (e: any) {
    ElMessage.error(e.response?.data?.message || "同步失败，请检查金蝶连接配置");
  }
}

async function loadLogs() {
  logsLoading.value = true;
  try {
    const { data } = await api.fetchSyncLogs();
    logs.value = data.data || [];
  } finally { logsLoading.value = false; }
}

onMounted(loadLogs);
</script>

<style scoped>
.sync-card {
  cursor: pointer; text-align: center; padding: 16px; transition: all .3s;
}
.sync-card:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(0,0,0,.1); }
.sync-title { font-size:16px; font-weight:600; margin:12px 0 4px; }
.sync-desc { font-size:13px; color:#909399; }
.section-title { font-size:16px; font-weight:600; margin-bottom:12px; }
</style>
