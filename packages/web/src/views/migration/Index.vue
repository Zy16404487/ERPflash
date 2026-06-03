<template>
  <div class="page">
    <el-card>
      <template #header>
        <div style="display:flex;justify-content:space-between;align-items:center">
          <span>数据迁移管理</span>
          <el-button type="primary" @click="openNewBatch">新建迁移批次</el-button>
        </div>
      </template>

      <el-table :data="batches" border v-loading="loading">
        <el-table-column prop="batch_no" label="批次号" width="160" />
        <el-table-column prop="module" label="模块" width="130">
          <template #default="{ row }">{{ moduleMap[row.module] || row.module }}</template>
        </el-table-column>
        <el-table-column prop="total_records" label="总记录" width="80" />
        <el-table-column prop="processed_records" label="已处理" width="80" />
        <el-table-column prop="failed_records" label="失败" width="70" />
        <el-table-column prop="status" label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)">{{ statusMap[row.status] || row.status }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="started_at" label="开始时间" width="160" />
        <el-table-column prop="completed_at" label="完成时间" width="160" />
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button v-if="row.status==='pending' || row.status==='staged'" link type="primary" @click="openImport(row)">导入数据</el-button>
            <el-button v-if="row.status==='staged' || row.status==='partial'" link type="success" @click="handleApply(row)">应用</el-button>
            <el-button v-if="row.failed_records > 0" link type="danger" @click="viewErrors(row)">查看错误</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- New Batch -->
    <el-dialog v-model="batchVisible" title="新建迁移批次" width="450px">
      <el-form ref="batchFormRef" :model="batchForm" :rules="batchRules" label-width="80px">
        <el-form-item label="模块" prop="module">
          <el-select v-model="batchForm.module" style="width:100%">
            <el-option label="物料" value="materials" />
            <el-option label="业务伙伴" value="business_partners" />
            <el-option label="会计科目" value="chart_of_accounts" />
            <el-option label="库存期初" value="inventory_opening" />
            <el-option label="应收应付期初" value="ar_ap_opening" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="batchVisible = false">取消</el-button>
        <el-button type="primary" @click="handleCreateBatch">创建</el-button>
      </template>
    </el-dialog>

    <!-- Import Data -->
    <el-dialog v-model="importVisible" title="导入数据" width="700px">
      <el-upload drag :auto-upload="false" :on-change="handleFileChange" accept=".csv,.json" :limit="1">
        <el-icon :size="40"><el-icon-upload /></el-icon>
        <div class="upload-text">拖拽 CSV/JSON 文件到此处，或点击选择</div>
        <template #tip>
          <div style="color:#909399;font-size:12px">
            CSV 文件首行为表头，JSON 为 [{...}, {...}] 数组格式。当前批次模块: {{ currentModule }}
          </div>
        </template>
      </el-upload>
      <div v-if="importResult" style="margin-top:16px">
        <el-alert :type="importResult.failed > 0 ? 'warning' : 'success'" :closable="false">
          <template #title>
            导入结果：成功 {{ importResult.imported }} 条，失败 {{ importResult.failed }} 条
          </template>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="importVisible = false">关闭</el-button>
        <el-button type="primary" :loading="importing" @click="handleImport">开始导入</el-button>
      </template>
    </el-dialog>

    <!-- Errors -->
    <el-dialog v-model="errorsVisible" title="错误日志" width="700px">
      <el-table :data="errors" border>
        <el-table-column prop="source_record_id" label="源记录ID" width="120" />
        <el-table-column prop="error_message" label="错误信息" min-width="300" />
        <el-table-column prop="severity" label="严重程度" width="80" />
        <el-table-column prop="created_at" label="时间" width="160" />
      </el-table>
      <template #footer><el-button @click="errorsVisible = false">关闭</el-button></template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import * as api from "@/api/migration";

const batches = ref<any[]>([]);
const loading = ref(false);
const importing = ref(false);
const batchVisible = ref(false);
const importVisible = ref(false);
const errorsVisible = ref(false);
const batchFormRef = ref();
const currentBatchId = ref("");
const currentModule = ref("");
const importResult = ref<any>(null);
const errors = ref<any[]>([]);

const batchForm = reactive({ module: "materials" });
const batchRules = { module: [{ required: true, message: "请选择模块" }] };
const moduleMap: Record<string, string> = {
  materials: "物料", business_partners: "业务伙伴", chart_of_accounts: "会计科目",
  inventory_opening: "库存期初", ar_ap_opening: "应收应付期初",
};
const statusMap: Record<string, string> = {
  pending: "待处理", processing: "处理中", staged: "已暂存", partial: "部分成功", completed: "已完成",
};
function statusType(s: string) {
  return { pending: "info", processing: "warning", staged: "", partial: "warning", completed: "success" }[s] || "info";
}

let fileData: any[] = [];

async function loadBatches() {
  loading.value = true;
  try {
    const { data } = await api.fetchBatches();
    batches.value = data.data || [];
  } finally { loading.value = false; }
}

function openNewBatch() { batchVisible.value = true; }

async function handleCreateBatch() {
  const valid = await batchFormRef.value?.validate().catch(() => false);
  if (!valid) return;
  try {
    await api.createBatch(batchForm.module);
    ElMessage.success("批次已创建");
    batchVisible.value = false;
    loadBatches();
  } catch (e: any) { ElMessage.error(e.response?.data?.message || "创建失败"); }
}

function openImport(row: any) {
  currentBatchId.value = row.id;
  currentModule.value = moduleMap[row.module] || row.module;
  importResult.value = null;
  fileData = [];
  importVisible.value = true;
}

function handleFileChange(file: any) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const text = e.target?.result as string;
      if (file.name.endsWith(".json")) {
        fileData = JSON.parse(text);
        if (!Array.isArray(fileData)) fileData = [fileData];
      } else {
        const lines = text.split("\n").filter(l => l.trim());
        const headers = lines[0].split(",").map((h: string) => h.trim());
        fileData = lines.slice(1).map(line => {
          const vals = line.split(",");
          const obj: any = {};
          headers.forEach((h: string, i: number) => { obj[h] = vals[i]?.trim(); });
          return obj;
        });
      }
      ElMessage.success(`已解析 ${fileData.length} 条记录`);
    } catch { ElMessage.error("文件解析失败"); }
  };
  reader.readAsText(file.raw);
}

async function handleImport() {
  if (fileData.length === 0) { ElMessage.warning("请先选择文件"); return; }
  importing.value = true;
  try {
    const { data } = await api.importRecords(currentBatchId.value, fileData);
    importResult.value = data.data;
    loadBatches();
  } catch (e: any) { ElMessage.error(e.response?.data?.message || "导入失败"); }
  finally { importing.value = false; }
}

async function handleApply(row: any) {
  await ElMessageBox.confirm("应用后将写入正式表，确定继续？", "确认应用", { type: "warning" });
  try {
    const { data } = await api.applyBatch(row.id);
    ElMessage.success(data.message || "应用完成");
    loadBatches();
  } catch (e: any) { ElMessage.error(e.response?.data?.message || "应用失败"); }
}

async function viewErrors(row: any) {
  try {
    const { data } = await api.fetchBatchErrors(row.id);
    errors.value = data.data || [];
    errorsVisible.value = true;
  } catch { errors.value = []; }
}

onMounted(loadBatches);
</script>

<style scoped>
.upload-text { color:#606266; margin-top:8px; }
</style>
