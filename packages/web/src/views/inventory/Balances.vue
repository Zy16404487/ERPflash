<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" :showAdd="false">
      <el-table-column prop="material_code" label="物料编码" width="120" />
      <el-table-column prop="material_name" label="物料名称" min-width="150" />
      <el-table-column prop="warehouse_name" label="仓库" width="130" />
      <el-table-column prop="quantity" label="库存数量" width="100" sortable="custom" />
      <el-table-column prop="available_qty" label="可用数量" width="100" />
      <el-table-column prop="unit" label="单位" width="60" />
      <template #actions>
        <el-button type="warning" @click="fetchAlerts">库存预警</el-button>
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
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/inventory";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const tableRef = ref();
const alertVisible = ref(false);
const alerts = ref<any[]>([]);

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
</script>
