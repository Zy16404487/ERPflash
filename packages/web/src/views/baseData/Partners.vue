<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="code" label="编码" width="120" sortable="custom" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column prop="partner_type" label="类型" width="90">
        <template #default="{ row }">{{ partnerTypeMap[row.partner_type] || row.partner_type }}</template>
      </el-table-column>
      <el-table-column prop="contact_person" label="联系人" width="100" />
      <el-table-column prop="phone" label="电话" width="120" />
      <el-table-column prop="currency" label="币种" width="70" />
      <el-table-column prop="country" label="国家" width="80" />
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        <el-button link type="danger" @click="handleDelete(row)">删除</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑业务伙伴' : '新增业务伙伴'" width="700px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="编码" prop="code">
              <el-input v-model="form.code" :disabled="editing" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="名称" prop="name">
              <el-input v-model="form.name" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="类型" prop="partnerType">
              <el-select v-model="form.partnerType" style="width:100%">
                <el-option label="客户" value="customer" />
                <el-option label="供应商" value="supplier" />
                <el-option label="两者都是" value="both" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="简称"><el-input v-model="form.shortName" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="联系人"><el-input v-model="form.contactPerson" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="电话"><el-input v-model="form.phone" /></el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="邮箱"><el-input v-model="form.email" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="国家"><el-input v-model="form.country" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="税号"><el-input v-model="form.taxId" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="地址"><el-input v-model="form.address" /></el-form-item>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="银行名称"><el-input v-model="form.bankName" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="银行账号"><el-input v-model="form.bankAccount" /></el-form-item>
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
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="付款条件"><el-input v-model="form.paymentTerms" /></el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="信用额度"><el-input-number v-model="form.creditLimit" :min="0" style="width:100%" /></el-form-item>
          </el-col>
        </el-row>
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
import * as api from "@/api/partners";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const editing = ref(false);
const editId = ref("");
const formRef = ref();
const tableRef = ref();

const partnerTypeMap: Record<string, string> = { customer: "客户", supplier: "供应商", both: "两者都是" };

const form = reactive({
  code: "", name: "", partnerType: "customer", shortName: "",
  contactPerson: "", phone: "", email: "", country: "", taxId: "",
  address: "", bankName: "", bankAccount: "", currency: "CNY",
  paymentTerms: "", creditLimit: 0,
});

const rules = {
  code: [{ required: true, message: "请输入编码" }],
  name: [{ required: true, message: "请输入名称" }],
  partnerType: [{ required: true, message: "请选择类型" }],
};

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchPartners(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { editing.value = false; dialogVisible.value = true; }

function openEdit(row: any) {
  editing.value = true;
  editId.value = row.id;
  Object.assign(form, {
    code: row.code, name: row.name, partnerType: row.partner_type,
    shortName: row.short_name || "", contactPerson: row.contact_person || "",
    phone: row.phone || "", email: row.email || "", country: row.country || "",
    taxId: row.tax_id || "", address: row.address || "",
    bankName: row.bank_name || "", bankAccount: row.bank_account || "",
    currency: row.currency || "CNY", paymentTerms: row.payment_terms || "",
    creditLimit: Number(row.credit_limit) || 0,
  });
  dialogVisible.value = true;
}

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    if (editing.value) {
      await api.updatePartner(editId.value, form);
    } else {
      await api.createPartner(form);
    }
    ElMessage.success(editing.value ? "更新成功" : "创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function handleDelete(row: any) {
  await ElMessageBox.confirm(`确定删除业务伙伴 "${row.name}" 吗？`, "确认删除", { type: "warning" });
  await api.deletePartner(row.id);
  ElMessage.success("已删除");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, {
    code: "", name: "", partnerType: "customer", shortName: "",
    contactPerson: "", phone: "", email: "", country: "", taxId: "",
    address: "", bankName: "", bankAccount: "", currency: "CNY",
    paymentTerms: "", creditLimit: 0,
  });
  editing.value = false;
}
</script>
