import knex from "knex";
import path from "path";

const isDev = process.env.NODE_ENV !== "production";

const db = knex({
  client: "better-sqlite3",
  connection: {
    filename: path.resolve(__dirname, "../../data", "erpflash.db"),
  },
  useNullAsDefault: true,
  pool: isDev
    ? {
        afterCreate: (conn: any, cb: Function) => {
          conn.pragma("journal_mode = WAL");
          conn.pragma("foreign_keys = ON");
          cb(null, conn);
        },
      }
    : undefined,
});

export default db;
