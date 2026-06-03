<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="username" label="用户名" width="120" />
      <el-table-column prop="real_name" label="姓名" width="100" />
      <el-table-column prop="email" label="邮箱" width="180" />
      <el-table-column prop="phone" label="电话" width="120" />
      <el-table-column prop="is_active" label="状态" width="70">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'">{{ row.is_active ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="warning" @click="openAssignRoles(row)">角色</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑用户' : '新增用户'" width="500px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="用户名" prop="username">
              <el-input v-model="form.username" :disabled="editing" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="姓名" prop="realName">
              <el-input v-model="form.realName" />
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item v-if="!editing" label="密码" prop="password">
          <el-input v-model="form.password" type="password" show-password />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="电话"><el-input v-model="form.phone" /></el-form-item>
          </el-col>
        </el-row>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- Assign Roles Dialog -->
    <el-dialog v-model="roleVisible" title="分配角色" width="450px">
      <el-checkbox-group v-model="selectedRoleIds">
        <el-checkbox v-for="role in availableRoles" :key="role.id" :label="role.id" :value="role.id">
          {{ role.name }} <span style="color:#909399;font-size:12px">{{ role.description }}</span>
        </el-checkbox>
      </el-checkbox-group>
      <template #footer>
        <el-button @click="roleVisible = false">取消</el-button>
        <el-button type="primary" :loading="savingRoles" @click="handleAssignRoles">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/users";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const savingRoles = ref(false);
const dialogVisible = ref(false);
const roleVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();
const selectedRoleIds = ref<string[]>([]);
const availableRoles = ref<any[]>([]);
const currentUserId = ref("");

const form = reactive({
  username: "", realName: "", password: "", email: "", phone: "",
});

const rules = {
  username: [{ required: true, message: "请输入用户名" }],
  realName: [{ required: true, message: "请输入姓名" }],
  password: [{ required: true, message: "请输入密码", trigger: "blur" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchUsers(params);
    rows.value = data.data || data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; rules.password[0].required = true; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  rules.password[0].required = false;
  Object.assign(form, {
    username: row.username, realName: row.real_name || "",
    email: row.email || "", phone: row.phone || "", password: "",
  });
  dialogVisible.value = true;
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    if (editing.value) {
      const payload: any = { realName: form.realName, email: form.email, phone: form.phone };
      if (form.password) payload.password = form.password;
      await api.updateUser(editId.value, payload);
    } else {
      await api.createUser(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除用户 "${row.username}" 吗？`, "确认删除", { type: "warning" });
  await api.deleteUser(row.id);
  ElMessage.success("已删除");
  (tableRef.value as any)?.fetchData();
}

// For a production app, roles would be fetched from a roles API
function openAssignRoles(row: any) {
  currentUserId.value = row.id;
  selectedRoleIds.value = (row.roles || []).map((r: any) => r.id);
  availableRoles.value = [
    { id: "1", name: "超级管理员", description: "全部权限" },
    { id: "2", name: "财务主管", description: "财务模块全部权限" },
    { id: "3", name: "采购员", description: "采购订单与收货" },
    { id: "4", name: "销售员", description: "销售订单与发货" },
    { id: "5", name: "生产管理员", description: "生产工单与报工" },
  ];
  roleVisible.value = true;
}

async function handleAssignRoles() {
  savingRoles.value = true;
  try {
    await api.assignRoles(currentUserId.value, selectedRoleIds.value);
    ElMessage.success("角色分配成功");
    roleVisible.value = false;
  } finally { savingRoles.value = false; }
}

function resetForm() {
  Object.assign(form, { username: "", realName: "", password: "", email: "", phone: "" });
  editing.value = false;
}
</script>
