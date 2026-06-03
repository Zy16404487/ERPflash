import type { Knex } from "knex";
import path from "path";

const knexConfig: { [key: string]: Knex.Config } = {
  development: {
    client: "better-sqlite3",
    connection: {
      filename: path.resolve(__dirname, "data", "erpflash.db"),
    },
    migrations: {
      directory: "./migrations",
      extension: "ts",
    },
    seeds: {
      directory: "./seeds",
      extension: "ts",
    },
    useNullAsDefault: true,
    pool: {
      afterCreate: (conn: any, cb: Function) => {
        conn.pragma("journal_mode = WAL");
        conn.pragma("foreign_keys = ON");
        cb(null, conn);
      },
    },
  },
  production: {
    client: "better-sqlite3",
    connection: {
      filename: path.resolve(__dirname, "data", "erpflash.db"),
    },
    migrations: {
      directory: "./migrations",
      extension: "js",
    },
    seeds: {
      directory: "./seeds",
      extension: "js",
    },
    useNullAsDefault: true,
  },
};

export default knexConfig;
