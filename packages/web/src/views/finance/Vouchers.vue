<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="voucher_no" label="凭证号" width="140" />
      <el-table-column prop="voucher_date" label="日期" width="110" />
      <el-table-column prop="voucher_type" label="类型" width="80">
        <template #default="{ row }">{{ typeMap[row.voucher_type] || row.voucher_type }}</template>
      </el-table-column>
      <el-table-column prop="total_debit" label="借方合计" width="120" />
      <el-table-column prop="total_credit" label="贷方合计" width="120" />
      <el-table-column prop="status" label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status==='posted' ? 'success' : 'info'">{{ row.status === 'posted' ? '已过账' : '草稿' }}</el-tag>
        </template>
      </el-table-column>
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="viewVoucher(row)">详情</el-button>
        <el-button v-if="row.status!=='posted'" link type="success" @click="handlePost(row)">过账</el-button>
      </template>
    </DataTable>

    <!-- Create Dialog -->
    <el-dialog v-model="dialogVisible" title="新增凭证" width="800px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="日期" prop="voucherDate">
              <el-date-picker v-model="form.voucherDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="类型" prop="voucherType">
              <el-select v-model="form.voucherType" style="width:100%">
                <el-option label="收款" value="receipt" />
                <el-option label="付款" value="payment" />
                <el-option label="转账" value="transfer" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="来源"><el-input v-model="form.sourceType" /></el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="备注"><el-input v-model="form.remarks" /></el-form-item>

        <el-divider>分录明细</el-divider>
        <el-table :data="form.items" border>
          <el-table-column label="科目" min-width="160">
            <template #default="{ $index }">
              <el-select v-model="form.items[$index].accountId" style="width:100%" filterable placeholder="选择科目">
                <el-option v-for="a in accountOptions" :key="a.id" :label="`${a.code} ${a.name}`" :value="a.id" />
              </el-select>
            </template>
          </el-table-column>
          <el-table-column label="摘要" min-width="150">
            <template #default="{ $index }">
              <el-input v-model="form.items[$index].description" />
            </template>
          </el-table-column>
          <el-table-column label="借方金额" width="130">
            <template #default="{ $index }">
              <el-input-number v-model="form.items[$index].debitAmount" :min="0" :precision="2" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="贷方金额" width="130">
            <template #default="{ $index }">
              <el-input-number v-model="form.items[$index].creditAmount" :min="0" :precision="2" style="width:100%" />
            </template>
          </el-table-column>
          <el-table-column label="操作" width="60">
            <template #default="{ $index }">
              <el-button link type="danger" @click="form.items.splice($index, 1)">删除</el-button>
            </template>
          </el-table-column>
        </el-table>
        <el-button style="margin-top:8px" @click="addItem">+ 添加分录</el-button>
        <div style="margin-top:8px;color:#909399">
          借方合计: {{ totalDebit.toFixed(2) }} | 贷方合计: {{ totalCredit.toFixed(2) }}
          <span :style="{color: totalDebit === totalCredit ? '#67c23a' : '#f56c6c'}">
            {{ totalDebit === totalCredit ? ' ✓ 平衡' : ' ✗ 不平衡' }}
          </span>
        </div>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="handleSave">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/finance";

const rows = ref<any[]>([]);
const accountOptions = ref<any[]>([]);

async function loadOptions() {
  try {
    const { data } = await api.fetchAccounts();
    accountOptions.value = data.data || [];
  } catch { /* ignore */ }
}

onMounted(loadOptions);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const formRef = ref();
const tableRef = ref();

const typeMap: Record<string, string> = { receipt: "收款", payment: "付款", transfer: "转账" };

const form = reactive({
  voucherDate: "", voucherType: "transfer", sourceType: "", remarks: "",
  items: [{ accountId: "", description: "", debitAmount: 0, creditAmount: 0, currency: "CNY", exchangeRate: 1 }] as any[],
});

const rules = {
  voucherDate: [{ required: true, message: "请选择日期" }],
  voucherType: [{ required: true, message: "请选择类型" }],
};

const totalDebit = computed(() => form.items.reduce((s, i) => s + (Number(i.debitAmount) || 0), 0));
const totalCredit = computed(() => form.items.reduce((s, i) => s + (Number(i.creditAmount) || 0), 0));

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchVouchers(params);
    rows.value = data.data;
    total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { dialogVisible.value = true; }
function addItem() { form.items.push({ accountId: "", description: "", debitAmount: 0, creditAmount: 0, currency: "CNY", exchangeRate: 1 }); }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  if (form.items.length < 2) { ElMessage.warning("至少需要两条分录"); return; }
  if (totalDebit.value !== totalCredit.value) { ElMessage.warning("借贷不平衡，请调整金额"); return; }
  saving.value = true;
  try {
    await api.createVoucher(form);
    ElMessage.success("凭证创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function viewVoucher(row: any) {
  const { data } = await api.getVoucher(row.id);
  ElMessage.info("查看凭证详情（功能开发中）");
}

async function handlePost(row: any) {
  await ElMessageBox.confirm("过账后凭证不可修改，确定过账吗？", "确认过账", { type: "warning" });
  await api.postVoucher(row.id);
  ElMessage.success("凭证已过账");
  (tableRef.value as any)?.fetchData();
}

function resetForm() {
  Object.assign(form, { voucherDate: "", voucherType: "transfer", sourceType: "", remarks: "", items: [{ accountId: "", description: "", debitAmount: 0, creditAmount: 0, currency: "CNY", exchangeRate: 1 }] });
}
</script>
