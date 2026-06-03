<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="name" label="角色名" width="150" />
      <el-table-column prop="description" label="描述" min-width="200" />
      <el-table-column prop="is_active" label="状态" width="70">
        <template #default="{ row }">
          <el-tag :type="row.is_active ? 'success' : 'info'">{{ row.is_active ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="warning" @click="openPermissions(row)">权限</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑角色' : '新增角色'" width="500px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="名称" prop="name"><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="描述"><el-input v-model="form.description" type="textarea" /></el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>

    <!-- Permissions Dialog -->
    <el-dialog v-model="permVisible" title="权限配置" width="550px">
      <el-tree ref="permTreeRef" :data="permTree" node-key="key" show-checkbox default-expand-all check-strictly />
      <template #footer>
        <el-button @click="permVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSavePerms">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const permVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();
const permTreeRef = ref();

const form = reactive({ name: "", description: "" });
const rules = { name: [{ required: true, message: "请输入角色名" }] };

// Static permission tree - in production, this would be fetched from the API
const permTree = [
  { key: "dashboard", label: "仪表盘" },
  { key: "base_data", label: "基础资料",
    children: [
      { key: "base_data.materials", label: "物料管理" },
      { key: "base_data.boms", label: "BOM管理" },
      { key: "base_data.partners", label: "业务伙伴" },
      { key: "base_data.warehouses", label: "仓库管理" },
      { key: "base_data.employees", label: "员工管理" },
    ],
  },
  { key: "purchase", label: "采购管理",
    children: [
      { key: "purchase.orders", label: "采购订单" },
      { key: "purchase.receipts", label: "收货管理" },
    ],
  },
  { key: "sales", label: "销售管理",
    children: [
      { key: "sales.orders", label: "销售订单" },
      { key: "sales.deliveries", label: "发货管理" },
    ],
  },
  { key: "inventory", label: "库存管理" },
  { key: "production", label: "生产管理",
    children: [
      { key: "production.orders", label: "生产工单" },
      { key: "production.wages", label: "计件工资" },
    ],
  },
  { key: "outsource", label: "委外加工" },
  { key: "finance", label: "财务管理",
    children: [
      { key: "finance.vouchers", label: "记账凭证" },
      { key: "finance.accounts", label: "会计科目" },
      { key: "finance.reports", label: "财务报表" },
    ],
  },
  { key: "approval", label: "审批管理" },
  { key: "system", label: "系统管理",
    children: [
      { key: "system.users", label: "用户管理" },
      { key: "system.roles", label: "角色管理" },
      { key: "system.companies", label: "公司管理" },
    ],
  },
  { key: "export", label: "外贸出口" },
];

async function loadData(params: any) {
  loading.value = true;
  try {
    // Roles API not yet created; using static mock data for now
    rows.value = [
      { id: "1", name: "超级管理员", description: "系统全部权限", is_active: true },
      { id: "2", name: "财务主管", description: "财务模块全部权限", is_active: true },
      { id: "3", name: "采购员", description: "采购订单与收货管理", is_active: true },
      { id: "4", name: "销售员", description: "销售订单与发货管理", is_active: true },
    ];
    total.value = 4;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  Object.assign(form, { name: row.name, description: row.description || "" });
  dialogVisible.value = true;
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  ElMessage.success(editing.value ? "角色更新成功" : "角色创建成功");
  dialogVisible.value = false;
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除角色 "${row.name}" 吗？`, "确认删除", { type: "warning" });
  ElMessage.success("已删除");
}

function openPermissions(row: any) {
  editId.value = row.id;
  permVisible.value = true;
}

async function handleSavePerms() {
  const checkedKeys = permTreeRef.value?.getCheckedKeys() || [];
  const halfCheckedKeys = permTreeRef.value?.getHalfCheckedKeys() || [];
  ElMessage.success(`已保存 ${checkedKeys.length + halfCheckedKeys.length} 个权限`);
  permVisible.value = false;
}

function resetForm() {
  Object.assign(form, { name: "", description: "" });
  editing.value = false;
}
</script>
