<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="order_no" label="委外单号" width="140" />
      <el-table-column prop="supplier_name" label="加工商" min-width="150" />
      <el-table-column prop="material_name" label="产品" width="120" />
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
        <el-button v-if="row.status==='approved'" link type="warning" @click="openIssue(row)">发料</el-button>
        <el-button v-if="row.status==='in_progress'" link type="primary" @click="openReturn(row)">收货</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" title="新增委外订单" width="600px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="加工商" prop="supplierId">
              <el-select v-model="form.supplierId" style="width:100%" filterable placeholder="选择加工商">
                <el-option v-for="s in supplierOptions" :key="s.id" :label="`${s.code} ${s.name}`" :value="s.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="产品" prop="materialId">
              <el-select v-model="form.materialId" style="width:100%" filterable placeholder="选择产品">
                <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
              </el-select>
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
            <el-form-item label="加工单价" prop="unitPrice">
              <el-input-number v-model="form.unitPrice" :min="0" :precision="2" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="BOM" prop="bomId">
              <el-select v-model="form.bomId" style="width:100%" placeholder="选择BOM" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="计划开始" prop="plannedStart">
              <el-date-picker v-model="form.plannedStart" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="计划结束" prop="plannedEnd">
              <el-date-picker v-model="form.plannedEnd" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注"><el-input v-model="form.remarks" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- Issue Materials Dialog -->
    <el-dialog v-model="issueVisible" title="委外发料" width="600px">
      <el-form ref="issueFormRef" :model="issueForm" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="仓库">
              <el-select v-model="issueForm.warehouseId" style="width:100%" placeholder="选择仓库" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="发料日期">
              <el-date-picker v-model="issueForm.issueDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-divider />
        <el-table :data="issueForm.items" border>
          <el-table-column label="物料" min-width="150">
            <template #default="{ $index }">
              <el-select v-model="issueForm.items[$index].materialId" style="width:100%" filterable placeholder="选择物料">
                <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量" width="100">
            <template #default="{ $index }">
              <el-input-number v-model="issueForm.items[$index].quantity" :min="1" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="批号" width="120">
            <template #default="{ $index }">
              <el-input v-model="issueForm.items[$index].lotNo" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="60">
            <template #default="{ $index }">
              <el-button link type="danger" @click="issueForm.items.splice($index, 1)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-button style="margin-top:8px" @click="issueForm.items.push({ materialId: '', quantity: 1, lotNo: '' })">+ 添加行</el-button>
      </el-form>
      <template #footer>
        <el-button @click="issueVisible = false">取消</el-button>
        <el-button type="primary" @click="handleIssue">确认发料</el-button>
      </template>
    </el-dialog>

    <!-- Return Dialog -->
    <el-dialog v-model="returnVisible" title="委外收货" width="450px">
      <el-form ref="returnFormRef" :model="returnForm" label-width="100px">
        <el-form-item label="仓库">
          <el-select v-model="returnForm.warehouseId" style="width:100%" placeholder="收货仓库" />
        </el-form-item>
        <el-form-item label="收货日期">
          <el-date-picker v-model="returnForm.returnDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="数量">
          <el-input-number v-model="returnForm.quantity" :min="1" style="width:100%" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="returnVisible = false">取消</el-button>
        <el-button type="primary" @click="handleReturn">确认收货</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/outsource";
import * as partnerApi from "@/api/partners";
import * as materialApi from "@/api/materials";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const issueVisible = ref(false);
const returnVisible = ref(false);
const formRef = ref();
const tableRef = ref();
const currentOrderId = ref("");
const supplierOptions = ref<any[]>([]);
const materialOptions = ref<any[]>([]);

const statusMap: Record<string, string> = { draft: "草稿", pending: "审批中", approved: "已审批", in_progress: "加工中", completed: "已完成", cancelled: "已取消" };
function statusType(s: string) {
  return { draft: "info", pending: "warning", approved: "success", in_progress: "", completed: "success", cancelled: "danger" }[s] || "info";
}

const form = reactive({ supplierId: "", materialId: "", bomId: "", quantity: 1, unitPrice: 0, plannedStart: "", plannedEnd: "", remarks: "" });
const rules = { supplierId: [{ required: true }], materialId: [{ required: true }], quantity: [{ required: true }], unitPrice: [{ required: true }], plannedStart: [{ required: true }], plannedEnd: [{ required: true }] };
const issueForm = reactive({ warehouseId: "", issueDate: "", items: [{ materialId: "", quantity: 1, lotNo: "" }] as any[] });
const returnForm = reactive({ warehouseId: "", returnDate: "", quantity: 1 });

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchOrders(params);
    rows.value = data.data; total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

async function loadOptions() {
  try {
    const [pRes, mRes] = await Promise.all([
      partnerApi.fetchPartners({ partnerType: "supplier", pageSize: 200 }),
      materialApi.fetchMaterials({ pageSize: 500 }),
    ]);
    supplierOptions.value = pRes.data.data || [];
    materialOptions.value = mRes.data.data || [];
  } catch { /* ignore */ }
}

onMounted(loadOptions);

function openAdd() { dialogVisible.value = true; }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    await api.createOrder(form);
    ElMessage.success("委外订单创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function viewOrder(row: any) {
  const { data } = await api.getOrder(row.id);
  ElMessage.info(`订单号: ${data.data?.order_no}`);
}

async function handleSubmit(row: any) {
  await ElMessageBox.confirm("确定提交审批吗？", "确认", { type: "info" });
  await api.submitOrder(row.id);
  ElMessage.success("已提交审批");
  (tableRef.value as any)?.fetchData();
}

function openIssue(row: any) {
  currentOrderId.value = row.id;
  issueForm.warehouseId = "";
  issueForm.issueDate = "";
  issueForm.items = [{ materialId: "", quantity: 1, lotNo: "" }];
  issueVisible.value = true;
}

async function handleIssue() {
  await api.issueMaterials(currentOrderId.value, issueForm);
  ElMessage.success("发料成功");
  issueVisible.value = false;
  (tableRef.value as any)?.fetchData();
}

function openReturn(row: any) {
  currentOrderId.value = row.id;
  returnForm.warehouseId = "";
  returnForm.returnDate = "";
  returnForm.quantity = 1;
  returnVisible.value = true;
}

async function handleReturn() {
  await api.receiveGoods(currentOrderId.value, returnForm);
  ElMessage.success("收货单已创建");
  returnVisible.value = false;
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { supplierId: "", materialId: "", bomId: "", quantity: 1, unitPrice: 0, plannedStart: "", plannedEnd: "", remarks: "" });
}
</script>
