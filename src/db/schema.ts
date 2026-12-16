import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/** People using SyncSpace — either registered accounts (username + password) or instant guests. */
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    username: text("username"),
    passwordHash: text("password_hash"),
    isGuest: boolean("is_guest").notNull().default(true),
    color: text("color").notNull().default("#0f766e"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_username_idx").on(table.username)],
);

/** Nested folders. parentId = null means root level. */
export const folders = pgTable(
  "folders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    parentId: uuid("parent_id"),
    ownerId: uuid("owner_id").notNull(),
    starred: boolean("starred").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("folders_owner_idx").on(table.ownerId)],
);

/** Documents hold HTML produced by the rich text editor. */
export const documents = pgTable(
  "documents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull().default("Untitled document"),
    content: text("content").notNull().default(""),
    cover: text("cover"),
    icon: text("icon"),
    tags: text("tags").notNull().default(""),
    folderId: uuid("folder_id"),
    ownerId: uuid("owner_id").notNull(),
    starred: boolean("starred").notNull().default(false),
    revision: integer("revision").notNull().default(1),
    updatedById: uuid("updated_by_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("documents_owner_idx").on(table.ownerId)],
);

/** Immutable snapshots written on every meaningful save (version history). */
export const revisions = pgTable(
  "revisions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id").notNull(),
    title: text("title").notNull(),
    content: text("content").notNull(),
    authorId: uuid("author_id"),
    authorName: text("author_name").notNull().default("Someone"),
    label: text("label").notNull().default("autosave"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("revisions_doc_idx").on(table.documentId)],
);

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
    cursorOffset: integer("cursor_offset"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("presence_doc_user_idx").on(table.documentId, table.userId)],
);

/** Inline conversation on a document. */
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id").notNull(),
    authorId: uuid("author_id").notNull(),
    authorName: text("author_name").notNull(),
    authorColor: text("author_color").notNull().default("#0f766e"),
    quote: text("quote"),
    body: text("body").notNull(),
    resolved: boolean("resolved").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("comments_doc_idx").on(table.documentId)],
);

/** Document likes/reactions from workspace owners or share-link guests. */
export const documentLikes = pgTable(
  "document_likes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    documentId: uuid("document_id").notNull(),
    actorKey: text("actor_key").notNull(),
    actorName: text("actor_name").notNull().default("Someone"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("document_likes_doc_actor_idx").on(table.documentId, table.actorKey)],
);
