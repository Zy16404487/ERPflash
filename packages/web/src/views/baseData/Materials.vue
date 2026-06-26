<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="code" label="编码" width="120" sortable="custom" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column prop="specification" label="规格" width="120" />
      <el-table-column label="基板厚×宽" width="110">
        <template #default="{ row }">
          <span v-if="row.substrate_thickness">{{ row.substrate_thickness }}×{{ row.substrate_width }}mm</span>
        </template>
      </el-table-column>
      <el-table-column prop="variety" label="品种" width="90" />
      <el-table-column prop="unit" label="单位" width="60" />
      <el-table-column prop="procurement_type" label="采购类型" width="100">
        <template #default="{ row }">{{ typeMap[row.procurement_type] || row.procurement_type }}</template>
      </el-table-column>
      <el-table-column prop="category_name" label="分类" width="100" />
      <el-table-column prop="safety_stock" label="安全库存" width="90" />
      <el-table-column prop="is_active" label="状态" width="70">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'">{{ row.is_active ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑物料' : '新增物料'" width="600px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="编码" prop="code">
              <el-input v-model="form.code" :disabled="editing" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="名称" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="规格">
              <el-input v-model="form.specification" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="型号">
              <el-input v-model="form.model" />
            </el-form-item>
          </el-col>
        </el-row>
        <!-- 压花开平专用：基板规格 + 品种 -->
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="基板厚度(mm)">
              <el-input-number v-model="form.substrateThickness" :min="0" :precision="3" :controls="false" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="基板宽度(mm)">
              <el-input-number v-model="form.substrateWidth" :min="0" :precision="3" :controls="false" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="品种">
              <el-select v-model="form.variety" style="width:100%" clearable filterable placeholder="选择品种" allow-create>
                <el-option label="纳米压" value="纳米压" />
                <el-option label="白压" value="白压" />
                <el-option label="灰平" value="灰平" />
                <el-option label="银灰" value="银灰" />
                <el-option label="白平" value="白平" />
                <el-option label="彩钢" value="彩钢" />
                <el-option label="黑压" value="黑压" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="单位" prop="unit">
              <el-input v-model="form.unit" placeholder="如：个、kg、m" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="采购类型">
              <el-select v-model="form.procurementType" style="width:100%">
                <el-option label="采购" value="purchase" />
                <el-option label="生产" value="produce" />
                <el-option label="委外" value="outsource" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="库存阈值">
          <el-row :gutter="12">
            <el-col :span="8">
              <el-input-number v-model="form.minStock" :min="0" :controls="false" placeholder="最低" style="width:100%" />
            </el-col>
            <el-col :span="8">
              <el-input-number v-model="form.maxStock" :min="0" :controls="false" placeholder="最高" style="width:100%" />
            </el-col>
            <el-col :span="8">
              <el-input-number v-model="form.safetyStock" :min="0" :controls="false" placeholder="安全" style="width:100%" />
            </el-col>
          </el-row>
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="税率(%)"><el-input-number v-model="form.taxRate" :min="0" :max="100" style="width:100%" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="条码"><el-input v-model="form.barcode" /></el-form-item>
          </el-col>
        </el-row>

        <!-- Stock Section (editing only) -->
        <template v-if="editing">
          <el-divider>库存管理</el-divider>
          <div v-if="stockLoading" style="text-align:center;padding:16px"><el-icon class="is-loading"><Loading /></el-icon> 加载库存数据...</div>
          <template v-else>
            <el-descriptions border :column="2" size="small" style="margin-bottom:12px">
              <el-descriptions-item label="当前总库存">{{ stockSummary.totalQuantity }}</el-descriptions-item>
              <el-descriptions-item label="库存批次">{{ stockBalances.length || 0 }}</el-descriptions-item>
            </el-descriptions>
            <el-table v-if="stockBalances.length > 0" :data="stockBalances" border size="small" style="margin-bottom:12px">
              <el-table-column prop="warehouse_name" label="仓库" width="120" />
              <el-table-column prop="lot_no" label="批次号" width="100" />
              <el-table-column prop="quantity" label="数量" width="100" align="right">
                <template #default="{ row }">{{ Number(row.quantity).toFixed(2) }}</template>
              </el-table-column>
            </el-table>
            <el-row :gutter="12" align="middle" style="margin-bottom:8px">
              <el-col :span="7">
                <label style="display:inline-block;width:36px;text-align:right;margin-right:4px;font-size:13px;color:#606266">仓库</label>
                <el-select v-model="stockForm.warehouseId" style="width:calc(100% - 44px)" placeholder="选择仓库">
                  <el-option v-for="w in stockWarehouses" :key="w.id" :label="w.name" :value="w.id" />
                </el-select>
              </el-col>
              <el-col :span="6">
                <label style="display:inline-block;width:28px;text-align:right;margin-right:4px;font-size:13px;color:#606266">数量</label>
                <el-input-number v-model="stockForm.quantity" :min="0" :precision="3" :controls="false" style="width:calc(100% - 36px)" />
              </el-col>
              <el-col :span="6">
                <label style="display:inline-block;width:28px;text-align:right;margin-right:4px;font-size:13px;color:#606266">成本</label>
                <el-input-number v-model="stockForm.unitCost" :min="0" :precision="4" :controls="false" style="width:calc(100% - 36px)" />
              </el-col>
              <el-col :span="5">
                <el-button type="success" :loading="stockSaving" @click="handleSaveStock">更新库存</el-button>
              </el-col>
            </el-row>
          </template>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Loading } from "@element-plus/icons-vue";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/materials";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();

// Stock state
const stockLoading = ref(false);
const stockSaving = ref(false);
const stockBalances = ref<any[]>([]);
const stockWarehouses = ref<any[]>([]);
const stockSummary = reactive({ totalQuantity: 0 });
const stockForm = reactive({ warehouseId: "", quantity: 0, unitCost: 0 });

const typeMap: Record<string, string> = { purchase: "采购", produce: "生产", outsource: "委外" };

const form = reactive({
  code: "", name: "", specification: "", model: "", unit: "",
  procurementType: "purchase", minStock: 0, maxStock: 0, safetyStock: 0, taxRate: 13, barcode: "",
  substrateThickness: undefined as number | undefined, substrateWidth: undefined as number | undefined, variety: "",
});

const rules = {
  code: [{ required: true, message: "请输入编码" }],
  name: [{ required: true, message: "请输入名称" }],
  unit: [{ required: true, message: "请输入单位" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchMaterials(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  Object.assign(form, {
    code: row.code, name: row.name, specification: row.specification || "", model: row.model || "",
    unit: row.unit, procurementType: row.procurement_type, minStock: Number(row.min_stock),
    maxStock: Number(row.max_stock), safetyStock: Number(row.safety_stock),
    taxRate: Number(row.tax_rate), barcode: row.barcode || "",
    substrateThickness: row.substrate_thickness ? Number(row.substrate_thickness) : undefined,
    substrateWidth: row.substrate_width ? Number(row.substrate_width) : undefined,
    variety: row.variety || "",
  });
  dialogVisible.value = true;
  loadStock(row.id);
}

async function loadStock(materialId: string) {
  stockLoading.value = true;
  stockBalances.value = [];
  stockWarehouses.value = [];
  stockSummary.totalQuantity = 0;
  try {
    const { data } = await api.fetchMaterialStock(materialId);
    const d = data.data || {};
    stockBalances.value = d.balances || [];
    stockWarehouses.value = d.availableWarehouses || [];
    stockSummary.totalQuantity = d.totalQuantity || 0;
    if (stockWarehouses.value.length > 0 && !stockForm.warehouseId) {
      stockForm.warehouseId = stockWarehouses.value[0].id;
    }
  } catch { /* ignore */ }
  finally { stockLoading.value = false; }
}

async function handleSaveStock() {
  if (!stockForm.warehouseId) { ElMessage.warning("请选择仓库"); return; }
  stockSaving.value = true;
  try {
    await api.setMaterialStock(editId.value, {
      warehouseId: stockForm.warehouseId,
      quantity: stockForm.quantity,
      unitCost: stockForm.unitCost,
    });
    ElMessage.success("库存更新成功");
    loadStock(editId.value);
  } finally { stockSaving.value = false; }
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    if (editing.value) {
      await api.updateMaterial(editId.value, form);
    } else {
      await api.createMaterial(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除物料 "${row.name}" 吗？`, "确认删除", { type: "warning" });
  await api.deleteMaterial(row.id);
  ElMessage.success("已删除");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, {
    code: "", name: "", specification: "", model: "", unit: "",
    procurementType: "purchase", minStock: 0, maxStock: 0, safetyStock: 0, taxRate: 13, barcode: "",
    substrateThickness: undefined, substrateWidth: undefined, variety: "",
  });
  stockBalances.value = [];
  stockWarehouses.value = [];
  stockSummary.totalQuantity = 0;
  stockForm.warehouseId = "";
  stockForm.quantity = 0;
  stockForm.unitCost = 0;
  editing.value = false;
}
</script>
