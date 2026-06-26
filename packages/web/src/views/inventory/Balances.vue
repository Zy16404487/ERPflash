<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData"
      :showAdd="false" showSelection @selection-change="onSelectionChange">
      <el-table-column prop="material_code" label="物料编码" width="120" />
      <el-table-column prop="material_name" label="物料名称" min-width="150" />
      <el-table-column prop="warehouse_name" label="仓库" width="130" />
      <el-table-column prop="quantity" label="库存数量" width="100" sortable="custom" />
      <el-table-column prop="available_qty" label="可用数量" width="100" />
      <el-table-column prop="unit" label="单位" width="60" />
      <template #actions>
        <el-button type="success" :loading="exporting" @click="handleExport">导出Excel</el-button>
        <el-button type="warning" @click="fetchAlerts">库存预警</el-button>
      </template>
      <template #batchActions="{ selected, clear }">
        <el-button type="primary" size="small" @click="handleBatchExport(selected)">批量导出选中项</el-button>
        <el-button size="small" @click="clear">取消选择</el-button>
      </template>
    </DataTable>

    <!-- Alerts dialog -->
    <el-dialog v-model="alertVisible" title="库存预警" width="700px">
      <el-table :data="alerts" border>
        <el-table-column prop="material_code" label="物料编码" width="120" />
        <el-table-column prop="material_name" label="物料名称" min-width="150" />
        <el-table-column prop="warehouse_name" label="仓库" width="130" />
        <el-table-column prop="quantity" label="当前库存" width="90" />
        <el-table-column prop="safety_stock" label="安全库存" width="90" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.quantity <= 0 ? 'danger' : 'warning'">
              {{ row.quantity <= 0 ? '缺货' : '低于安全库存' }}
            </el-tag>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="alerts.length === 0" description="暂无库存预警" />
      <template #footer><el-button @click="alertVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { ElMessage } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/inventory";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const tableRef = ref();
const alertVisible = ref(false);
const alerts = ref<any[]>([]);
const exporting = ref(false);
const selectedRows = ref<any[]>([]);

function onSelectionChange(rows: any[]) {
  selectedRows.value = rows;
}

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchBalances(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

async function fetchAlerts() {
  try {
    const { data } = await api.fetchAlerts();
    alerts.value = data.data || [];
    alertVisible.value = true;
  } catch { /* ignore */ }
}

async function handleExport() {
  exporting.value = true;
  try {
    const tableComp = tableRef.value as any;
    const keyword = tableComp?.searchKeyword || "";
    const params: any = { keyword };
    if (keyword) params.keyword = keyword;

    const { data: blob } = await api.exportBalances(params);
    downloadBlob(blob);
    ElMessage.success("导出成功");
  } catch {
    ElMessage.error("导出失败，请重试");
  } finally {
    exporting.value = false;
  }
}

async function handleBatchExport(selected: any[]) {
  if (selected.length === 0) {
    ElMessage.warning("请先勾选要导出的行");
    return;
  }
  exporting.value = true;
  try {
    const ids = selected.map((row: any) => row.id);
    const { data: blob } = await api.exportBalancesByIds(ids);
    downloadBlob(blob);
    ElMessage.success(`已导出 ${selected.length} 条记录`);
  } catch {
    ElMessage.error("导出失败，请重试");
  } finally {
    exporting.value = false;
  }
}

function downloadBlob(blob: Blob) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `库存明细_${new Date().toISOString().slice(0, 10)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
</script>
