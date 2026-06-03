<template>
  <div class="page">
    <DataTable ref="tableRef" :data="rows" :total="total" :loading="loading" @fetch="loadData" @add="openAdd">
      <el-table-column prop="doc_no" label="单据号" width="140" />
      <el-table-column prop="doc_type" label="类型" width="130">
        <template #default="{ row }">{{ typeMap[row.doc_type] || row.doc_type }}</template>
      </el-table-column>
      <el-table-column prop="doc_date" label="日期" width="110" />
      <el-table-column prop="language" label="语言" width="80">
        <template #default="{ row }">{{ langMap[row.language] || row.language }}</template>
      </el-table-column>
      <el-table-column prop="currency" label="币种" width="70" />
      <el-table-column prop="total_amount_cny" label="金额(CNY)" width="120" />
      <el-table-column prop="vessel" label="船名" width="100" />
      <template #rowActions="{ row }">
        <el-button link type="primary" @click="viewDoc(row)">详情</el-button>
        <el-button link type="success" @click="handlePrint(row)">打印</el-button>
      </template>
    </DataTable>

    <el-dialog v-model="dialogVisible" title="新增出口单据" width="800px" @close="resetForm">
      <el-form ref="formRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="类型" prop="docType">
              <el-select v-model="form.docType" style="width:100%">
                <el-option label="商业发票" value="commercial_invoice" />
                <el-option label="装箱单" value="packing_list" />
                <el-option label="报关单" value="customs_declaration" />
                <el-option label="原产地证" value="certificate_of_origin" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="日期" prop="docDate">
              <el-date-picker v-model="form.docDate" type="date" style="width:100%" value-format="YYYY-MM-DD" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="语言">
              <el-select v-model="form.language" style="width:100%">
                <el-option label="中英双语" value="bilingual" />
                <el-option label="中文" value="cn" />
                <el-option label="英文" value="en" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="币种" prop="currency">
              <el-select v-model="form.currency" style="width:100%">
                <el-option label="CNY" value="CNY" />
                <el-option label="USD" value="USD" />
                <el-option label="EUR" value="EUR" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="汇率"><el-input-number v-model="form.exchangeRate" :min="0" :precision="6" style="width:100%" /></el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="央行中间价"><el-input-number v-model="form.pbocRate" :min="0" :precision="6" style="width:100%" /></el-form-item>
          </el-col>
        </el-row>
        <el-divider>运输信息</el-divider>
        <el-row :gutter="20">
          <el-col :span="6"><el-form-item label="船名"><el-input v-model="form.vessel" /></el-form-item></el-col>
          <el-col :span="6"><el-form-item label="航次"><el-input v-model="form.voyageNo" /></el-form-item></el-col>
          <el-col :span="6"><el-form-item label="装运港"><el-input v-model="form.portOfLoading" /></el-form-item></el-col>
          <el-col :span="6"><el-form-item label="卸货港"><el-input v-model="form.portOfDischarge" /></el-form-item></el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8"><el-form-item label="集装箱号"><el-input v-model="form.containerNo" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="封号"><el-input v-model="form.sealNo" /></el-form-item></el-col>
          <el-col :span="8"><el-form-item label="唛头"><el-input v-model="form.shippingMarks" /></el-form-item></el-col>
        </el-row>

        <el-divider>商品明细</el-divider>
        <el-table :data="form.items" border>
          <el-table-column label="物料" min-width="140">
            <template #default="{ $index }">
              <el-select v-model="form.items[$index].materialId" style="width:100%" filterable placeholder="选择物料" />
            </template>
          </el-table-column>
          <el-table-column label="中文描述" width="140">
            <template #default="{ $index }"><el-input v-model="form.items[$index].descriptionCn" /></template>
          </el-table-column>
          <el-table-column label="英文描述" width="140">
            <template #default="{ $index }"><el-input v-model="form.items[$index].descriptionEn" /></template>
          </el-table-column>
          <el-table-column label="数量" width="80">
            <template #default="{ $index }"><el-input-number v-model="form.items[$index].quantity" :min="1" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="单价" width="100">
            <template #default="{ $index }"><el-input-number v-model="form.items[$index].unitPrice" :min="0" :precision="4" style="width:100%" /></template>
          </el-table-column>
          <el-table-column label="HS编码" width="100">
            <template #default="{ $index }"><el-input v-model="form.items[$index].hsCode" style="width:100%" /></template>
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
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from "vue";
import { ElMessage } from "element-plus";
import DataTable from "@/components/common/DataTable.vue";
import * as api from "@/api/export";

const rows = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const formRef = ref();
const tableRef = ref();

const typeMap: Record<string, string> = { commercial_invoice: "商业发票", packing_list: "装箱单", customs_declaration: "报关单", certificate_of_origin: "原产地证" };
const langMap: Record<string, string> = { cn: "中文", en: "英文", bilingual: "双语" };

const form = reactive({
  docType: "commercial_invoice", docDate: "", language: "bilingual", currency: "USD",
  exchangeRate: 7.2, pbocRate: 7.15,
  vessel: "", voyageNo: "", portOfLoading: "", portOfDischarge: "",
  containerNo: "", sealNo: "", shippingMarks: "",
  items: [{ materialId: "", descriptionCn: "", descriptionEn: "", quantity: 1, unitPrice: 0, hsCode: "", netWeight: 0, grossWeight: 0, packageType: "", packageQty: 0 }] as any[],
});

const rules = { docType: [{ required: true }], docDate: [{ required: true }], currency: [{ required: true }] };

async function loadData(params: any) {
  loading.value = true;
  try {
    const { data } = await api.fetchDocuments(params);
    rows.value = data.data; total.value = data.meta?.total || 0;
  } finally { loading.value = false; }
}

function openAdd() { dialogVisible.value = true; }
function addItem() { form.items.push({ materialId: "", descriptionCn: "", descriptionEn: "", quantity: 1, unitPrice: 0, hsCode: "", netWeight: 0, grossWeight: 0, packageType: "", packageQty: 0 }); }

async function handleSave() {
  const valid = await formRef.value?.validate().catch(() => false);
  if (!valid) return;
  saving.value = true;
  try {
    await api.createDocument(form);
    ElMessage.success("出口单据创建成功");
    dialogVisible.value = false;
    (tableRef.value as any)?.fetchData();
  } finally { saving.value = false; }
}

async function viewDoc(row: any) {
  const { data } = await api.getDocument(row.id);
  ElMessage.info(`单据号: ${data.data?.doc_no}`);
}

async function handlePrint(row: any) {
  const { data } = await api.getPrintData(row.id);
  ElMessage.success("打印数据已加载（打印模板开发中）");
}

function resetForm() {
  Object.assign(form, {
    docType: "commercial_invoice", docDate: "", language: "bilingual", currency: "USD",
    exchangeRate: 7.2, pbocRate: 7.15,
    vessel: "", voyageNo: "", portOfLoading: "", portOfDischarge: "",
    containerNo: "", sealNo: "", shippingMarks: "",
    items: [{ materialId: "", descriptionCn: "", descriptionEn: "", quantity: 1, unitPrice: 0, hsCode: "", netWeight: 0, grossWeight: 0, packageType: "", packageQty: 0 }],
  });
}
</script>
