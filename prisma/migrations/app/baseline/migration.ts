#!/usr/bin/env -S node
import type { Contract as End } from "../../snapshots/1ed6f252762f9ca02d016da850a3560d2b0f7cfc43873d590428ee587ea9b477/contract";
import endContract from "../../snapshots/1ed6f252762f9ca02d016da850a3560d2b0f7cfc43873d590428ee587ea9b477/contract.json" with { type: "json" };
import {
  Migration,
  MigrationCLI,
  col,
  fn,
  foreignKey,
  lit,
  primaryKey,
  sql,
} from "@prisma/orm-sqlite/migration";

export default class M extends Migration<never, End> {
  override readonly endContractJson = endContract;

  override get operations() {
    return [
      this.createTable({
        table: "ApplicationHistory",
        columns: [
          col("at", "TEXT", {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: "sqlite/datetime@1" },
          }),
          col("id", "INTEGER PRIMARY KEY AUTOINCREMENT"),
          col("offerId", "INTEGER", { notNull: true, codecRef: { codecId: "sqlite/integer@1" } }),
          col("status", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
        ],
        constraints: [
          foreignKey(["offerId"], "JobOffer", ["id"], {
            name: "ApplicationHistory_offerId_fkey",
            onDelete: "cascade",
            onUpdate: "cascade",
          }),
        ],
      }),
      this.createTable({
        table: "CVRender",
        columns: [
          col("byteCount", "INTEGER", { codecRef: { codecId: "sqlite/integer@1" } }),
          col("createdAt", "TEXT", {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: "sqlite/datetime@1" },
          }),
          col("deadline", "TEXT", { codecRef: { codecId: "sqlite/datetime@1" } }),
          col("error", "TEXT", { codecRef: { codecId: "sqlite/text@1" } }),
          col("fingerprint", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("generatedAt", "TEXT", { codecRef: { codecId: "sqlite/datetime@1" } }),
          col("key", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("launcherPid", "INTEGER", { codecRef: { codecId: "sqlite/integer@1" } }),
          col("owner", "TEXT", { codecRef: { codecId: "sqlite/text@1" } }),
          col("pdf", "BLOB", { codecRef: { codecId: "sqlite/blob@1" } }),
          col("sourceHash", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("state", "TEXT", {
            notNull: true,
            default: lit("pending"),
            codecRef: { codecId: "sqlite/text@1" },
          }),
        ],
        constraints: [primaryKey(["key"])],
      }),
      this.createTable({
        table: "CVVersion",
        columns: [
          col("content", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("createdAt", "TEXT", {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: "sqlite/datetime@1" },
          }),
          col("id", "INTEGER PRIMARY KEY AUTOINCREMENT"),
          col("isMaster", "INTEGER", {
            notNull: true,
            default: lit(false),
            codecRef: { codecId: "sqlite/boolean@1" },
          }),
          col("name", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("offerId", "INTEGER", { codecRef: { codecId: "sqlite/integer@1" } }),
        ],
        constraints: [
          foreignKey(["offerId"], "JobOffer", ["id"], {
            name: "CVVersion_offerId_fkey",
            onDelete: "setNull",
            onUpdate: "cascade",
          }),
        ],
      }),
      this.createTable({
        table: "JobOffer",
        columns: [
          col("analysis", "TEXT", { codecRef: { codecId: "sqlite/text@1" } }),
          col("appliedAt", "TEXT", { codecRef: { codecId: "sqlite/datetime@1" } }),
          col("company", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("contract", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("createdAt", "TEXT", {
            notNull: true,
            default: fn(sql`now()`),
            codecRef: { codecId: "sqlite/datetime@1" },
          }),
          col("description", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("id", "INTEGER PRIMARY KEY AUTOINCREMENT"),
          col("location", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("notes", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("remote", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("salary", "TEXT", {
            notNull: true,
            default: lit(""),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("score", "INTEGER", { codecRef: { codecId: "sqlite/integer@1" } }),
          col("status", "TEXT", {
            notNull: true,
            default: lit("À analyser"),
            codecRef: { codecId: "sqlite/text@1" },
          }),
          col("title", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("url", "TEXT", { codecRef: { codecId: "sqlite/text@1" } }),
        ],
      }),
      this.createTable({
        table: "ProfessionalProfile",
        columns: [
          col("content", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("id", "INTEGER", {
            notNull: true,
            default: lit("1"),
            codecRef: { codecId: "sqlite/integer@1" },
          }),
        ],
        constraints: [primaryKey(["id"])],
      }),
      this.createTable({
        table: "_CVRenderToCVVersion",
        columns: [
          col("A", "TEXT", { notNull: true, codecRef: { codecId: "sqlite/text@1" } }),
          col("B", "INTEGER", { notNull: true, codecRef: { codecId: "sqlite/integer@1" } }),
        ],
        constraints: [
          foreignKey(["A"], "CVRender", ["key"], {
            name: "_CVRenderToCVVersion_A_fkey",
            onDelete: "cascade",
            onUpdate: "cascade",
          }),
          foreignKey(["B"], "CVVersion", ["id"], {
            name: "_CVRenderToCVVersion_B_fkey",
            onDelete: "cascade",
            onUpdate: "cascade",
          }),
        ],
      }),
      this.createIndex({
        table: "JobOffer",
        index: "JobOffer_url_key",
        columns: ["url"],
        unique: true,
      }),
      this.createIndex({
        table: "_CVRenderToCVVersion",
        index: "_CVRenderToCVVersion_AB_unique",
        columns: ["A", "B"],
        unique: true,
      }),
      this.createIndex({
        table: "_CVRenderToCVVersion",
        index: "_CVRenderToCVVersion_B_index",
        columns: ["B"],
      }),
    ];
  }
}

MigrationCLI.run(import.meta.url, M);
