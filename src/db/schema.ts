import {
  boolean,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** People using SyncSpace. Guests are created on first visit (no passwords). */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  color: text("color").notNull().default("#0f766e"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Nested folders. parentId = null means root level. */
export const folders = pgTable("folders", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  parentId: uuid("parent_id"),
  ownerId: uuid("owner_id").notNull(),
  starred: boolean("starred").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Documents hold HTML produced by the rich text editor. */
export const documents = pgTable("documents", {
  id: uuid("id").primaryKey().defaultRandom(),
  title: text("title").notNull().default("Untitled document"),
  content: text("content").notNull().default(""),
  folderId: uuid("folder_id"),
  ownerId: uuid("owner_id").notNull(),
  starred: boolean("starred").notNull().default(false),
  revision: integer("revision").notNull().default(1),
  updatedById: uuid("updated_by_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Immutable snapshots written on every meaningful save (version history). */
export const revisions = pgTable("revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").notNull(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  authorId: uuid("author_id"),
  authorName: text("author_name").notNull().default("Someone"),
  label: text("label").notNull().default("autosave"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Share links — view-only or editable, revocable, with view counters. */
export const shareLinks = pgTable(
  "share_links",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    token: text("token").notNull(),
    resourceType: text("resource_type").notNull().default("document"),
    resourceId: uuid("resource_id").notNull(),
    permission: text("permission").notNull().default("view"),
    createdById: uuid("created_by_id").notNull(),
    createdByName: text("created_by_name").notNull().default("Someone"),
    views: integer("views").notNull().default(0),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("share_links_token_idx").on(table.token)],
);

/** Live cursors / presence. Rows older than ~10s are ignored. */
export const presence = pgTable(
  "presence",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id").notNull(),
    userId: uuid("user_id").notNull(),
    name: text("name").notNull(),
    color: text("color").notNull(),
    isTyping: boolean("is_typing").notNull().default(false),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("presence_doc_user_idx").on(table.documentId, table.userId)],
);

/** Inline conversation on a document. */
export const comments = pgTable("comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  documentId: uuid("document_id").notNull(),
  authorId: uuid("author_id").notNull(),
  authorName: text("author_name").notNull(),
  authorColor: text("author_color").notNull().default("#0f766e"),
  body: text("body").notNull(),
  resolved: boolean("resolved").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
