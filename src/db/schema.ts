import { bigint, jsonb, pgTable, text, timestamp } from "drizzle-orm/pg-core";

// One row per AETHER account. `data` holds the full offline snapshot
// (everything except photos, which stay on the device).
export const accounts = pgTable("accounts", {
  username: text("username").primaryKey(),
  salt: text("salt").notNull(),
  keyHash: text("key_hash").notNull(),
  data: jsonb("data"),
  clientUpdatedAt: bigint("client_updated_at", { mode: "number" }).notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
