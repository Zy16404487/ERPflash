<template>
  <div class="page">
    <el-card>
      <template #header>待审批列表</template>
      <el-table :data="rows" border v-loading="loading">
        <el-table-column prop="record_no" label="审批编号" width="140" />
        <el-table-column prop="resource_type" label="单据类型" width="100">
          <template #default="{ row }">{{ resourceMap[row.resource_type] || row.resource_type }}</template>
        </el-table-column>
        <el-table-column prop="resource_no" label="单据号" width="140" />
        <el-table-column prop="submitter_name" label="提交人" width="100" />
        <el-table-column prop="submitted_at" label="提交时间" width="160" />
        <el-table-column prop="total_amount" label="金额" width="120" />
        <el-table-column prop="current_node_name" label="当前节点" width="130" />
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button type="success" size="small" @click="handleApprove(row)">通过</el-button>
            <el-button type="danger" size="small" @click="handleReject(row)">驳回</el-button>
            <el-button type="warning" size="small" @click="handleReturn(row)">退回</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-empty v-if="!loading && rows.length === 0" description="暂无待审批单据" />
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import * as api from "@/api/approval";

const rows = ref<any[]>([]);
const loading = ref(false);

const resourceMap: Record<string, string> = {
  purchase_order: "采购订单", sales_order: "销售订单", payment: "付款单",
  outsource_order: "委外加工单", production_order: "生产工单",
};

async function loadPending() {
  loading.value = true;
  try {
    const { data } = await api.fetchPending();
    rows.value = data.data || [];
  } finally { loading.value = false; }
}

async function handleApprove(row: any) {
  const { value: comment } = await ElMessageBox.prompt("请输入审批意见（可选）", "审批通过", { confirmButtonText: "通过", cancelButtonText: "取消" }).catch(() => ({ value: undefined }));
  if (comment === undefined) return;
  await api.approve(row.id, comment);
  ElMessage.success("审批通过");
  loadPending();
}

async function handleReject(row: any) {
  const { value: comment } = await ElMessageBox.prompt("请输入驳回原因", "驳回", { confirmButtonText: "驳回", cancelButtonText: "取消", inputType: "textarea" }).catch(() => ({ value: undefined }));
  if (comment === undefined) return;
  await api.reject(row.id, comment);
  ElMessage.success("已驳回");
  loadPending();
}

async function handleReturn(row: any) {
  const { value: comment } = await ElMessageBox.prompt("请输入退回原因", "退回", { confirmButtonText: "退回", cancelButtonText: "取消", inputType: "textarea" }).catch(() => ({ value: undefined }));
  if (comment === undefined) return;
  await api.returnBack(row.id, comment);
  ElMessage.success("已退回");
  loadPending();
}

onMounted(loadPending);
</script>
