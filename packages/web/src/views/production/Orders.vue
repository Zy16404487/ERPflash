<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="order_no" label="工单号" width="140" />
      <el-table-column prop="material_name" label="产品" min-width="150" />
      <el-table-column label="基板" width="100">
        <template #default="{ row }">
          <span v-if="row.substrate_thickness">{{ row.substrate_thickness }}×{{ row.substrate_width }}mm</span>
        </template>
      </el-table-column>
      <el-table-column prop="variety" label="品种" width="80" />
      <el-table-column label="加工规格" width="120">
        <template #default="{ row }">{{ row.processing_spec || '—' }}</template>
      </el-table-column>
      <el-table-column prop="bom_version" label="BOM版本" width="80" />
      <el-table-column prop="quantity" label="数量" width="80" />
      <el-table-column prop="planned_start" label="计划开始" width="110" />
      <el-table-column prop="planned_end" label="计划结束" width="110" />
      <el-table-column prop="status" label="状态" width="100">
        <template #default="{ row }">
          <el-tag :type="statusType(row.status)">{{ statusMap[row.status] || row.status }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="viewOrder(row)">详情</el-button>
        <el-button v-if="row.status==='draft'" link type="success" @click="handleSubmit(row)">提交</el-button>
        <el-button v-if="row.status==='approved'" link type="warning" @click="handleStart(row)">启动</el-button>
        <el-button v-if="canReceive(row)" link type="danger" @click="openReceipt(row)">入库</el-button>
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
        <el-form-item label="加工规格">
          <el-input v-model="form.processingSpec" placeholder="如：开平1250*2500" />
        </el-form-item>
        <el-form-item label="备注"><el-input v-model="form.remarks" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- Detail Dialog -->
    <el-dialog v-model="detailVisible" :title="`工单详情 — ${detailOrder?.order_no || ''}`" width="750px">
      <template v-if="detailOrder">
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="工单号">{{ detailOrder.order_no }}</el-descriptions-item>
          <el-descriptions-item label="产品">{{ detailOrder.material_code }} {{ detailOrder.material_name || detailOrder.name }}</el-descriptions-item>
          <el-descriptions-item label="BOM版本">{{ detailOrder.bom_version || '—' }}</el-descriptions-item>
          <el-descriptions-item label="基板规格">
            <template v-if="detailOrder.substrate_thickness">{{ detailOrder.substrate_thickness }}×{{ detailOrder.substrate_width }}mm</template>
            <template v-else>—</template>
          </el-descriptions-item>
          <el-descriptions-item label="品种">{{ detailOrder.variety || '—' }}</el-descriptions-item>
          <el-descriptions-item label="加工规格">{{ detailOrder.processing_spec || '—' }}</el-descriptions-item>
          <el-descriptions-item label="计划数量">{{ detailOrder.quantity }} {{ detailOrder.unit || '' }}</el-descriptions-item>
          <el-descriptions-item label="计划开始">{{ detailOrder.planned_start }}</el-descriptions-item>
          <el-descriptions-item label="计划结束">{{ detailOrder.planned_end }}</el-descriptions-item>
          <el-descriptions-item label="实际开始">{{ detailOrder.actual_start || '—' }}</el-descriptions-item>
          <el-descriptions-item label="实际结束">{{ detailOrder.actual_end || '—' }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :type="statusType(detailOrder.status)">{{ statusMap[detailOrder.status] || detailOrder.status }}</el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="备注">{{ detailOrder.remarks || '—' }}</el-descriptions-item>
        </el-descriptions>

        <!-- Steps -->
        <div v-if="detailOrder.steps && detailOrder.steps.length > 0" style="margin-top:16px">
          <h4 style="margin-bottom:8px">工序进度</h4>
          <el-table :data="detailOrder.steps" border size="small">
            <el-table-column prop="process_name" label="工序" />
            <el-table-column prop="status" label="状态" width="90">
              <template #default="{ row: s }">
                <el-tag :type="s.status==='completed'?'success':s.status==='in_progress'?'warning':'info'" size="small">
                  {{ s.status === 'completed' ? '已完成' : s.status === 'in_progress' ? '进行中' : s.status === 'pending' ? '待开始' : s.status }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="completed_qty" label="完成数" width="80" />
            <el-table-column prop="defective_qty" label="不良数" width="80" />
            <el-table-column prop="worker_name" label="操作工" width="90" />
          </el-table>
        </div>

        <!-- Receipt History -->
        <div v-if="detailReceipts.length > 0" style="margin-top:16px">
          <h4 style="margin-bottom:8px">入库记录</h4>
          <el-table :data="detailReceipts" border size="small">
            <el-table-column prop="receipt_no" label="入库单号" width="170" />
            <el-table-column prop="roll_no" label="卷号" width="100" />
            <el-table-column prop="warehouse_name" label="仓库" width="100" />
            <el-table-column prop="quantity" label="入库数量" width="90" />
            <el-table-column prop="std_weight" label="标重(kg)" width="90" />
            <el-table-column prop="actual_weight" label="称重(kg)" width="90" />
            <el-table-column prop="meter_length" label="米数(m)" width="80" />
            <el-table-column prop="rack_no" label="架子号" width="80" />
            <el-table-column prop="tail_material" label="尾料(kg)" width="90" />
            <el-table-column prop="receipt_date" label="入库日期" width="110" />
            <el-table-column prop="status" label="状态" width="80">
              <template #default="{ row: r }">
                <el-tag :type="r.status==='confirmed'?'success':'info'" size="small">
                  {{ r.status === 'confirmed' ? '已确认' : r.status }}
                </el-tag>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </template>
      <template #footer>
        <el-button @click="detailVisible = false">关闭</el-button>
        <el-button v-if="detailOrder && canReceive(detailOrder)" type="primary" @click="detailVisible = false; openReceipt(detailOrder)">成品入库</el-button>
      </template>
    </el-dialog>

    <!-- Receipt Dialog -->
    <el-dialog v-model="receiptVisible" title="产成品入库" width="520px" @close="resetReceiptForm">
      <el-form ref="receiptFormRef" :model="receiptForm" :rules="receiptRules" label-width="100px">
        <el-form-item label="工单号">
          <el-input :value="receiptTarget?.order_no" disabled />
        </el-form-item>
        <el-form-item label="产品">
          <el-input :value="receiptTarget?.material_name" disabled />
        </el-form-item>
        <el-form-item label="计划数量">
          <el-input :value="receiptTarget?.quantity" disabled />
        </el-form-item>
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="receiptForm.warehouseId" style="width:100%" filterable placeholder="选择入库仓库">
            <el-option v-for="w in warehouseOptions" :key="w.id" :label="w.name" :value="w.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="入库数量" prop="quantity">
          <el-input-number v-model="receiptForm.quantity" :min="1" :max="receiptTarget?.quantity || 999999" style="width:100%" />
        </el-form-item>
        <!-- 压花开平卷料明细 -->
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="卷号">
              <el-input v-model="receiptForm.rollNo" placeholder="如：J-001" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="架子号">
              <el-input v-model="receiptForm.rackNo" placeholder="如：A-03" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="8">
            <el-form-item label="标重(kg)">
              <el-input-number v-model="receiptForm.stdWeight" :min="0" :precision="1" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="称重(kg)">
              <el-input-number v-model="receiptForm.actualWeight" :min="0" :precision="1" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="米数(m)">
              <el-input-number v-model="receiptForm.meterLength" :min="0" :precision="1" style="width:100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="尾料(kg)">
          <el-input-number v-model="receiptForm.tailMaterial" :min="0" :precision="1" style="width:100%" />
        </el-form-item>
        <el-form-item label="入库日期" prop="receiptDate">
          <el-date-picker v-model="receiptForm.receiptDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
        </el-form-item>
        <el-form-item label="单位成本">
          <el-input-number v-model="receiptForm.unitCost" :min="0" :precision="2" style="width:100%" placeholder="留空自动计算" />
        </el-form-item>
        <el-form-item label="倒冲领料">
          <el-switch v-model="receiptForm.backflush" />
          <span style="margin-left:8px;color:#909399;font-size:12px">启用后自动从线边仓扣减BOM原料</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="receiptVisible = false">取消</el-button>
        <el-button type="primary" :loading="receiptSaving" @click="handleReceipt">确认入库</el-button>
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
import * as warehouseApi from "@/api/warehouses";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const formRef = ref();
const materialOptions = ref<any[]>([]);
const bomOptions = ref<any[]>([]);

// Detail
const detailVisible = ref(false);
const detailOrder = ref<any>(null);
const detailReceipts = ref<any[]>([]);

// Receipt
const receiptVisible = ref(false);
const receiptTarget = ref<any>(null);
const receiptSaving = ref(false);
const receiptFormRef = ref();
const warehouseOptions = ref<any[]>([]);

async function loadOptions() {
  try {
    const [mRes, bRes, wRes] = await Promise.all([
      materialApi.fetchMaterials({ pageSize: 500 }),
      bomApi.fetchBoms({ pageSize: 200 }),
      warehouseApi.fetchWarehouses({ pageSize: 100 }),
    ]);
    materialOptions.value = mRes.data.data || [];
    bomOptions.value = bRes.data.data || [];
    warehouseOptions.value = wRes.data.data || [];
  } catch { /* ignore */ }
}

onMounted(loadOptions);
const tableRef = ref();

const statusMap: Record<string, string> = { draft: "草稿", pending: "审批中", pending_approval: "审批中", approved: "已审批", in_progress: "生产中", completed: "已完成", cancelled: "已取消" };

function statusType(s: string) {
  return { draft: "info", pending: "warning", pending_approval: "warning", approved: "success", in_progress: "", completed: "success", cancelled: "danger" }[s] || "info";
}

function canReceive(row: any) {
  return row.status === "in_progress" || row.status === "approved" || row.status === "completed";
}

const form = reactive({
  materialId: "", bomId: "", routeId: "", quantity: 1,
  plannedStart: "", plannedEnd: "", soId: "", processingSpec: "", remarks: "",
});

const rules = {
  materialId: [{ required: true, message: "请选择产品" }],
  bomId: [{ required: true, message: "请选择BOM" }],
  quantity: [{ required: true, message: "请输入数量" }],
  plannedStart: [{ required: true, message: "请选择开始日期" }],
  plannedEnd: [{ required: true, message: "请选择结束日期" }],
};

const receiptForm = reactive({
  warehouseId: "",
  quantity: 1,
  receiptDate: new Date().toISOString().slice(0, 10),
  unitCost: 0,
  backflush: false,
  rollNo: "",
  stdWeight: undefined as number | undefined,
  actualWeight: undefined as number | undefined,
  meterLength: undefined as number | undefined,
  rackNo: "",
  tailMaterial: undefined as number | undefined,
});

const receiptRules = {
  warehouseId: [{ required: true, message: "请选择仓库" }],
  quantity: [{ required: true, message: "请输入入库数量" }],
  receiptDate: [{ required: true, message: "请选择入库日期" }],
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
  try {
    const [orderRes, receiptRes] = await Promise.all([
      api.getOrder(row.id),
      api.fetchReceipts(row.id).catch(() => ({ data: { data: [] } })),
    ]);
    detailOrder.value = orderRes.data.data;
    detailReceipts.value = (receiptRes as any)?.data?.data || [];
    detailVisible.value = true;
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.message || "获取工单详情失败");
  }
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

function openReceipt(row: any) {
  receiptTarget.value = row;
  receiptForm.warehouseId = warehouseOptions.value[0]?.id || "";
  receiptForm.quantity = row.quantity || 1;
  receiptForm.receiptDate = new Date().toISOString().slice(0, 10);
  receiptForm.unitCost = 0;
  receiptForm.backflush = false;
  receiptForm.rollNo = "";
  receiptForm.stdWeight = undefined;
  receiptForm.actualWeight = undefined;
  receiptForm.meterLength = undefined;
  receiptForm.rackNo = "";
  receiptForm.tailMaterial = undefined;
  receiptVisible.value = true;
}

async function handleReceipt() {
  const valid = await receiptFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  receiptSaving.value = true;
  try {
    const payload: any = {
      warehouseId: receiptForm.warehouseId,
      receiptDate: receiptForm.receiptDate,
      quantity: receiptForm.quantity,
      backflush: receiptForm.backflush,
      rollNo: receiptForm.rollNo || undefined,
      stdWeight: receiptForm.stdWeight,
      actualWeight: receiptForm.actualWeight,
      meterLength: receiptForm.meterLength,
      rackNo: receiptForm.rackNo || undefined,
      tailMaterial: receiptForm.tailMaterial,
    };
    if (receiptForm.unitCost > 0) {
      payload.unitCost = receiptForm.unitCost;
    }
    await api.receiveGoods(receiptTarget.value.id, payload);
    ElMessage.success("产成品入库成功");
    receiptVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } catch (e: any) {
    ElMessage.error(e?.response?.data?.message || "入库失败");
  } finally {
    receiptSaving.value = false;
  }
}

function resetForm() {
  Object.assign(form, { materialId: "", bomId: "", routeId: "", quantity: 1, plannedStart: "", plannedEnd: "", soId: "", processingSpec: "", remarks: "" });
}

function resetReceiptForm() {
  receiptTarget.value = null;
}
</script>
