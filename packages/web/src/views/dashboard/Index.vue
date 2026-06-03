<template>
  <div class="dashboard">
    <!-- 顶部标题栏 -->
    <div class="dash-header">
      <div>
        <h2>控制台</h2>
        <p class="subtitle">{{ currentTime }} · 数据每30秒自动刷新</p>
      </div>
      <el-button :icon="Refresh" @click="loadStats" :loading="loading" type="primary" plain>刷新数据</el-button>
    </div>

    <!-- 统计卡片行 -->
    <div class="stat-cards">
      <div
        v-for="card in statCards"
        :key="card.key"
        class="stat-card"
        :class="[card.color]"
        @click="card.link && $router.push(card.link)"
      >
        <div class="card-icon">
          <el-icon :size="28"><component :is="card.icon" /></el-icon>
        </div>
        <div class="card-body">
          <span class="card-value">{{ animatedValues[card.key] ?? '--' }}</span>
          <span class="card-label">{{ card.label }}</span>
        </div>
        <div class="card-bg-shape"></div>
      </div>
    </div>

    <!-- 仪表盘行（ECharts 轮盘） -->
    <el-row :gutter="20" class="gauge-row">
      <el-col :span="8">
        <el-card shadow="hover" class="chart-card">
          <template #header><span class="chart-title">📊 订单完成率</span></template>
          <div ref="gaugeOrderRef" class="gauge-container"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover" class="chart-card">
          <template #header><span class="chart-title">✅ 审批通过率</span></template>
          <div ref="gaugeApprovalRef" class="gauge-container"></div>
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card shadow="hover" class="chart-card">
          <template #header><span class="chart-title">📦 库存健康度</span></template>
          <div ref="gaugeInventoryRef" class="gauge-container"></div>
        </el-card>
      </el-col>
    </el-row>

    <!-- 底部：饼图 + 动态 + 快捷操作 -->
    <el-row :gutter="20" class="bottom-row">
      <el-col :span="14">
        <el-card shadow="hover" class="chart-card">
          <template #header><span class="chart-title">📈 订单状态分布</span></template>
          <div ref="pieRef" class="pie-container"></div>
        </el-card>
      </el-col>
      <el-col :span="10">
        <el-card shadow="hover" class="chart-card">
          <template #header><span class="chart-title">🕐 最近动态</span></template>
          <el-timeline v-if="recentActivities.length > 0">
            <el-timeline-item
              v-for="act in recentActivities"
              :key="act.id"
              :timestamp="formatTime(act.time)"
              :color="act.status === '已通过' ? '#67C23A' : act.status === '已驳回' ? '#F56C6C' : '#E6A23C'"
              placement="top"
            >
              <span class="activity-type">{{ act.type }}</span>
              <el-tag
                :type="act.status === '已通过' ? 'success' : act.status === '已驳回' ? 'danger' : 'warning'"
                size="small"
                class="activity-tag"
              >{{ act.status }}</el-tag>
            </el-timeline-item>
          </el-timeline>
          <el-empty v-else description="暂无动态" :image-size="60" />
        </el-card>
      </el-col>
    </el-row>

    <!-- 快捷操作 -->
    <el-card shadow="hover" class="quick-actions">
      <template #header><span class="chart-title">⚡ 快捷操作</span></template>
      <div class="action-grid">
        <el-button type="primary" @click="$router.push('/purchase/orders')">
          <el-icon><ShoppingCart /></el-icon> 新建采购订单
        </el-button>
        <el-button type="success" @click="$router.push('/sales/orders')">
          <el-icon><Sell /></el-icon> 新建销售订单
        </el-button>
        <el-button type="warning" @click="$router.push('/production/orders')">
          <el-icon><Setting /></el-icon> 新建生产工单
        </el-button>
        <el-button type="danger" @click="$router.push('/outsource/orders')">
          <el-icon><Connection /></el-icon> 新建委外订单
        </el-button>
        <el-button @click="$router.push('/approval/inbox')">
          <el-icon><Check /></el-icon> 审批中心
        </el-button>
        <el-button @click="$router.push('/base-data/materials')">
          <el-icon><Document /></el-icon> 物料管理
        </el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onUnmounted, nextTick } from "vue";
import { useRouter } from "vue-router";
import * as echarts from "echarts";
import {
  Refresh, Box, ShoppingCart, Sell, Check, Setting,
  Connection, Document, User, Odometer,
} from "@element-plus/icons-vue";
import * as dashboardApi from "@/api/dashboard";
import type { DashboardStats } from "@/api/dashboard";

const router = useRouter();
const loading = ref(false);
const currentTime = ref("");
let timeInterval: number | undefined;
let pollInterval: number | undefined;
let animFrameIds: number[] = [];

// 统计卡片配置
const statCards = [
  { key: "materialCount", label: "物料总数", icon: Box, color: "card-blue", link: "/base-data/materials" },
  { key: "purchaseOrderCount", label: "本月采购订单", icon: ShoppingCart, color: "card-cyan", link: "/purchase/orders" },
  { key: "salesOrderCount", label: "本月销售订单", icon: Sell, color: "card-green", link: "/sales/orders" },
  { key: "pendingApprovalCount", label: "待审批单据", icon: Check, color: "card-orange", link: "/approval/inbox" },
  { key: "productionOrderCount", label: "本月生产工单", icon: Setting, color: "card-purple", link: "/production/orders" },
  { key: "outsourceOrderCount", label: "本月委外订单", icon: Connection, color: "card-teal", link: "/outsource/orders" },
  { key: "partnerCount", label: "往来单位", icon: Odometer, color: "card-indigo", link: "/base-data/partners" },
  { key: "employeeCount", label: "在职员工", icon: User, color: "card-pink", link: "/base-data/employees" },
];

// 动画数值
const animatedValues = reactive<Record<string, string>>({});
const targetValues = reactive<Record<string, number>>({});

// 最近动态
const recentActivities = ref<DashboardStats["recentActivities"]>([]);

// ECharts 实例与容器引用
const gaugeOrderRef = ref<HTMLDivElement>();
const gaugeApprovalRef = ref<HTMLDivElement>();
const gaugeInventoryRef = ref<HTMLDivElement>();
const pieRef = ref<HTMLDivElement>();

let gaugeOrderChart: echarts.ECharts | null = null;
let gaugeApprovalChart: echarts.ECharts | null = null;
let gaugeInventoryChart: echarts.ECharts | null = null;
let pieChart: echarts.ECharts | null = null;

// 存储完整数据
let statsData: DashboardStats | null = null;

// --- 动画计数 ---
function animateValue(key: string, from: number, to: number, duration = 600) {
  const start = performance.now();
  function step(now: number) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    // easeOutCubic
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = Math.round(from + (to - from) * eased);
    animatedValues[key] = String(current);
    if (progress < 1) {
      animFrameIds.push(requestAnimationFrame(step));
    }
  }
  animFrameIds.push(requestAnimationFrame(step));
}

function updateAllAnimatedValues() {
  cancelAnimFrames();
  for (const card of statCards) {
    const key = card.key;
    const prev = typeof animatedValues[key] === "string" ? parseInt(animatedValues[key]) || 0 : 0;
    const next = (targetValues as any)[key] ?? 0;
    animateValue(key, prev, next);
  }
}

function cancelAnimFrames() {
  for (const id of animFrameIds) cancelAnimationFrame(id);
  animFrameIds = [];
}

// --- 格式化时间 ---
function formatTime(ts: string) {
  if (!ts) return "";
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function updateClock() {
  const now = new Date();
  currentTime.value = now.toLocaleString("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

// --- ECharts 仪表盘 ---
function createGaugeChart(dom: HTMLDivElement): echarts.ECharts {
  const chart = echarts.init(dom);
  chart.setOption({
    series: [{
      type: "gauge",
      startAngle: 210,
      endAngle: -30,
      center: ["50%", "55%"],
      radius: "88%",
      min: 0,
      max: 100,
      splitNumber: 10,
      axisLine: {
        show: true,
        lineStyle: {
          width: 20,
          color: [
            [0.3, "#F56C6C"],
            [0.7, "#E6A23C"],
            [1, "#67C23A"],
          ],
        },
      },
      pointer: { icon: "path://M12.8,0.7l12,40.1H0.7L12.8,0.7z", length: "70%", width: 8, itemStyle: { color: "auto" } },
      axisTick: { distance: -20, length: 8, lineStyle: { width: 2, color: "#999" } },
      splitLine: { distance: -28, length: 18, lineStyle: { width: 4, color: "#999" } },
      axisLabel: { color: "#999", distance: 35, fontSize: 11, formatter: "{value}%" },
      anchor: { show: true, size: 20, itemStyle: { borderWidth: 2, borderColor: "#999" } },
      title: { show: true, offsetCenter: [0, "82%"], fontSize: 14, color: "#666" },
      detail: { valueAnimation: true, fontSize: 28, fontWeight: "bold", offsetCenter: [0, "58%"], color: "#303133" },
      data: [{ value: 0, name: "" }],
    }],
  });
  return chart;
}

function createPieChart(dom: HTMLDivElement): echarts.ECharts {
  const chart = echarts.init(dom);
  chart.setOption({
    tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
    legend: { bottom: 0, textStyle: { fontSize: 11 } },
    series: [{
      type: "pie",
      radius: ["48%", "78%"],
      center: ["50%", "48%"],
      avoidLabelOverlap: false,
      itemStyle: { borderRadius: 6, borderColor: "#fff", borderWidth: 2 },
      label: { show: false },
      emphasis: { label: { show: true, fontSize: 16, fontWeight: "bold" } },
      data: [
        { value: 0, name: "草稿", itemStyle: { color: "#909399" } },
        { value: 0, name: "待审批", itemStyle: { color: "#E6A23C" } },
        { value: 0, name: "已审批", itemStyle: { color: "#409EFF" } },
        { value: 0, name: "生产中", itemStyle: { color: "#9B59B6" } },
        { value: 0, name: "已完成", itemStyle: { color: "#67C23A" } },
      ],
    }],
  });
  return chart;
}

// --- 更新图表 ---
function updateCharts() {
  const d = statsData;
  if (!d) return;

  // 计算指标
  const totalPurchase = d.orderStatusDistribution.purchase;
  const totalSales = d.orderStatusDistribution.sales;
  const totalProd = d.orderStatusDistribution.production;

  const allOrders = {
    draft: totalPurchase.draft + totalSales.draft + totalProd.draft,
    pending: totalPurchase.pending + totalSales.pending + totalProd.pending,
    approved: totalPurchase.approved + totalSales.approved + totalProd.approved,
    inProgress: (totalProd as any).inProgress || 0,
    completed: totalPurchase.completed + totalSales.completed + totalProd.completed,
  };
  const totalOrders = allOrders.draft + allOrders.pending + allOrders.approved + allOrders.inProgress + allOrders.completed;

  // 订单完成率
  const completedRate = totalOrders > 0 ? Math.round((allOrders.completed / totalOrders) * 100) : 0;
  // 审批通过率（已审批 + 已完成 占 非草稿 比例）
  const nonDraft = allOrders.pending + allOrders.approved + allOrders.inProgress + allOrders.completed;
  const approvalRate = nonDraft > 0
    ? Math.round(((allOrders.approved + allOrders.inProgress + allOrders.completed) / nonDraft) * 100)
    : 0;
  // 库存健康度（基于库存总量 vs 月采购量的粗略指标）
  const invHealth = d.totalInventoryQty > 0 && d.monthPurchaseAmount > 0
    ? Math.min(100, Math.round((d.totalInventoryQty / Math.max(d.monthPurchaseAmount, 1)) * 50))
    : d.totalInventoryQty > 0 ? 85 : 0;

  // 更新仪表盘
  gaugeOrderChart?.setOption({
    series: [{ data: [{ value: completedRate, name: "完成率" }], title: { offsetCenter: [0, "82%"] } }],
  });
  gaugeApprovalChart?.setOption({
    series: [{ data: [{ value: approvalRate, name: "通过率" }], title: { offsetCenter: [0, "82%"] } }],
  });
  gaugeInventoryChart?.setOption({
    series: [{ data: [{ value: invHealth, name: "健康度" }], title: { offsetCenter: [0, "82%"] } }],
  });

  // 更新饼图
  pieChart?.setOption({
    series: [{
      data: [
        { value: allOrders.draft, name: "草稿" },
        { value: allOrders.pending, name: "待审批" },
        { value: allOrders.approved, name: "已审批" },
        { value: allOrders.inProgress, name: "生产中" },
        { value: allOrders.completed, name: "已完成" },
      ],
    }],
  });
}

// --- 加载数据 ---
async function loadStats() {
  loading.value = true;
  try {
    const { data: res } = await dashboardApi.fetchStats();
    if (res.success && res.data) {
      statsData = res.data;
      const d = res.data;

      // 更新目标值
      for (const card of statCards) {
        (targetValues as any)[card.key] = (d as any)[card.key] ?? 0;
      }
      // 初始化未动画过的值
      for (const card of statCards) {
        if (animatedValues[card.key] === undefined) {
          animatedValues[card.key] = "0";
        }
      }
      updateAllAnimatedValues();
      recentActivities.value = d.recentActivities || [];
      await nextTick();
      updateCharts();
    }
  } catch {
    // keep current values on error
  } finally {
    loading.value = false;
  }
}

// --- 窗口尺寸变化 ---
function handleResize() {
  gaugeOrderChart?.resize();
  gaugeApprovalChart?.resize();
  gaugeInventoryChart?.resize();
  pieChart?.resize();
}

onMounted(async () => {
  updateClock();
  timeInterval = window.setInterval(updateClock, 1000);

  await loadStats();

  // 初始化图表
  await nextTick();
  if (gaugeOrderRef.value) gaugeOrderChart = createGaugeChart(gaugeOrderRef.value);
  if (gaugeApprovalRef.value) gaugeApprovalChart = createGaugeChart(gaugeApprovalRef.value);
  if (gaugeInventoryRef.value) gaugeInventoryChart = createGaugeChart(gaugeInventoryRef.value);
  if (pieRef.value) pieChart = createPieChart(pieRef.value);

  updateCharts();
  window.addEventListener("resize", handleResize);

  // 每30秒自动刷新
  pollInterval = window.setInterval(loadStats, 30000);
});

onUnmounted(() => {
  if (timeInterval) clearInterval(timeInterval);
  if (pollInterval) clearInterval(pollInterval);
  cancelAnimFrames();
  window.removeEventListener("resize", handleResize);
  gaugeOrderChart?.dispose();
  gaugeApprovalChart?.dispose();
  gaugeInventoryChart?.dispose();
  pieChart?.dispose();
});
</script>

<style scoped>
.dashboard {
  padding: 4px 0;
  max-width: 1400px;
}

/* 顶栏 */
.dash-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}
.dash-header h2 {
  margin: 0 0 4px 0;
  font-size: 24px;
  font-weight: 700;
  color: #1a1a2e;
}
.subtitle {
  margin: 0;
  font-size: 13px;
  color: #909399;
}

/* 统计卡片网格 */
.stat-cards {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  position: relative;
  border-radius: 14px;
  padding: 20px 18px;
  color: #fff;
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.25s, box-shadow 0.25s;
  display: flex;
  align-items: center;
  gap: 16px;
  min-height: 90px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.10);
}
.stat-card:hover {
  transform: translateY(-4px);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.16);
}
.card-icon {
  width: 52px;
  height: 52px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.card-body {
  display: flex;
  flex-direction: column;
  z-index: 1;
}
.card-value {
  font-size: 30px;
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.5px;
}
.card-label {
  font-size: 13px;
  opacity: 0.85;
  margin-top: 3px;
}
.card-bg-shape {
  position: absolute;
  right: -28px;
  bottom: -32px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.08);
}

/* 卡片颜色 */
.card-blue   { background: linear-gradient(135deg, #409EFF, #337ECC); }
.card-cyan   { background: linear-gradient(135deg, #36CFC9, #20A39E); }
.card-green  { background: linear-gradient(135deg, #67C23A, #4DA629); }
.card-orange { background: linear-gradient(135deg, #E6A23C, #D48806); }
.card-purple { background: linear-gradient(135deg, #9B59B6, #7D3C98); }
.card-teal   { background: linear-gradient(135deg, #1ABC9C, #148F77); }
.card-indigo { background: linear-gradient(135deg, #6C5CE7, #4A3EB5); }
.card-pink   { background: linear-gradient(135deg, #E84393, #C02F73); }

/* ECharts 容器 */
.gauge-row { margin-bottom: 24px; }
.bottom-row { margin-bottom: 24px; }
.gauge-container { width: 100%; height: 240px; }
.pie-container { width: 100%; height: 310px; }

/* 卡片公共 */
.chart-card {
  border-radius: 12px;
  border: 1px solid #ebeef5;
}
.chart-card :deep(.el-card__header) {
  padding: 14px 18px;
  border-bottom: 1px solid #f0f0f0;
}
.chart-card :deep(.el-card__body) {
  padding: 10px 12px;
}
.chart-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
}

/* 最近动态 */
.activity-type {
  font-weight: 500;
  color: #303133;
  margin-right: 8px;
}
.activity-tag {
  vertical-align: middle;
}

/* 快捷操作 */
.quick-actions {
  border-radius: 12px;
  border: 1px solid #ebeef5;
}
.quick-actions :deep(.el-card__header) {
  padding: 14px 18px;
  border-bottom: 1px solid #f0f0f0;
}
.action-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.action-grid .el-button { border-radius: 8px; }

/* 响应式 */
@media (max-width: 1200px) {
  .stat-cards { grid-template-columns: repeat(3, 1fr); }
}
@media (max-width: 900px) {
  .stat-cards { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 560px) {
  .stat-cards { grid-template-columns: 1fr; }
}
</style>
