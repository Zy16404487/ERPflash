<template>
  <div class="page">
    <el-tabs v-model="activeTab" @tab-change="onTabChange">
      <!-- 资产负债表 -->
      <el-tab-pane label="资产负债表" name="balanceSheet">
        <el-card>
          <template #header>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>资产负债表</span>
              <el-date-picker v-model="bsPeriod" type="month" value-format="YYYY-MM" placeholder="选择期间" @change="loadBalanceSheet" />
            </div>
          </template>
          <div v-loading="bsLoading">
            <el-row :gutter="20">
              <el-col :span="12">
                <h4 style="margin:0 0 8px; color:#409EFF">资产</h4>
                <el-table :data="bsAssets" border size="small">
                  <el-table-column prop="code" label="科目编码" width="120" />
                  <el-table-column prop="name" label="项目" min-width="160" />
                  <el-table-column label="金额" width="140" align="right">
                    <template #default="{ row }">{{ row.balance.toFixed(2) }}</template>
                  </el-table-column>
                </el-table>
                <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none">
                  资产总计：{{ bsTotal.totalAssets.toFixed(2) }}
                </div>
              </el-col>
              <el-col :span="12">
                <h4 style="margin:0 0 8px; color:#67C23A">负债</h4>
                <el-table :data="bsLiabilities" border size="small">
                  <el-table-column prop="code" label="科目编码" width="120" />
                  <el-table-column prop="name" label="项目" min-width="160" />
                  <el-table-column label="金额" width="140" align="right">
                    <template #default="{ row }">{{ row.balance.toFixed(2) }}</template>
                  </el-table-column>
                </el-table>
                <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none">
                  负债合计：{{ bsTotal.totalLiabilities.toFixed(2) }}
                </div>
                <h4 style="margin:12px 0 8px; color:#E6A23C">所有者权益</h4>
                <el-table :data="bsEquity" border size="small">
                  <el-table-column prop="code" label="科目编码" width="120" />
                  <el-table-column prop="name" label="项目" min-width="160" />
                  <el-table-column label="金额" width="140" align="right">
                    <template #default="{ row }">{{ row.balance.toFixed(2) }}</template>
                  </el-table-column>
                </el-table>
                <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none">
                  所有者权益合计：{{ bsTotal.totalEquity.toFixed(2) }}
                </div>
              </el-col>
            </el-row>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 利润表 -->
      <el-tab-pane label="利润表" name="incomeStatement">
        <el-card>
          <template #header>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>利润表</span>
              <el-date-picker v-model="isPeriod" type="month" value-format="YYYY-MM" placeholder="选择期间" @change="loadIncomeStatement" />
            </div>
          </template>
          <div v-loading="isLoading">
            <el-row :gutter="20">
              <el-col :span="12">
                <h4 style="margin:0 0 8px; color:#67C23A">收入</h4>
                <el-table :data="isIncome" border size="small">
                  <el-table-column prop="code" label="科目编码" width="120" />
                  <el-table-column prop="name" label="项目" min-width="160" />
                  <el-table-column label="金额" width="140" align="right">
                    <template #default="{ row }">{{ row.amount.toFixed(2) }}</template>
                  </el-table-column>
                </el-table>
                <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none">
                  收入合计：{{ isTotal.totalIncome.toFixed(2) }}
                </div>
              </el-col>
              <el-col :span="12">
                <h4 style="margin:0 0 8px; color:#F56C6C">费用</h4>
                <el-table :data="isExpenses" border size="small">
                  <el-table-column prop="code" label="科目编码" width="120" />
                  <el-table-column prop="name" label="项目" min-width="160" />
                  <el-table-column label="金额" width="140" align="right">
                    <template #default="{ row }">{{ row.amount.toFixed(2) }}</template>
                  </el-table-column>
                </el-table>
                <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none">
                  费用合计：{{ isTotal.totalExpenses.toFixed(2) }}
                </div>
              </el-col>
            </el-row>
            <div style="margin-top:16px;text-align:center;font-size:18px;font-weight:bold;padding:12px;background:#ecf5ff;border-radius:4px">
              净利润：<span :style="{ color: isTotal.netProfit >= 0 ? '#67C23A' : '#F56C6C' }">{{ isTotal.netProfit.toFixed(2) }}</span>
            </div>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 现金流量表 -->
      <el-tab-pane label="现金流量表" name="cashFlow">
        <el-card>
          <template #header>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>现金流量表</span>
              <el-date-picker v-model="cfPeriod" type="month" value-format="YYYY-MM" placeholder="选择期间" @change="loadCashFlow" />
            </div>
          </template>
          <div v-loading="cfLoading">
            <!-- 经营活动 -->
            <h4 style="margin:0 0 8px; color:#409EFF">一、经营活动产生的现金流量</h4>
            <el-table :data="cfOperating" border size="small">
              <el-table-column prop="accountName" label="项目" min-width="200" />
              <el-table-column prop="description" label="摘要" min-width="160" />
              <el-table-column label="现金流入" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'inflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="现金流出" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'outflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
            </el-table>
            <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none;margin-bottom:16px">
              经营活动现金流量净额：<span :style="{ color: cfTotal.totalOperating >= 0 ? '#67C23A' : '#F56C6C' }">{{ cfTotal.totalOperating.toFixed(2) }}</span>
            </div>

            <!-- 投资活动 -->
            <h4 style="margin:0 0 8px; color:#E6A23C">二、投资活动产生的现金流量</h4>
            <el-table :data="cfInvesting" border size="small">
              <el-table-column prop="accountName" label="项目" min-width="200" />
              <el-table-column prop="description" label="摘要" min-width="160" />
              <el-table-column label="现金流入" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'inflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="现金流出" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'outflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
            </el-table>
            <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none;margin-bottom:16px">
              投资活动现金流量净额：<span :style="{ color: cfTotal.totalInvesting >= 0 ? '#67C23A' : '#F56C6C' }">{{ cfTotal.totalInvesting.toFixed(2) }}</span>
            </div>

            <!-- 筹资活动 -->
            <h4 style="margin:0 0 8px; color:#909399">三、筹资活动产生的现金流量</h4>
            <el-table :data="cfFinancing" border size="small">
              <el-table-column prop="accountName" label="项目" min-width="200" />
              <el-table-column prop="description" label="摘要" min-width="160" />
              <el-table-column label="现金流入" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'inflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
              <el-table-column label="现金流出" width="140" align="right">
                <template #default="{ row }">
                  <span v-if="row.direction === 'outflow'">{{ row.amount.toFixed(2) }}</span>
                </template>
              </el-table-column>
            </el-table>
            <div style="text-align:right;font-weight:bold;padding:8px 12px;background:#f5f7fa;border:1px solid #e4e7ed;border-top:none;margin-bottom:16px">
              筹资活动现金流量净额：<span :style="{ color: cfTotal.totalFinancing >= 0 ? '#67C23A' : '#F56C6C' }">{{ cfTotal.totalFinancing.toFixed(2) }}</span>
            </div>

            <!-- 汇总 -->
            <el-descriptions border :column="3" size="small" style="margin-top:16px">
              <el-descriptions-item label="期初现金余额">{{ cfTotal.beginningCash.toFixed(2) }}</el-descriptions-item>
              <el-descriptions-item label="现金净增加额">
                <span :style="{ color: cfTotal.netCashFlow >= 0 ? '#67C23A' : '#F56C6C', fontWeight: 'bold' }">{{ cfTotal.netCashFlow.toFixed(2) }}</span>
              </el-descriptions-item>
              <el-descriptions-item label="期末现金余额">
                <span style="font-weight:bold">{{ cfTotal.endingCash.toFixed(2) }}</span>
              </el-descriptions-item>
            </el-descriptions>
          </div>
        </el-card>
      </el-tab-pane>

      <!-- 账龄分析 -->
      <el-tab-pane label="账龄分析" name="aging">
        <el-card>
          <template #header>
            <div style="display:flex;justify-content:space-between;align-items:center">
              <span>往来款项账龄分析</span>
              <el-radio-group v-model="agingType" @change="loadAging">
                <el-radio-button label="AR">应收账款</el-radio-button>
                <el-radio-button label="AP">应付账款</el-radio-button>
              </el-radio-group>
            </div>
          </template>
          <div v-loading="agingLoading">
            <el-table :data="agingDetails" border size="small">
              <el-table-column prop="partner_code" label="伙伴编码" width="120" />
              <el-table-column prop="partner_name" label="伙伴名称" min-width="180" />
              <el-table-column label="余额" width="140" align="right">
                <template #default="{ row }">{{ Number(row.balance).toFixed(2) }}</template>
              </el-table-column>
              <el-table-column label="逾期天数" width="100" align="center">
                <template #default="{ row }">
                  <el-tag v-if="row.overdueDays <= 0" type="success" size="small">未逾期</el-tag>
                  <el-tag v-else-if="row.overdueDays <= 30" type="info" size="small">{{ row.overdueDays }}天</el-tag>
                  <el-tag v-else-if="row.overdueDays <= 60" type="warning" size="small">{{ row.overdueDays }}天</el-tag>
                  <el-tag v-else-if="row.overdueDays <= 90" type="danger" size="small">{{ row.overdueDays }}天</el-tag>
                  <el-tag v-else type="danger" size="small">{{ row.overdueDays }}天</el-tag>
                </template>
              </el-table-column>
              <el-table-column prop="status" label="状态" width="80" align="center">
                <template #default="{ row }">
                  <el-tag :type="row.status === 'open' ? 'warning' : 'success'" size="small">
                    {{ row.status === 'paid' ? '已清' : '未清' }}
                  </el-tag>
                </template>
              </el-table-column>
            </el-table>
            <div style="margin-top:12px;display:flex;gap:16px;flex-wrap:wrap">
              <el-tag type="success">30天内：{{ agingTotals.within30.toFixed(2) }}</el-tag>
              <el-tag type="info">30-60天：{{ agingTotals.within60.toFixed(2) }}</el-tag>
              <el-tag type="warning">60-90天：{{ agingTotals.within90.toFixed(2) }}</el-tag>
              <el-tag type="danger">90天以上：{{ agingTotals.over90.toFixed(2) }}</el-tag>
              <el-tag type="primary">合计：{{ agingTotals.total.toFixed(2) }}</el-tag>
            </div>
          </div>
        </el-card>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from "vue";
import * as api from "@/api/finance";

const activeTab = ref("balanceSheet");

// ---- Balance Sheet ----
const bsAssets = ref<any[]>([]);
const bsLiabilities = ref<any[]>([]);
const bsEquity = ref<any[]>([]);
const bsTotal = ref({ totalAssets: 0, totalLiabilities: 0, totalEquity: 0 });
const bsLoading = ref(false);
const bsPeriod = ref(new Date().toISOString().slice(0, 7));

async function loadBalanceSheet() {
  bsLoading.value = true;
  try {
    const { data } = await api.fetchBalanceSheet(bsPeriod.value);
    const d = data.data || {};
    bsAssets.value = d.assets || [];
    bsLiabilities.value = d.liabilities || [];
    bsEquity.value = d.equity || [];
    bsTotal.value = {
      totalAssets: d.totalAssets || 0,
      totalLiabilities: d.totalLiabilities || 0,
      totalEquity: d.totalEquity || 0,
    };
  } finally { bsLoading.value = false; }
}

// ---- Income Statement ----
const isIncome = ref<any[]>([]);
const isExpenses = ref<any[]>([]);
const isTotal = ref({ totalIncome: 0, totalExpenses: 0, netProfit: 0 });
const isLoading = ref(false);
const isPeriod = ref(new Date().toISOString().slice(0, 7));

async function loadIncomeStatement() {
  isLoading.value = true;
  try {
    const { data } = await api.fetchIncomeStatement(isPeriod.value);
    const d = data.data || {};
    isIncome.value = d.income || [];
    isExpenses.value = d.expenses || [];
    isTotal.value = {
      totalIncome: d.totalIncome || 0,
      totalExpenses: d.totalExpenses || 0,
      netProfit: d.netProfit || 0,
    };
  } finally { isLoading.value = false; }
}

// ---- Cash Flow Statement ----
const cfOperating = ref<any[]>([]);
const cfInvesting = ref<any[]>([]);
const cfFinancing = ref<any[]>([]);
const cfTotal = ref({ totalOperating: 0, totalInvesting: 0, totalFinancing: 0, netCashFlow: 0, beginningCash: 0, endingCash: 0 });
const cfLoading = ref(false);
const cfPeriod = ref(new Date().toISOString().slice(0, 7));

async function loadCashFlow() {
  cfLoading.value = true;
  try {
    const { data } = await api.fetchCashFlowStatement(cfPeriod.value);
    const d = data.data || {};
    cfOperating.value = d.operating?.items || [];
    cfInvesting.value = d.investing?.items || [];
    cfFinancing.value = d.financing?.items || [];
    cfTotal.value = {
      totalOperating: d.totalOperating || 0,
      totalInvesting: d.totalInvesting || 0,
      totalFinancing: d.totalFinancing || 0,
      netCashFlow: d.netCashFlow || 0,
      beginningCash: d.beginningCash || 0,
      endingCash: d.endingCash || 0,
    };
  } finally { cfLoading.value = false; }
}

// ---- Aging ----
const agingDetails = ref<any[]>([]);
const agingTotals = ref({ within30: 0, within60: 0, within90: 0, over90: 0, total: 0 });
const agingLoading = ref(false);
const agingType = ref<"AR" | "AP">("AR");

async function loadAging() {
  agingLoading.value = true;
  try {
    const { data } = await api.fetchAging(agingType.value);
    const d = data.data || {};
    agingDetails.value = d.details || [];
    agingTotals.value = {
      within30: d.within30 || 0,
      within60: d.within60 || 0,
      within90: d.within90 || 0,
      over90: d.over90 || 0,
      total: d.total || 0,
    };
  } finally { agingLoading.value = false; }
}

function onTabChange(name: string) {
  if (name === "balanceSheet") loadBalanceSheet();
  else if (name === "incomeStatement") loadIncomeStatement();
  else if (name === "cashFlow") loadCashFlow();
  else if (name === "aging") loadAging();
}

onMounted(() => {
  loadBalanceSheet();
});
</script>
