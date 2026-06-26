# ERPflash — 制造企业ERP系统

基于 Vue 3 + Express + SQLite 的轻量级制造企业资源计划系统，支持产供销全链路管理。

## 技术栈

| 层 | 技术 |
|----|------|
| 前端 | Vue 3 + TypeScript + Element Plus + Vite |
| 后端 | Express + TypeScript + Knex + Zod |
| 数据库 | SQLite (better-sqlite3)，零配置启动 |
| 认证 | JWT 双 Token (Access + Refresh) |

## 功能模块

| 模块 | 功能 |
|------|------|
| 📊 仪表盘 | 销售/采购/库存概览 |
| 📦 采购管理 | 采购订单→收货→入库 |
| 💰 销售管理 | 销售订单→发货→出库 |
| 🏭 生产管理 | 工单→BOM展开→领料→工序→成品入库（支持压花开平卷料明细） |
| 🔧 委外加工 | 委外发料→回收入库 |
| 📋 库存管理 | 实时库存、FIFO成本核算、批次追踪 |
| 🧮 MRP运算 | 销售订单→BOM展开→缺料计算→采购建议 |
| 💵 财务管理 | 科目表、凭证、应收应付 |
| 👥 基础数据 | 物料/BOM/工艺路线/客户供应商/仓库/员工 |
| 🔐 权限管理 | RBAC角色权限、审批流 |
| 📤 外贸出口 | 出口单证管理 |
| 🔗 金蝶对接 | 基础数据同步（占位） |

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 初始化数据库（迁移 + 种子数据）
cd packages/server
npx tsx src/init.ts    # 自动建表 + 导入种子数据
cd ../..

# 3. 启动开发服务
npm run dev:server     # 后端 → http://localhost:3000
npm run dev:web        # 前端 → http://localhost:5173

# 4. 登录
# 公司代码: MAIN
# 用户名: admin
# 密码: admin123
```

## 项目结构

```
erpflash/
├── packages/
│   ├── server/               # Express 后端
│   │   ├── src/
│   │   │   ├── modules/      # 业务模块 (auth/production/inventory/...)
│   │   │   ├── middleware/   # 认证/租户/错误处理
│   │   │   ├── common/       # 通用工具
│   │   │   └── config/       # 数据库/环境配置
│   │   ├── migrations/       # 数据库迁移脚本
│   │   └── seeds/            # 种子数据
│   └── web/                  # Vue 3 前端
│       └── src/
│           ├── views/        # 页面组件
│           ├── api/          # 接口封装
│           └── components/   # 公共组件
├── .env.example              # 环境变量模板
└── package.json              # monorepo 根配置
```

## 环境变量

复制 `.env.example` 为 `.env` 后修改：

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=erpflash
DB_USER=erpflash
DB_PASSWORD=erpflash

JWT_SECRET=change-me-to-a-random-string
JWT_EXPIRES_IN=24h
PORT=3000
```

> **注意**：默认使用 SQLite，无需配置数据库即可启动。PostgreSQL 配置项保留供切换使用。

## 压花开平行业特性

专为钢卷压花/开平加工设计：
- **物料SKU**：基板厚度×宽度(mm)、品种(纳米压/白压/灰平/银灰/白平)
- **工单**：加工规格(如：开平1250×2500)
- **入库**：每卷独立记录卷号、标重、称重、米数、架子号、尾料

## License

MIT © 2026 ERPflash
