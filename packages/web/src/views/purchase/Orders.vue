<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="order_no" label="订单号" width="140" />
      <el-table-column prop="supplier_name" label="供应商" min-width="150" />
      <el-table-column prop="order_date" label="订单日期" width="110" />
      <el-table-column prop="expected_date" label="预计交货" width="110" />
      <el-table-column prop="total_amount" label="总金额" width="120" />
      <el-table-column prop="currency" label="币种" width="70" />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)">{{ statusMap[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="viewOrder(row)">详情</el-button>
        <el-button v-if="row.status==='draft'" link type="success" @click="handleSubmit(row)">提交</el-button>
        <el-button v-if="row.status==='draft'" link type="warning" @click="handleCancel(row)">取消</el-button>
      </template>
    </DataTable>

    <!-- Create/Edit Dialog -->
    <el-dialog v-model="dialogVisible" :title="editing ? '编辑采购订单' : '新增采购订单'" width="800px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="供应商" prop="supplierId">
              <el-select v-model="form.supplierId" style="width:100%" filterable placeholder="选择供应商">
                <el-option v-for="s in supplierOptions" :key="s.id" :label="`${s.code} ${s.name}`" :value="s.id" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="订单日期" prop="orderDate">
              <el-date-picker v-model="form.orderDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="预计交货">
              <el-date-picker v-model="form.expectedDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="币种">
              <el-select v-model="form.currency" style="width:100%">
                <el-option label="CNY" value="CNY" />
                <el-option label="USD" value="USD" />
                <el-option label="EUR" value="EUR" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="汇率"><el-input-number v-model="form.exchangeRate" :min="0" :precision="4" style="width:100%" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注"><el-input v-model="form.remarks" /></el-form-item>

        <!-- Items -->
        <el-divider>采购明细</el-divider>
        <el-table :data="form.items" border>
          <el-table-column label="物料" min-width="160">
            <template #default="{ $index }">
              <el-select v-model="form.items[$index].materialId" style="width:100%" filterable placeholder="选择物料">
                <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="数量" width="100">
            <template #default="{ $index }">
              <el-input-number v-model="form.items[$index].quantity" :min="1" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="单价" width="120">
            <template #default="{ $index }">
              <el-input-number v-model="form.items[$index].unitPrice" :min="0" :precision="2" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="税率(%)" width="90">
            <template #default="{ $index }">
              <el-input-number v-model="form.items[$index].taxRate" :min="0" :max="100" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="小计" width="110">
            <template #default="{ $index }">
              {{ (form.items[$index].quantity * form.items[$index].unitPrice).toFixed(2) }}
            </template>
          </el-table-column>
          <el-table-column label="操作" width="60">
            <template #default="{ $index }">
              <el-button link type="danger" @click="form.items.splice($index, 1)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-button style="margin-top:8px" @click="addItem">+ 添加行</el-button>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- Order Detail Dialog -->
    <el-dialog v-model="detailVisible" title="订单详情" width="800px">
      <template v-if="detailOrder">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="订单号">{{ detailOrder.order_no }}</el-descriptions-item>
          <el-descriptions-item label="供应商">{{ detailOrder.supplier_name }}</el-descriptions-item>
          <el-descriptions-item label="状态">{{ statusMap[detailOrder.status] }}</el-descriptions-item>
          <el-descriptions-item label="订单日期">{{ detailOrder.order_date }}</el-descriptions-item>
          <el-descriptions-item label="币种">{{ detailOrder.currency }}</el-descriptions-item>
          <el-descriptions-item label="总金额">{{ detailOrder.total_amount }}</el-descriptions-item>
        </el-descriptions>
        <el-divider>采购明细</el-divider>
        <el-table :data="detailOrder.items || []" border>
          <el-table-column prop="material_code" label="物料编码" width="120" />
          <el-table-column prop="material_name" label="物料名称" min-width="150" />
          <el-table-column prop="quantity" label="数量" width="80" />
          <el-table-column prop="unit_price" label="单价" width="100" />
          <el-table-column label="小计" width="110">
            <template #default="{ row }">{{ (row.quantity * row.unit_price).toFixed(2) }}</template>
          </el-table-column>
        </el-table>
      </template>
      <template #footer><el-button @click="detailVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/purchase";
import * as partnerApi from "@/api/partners";
import * as materialApi from "@/api/materials";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const detailVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();
const detailOrder = ref<any>(null);
const supplierOptions = ref<any[]>([]);
const materialOptions = ref<any[]>([]);

async function loadOptions() {
  try {
    const [pRes, mRes] = await Promise.all([
      partnerApi.fetchPartners({ partnerType: "supplier", pageSize: 200 }),
      materialApi.fetchMaterials({ pageSize: 500 }),
    ]);
    supplierOptions.value = pRes.data.data || [];
    materialOptions.value = mRes.data.data || [];
  } catch { /* dropdowns will be empty */ }
}

onMounted(loadOptions);

const statusMap: Record<string, string> = { draft: "草稿", pending: "审批中", approved: "已审批", receiving: "收货中", completed: "已完成", cancelled: "已取消" };

function statusType(s: string) {
  return { draft: "info", pending: "warning", approved: "success", receiving: "", completed: "success", cancelled: "danger" }[s] || "info";
}

const form = reactive({
  supplierId: "", orderDate: "", expectedDate: "", currency: "CNY", exchangeRate: 1, remarks: "",
  items: [{ materialId: "", quantity: 1, unitPrice: 0, taxRate: 13, remarks: "" }] as any[],
});

const rules = {
  supplierId: [{ required: true, message: "请选择供应商" }],
  orderDate: [{ required: true, message: "请选择日期" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchOrders(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function addItem() { form.items.push({ materialId: "", quantity: 1, unitPrice: 0, taxRate: 13, remarks: "" }); }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  if (form.items.length === 0) { ElMessage.warning("请至少添加一行明细"); return; }
  saving.value = true;
  try {
    if (editing.value) {
      await api.updateOrder(editId.value, form);
    } else {
      await api.createOrder(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function viewOrder(row: any) {
  try {
    const { data } = await api.getOrder(row.id);
    detailOrder.value = data.data;
    detailVisible.value = true;
  } catch { /* ignore */ }
}

async function handleSubmit(row: any) {
  await ElMessageBox.confirm("确定提交该订单审批吗？", "确认提交", { type: "info" });
  await api.submitOrder(row.id);
  ElMessage.success("已提交审批");
  (tableRef.value as any)?.fetchData();
}

async function handleCancel(row: any) {
  await ElMessageBox.confirm("确定取消该订单吗？", "确认取消", { type: "warning" });
  await api.cancelOrder(row.id);
  ElMessage.success("已取消");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { supplierId: "", orderDate: "", expectedDate: "", currency: "CNY", exchangeRate: 1, remarks: "", items: [{ materialId: "", quantity: 1, unitPrice: 0, taxRate: 13, remarks: "" }] });
  editing.value = false;
}
</script>
