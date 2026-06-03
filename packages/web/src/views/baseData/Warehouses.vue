<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="code" label="编码" width="100" sortable="custom" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column prop="warehouse_type" label="类型" width="110">
        <template #default="{ row }">{{ typeMap[row.warehouse_type] || row.warehouse_type }}</template>
      </el-table-column>
      <el-table-column prop="location" label="位置" width="150" />
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑仓库' : '新增仓库'" width="500px" @close="resetForm">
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
        <el-form-item label="类型" prop="warehouseType">
          <el-select v-model="form.warehouseType" style="width:100%">
            <el-option label="原材料仓" value="raw_material" />
            <el-option label="线边仓(WIP)" value="wip" />
            <el-option label="产成品仓" value="finished_goods" />
            <el-option label="委外仓" value="outsource" />
          </el-select>
        </el-form-item>
        <el-form-item label="位置"><el-input v-model="form.location" /></el-form-item>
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
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/warehouses";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();

const typeMap: Record<string, string> = {
  raw_material: "原材料仓", wip: "线边仓", finished_goods: "产成品仓", outsource: "委外仓",
};

const form = reactive({
  code: "", name: "", warehouseType: "raw_material", location: "",
});

const rules = {
  code: [{ required: true, message: "请输入编码" }],
  name: [{ required: true, message: "请输入名称" }],
  warehouseType: [{ required: true, message: "请选择类型" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchWarehouses(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  Object.assign(form, {
    code: row.code, name: row.name, warehouseType: row.warehouse_type,
    location: row.location || "",
  });
  dialogVisible.value = true;
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    if (editing.value) {
      await api.updateWarehouse(editId.value, form);
    } else {
      await api.createWarehouse(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除仓库 "${row.name}" 吗？`, "确认删除", { type: "warning" });
  await api.deleteWarehouse(row.id);
  ElMessage.success("已删除");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { code: "", name: "", warehouseType: "raw_material", location: "" });
  editing.value = false;
}
</script>
