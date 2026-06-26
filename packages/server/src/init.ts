/**
 * 数据库初始化脚本
 * 运行: npx tsx src/init.ts
 * 自动执行 knex migrations + seeds
 */
import knex from "knex";
import path from "path";

async function init() {
  const db = knex({
    client: "better-sqlite3",
    connection: {
      filename: path.resolve(__dirname, "../data", "erpflash.db"),
    },
    migrations: {
      directory: path.resolve(__dirname, "../migrations"),
      extension: "ts",
    },
    seeds: {
      directory: path.resolve(__dirname, "../seeds"),
      extension: "ts",
    },
    useNullAsDefault: true,
  });

  try {
    console.log("Running migrations...");
    const [batchNo, migrations] = await db.migrate.latest();
    console.log(`  Batch ${batchNo}: ${migrations.length} migration(s) applied`);
    migrations.forEach((m: string) => console.log(`    ✓ ${path.basename(m)}`));

    console.log("Running seeds...");
    const [seedResults] = await db.seed.run();
    console.log(`  ${seedResults.length} seed(s) executed`);

    console.log("\n✅ Database initialized successfully!");
    console.log("   Admin login: MAIN / admin / admin123");
  } catch (err) {
    console.error("❌ Init failed:", err);
    process.exit(1);
  } finally {
    await db.destroy();
  }
}

init();
