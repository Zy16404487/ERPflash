import type { Knex } from "knex";

/** SQLite-compatible v4 UUID generator for migration defaults */
export function uuid(knex: Knex) {
  return knex.raw(
    "(lower(hex(randomblob(4))) || '-' || lower(hex(randomblob(2))) || '-4' || substr(lower(hex(randomblob(2))),2) || '-' || substr('89ab', abs(random()) % 4 + 1, 1) || substr(lower(hex(randomblob(2))),2) || '-' || lower(hex(randomblob(6))))"
  );
}
