<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="material_code" label="物料编码" width="120" />
      <el-table-column prop="material_name" label="物料名称" min-width="150" />
      <el-table-column prop="version" label="版本" width="80" />
      <el-table-column prop="base_quantity" label="基础数量" width="90" />
      <el-table-column prop="effective_date" label="生效日期" width="110" />
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openTree(row)">结构</el-button>
        <el-button link type="primary" @click="openAddItem(row)">加子项</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <!-- Create BOM dialog -->
    <el-dialog v-model="dialogVisible" title="新增 BOM" width="500px" @close="resetBomForm">
      <el-form ref="bomFormRef" :model="bomForm" :rules="bomRules" label-width="100px">
        <el-form-item label="物料" prop="materialId">
          <el-select v-model="bomForm.materialId" style="width:100%" filterable placeholder="选择物料">
            <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="版本" prop="version"><el-input v-model="bomForm.version" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="基础数量" prop="baseQuantity">
              <el-input-number v-model="bomForm.baseQuantity" :min="1" style="width:100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="生效日期"><el-date-picker v-model="bomForm.effectiveDate" type="date" style="width:100%" value-format="YYYY-MM-DD" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="失效日期"><el-date-picker v-model="bomForm.expiryDate" type="date" style="width:100%" value-format="YYYY-MM-DD" /></el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleCreateBom">保存</el-button>
      </template>
    </el-dialog>

    <!-- BOM Tree dialog -->
    <el-dialog v-model="treeVisible" title="BOM 结构" width="700px">
      <el-tree :data="treeData" node-key="id" default-expand-all>
        <template #default="{ data }">
          <span class="tree-node">
            <span>{{ data.material_code || data.code }} - {{ data.material_name || data.name }}</span>
            <span style="margin-left:16px;color:#909399">数量: {{ data.quantity }} {{ data.unit }}</span>
            <span v-if="data.scrap_rate" style="margin-left:8px;color:#e6a23c">损耗{{ data.scrap_rate }}%</span>
            <span v-if="data.is_alternative" style="margin-left:8px;color:#409eff">替代料</span>
          </span>
        </template>
      </el-tree>
      <el-empty v-if="treeData.length === 0" description="暂无 BOM 子项" />
      <template #footer>
        <el-button @click="treeVisible = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- Add BOM Item dialog -->
    <el-dialog v-model="itemVisible" title="添加 BOM 子项" width="500px" @close="resetItemForm">
      <el-form ref="itemFormRef" :model="itemForm" :rules="itemRules" label-width="100px">
        <el-form-item label="物料" prop="materialId">
          <el-select v-model="itemForm.materialId" style="width:100%" filterable placeholder="选择物料">
            <el-option v-for="m in materialOptions" :key="m.id" :label="`${m.code} ${m.name}`" :value="m.id" />
          </el-select>
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="数量" prop="quantity">
              <el-input-number v-model="itemForm.quantity" :min="0.001" :precision="3" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="单位" prop="unit"><el-input v-model="itemForm.unit" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="损耗率(%)">
              <el-input-number v-model="itemForm.scrapRate" :min="0" :max="100" style="width:100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="序号">
              <el-input-number v-model="itemForm.sequence" :min="0" style="width:100%" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="替代料">
              <el-switch v-model="itemForm.isAlternative" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="替代组" v-if="itemForm.isAlternative">
              <el-input-number v-model="itemForm.alternativeGroup" :min="1" style="width:100%" />
            </el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="itemVisible = false">取消</el-button>
        <el-button type="primary" :loading="addingItem" @click="handleAddItem">添加</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/boms";
import * as materialApi from "@/api/materials";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const addingItem = ref(false);
const dialogVisible = ref(false);
const treeVisible = ref(false);
const itemVisible = ref(false);
const bomFormRef = ref();
const itemFormRef = ref();
const tableRef = ref();
const currentBomId = ref("");
const treeData = ref<any[]>([]);
const materialOptions = ref<any[]>([]);

const bomForm = reactive({
  materialId: "", version: "1.0", baseQuantity: 1, effectiveDate: "", expiryDate: "",
});

const itemForm = reactive({
  materialId: "", quantity: 1, unit: "个", scrapRate: 0, sequence: 0,
  isAlternative: false, alternativeGroup: undefined as number | undefined,
});

const bomRules = {
  materialId: [{ required: true, message: "请选择物料" }],
  version: [{ required: true, message: "请输入版本" }],
  baseQuantity: [{ required: true, message: "请输入基础数量" }],
};

const itemRules = {
  materialId: [{ required: true, message: "请选择物料" }],
  quantity: [{ required: true, message: "请输入数量" }],
  unit: [{ required: true, message: "请输入单位" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchBoms(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { dialogVisible.value = true; }

async function handleCreateBom() {
  const valid = await bomFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    await api.createBom(bomForm);
    ElMessage.success("BOM 创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

function resetBomForm() {
  Object.assign(bomForm, { materialId: "", version: "1.0", baseQuantity: 1, effectiveDate: "", expiryDate: "" });
}

async function openTree(row: any) {
  currentBomId.value = row.id;
  try {
    const { data } = await api.getBomTree(row.id);
    treeData.value = data.data ? [data.data] : [];
    treeVisible.value = true;
  } catch { treeData.value = []; }
}

function openAddItem(row: any) {
  currentBomId.value = row.id;
  itemVisible.value = true;
}

async function handleAddItem() {
  const valid = await itemFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  addingItem.value = true;
  try {
    await api.addBomItem(currentBomId.value, itemForm);
    ElMessage.success("BOM 子项添加成功");
    itemVisible.value = false;
  } finally { addingItem.value = false; }
}

function resetItemForm() {
  Object.assign(itemForm, {
    materialId: "", quantity: 1, unit: "个", scrapRate: 0, sequence: 0,
    isAlternative: false, alternativeGroup: undefined,
  });
}

async function loadMaterialOptions() {
  try {
    const { data } = await materialApi.fetchMaterials({ page: 1, pageSize: 9999 });
    materialOptions.value = data.data || [];
  } catch { /* ignore */ }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除 BOM "${row.material_name}" 吗？`, "确认删除", { type: "warning" });
  await ElMessageBox.confirm("删除 BOM 会同时删除所有的子项，确定继续？", "二次确认", { type: "warning" });
  ElMessage.info("BOM 删除功能需后端扩展 DELETE 接口");
}

onMounted(() => {
  loadMaterialOptions();
});
</script>

<style scoped>
.tree-node { font-size:14px; }
</style>
