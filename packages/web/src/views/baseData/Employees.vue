<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="code" label="工号" width="100" sortable="custom" />
      <el-table-column prop="name" label="姓名" width="100" />
      <el-table-column prop="department" label="部门" width="120" />
      <el-table-column prop="position" label="职位" width="120" />
      <el-table-column prop="phone" label="电话" width="120" />
      <el-table-column prop="hire_date" label="入职日期" width="110" />
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑员工' : '新增员工'" width="500px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="工号" prop="code">
              <el-input v-model="form.code" :disabled="editing" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="部门"><el-input v-model="form.department" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="职位"><el-input v-model="form.position" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="电话"><el-input v-model="form.phone" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="入职日期">
          <el-date-picker v-model="form.hireDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
        </el-form-item>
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
import * as api from "@/api/employees";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();

const form = reactive({
  code: "", name: "", department: "", position: "", phone: "", email: "", hireDate: "",
});

const rules = {
  code: [{ required: true, message: "请输入工号" }],
  name: [{ required: true, message: "请输入姓名" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchEmployees(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  Object.assign(form, {
    code: row.code, name: row.name, department: row.department || "",
    position: row.position || "", phone: row.phone || "",
    email: row.email || "", hireDate: row.hire_date || "",
  });
  dialogVisible.value = true;
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    if (editing.value) {
      await api.updateEmployee(editId.value, form);
    } else {
      await api.createEmployee(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除员工 "${row.name}" 吗？`, "确认删除", { type: "warning" });
  await api.deleteEmployee(row.id);
  ElMessage.success("已删除");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { code: "", name: "", department: "", position: "", phone: "", email: "", hireDate: "" });
  editing.value = false;
}
</script>
