<template>
  <div class="page">
    <el-card class="control-card">
      <template #header><span style="font-weight:bold">MRP 物料需求计划</span></template>

      <!-- Eligible Sales Orders -->
      <div v-if="salesOrders.length > 0" style="margin-bottom:12px">
        <el-text type="info" size="small">待处理销售订单 ({{ salesOrders.length }} 张):</el-text>
        <div style="margin-top:8px">
          <el-checkbox-group v-model="selectedSoIds">
            <el-checkbox v-for="so in salesOrders" :key="so.id" :value="so.id" :label="so.id" border size="small" style="margin-right:8px;margin-bottom:4px">
              {{ so.order_no }} - {{ so.customer_name }}
              <el-tag size="small" :type="so.status === 'approved' ? 'success' : 'warning'" style="margin-left:4px">
                {{ so.status === 'approved' ? '已审批' : so.status === 'pending_approval' ? '待审批' : so.status }}
              </el-tag>
            </el-checkbox>
          </el-checkbox-group>
          <el-button link type="primary" size="small" @click="selectedSoIds = salesOrders.map(s => s.id)" style="margin-left:8px">全选</el-button>
          <el-button link type="primary" size="small" @click="selectedSoIds = []">取消</el-button>
        </div>
      </div>
      <el-text v-else type="info">暂无可处理的销售订单</el-text>

      <el-row :gutter="16" style="margin-top:8px">
        <el-col :span="24">
          <el-button type="primary" :loading="calculating" @click="runMrp">
            ① 运行 MRP 计算
          </el-button>
          <el-button type="success" :loading="creatingMo" @click="autoCreateMo" :disabled="!selectedSoIds.length && !mrpResult">
            ② 自动创建生产工单
          </el-button>
        </el-col>
      </el-row>
    </el-card>

    <!-- MRP Results -->
    <div v-if="mrpResult" class="results-section">

      <!-- Summary -->
      <el-row :gutter="16" style="margin-top:16px">
        <el-col :span="8">
          <el-statistic title="BOM 展开物料数" :value="mrpResult.summary.totalMaterials" />
        </el-col>
        <el-col :span="8">
          <el-statistic title="缺料物料数" :value="mrpResult.summary.shortageCount">
            <template #suffix>
              <el-tag v-if="mrpResult.summary.shortageCount > 0" type="danger" size="small">缺料!</el-tag>
              <el-tag v-else type="success" size="small">充足</el-tag>
            </template>
          </el-statistic>
        </el-col>
        <el-col :span="8">
          <el-statistic title="预估缺料金额" :value="mrpResult.summary.totalShortageValue" prefix="¥" :precision="2" />
        </el-col>
      </el-row>

      <!-- Supplier Groups -->
      <el-card v-for="(group, gi) in mrpResult.supplierGroups" :key="gi" style="margin-top:16px" :class="{ 'no-supplier': group.supplierId === '__no_supplier__' }">
        <template #header>
          <span style="font-weight:bold">
            {{ group.supplierName }} ({{ group.supplierCode }})
          </span>
          <el-tag v-if="group.supplierId === '__no_supplier__'" type="warning" style="margin-left:8px">需手动分配</el-tag>
          <el-button
            v-if="group.supplierId !== '__no_supplier__' && group.items.some(i => i.shortageQty > 0)"
            type="primary"
            size="small"
            style="float:right"
            :loading="generatingPo[gi]"
            @click="generatePo(gi)"
          >
            ③ 为该供应商生成采购订单
          </el-button>
        </template>

        <el-table :data="group.items" border stripe size="small">
          <el-table-column prop="materialCode" label="物料编码" width="120" />
          <el-table-column prop="materialName" label="物料名称" min-width="150" />
          <el-table-column prop="unit" label="单位" width="60" />
          <el-table-column prop="requiredQty" label="需求数量" width="100" />
          <el-table-column prop="stockQty" label="当前库存" width="100" />
          <el-table-column label="缺料数量" width="110">
            <template #default="{ row }">
              <span :style="{ color: row.shortageQty > 0 ? '#f56c6c' : '#67c23a', fontWeight: 'bold' }">
                {{ row.shortageQty }}
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="suggestedPOQty" label="建议采购量" width="110" />
          <el-table-column prop="safetyStock" label="安全库存" width="80" />
          <el-table-column label="历史均价" width="100">
            <template #default="{ row }">¥{{ row.avgUnitPrice }}</template>
          </el-table-column>
          <el-table-column prop="procurementType" label="采购类型" width="90">
            <template #default="{ row }">
              <el-tag :type="row.procurementType === 'purchase' ? '' : 'info'" size="small">
                {{ row.procurementType === 'purchase' ? '外购' : row.procurementType === 'make' ? '自制' : row.procurementType }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </el-card>

      <!-- Generated Orders -->
      <el-card v-if="generatedOrders.length > 0" style="margin-top:16px">
        <template #header><span style="font-weight:bold;color:#67c23a">✅ 已生成的采购订单</span></template>
        <div v-for="ord in generatedOrders" :key="ord.id" style="margin-bottom:8px">
          <el-tag type="success">{{ ord.order_no }}</el-tag>
          供应商: {{ ord.supplierName }} · {{ ord.itemCount }} 项 · 状态: 草稿
        </div>
      </el-card>

      <!-- Generated MOs -->
      <el-card v-if="createdMos.length > 0" style="margin-top:16px">
        <template #header><span style="font-weight:bold;color:#409eff">🏭 已创建的生产工单</span></template>
        <div v-for="mo in createdMos" :key="mo.id" style="margin-bottom:8px">
          <el-tag type="primary">{{ mo.order_no }}</el-tag>
          产品: {{ mo.materialName }} ({{ mo.materialCode }}) · BOM v{{ mo.bomVersion }} · 数量: {{ mo.quantity }}
        </div>
      </el-card>
    </div>

    <el-empty v-else description="选择销售订单后运行 MRP 计算" />
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from "vue";
import { ElMessage } from "element-plus";
import * as mrpApi from "@/api/mrp";
import * as salesApi from "@/api/sales";

const salesOrders = ref<any[]>([]);
const selectedSoIds = ref<string[]>([]);
const calculating = ref(false);
const creatingMo = ref(false);
const generatingPo = reactive<Record<number, boolean>>({});
const mrpResult = ref<any>(null);
const generatedOrders = ref<any[]>([]);
const createdMos = ref<any[]>([]);

onMounted(async () => {
  try {
    const { data } = await salesApi.fetchOrders({ pageSize: 100 });
    salesOrders.value = (data.data || []).filter(
      (so: any) => !["draft", "cancelled", "delivered"].includes(so.status),
    );
  } catch (e) { console.error("Failed to load sales orders", e); }
});

async function runMrp() {
  calculating.value = true;
  mrpResult.value = null;
  generatedOrders.value = [];
  createdMos.value = [];
  try {
    const { data } = await mrpApi.runMrpCalculation(
      selectedSoIds.value.length > 0 ? selectedSoIds.value : undefined,
    );
    mrpResult.value = data.data;
    ElMessage.success(`MRP 计算完成 - 共 ${data.data.summary.totalMaterials} 种物料，${data.data.summary.shortageCount} 种缺料`);
  } catch (e: any) {
    ElMessage.error(e.response?.data?.message || "MRP 计算失败");
  } finally { calculating.value = false; }
}

async function generatePo(groupIndex: number) {
  generatingPo[groupIndex] = true;
  try {
    const group = [mrpResult.value.supplierGroups[groupIndex]];
    const { data } = await mrpApi.generatePurchaseOrders(group);
    generatedOrders.value.push(...(data.data || []));
    ElMessage.success(`已生成 ${data.data?.length || 0} 张采购订单`);
  } catch (e: any) {
    ElMessage.error(e.response?.data?.message || "生成采购订单失败");
  } finally { generatingPo[groupIndex] = false; }
}

async function autoCreateMo() {
  const ids = selectedSoIds.value.length > 0 ? selectedSoIds.value : salesOrders.value.map(s => s.id);
  if (!ids.length) { ElMessage.warning("没有可处理的销售订单"); return; }
  creatingMo.value = true;
  createdMos.value = [];
  try {
    for (const soId of ids) {
      const { data } = await mrpApi.autoCreateProductionOrders(soId);
      createdMos.value.push(...(data.data || []));
    }
    if (createdMos.value.length > 0) {
      ElMessage.success(`已自动创建 ${createdMos.value.length} 张生产工单`);
    } else {
      ElMessage.info("未创建新工单（可能已存在或无BOM）");
    }
  } catch (e: any) {
    ElMessage.error(e.response?.data?.message || "创建生产工单失败");
  } finally { creatingMo.value = false; }
}
</script>

<style scoped>
.control-card { margin-bottom: 0; }
.results-section { margin-top: 16px; }
.no-supplier { border: 2px dashed #e6a23c; }
</style>
