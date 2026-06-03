<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="order_no" label="工单号" width="140" />
      <el-table-column prop="material_name" label="产品" min-width="150" />
      <el-table-column prop="bom_version" label="BOM版本" width="80" />
      <el-table-column prop="quantity" label="数量" width="80" />
      <el-table-column prop="planned_start" label="计划开始" width="110" />
      <el-table-column prop="planned_end" label="计划结束" width="110" />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)">{{ statusMap[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="viewOrder(row)">详情</el-button>
        <el-button v-if="row.status==='draft'" link type="success" @click="handleSubmit(row)">提交</el-button>
        <el-button v-if="row.status==='approved'" link type="warning" @click="handleStart(row)">启动</el-button>
      </template>
    </DataTable>

    <!-- Create Dialog -->
    <el-dialog v-model="dialogVisible" title="新增生产工单" width="600px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="产品" prop="materialId">
          <el-select v-model="form.materialId" style="width:100%" filterable placeholder="选择产品">
            <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="BOM" prop="bomId">
              <el-select v-model="form.bomId" style="width:100%" filterable placeholder="选择BOM">
                <el-option v-for="b in bomOptions" :key="b.id" :label="`${b.material_code || b.material_name} v${b.version}`" :value="b.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="工艺路线">
              <el-select v-model="form.routeId" style="width:100%" filterable placeholder="可选" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="数量" prop="quantity">
              <el-input-number v-model="form.quantity" :min="1" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="计划开始" prop="plannedStart">
              <el-date-picker v-model="form.plannedStart" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="计划结束" prop="plannedEnd">
              <el-date-picker v-model="form.plannedEnd" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="销售订单">
          <el-select v-model="form.soId" style="width:100%" filterable placeholder="可选，关联销售订单" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remarks" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/production";
import * as materialApi from "@/api/materials";
import * as bomApi from "@/api/boms";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const formRef = ref();
const materialOptions = ref<any[]>([]);
const bomOptions = ref<any[]>([]);

async function loadOptions() {
  try {
    const [mRes, bRes] = await Promise.all([
      materialApi.fetchMaterials({ pageSize: 500 }),
      bomApi.fetchBoms({ pageSize: 200 }),
    ]);
    materialOptions.value = mRes.data.data || [];
    bomOptions.value = bRes.data.data || [];
  } catch { /* ignore */ }
}

onMounted(loadOptions);
const tableRef = ref();

const statusMap: Record<string, string> = { draft: "草稿", pending: "审批中", approved: "已审批", in_progress: "生产中", completed: "已完成", cancelled: "已取消" };

function statusType(s: string) {
  return { draft: "info", pending: "warning", approved: "success", in_progress: "", completed: "success", cancelled: "danger" }[s] || "info";
}

const form = reactive({
  materialId: "", bomId: "", routeId: "", quantity: 1,
  plannedStart: "", plannedEnd: "", soId: "", remarks: "",
});

const rules = {
  materialId: [{ required: true, message: "请选择产品" }],
  bomId: [{ required: true, message: "请选择BOM" }],
  quantity: [{ required: true, message: "请输入数量" }],
  plannedStart: [{ required: true, message: "请选择开始日期" }],
  plannedEnd: [{ required: true, message: "请选择结束日期" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchOrders(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { dialogVisible.value = true; }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    await api.createOrder(form);
    ElMessage.success("生产工单创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function viewOrder(row: any) {
  const { data } = await api.getOrder(row.id);
  ElMessage.info("查看工单详情（功能开发中）");
}

async function handleSubmit(row: any) {
  await ElMessageBox.confirm("确定提交该工单审批吗？", "确认提交", { type: "info" });
  await api.submitOrder(row.id);
  ElMessage.success("已提交审批");
  (tableRef.value as any)?.fetchData();
}

async function handleStart(row: any) {
  await ElMessageBox.confirm("确定启动该工单吗？启动后不可撤销。", "确认启动", { type: "warning" });
  await api.startOrder(row.id);
  ElMessage.success("工单已启动");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { materialId: "", bomId: "", routeId: "", quantity: 1, plannedStart: "", plannedEnd: "", soId: "", remarks: "" });
}
</script>
