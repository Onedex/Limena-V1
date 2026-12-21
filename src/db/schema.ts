import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// ============================================================
// 1. USERS, AUTHENTICATION, ROLES & PERMISSIONS
// ============================================================
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash'),
    role: text('role').notNull().default('CUSTOMER'), // Legacy compat: ADMIN | EDITOR | AUTHOR | CUSTOMER | USER
    accountType: text('account_type').notNull().default('CUSTOMER'), // CUSTOMER | WRITER | ADMIN | SUPERADMIN
    accountStatus: text('account_status').notNull().default('ACTIVE'), // PENDING_VERIFICATION | PENDING_INVITATION | INVITATION_SENT | ACTIVE | SUSPENDED | INACTIVE
    emailVerifiedAt: timestamp('email_verified_at'),
    lastLoginAt: timestamp('last_login_at'),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until'),
    twoFactorEnabled: boolean('two_factor_enabled').notNull().default(false),
    twoFactorSecret: text('two_factor_secret'),
    passwordUpdatedAt: timestamp('password_updated_at'),
    requiresReview: boolean('requires_review').notNull().default(false),
    migrationNote: text('migration_note'),
    createdByUserId: integer('created_by_user_id'),
    phone: text('phone'),
    bio: text('bio'),
    bankAccount: text('bank_account'),
    isActive: boolean('is_active').notNull().default(true),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('users_uuid_uidx').on(t.uuid),
    uniqueIndex('users_email_uidx').on(t.email),
    index('users_role_idx').on(t.role),
    index('users_account_type_idx').on(t.accountType),
  ],
);

export const customerProfiles = pgTable(
  'customer_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    customerCode: text('customer_code').notNull().unique(),
    organizationName: text('organization_name'),
    address: text('address'),
    city: text('city'),
    province: text('province'),
    postalCode: text('postal_code'),
    billingAddress: text('billing_address'),
    taxId: text('tax_id'),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('customer_profiles_user_uidx').on(t.userId)],
);

export const writerProfiles = pgTable(
  'writer_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    writerCode: text('writer_code').notNull().unique(),
    penName: text('pen_name').notNull(),
    expertise: text('expertise'),
    genreFocus: text('genre_focus'),
    biography: text('biography'),
    affiliation: text('affiliation'),
    education: text('education'),
    occupation: text('occupation'),
    writingExperience: text('writing_experience'),
    cooperationStatus: text('cooperation_status').notNull().default('CANDIDATE'), // CANDIDATE | ACTIVE | CONTRACTED | SUSPENDED | INACTIVE
    contractStatus: text('contract_status').notNull().default('NONE'),
    royaltyBankName: text('royalty_bank_name'),
    royaltyAccountNumber: text('royalty_account_number'),
    npwp: text('npwp'),
    recruitedByUserId: integer('recruited_by_user_id'),
    activatedAt: timestamp('activated_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('writer_profiles_user_uidx').on(t.userId)],
);

export const adminDepartments = pgTable(
  'admin_departments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // ADMIN_OPERASIONAL | ADMIN_EDITORIAL | ADMIN_PENULIS | ADMIN_KEUANGAN | ADMIN_MARKETING | ADMIN_PRODUKSI
    name: text('name').notNull(),
    description: text('description'),
    defaultPermissionCodes: jsonb('default_permission_codes').$type<string[]>().notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('admin_departments_code_uidx').on(t.code)],
);

export const adminProfiles = pgTable(
  'admin_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    adminCode: text('admin_code').notNull().unique(),
    departmentId: uuid('department_id').references(() => adminDepartments.id),
    departmentCode: text('department_code').notNull(),
    jobTitle: text('job_title'),
    notes: text('notes'),
    invitedByUserId: integer('invited_by_user_id'),
    activatedAt: timestamp('activated_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('admin_profiles_user_uidx').on(t.userId),
    index('admin_profiles_dept_idx').on(t.departmentCode),
  ],
);

export const superadminProfiles = pgTable(
  'superadmin_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    superadminCode: text('superadmin_code').notNull().unique(),
    title: text('title').notNull().default('Principal System Authority'),
    isInitialSetup: boolean('is_initial_setup').notNull().default(false),
    appointedByUserId: integer('appointed_by_user_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('superadmin_profiles_user_uidx').on(t.userId)],
);

export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // ADMIN, EDITOR, AUTHOR, CUSTOMER, USER
    name: text('name').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('roles_code_uidx').on(t.code)],
);

export const permissions = pgTable(
  'permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // e.g., manuscripts:evaluate, invoices:verify
    resource: text('resource').notNull(),
    action: text('action').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('permissions_resource_idx').on(t.resource)],
);

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    roleId: uuid('role_id')
      .references(() => roles.id, { onDelete: 'cascade' })
      .notNull(),
    permissionId: uuid('permission_id')
      .references(() => permissions.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('role_permissions_pair_uidx').on(t.roleId, t.permissionId)],
);

export const adminPermissions = pgTable(
  'admin_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    module: text('module').notNull(),
    action: text('action').notNull(), // VIEW | CREATE | EDIT | DELETE | APPROVE | EXPORT | MANAGE
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('admin_permissions_code_uidx').on(t.code)],
);

export const adminUserPermissions = pgTable(
  'admin_user_permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    permissionCode: text('permission_code').notNull(),
    module: text('module').notNull(),
    action: text('action').notNull(),
    grantedByUserId: integer('granted_by_user_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('admin_user_permissions_pair_uidx').on(t.userId, t.permissionCode),
    index('admin_user_permissions_user_idx').on(t.userId),
  ],
);

export const writerInvitations = pgTable(
  'writer_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    invitationType: text('invitation_type').notNull().default('WRITER'), // WRITER | ADMIN
    email: text('email').notNull(),
    tokenHash: text('token_hash').notNull().unique(),
    status: text('status').notNull().default('INVITATION_SENT'), // PENDING_INVITATION | INVITATION_SENT | ACCEPTED | EXPIRED | REVOKED
    expiresAt: timestamp('expires_at').notNull(),
    sentAt: timestamp('sent_at'),
    acceptedAt: timestamp('accepted_at'),
    revokedAt: timestamp('revoked_at'),
    createdByUserId: integer('created_by_user_id').references(() => users.id),
    departmentCode: text('department_code'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('writer_invitations_token_uidx').on(t.tokenHash),
    index('writer_invitations_user_idx').on(t.userId),
    index('writer_invitations_email_idx').on(t.email),
  ],
);

export const loginSessions = pgTable(
  'login_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    jti: text('jti').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    accountType: text('account_type').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    expiresAt: timestamp('expires_at').notNull(),
    lastSeenAt: timestamp('last_seen_at').defaultNow().notNull(),
    revokedAt: timestamp('revoked_at'),
    revokeReason: text('revoke_reason'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('login_sessions_jti_uidx').on(t.jti),
    index('login_sessions_user_idx').on(t.userId),
  ],
);

export const authTokens = pgTable(
  'auth_tokens',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    tokenType: text('token_type').notNull(), // EMAIL_VERIFY | PASSWORD_RESET | REAUTH_CHALLENGE
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at').notNull(),
    usedAt: timestamp('used_at'),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('auth_tokens_hash_uidx').on(t.tokenHash),
    index('auth_tokens_user_idx').on(t.userId),
  ],
);

// ============================================================
// 2. IMPRINTS, AUTHORS, BOOKS, FORMATS & CATEGORIES
// ============================================================
export const imprints = pgTable(
  'imprints',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // PUSTAKA | KARYA
    name: text('name').notNull(),
    tagline: text('tagline'),
    description: text('description').notNull(),
    accentHex: text('accent_hex').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [uniqueIndex('imprints_code_uidx').on(t.code)],
);

export const authorProfiles = pgTable(
  'author_profiles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    slug: text('slug'),
    penName: text('pen_name').notNull(),
    avatarUrl: text('avatar_url'),
    expertise: text('expertise'),
    biography: text('biography'),
    affiliation: text('affiliation'),
    phone: text('phone'),
    education: text('education'),
    occupation: text('occupation'),
    writingExperience: text('writing_experience'),
    socialLinks: jsonb('social_links').$type<{
      website?: string;
      instagram?: string;
      linkedin?: string;
      x?: string;
      goodreads?: string;
    }>(),
    avatarAssetId: integer('avatar_asset_id'),
    royaltyBankName: text('royalty_bank_name'),
    royaltyAccountNumber: text('royalty_account_number'),
    npwp: text('npwp'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [
    uniqueIndex('author_profiles_user_uidx').on(t.userId),
    index('author_profiles_pen_name_idx').on(t.penName),
    index('author_profiles_slug_idx').on(t.slug),
  ],
);

export const books = pgTable(
  'books',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    imprint: text('imprint').notNull().default('PUSTAKA'),
    authorName: text('author_name').notNull(),
    authorUserId: integer('author_user_id').references(() => users.id),
    category: text('category').notNull(),
    isbn: text('isbn'),
    priceIdr: integer('price_idr').notNull(),
    stock: integer('stock').notNull().default(0),
    pages: integer('pages').notNull().default(200),
    dimensions: text('dimensions').default('14 x 21 cm'),
    publishYear: integer('publish_year').notNull().default(2026),
    coverUrl: text('cover_url'),
    ebookAssetId: integer('ebook_asset_id'),
    ebookUrl: text('ebook_url'),
    synopsis: text('synopsis').notNull(),
    tableOfContents: text('table_of_contents'),
    previewExcerpt: text('preview_excerpt'),
    salesCount: integer('sales_count').notNull().default(0),
    royaltyRatePct: integer('royalty_rate_pct').notNull().default(15),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    deletedAt: timestamp('deleted_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('books_uuid_uidx').on(t.uuid),
    index('books_imprint_idx').on(t.imprint),
    index('books_category_idx').on(t.category),
    index('books_title_idx').on(t.title),
  ],
);

export const bookFormats = pgTable(
  'book_formats',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    formatType: text('format_type').notNull(), // HARDCOVER | PAPERBACK | EPUB | PDF
    isbn: text('isbn'),
    priceIdr: integer('price_idr').notNull(),
    weightGrams: integer('weight_grams').default(350),
    dimensions: text('dimensions'),
    isAvailable: boolean('is_available').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('book_formats_book_idx').on(t.bookId)],
);

export const categories = pgTable(
  'categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [uniqueIndex('categories_slug_uidx').on(t.slug)],
);

export const bookCategories = pgTable(
  'book_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    categoryId: uuid('category_id')
      .references(() => categories.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('book_categories_pair_uidx').on(t.bookId, t.categoryId)],
);

// ============================================================
// 3. SUBMISSIONS, MANUSCRIPTS, VERSIONS & EDITORIAL CURATION
// ============================================================
export const manuscripts = pgTable(
  'manuscripts',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    authorUserId: integer('author_user_id')
      .references(() => users.id)
      .notNull(),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    genre: text('genre').notNull(),
    wordCount: integer('word_count').notNull(),
    pageCount: integer('page_count'),
    manuscriptStatus: text('manuscript_status'), // COMPLETED | DRAFT | IN_PROGRESS | OUTLINE
    writingHistory: text('writing_history'),
    synopsis: text('synopsis').notNull(),
    targetAudience: text('target_audience'),
    proposalAssetId: integer('proposal_asset_id'),
    manuscriptAssetId: integer('manuscript_asset_id'),
    referenceAssetId: integer('reference_asset_id'),
    originalityConfirmed: boolean('originality_confirmed').notNull().default(false),
    dataProcessingConsent: boolean('data_processing_consent').notNull().default(false),
    submissionRightsConfirmed: boolean('submission_rights_confirmed').notNull().default(false),
    status: text('status').notNull().default('SUBMITTED'),
    currentImprint: text('current_imprint').notNull().default('PUSTAKA'), // PUSTAKA | KARYA
    reviewCycle: integer('review_cycle').notNull().default(1),
    grade: text('grade'), // A | B | C | D
    editorialScore: integer('editorial_score'),
    editorialNotes: text('editorial_notes'),
    publicEditorNotes: text('public_editor_notes'),
    adminNotes: text('admin_notes'),
    latestRecommendation: text('latest_recommendation'),
    evaluatedByUserId: integer('evaluated_by_user_id').references(() => users.id),
    evaluatedAt: timestamp('evaluated_at'),
    authorConsentStatus: text('author_consent_status').notNull().default('NONE'),
    authorConsentAt: timestamp('author_consent_at'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('manuscripts_uuid_uidx').on(t.uuid),
    index('manuscripts_author_idx').on(t.authorUserId),
    index('manuscripts_status_idx').on(t.status),
  ],
);

export const submissions = pgTable(
  'submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    authorUserId: integer('author_user_id')
      .references(() => users.id)
      .notNull(),
    imprintCode: text('imprint_code').notNull().default('PUSTAKA'),
    trackingNumber: text('tracking_number').notNull().unique(),
    submissionType: text('submission_type').notNull().default('NEW'), // NEW | REVISION
    currentStage: text('current_stage').notNull().default('SUBMITTED'),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [
    index('submissions_ms_idx').on(t.manuscriptId),
    index('submissions_author_idx').on(t.authorUserId),
  ],
);

export const fileAssets = pgTable(
  'file_assets',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    storageProvider: text('storage_provider').notNull(), // s3 | local-object-store
    bucket: text('bucket').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    originalName: text('original_name').notNull(),
    mimeType: text('mime_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id),
    entityType: text('entity_type').notNull(),
    entityId: integer('entity_id'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('file_assets_uuid_uidx').on(t.uuid),
    index('file_assets_entity_idx').on(t.entityType, t.entityId),
  ],
);

export const manuscriptVersions = pgTable(
  'manuscript_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    versionNumber: integer('version_number').notNull().default(1),
    fileAssetId: integer('file_asset_id').references(() => fileAssets.id),
    wordCount: integer('word_count').notNull(),
    pageCount: integer('page_count'),
    changeSummary: text('change_summary'),
    authorResponse: text('author_response'),
    revisionStatus: text('revision_status').notNull().default('SUBMITTED'), // SUBMITTED | UNDER_REVIEW | ACCEPTED | NEEDS_REVISION
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('ms_versions_ms_idx').on(t.manuscriptId)],
);

export const manuscriptStatusHistory = pgTable(
  'manuscript_status_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    actorLabel: text('actor_label'),
    note: text('note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('ms_status_history_ms_idx').on(t.manuscriptId)],
);

export const editorialReviews = pgTable(
  'editorial_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    reviewerUserId: integer('reviewer_user_id')
      .references(() => users.id)
      .notNull(),
    substanceScore: integer('substance_score').notNull().default(0),
    structureScore: integer('structure_score').notNull(),
    originalityScore: integer('originality_score').notNull(),
    marketScore: integer('market_score').notNull(),
    readinessScore: integer('readiness_score').notNull().default(0),
    overallScore: integer('overall_score').notNull(),
    weightedScoreDecimal: text('weighted_score_decimal'),
    recommendation: text('recommendation'), // ACCEPT_PUSTAKA | OFFER_KARYA | REQUEST_REVISION | REJECT
    reviewCycle: integer('review_cycle').notNull().default(1),
    weightsSnapshot: jsonb('weights_snapshot').$type<{
      substance: number;
      structure: number;
      originality: number;
      market: number;
      readiness: number;
    }>(),
    reviewNotes: text('review_notes').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('editorial_reviews_ms_idx').on(t.manuscriptId)],
);

export const editorialDecisions = pgTable(
  'editorial_decisions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    decidedByUserId: integer('decided_by_user_id')
      .references(() => users.id)
      .notNull(),
    grade: text('grade').notNull(), // A | B | C | D
    suggestedGrade: text('suggested_grade'),
    finalScore: integer('final_score'),
    previousStatus: text('previous_status'),
    newStatus: text('new_status'),
    previousGrade: text('previous_grade'),
    decisionReason: text('decision_reason'),
    overrideReason: text('override_reason'),
    reviewCycle: integer('review_cycle').notNull().default(1),
    decisionSummary: text('decision_summary').notNull(),
    requiresAuthorConsent: boolean('requires_author_consent').notNull().default(false),
    authorConsentStatus: text('author_consent_status').notNull().default('NONE'),
    decidedAt: timestamp('decided_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('editorial_decisions_ms_idx').on(t.manuscriptId)],
);

export const editorialNotes = pgTable(
  'editorial_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    authorUserId: integer('author_user_id')
      .references(() => users.id)
      .notNull(),
    visibility: text('visibility').notNull(), // INTERNAL_EDITOR | AUTHOR_FACING | ADMIN_ONLY
    content: text('content').notNull(),
    reviewCycle: integer('review_cycle').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('editorial_notes_ms_idx').on(t.manuscriptId),
    index('editorial_notes_visibility_idx').on(t.visibility),
  ],
);

export const editorialAuditLogs = pgTable(
  'editorial_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' }),
    actorUserId: integer('actor_user_id')
      .references(() => users.id)
      .notNull(),
    actorName: text('actor_name').notNull(),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    previousStatus: text('previous_status'),
    newStatus: text('new_status'),
    previousGrade: text('previous_grade'),
    newGrade: text('new_grade'),
    previousScore: integer('previous_score'),
    newScore: integer('new_score'),
    reason: text('reason').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('editorial_audit_ms_idx').on(t.manuscriptId),
    index('editorial_audit_actor_idx').on(t.actorUserId),
  ],
);

export const imprintTransfers = pgTable(
  'imprint_transfers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    manuscriptId: integer('manuscript_id')
      .references(() => manuscripts.id, { onDelete: 'cascade' })
      .notNull(),
    fromImprint: text('from_imprint').notNull(), // PUSTAKA | KARYA
    toImprint: text('to_imprint').notNull(), // PUSTAKA | KARYA
    reason: text('reason').notNull(),
    documentationNote: text('documentation_note').notNull(),
    status: text('status').notNull().default('PENDING_APPROVAL'), // PENDING_APPROVAL | APPROVED | REJECTED
    requestedByUserId: integer('requested_by_user_id')
      .references(() => users.id)
      .notNull(),
    approvedByUserId: integer('approved_by_user_id').references(() => users.id),
    decisionNote: text('decision_note'),
    approvedAt: timestamp('approved_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('imprint_transfers_ms_idx').on(t.manuscriptId)],
);

// ============================================================
// 4. LIMENA KARYA: SERVICES, PACKAGES, REQUESTS, QUOTATIONS, CONTRACTS
// ============================================================
export const servicesCatalog = pgTable('services_catalog', {
  id: serial('id').primaryKey(),
  uuid: uuid('uuid').defaultRandom().notNull(),
  slug: text('slug').notNull().unique(),
  code: text('code').notNull(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  summary: text('summary').notNull(),
  deliverables: text('deliverables').notNull(),
  scopeItems: jsonb('scope_items').$type<string[]>(),
  processSteps: jsonb('process_steps').$type<Array<{ step: string; detail: string }>>(),
  requirementsList: jsonb('requirements_list').$type<string[]>(),
  faqs: jsonb('faqs').$type<Array<{ question: string; answer: string }>>(),
  basePriceIdr: integer('base_price_idr').notNull(),
  estimatedDays: integer('estimated_days').notNull(),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const servicePackages = pgTable(
  'service_packages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceId: integer('service_id')
      .references(() => servicesCatalog.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    tier: text('tier').notNull(), // STANDARD | PROFESSIONAL | INSTITUTIONAL
    priceIdr: integer('price_idr').notNull(),
    turnaroundDays: integer('turnaround_days').notNull(),
    featuresSummary: text('features_summary').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('service_packages_service_idx').on(t.serviceId)],
);

export const serviceAddons = pgTable(
  'service_addons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceId: integer('service_id').references(() => servicesCatalog.id, {
      onDelete: 'cascade',
    }),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull(),
    priceIdr: integer('price_idr').notNull(),
    estimatedDays: integer('estimated_days').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('service_addons_service_idx').on(t.serviceId)],
);

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    organizationName: text('organization_name'),
    billingAddress: text('billing_address'),
    taxId: text('tax_id'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [uniqueIndex('customers_user_uidx').on(t.userId)],
);

export const serviceRequests = pgTable(
  'service_requests',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    customerUserId: integer('customer_user_id')
      .references(() => users.id)
      .notNull(),
    serviceId: integer('service_id')
      .references(() => servicesCatalog.id)
      .notNull(),
    packageId: uuid('package_id').references(() => servicePackages.id),
    selectedAddonIds: jsonb('selected_addon_ids').$type<string[]>(),
    sourceManuscriptId: integer('source_manuscript_id').references(
      () => manuscripts.id,
    ),
    contactName: text('contact_name'),
    contactEmail: text('contact_email'),
    contactPhone: text('contact_phone'),
    projectTitle: text('project_title').notNull(),
    requirements: text('requirements').notNull(),
    targetOutcome: text('target_outcome'),
    wordCountEstimate: integer('word_count_estimate'),
    pageCountEstimate: integer('page_count_estimate'),
    referencesText: text('references_text'),
    supportingFileAssetId: integer('supporting_file_asset_id'),
    targetDeadline: text('target_deadline'),
    ghostwritingBrief: jsonb('ghostwriting_brief').$type<{
      bookIdea?: string;
      targetAudience?: string;
      writingGoal?: string;
      interviewNeeded?: boolean;
      interviewNotes?: string;
      references?: string;
      targetWordCount?: number;
      researchNeeded?: boolean;
      researchNotes?: string;
    }>(),
    workflowStage: text('workflow_stage').notNull().default('REQUEST'),
    status: text('status').notNull().default('REQUESTED'),
    adminNotes: text('admin_notes'),
    deletedAt: timestamp('deleted_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('service_requests_uuid_uidx').on(t.uuid),
    index('service_requests_customer_idx').on(t.customerUserId),
    index('service_requests_status_idx').on(t.status),
  ],
);

export const serviceWorkflowLogs = pgTable(
  'service_workflow_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceRequestId: integer('service_request_id')
      .references(() => serviceRequests.id, { onDelete: 'cascade' })
      .notNull(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    actorLabel: text('actor_label').notNull(),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    stage: text('stage').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('service_workflow_logs_sr_idx').on(t.serviceRequestId)],
);

export const quotations = pgTable(
  'quotations',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    serviceRequestId: integer('service_request_id')
      .references(() => serviceRequests.id)
      .notNull(),
    subtotalIdr: integer('subtotal_idr'),
    discountIdr: integer('discount_idr').notNull().default(0),
    discountNote: text('discount_note'),
    amountIdr: integer('amount_idr').notNull(),
    scopeSummary: text('scope_summary').notNull(),
    adminNotes: text('admin_notes'),
    estimatedDays: integer('estimated_days').notNull(),
    validUntil: text('valid_until').notNull(),
    revisionNumber: integer('revision_number').notNull().default(1),
    status: text('status').notNull().default('SENT'),
    customerNotes: text('customer_notes'),
    sentAt: timestamp('sent_at'),
    respondedAt: timestamp('responded_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('quotations_sr_idx').on(t.serviceRequestId)],
);

export const quotationItems = pgTable(
  'quotation_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    quotationId: integer('quotation_id')
      .references(() => quotations.id, { onDelete: 'cascade' })
      .notNull(),
    itemType: text('item_type').notNull().default('SERVICE'), // SERVICE | PACKAGE | ADDON | FEE
    description: text('description').notNull(),
    quantity: integer('quantity').notNull().default(1),
    unitPriceIdr: integer('unit_price_idr').notNull(),
    subtotalIdr: integer('subtotal_idr').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('quotation_items_quo_idx').on(t.quotationId)],
);

export const clientProjects = pgTable(
  'client_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    serviceRequestId: integer('service_request_id')
      .references(() => serviceRequests.id)
      .notNull(),
    customerUserId: integer('customer_user_id')
      .references(() => users.id)
      .notNull(),
    title: text('title').notNull(),
    status: text('status').notNull().default('ACTIVE'),
    progressStage: text('progress_stage').notNull().default('BRIEF'), // BRIEF | PREPARATION | EXECUTION | INTERNAL_REVIEW | CLIENT_REVISION | FINALIZATION | HANDOVER
    progressPct: integer('progress_pct').notNull().default(10),
    briefSummary: text('brief_summary'),
    revisionLimit: integer('revision_limit').notNull().default(2),
    revisionsUsed: integer('revisions_used').notNull().default(0),
    clientApprovedAt: timestamp('client_approved_at'),
    startedAt: timestamp('started_at'),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('client_projects_customer_idx').on(t.customerUserId)],
);

export const projectDocuments = pgTable(
  'project_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => clientProjects.id, { onDelete: 'cascade' })
      .notNull(),
    fileAssetId: integer('file_asset_id')
      .references(() => fileAssets.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull().default('BRIEF'), // BRIEF | REFERENCE | REVISION | DRAFT | OTHER
    title: text('title').notNull(),
    notes: text('notes'),
    uploadedByUserId: integer('uploaded_by_user_id')
      .references(() => users.id)
      .notNull(),
    uploadedByRole: text('uploaded_by_role').notNull().default('CUSTOMER'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('project_documents_project_idx').on(t.projectId)],
);

export const projectMessages = pgTable(
  'project_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => clientProjects.id, { onDelete: 'cascade' })
      .notNull(),
    authorUserId: integer('author_user_id')
      .references(() => users.id)
      .notNull(),
    authorName: text('author_name').notNull(),
    authorRole: text('author_role').notNull(),
    messageType: text('message_type').notNull().default('COMMENT'), // BRIEF | COMMENT | REVISION | APPROVAL | SYSTEM
    body: text('body').notNull(),
    attachmentAssetId: integer('attachment_asset_id').references(() => fileAssets.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('project_messages_project_idx').on(t.projectId)],
);

export const projectDeliverables = pgTable(
  'project_deliverables',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    projectId: uuid('project_id')
      .references(() => clientProjects.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    versionLabel: text('version_label').notNull().default('v1.0'),
    stage: text('stage').notNull().default('INTERNAL_REVIEW'),
    description: text('description'),
    fileAssetId: integer('file_asset_id').references(() => fileAssets.id),
    status: text('status').notNull().default('PENDING_APPROVAL'), // PENDING_APPROVAL | APPROVED | REVISION_REQUESTED
    revisionRound: integer('revision_round').notNull().default(0),
    customerFeedback: text('customer_feedback'),
    uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id),
    respondedAt: timestamp('responded_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('project_deliverables_project_idx').on(t.projectId)],
);

export const contracts = pgTable(
  'contracts',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    type: text('type').notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    manuscriptId: integer('manuscript_id').references(() => manuscripts.id),
    serviceRequestId: integer('service_request_id').references(
      () => serviceRequests.id,
    ),
    quotationId: integer('quotation_id').references(() => quotations.id),
    title: text('title').notNull(),
    termsSummary: text('terms_summary').notNull(),
    isGhostwriting: boolean('is_ghostwriting').notNull().default(false),
    contractClauses: jsonb('contract_clauses').$type<{
      scope: string;
      rightsAndObligations: string;
      timeline: string;
      fees: string;
      paymentTerms: string;
      revisionTerms: string;
      confidentiality: string;
      termination: string;
      ghostwriting?: {
        copyrightHolder: string;
        copyrightTransferMode:
          | 'EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT'
          | 'SHARED_LICENSE_NEGOTIATED'
          | 'RETAINED_BY_WRITER_UNTIL_AGREED';
        manuscriptOwnership: string;
        authorCredit: string;
        confidentialityDetail: string;
        clientMaterialUsage: string;
        revisionLimit: string;
        paymentSchedule: string;
        terminationTerms: string;
      };
    }>(),
    copyrightTransferAgreed: boolean('copyright_transfer_agreed')
      .notNull()
      .default(false),
    publishingOfferSummary: text('publishing_offer_summary'),
    royaltyPct: integer('royalty_pct'),
    totalValueIdr: integer('total_value_idr'),
    versionNumber: integer('version_number').notNull().default(1),
    approvalStatus: text('approval_status').notNull().default('PENDING'), // PENDING | APPROVED | REVISION_REQUESTED | SIGNED
    authorApprovedAt: timestamp('author_approved_at'),
    authorNotes: text('author_notes'),
    customerSignedName: text('customer_signed_name'),
    customerSignatureNote: text('customer_signature_note'),
    customerSignedAt: timestamp('customer_signed_at'),
    adminApprovedByUserId: integer('admin_approved_by_user_id').references(
      () => users.id,
    ),
    adminApprovedAt: timestamp('admin_approved_at'),
    status: text('status').notNull().default('ACTIVE'),
    signedAt: timestamp('signed_at'),
    deletedAt: timestamp('deleted_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('contracts_user_idx').on(t.userId)],
);

export const contractVersions = pgTable(
  'contract_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    contractId: integer('contract_id')
      .references(() => contracts.id, { onDelete: 'cascade' })
      .notNull(),
    versionNumber: integer('version_number').notNull().default(1),
    title: text('title').notNull(),
    termsSummary: text('terms_summary').notNull(),
    contractClauses: jsonb('contract_clauses').$type<{
      scope: string;
      rightsAndObligations: string;
      timeline: string;
      fees: string;
      paymentTerms: string;
      revisionTerms: string;
      confidentiality: string;
      termination: string;
      ghostwriting?: {
        copyrightHolder: string;
        copyrightTransferMode:
          | 'EXPLICIT_WRITTEN_TRANSFER_AFTER_FULL_PAYMENT'
          | 'SHARED_LICENSE_NEGOTIATED'
          | 'RETAINED_BY_WRITER_UNTIL_AGREED';
        manuscriptOwnership: string;
        authorCredit: string;
        confidentialityDetail: string;
        clientMaterialUsage: string;
        revisionLimit: string;
        paymentSchedule: string;
        terminationTerms: string;
      };
    }>(),
    totalValueIdr: integer('total_value_idr'),
    approvalStatus: text('approval_status').notNull().default('PENDING'),
    changeNote: text('change_note'),
    createdByUserId: integer('created_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('contract_versions_contract_idx').on(t.contractId)],
);

// ============================================================
// 5. BOOKSTORE CARTS, ORDERS, PAYMENTS, INVOICES & SHIPMENTS
// ============================================================
export const carts = pgTable(
  'carts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | CHECKED_OUT
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('carts_user_idx').on(t.userId)],
);

export const cartItems = pgTable(
  'cart_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    cartId: uuid('cart_id')
      .references(() => carts.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id)
      .notNull(),
    quantity: integer('quantity').notNull().default(1),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('cart_items_pair_uidx').on(t.cartId, t.bookId)],
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    recipientName: text('recipient_name').notNull(),
    phone: text('phone').notNull(),
    shippingAddress: text('shipping_address').notNull(),
    totalIdr: integer('total_idr').notNull(),
    status: text('status').notNull().default('PENDING_PAYMENT'),
    deletedAt: timestamp('deleted_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('orders_uuid_uidx').on(t.uuid),
    index('orders_user_idx').on(t.userId),
    index('orders_status_idx').on(t.status),
  ],
);

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id)
    .notNull(),
  bookId: integer('book_id')
    .references(() => books.id)
    .notNull(),
  quantity: integer('quantity').notNull(),
  unitPriceIdr: integer('unit_price_idr').notNull(),
  subtotalIdr: integer('subtotal_idr').notNull(),
});

export const invoices = pgTable(
  'invoices',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    sourceType: text('source_type').notNull(),
    serviceRequestId: integer('service_request_id').references(
      () => serviceRequests.id,
    ),
    orderId: integer('order_id').references(() => orders.id),
    amountIdr: integer('amount_idr').notNull(),
    status: text('status').notNull().default('UNPAID'),
    paymentMethod: text('payment_method'),
    paymentReference: text('payment_reference'),
    paymentProofAssetId: integer('payment_proof_asset_id'),
    paidAt: timestamp('paid_at'),
    verifiedByUserId: integer('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at'),
    dueDate: text('due_date').notNull(),
    deletedAt: timestamp('deleted_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('invoices_uuid_uidx').on(t.uuid),
    index('invoices_user_idx').on(t.userId),
    index('invoices_status_idx').on(t.status),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    invoiceId: integer('invoice_id')
      .references(() => invoices.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => users.id)
      .notNull(),
    amountIdr: integer('amount_idr').notNull(),
    method: text('method').notNull(),
    referenceCode: text('reference_code'),
    proofAssetId: integer('proof_asset_id').references(() => fileAssets.id),
    status: text('status').notNull().default('SUBMITTED'), // SUBMITTED | VERIFIED | REJECTED
    verifiedByUserId: integer('verified_by_user_id').references(() => users.id),
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('payments_invoice_idx').on(t.invoiceId)],
);

export const paymentEvents = pgTable(
  'payment_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    paymentId: uuid('payment_id')
      .references(() => payments.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(), // CREATED | PROOF_UPLOADED | VERIFIED | REJECTED
    actorUserId: integer('actor_user_id').references(() => users.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('payment_events_payment_idx').on(t.paymentId)],
);

export const shipments = pgTable(
  'shipments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: integer('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    courier: text('courier').notNull().default('JNE Reguler'),
    trackingNumber: text('tracking_number'),
    status: text('status').notNull().default('PREPARING'), // PREPARING | SHIPPED | DELIVERED
    shippedAt: timestamp('shipped_at'),
    deliveredAt: timestamp('delivered_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('shipments_order_idx').on(t.orderId)],
);

// ============================================================
// 6. PRODUCTION PROJECTS & TASKS
// ============================================================
export const productionJobs = pgTable(
  'production_jobs',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    code: text('code').notNull().unique(),
    title: text('title').notNull(),
    imprint: text('imprint').notNull(),
    manuscriptId: integer('manuscript_id').references(() => manuscripts.id),
    serviceRequestId: integer('service_request_id').references(
      () => serviceRequests.id,
    ),
    ownerUserId: integer('owner_user_id')
      .references(() => users.id)
      .notNull(),
    stage: text('stage').notNull().default('EDITING'),
    progressPct: integer('progress_pct').notNull().default(15),
    isbnAssigned: text('isbn_assigned'),
    printRun: integer('print_run'),
    targetPublishDate: text('target_publish_date'),
    publicationStatus: text('publication_status').notNull().default('IN_PRODUCTION'), // IN_PRODUCTION | PROOF_REVIEW | PRINTING | PUBLISHED
    scheduleMilestones: jsonb('schedule_milestones').$type<
      Array<{ stage: string; label: string; targetDate: string; status: string }>
    >(),
    stageWorkflow: jsonb('stage_workflow').$type<
      Array<{
        key: string;
        label: string;
        order: number;
        picUserId: number | null;
        picName: string | null;
        deadline: string | null;
        status: string;
        notes: string;
        files: Array<{
          id: string;
          fileAssetId: number | null;
          name: string;
          url: string;
          uploadedBy: string;
          uploadedAt: string;
        }>;
        comments: Array<{
          id: string;
          authorName: string;
          body: string;
          createdAt: string;
        }>;
        approval: {
          status: 'PENDING' | 'APPROVED' | 'REJECTED';
          approvedBy: string | null;
          note: string | null;
          decidedAt: string | null;
        };
        activityHistory: Array<{
          id: string;
          action: string;
          actorName: string;
          detail: string;
          createdAt: string;
        }>;
      }>
    >(),
    notes: text('notes'),
    deletedAt: timestamp('deleted_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('production_jobs_uuid_uidx').on(t.uuid),
    index('production_jobs_owner_idx').on(t.ownerUserId),
  ],
);

export const productionProofs = pgTable(
  'production_proofs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productionJobId: integer('production_job_id')
      .references(() => productionJobs.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    versionLabel: text('version_label').notNull().default('v1'),
    fileAssetId: integer('file_asset_id').references(() => fileAssets.id),
    notes: text('notes'),
    status: text('status').notNull().default('PENDING_APPROVAL'), // PENDING_APPROVAL | APPROVED | CHANGES_REQUESTED
    authorFeedback: text('author_feedback'),
    respondedAt: timestamp('responded_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('production_proofs_job_idx').on(t.productionJobId)],
);

export const productionTasks = pgTable(
  'production_tasks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productionJobId: integer('production_job_id')
      .references(() => productionJobs.id, { onDelete: 'cascade' })
      .notNull(),
    stage: text('stage').notNull(),
    title: text('title').notNull(),
    assigneeUserId: integer('assignee_user_id').references(() => users.id),
    status: text('status').notNull().default('TODO'), // TODO | IN_PROGRESS | DONE
    dueDate: text('due_date'),
    description: text('description'),
    fileAssetId: integer('file_asset_id').references(() => fileAssets.id),
    fileName: text('file_name'),
    fileUrl: text('file_url'),
    comments: jsonb('comments').$type<
      Array<{
        id: string;
        authorName: string;
        body: string;
        createdAt: string;
      }>
    >(),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('production_tasks_job_idx').on(t.productionJobId)],
);

// ============================================================
// 7. INVENTORY, SALES CHANNELS, MARKETPLACE ORDERS & ROYALTIES
// ============================================================
export const inventoryMovements = pgTable(
  'inventory_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    movementType: text('movement_type').notNull(), // PRINT_IN | ORDER_OUT | ADJUSTMENT
    quantityDelta: integer('quantity_delta').notNull(),
    referenceCode: text('reference_code'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('inventory_movements_book_idx').on(t.bookId)],
);

export const salesChannels = pgTable(
  'sales_channels',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(), // LIMENA_WEB | GRAMEDIA | TOKOPEDIA | B2B_DIRECT
    name: text('name').notNull(),
    channelType: text('channel_type').notNull(), // DIRECT | MARKETPLACE | DISTRIBUTOR
    commissionPct: integer('commission_pct').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('sales_channels_code_uidx').on(t.code)],
);

export const marketplaceOrders = pgTable(
  'marketplace_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    channelId: uuid('channel_id')
      .references(() => salesChannels.id)
      .notNull(),
    externalOrderRef: text('external_order_ref').notNull(),
    bookId: integer('book_id')
      .references(() => books.id)
      .notNull(),
    quantity: integer('quantity').notNull(),
    grossAmountIdr: integer('gross_amount_idr').notNull(),
    orderDate: text('order_date').notNull(),
    status: text('status').notNull().default('SETTLED'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('marketplace_orders_channel_idx').on(t.channelId)],
);

export const bookChannelListings = pgTable(
  'book_channel_listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    channelId: uuid('channel_id')
      .references(() => salesChannels.id, { onDelete: 'cascade' })
      .notNull(),
    externalUrl: text('external_url'),
    channelPriceIdr: integer('channel_price_idr'),
    isListed: boolean('is_listed').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('book_channel_listings_pair_uidx').on(t.bookId, t.channelId)],
);

export const royaltyLedger = pgTable(
  'royalty_ledger',
  {
    id: serial('id').primaryKey(),
    uuid: uuid('uuid').defaultRandom().notNull(),
    bookId: integer('book_id')
      .references(() => books.id)
      .notNull(),
    authorUserId: integer('author_user_id').references(() => users.id),
    orderId: integer('order_id').references(() => orders.id),
    periodMonth: text('period_month').notNull(),
    bookFormat: text('book_format').notNull().default('PAPERBACK'), // PAPERBACK | HARDCOVER | EPUB | PDF
    calculationBasis: text('calculation_basis')
      .notNull()
      .default('Harga Jual Bersih'),
    unitsSold: integer('units_sold').notNull(),
    grossRevenueIdr: integer('gross_revenue_idr').notNull(),
    royaltyPct: integer('royalty_pct').notNull(),
    grossRoyaltyIdr: integer('gross_royalty_idr'),
    contractDeductionIdr: integer('contract_deduction_idr').notNull().default(0),
    contractDeductionNote: text('contract_deduction_note'),
    royaltyAmountIdr: integer('royalty_amount_idr').notNull(),
    contractId: integer('contract_id').references(() => contracts.id),
    payoutStatus: text('payout_status').notNull().default('ACCRUED'),
    payoutMethod: text('payout_method'),
    payoutReference: text('payout_reference'),
    paidAt: timestamp('paid_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('royalty_ledger_author_idx').on(t.authorUserId)],
);

export const royaltyStatements = pgTable(
  'royalty_statements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    authorUserId: integer('author_user_id')
      .references(() => users.id)
      .notNull(),
    periodLabel: text('period_label').notNull(),
    totalUnits: integer('total_units').notNull(),
    totalDeductionIdr: integer('total_deduction_idr').notNull().default(0),
    totalRoyaltyIdr: integer('total_royalty_idr').notNull(),
    netRoyaltyIdr: integer('net_royalty_idr'),
    status: text('status').notNull().default('ISSUED'), // DRAFT | ISSUED | PAID
    paymentMethod: text('payment_method'),
    paymentReference: text('payment_reference'),
    paymentHistory: jsonb('payment_history').$type<
      Array<{
        id: string;
        amountIdr: number;
        method: string;
        reference: string | null;
        note: string | null;
        paidAt: string;
      }>
    >(),
    paidAt: timestamp('paid_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('royalty_statements_author_idx').on(t.authorUserId)],
);

// ============================================================
// 8. CMS ARTICLES, NOTIFICATIONS & AUDIT LOGS
// ============================================================
export const articles = pgTable(
  'articles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull(),
    body: text('body').notNull(),
    category: text('category').notNull().default('Esai Redaksi'),
    imprintCode: text('imprint_code').default('PUSTAKA'),
    authorUserId: integer('author_user_id').references(() => users.id),
    coverAssetId: integer('cover_asset_id').references(() => fileAssets.id),
    coverImageUrl: text('cover_image_url'),
    readMinutes: integer('read_minutes').notNull().default(5),
    isFeatured: boolean('is_featured').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(false),
    publishedAt: timestamp('published_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
    deletedAt: timestamp('deleted_at'),
  },
  (t) => [
    uniqueIndex('articles_slug_uidx').on(t.slug),
    index('articles_published_idx').on(t.isPublished),
  ],
);

export const newsletterSubscribers = pgTable(
  'newsletter_subscribers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull().unique(),
    name: text('name'),
    status: text('status').notNull().default('ACTIVE'),
    source: text('source').notNull().default('HOMEPAGE'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('newsletter_subscribers_email_uidx').on(t.email)],
);

export const contactInquiries = pgTable(
  'contact_inquiries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    topic: text('topic').notNull().default('UMUM'),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('NEW'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [index('contact_inquiries_status_idx').on(t.status)],
);

export const articleCategories = pgTable(
  'article_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    name: text('name').notNull(),
    description: text('description'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('article_categories_slug_uidx').on(t.slug)],
);

export const cmsBanners = pgTable('cms_banners', {
  id: uuid('id').defaultRandom().primaryKey(),
  title: text('title').notNull(),
  subtitle: text('subtitle'),
  placement: text('placement').notNull().default('HOMEPAGE_TOP'), // HOMEPAGE_TOP | CATALOG | PROMO
  imageUrl: text('image_url'),
  ctaLabel: text('cta_label'),
  ctaTo: text('cta_to'),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const cmsFaqs = pgTable('cms_faqs', {
  id: uuid('id').defaultRandom().primaryKey(),
  category: text('category').notNull().default('Umum'),
  question: text('question').notNull(),
  answer: text('answer').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteMenus = pgTable('site_menus', {
  id: uuid('id').defaultRandom().primaryKey(),
  location: text('location').notNull().default('HEADER'), // HEADER | FOOTER
  label: text('label').notNull(),
  url: text('url').notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  key: text('key').primaryKey(), // homepage | company_info | system_settings
  value: jsonb('value').$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    linkPath: text('link_path'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('notifications_user_idx').on(t.userId)],
);

export const vouchers = pgTable(
  'vouchers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    discountType: text('discount_type').notNull().default('PERCENTAGE'), // PERCENTAGE | FIXED
    discountValue: integer('discount_value').notNull(),
    minOrderAmountIdr: integer('min_order_amount_idr').notNull().default(0),
    maxDiscountAmountIdr: integer('max_discount_amount_idr'),
    quota: integer('quota').notNull().default(100),
    usedCount: integer('used_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    expiresAt: text('expires_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('vouchers_code_uidx').on(t.code)],
);

export const ebookDownloads = pgTable(
  'ebook_downloads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    bookId: integer('book_id')
      .references(() => books.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: integer('order_id').references(() => orders.id),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at').notNull(),
    downloadCount: integer('download_count').notNull().default(0),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [index('ebook_downloads_user_idx').on(t.userId)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id),
    action: text('action').notNull(), // e.g., MANUSCRIPT_EVALUATE, INVOICE_VERIFY, ROLE_UPDATE
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    ipAddress: text('ip_address'),
    metadata: jsonb('metadata'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (t) => [
    index('audit_logs_actor_idx').on(t.actorUserId),
    index('audit_logs_entity_idx').on(t.entityType, t.entityId),
  ],
);

// ============================================================
// 9. MASTER PROMPT 2: CONSULTATIONS, SUPPORT, SCOUTING, ASSIGNMENTS, CERTIFICATES & FINANCE
// ============================================================
export const customerConsultations = pgTable(
  'customer_consultations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    customerUserId: integer('customer_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    manuscriptType: text('manuscript_type').notNull(), // Non-fiksi | Fiksi | Akademik | Biografi | Korporat | Lainnya
    publishingNeed: text('publishing_need').notNull(), // Terbit Penuh | Ghostwriting | Editing & Layout | Cetak & ISBN | Lainnya
    pageCountEstimate: integer('page_count_estimate'),
    message: text('message').notNull(),
    adminReply: text('admin_reply'),
    repliedByUserId: integer('replied_by_user_id').references(() => users.id),
    repliedAt: timestamp('replied_at'),
    status: text('status').notNull().default('NEW'), // NEW | IN_REVIEW | REPLIED | CONVERTED | CLOSED
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('customer_consultations_cust_idx').on(t.customerUserId),
    index('customer_consultations_status_idx').on(t.status),
  ],
);

export const supportMessages = pgTable(
  'support_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    customerUserId: integer('customer_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    category: text('category').notNull().default('GENERAL'), // GENERAL | ORDER | PAYMENT | TECHNICAL
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    adminReply: text('admin_reply'),
    repliedByUserId: integer('replied_by_user_id').references(() => users.id),
    repliedAt: timestamp('replied_at'),
    status: text('status').notNull().default('OPEN'), // OPEN | REPLIED | CLOSED
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('support_messages_cust_idx').on(t.customerUserId),
    index('support_messages_status_idx').on(t.status),
  ],
);

export const writerScouting = pgTable(
  'writer_scouting',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    customerUserId: integer('customer_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    serviceRequestId: integer('service_request_id').references(() => serviceRequests.id),
    sourceProjectTitle: text('source_project_title').notNull(),
    writingSampleNotes: text('writing_sample_notes'),
    evaluationScore: integer('evaluation_score'),
    evaluationNotes: text('evaluation_notes'),
    evaluatedByUserId: integer('evaluated_by_user_id').references(() => users.id),
    offerTitle: text('offer_title'),
    offerSummary: text('offer_summary'),
    offeredCompensationIdr: integer('offered_compensation_idr'),
    offeredByUserId: integer('offered_by_user_id').references(() => users.id),
    offeredAt: timestamp('offered_at'),
    customerResponseNote: text('customer_response_note'),
    respondedAt: timestamp('responded_at'),
    status: text('status').notNull().default('IDENTIFIED'), // IDENTIFIED | UNDER_REVIEW | EVALUATED | OFFERED | ACCEPTED | REJECTED | ACTIVE_WRITER | INACTIVE_WRITER
    convertedWriterUserId: integer('converted_writer_user_id').references(() => users.id),
    createdByUserId: integer('created_by_user_id').references(() => users.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('writer_scouting_cust_idx').on(t.customerUserId),
    index('writer_scouting_status_idx').on(t.status),
  ],
);

export const writerAssignments = pgTable(
  'writer_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    writerUserId: integer('writer_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    assignedByUserId: integer('assigned_by_user_id').references(() => users.id),
    serviceRequestId: integer('service_request_id').references(() => serviceRequests.id),
    productionJobId: integer('production_job_id').references(() => productionJobs.id),
    manuscriptId: integer('manuscript_id').references(() => manuscripts.id),
    title: text('title').notNull(),
    projectCategory: text('project_category').notNull().default('GHOSTWRITING'), // GHOSTWRITING | EDITING | RESEARCH | BOOK_PROJECT | ARTICLE
    brief: text('brief').notNull(),
    targetWordCount: integer('target_word_count'),
    targetPageCount: integer('target_page_count'),
    deadline: text('deadline'),
    honorariumIdr: integer('honorarium_idr').notNull().default(0),
    commissionPct: integer('commission_pct').notNull().default(0),
    commissionAmountIdr: integer('commission_amount_idr').notNull().default(0),
    honorariumStatus: text('honorarium_status').notNull().default('PENDING'), // PENDING | APPROVED | PAID
    paidAt: timestamp('paid_at'),
    paymentMethod: text('payment_method'),
    paymentReference: text('payment_reference'),
    status: text('status').notNull().default('ASSIGNED'), // ASSIGNED | IN_PROGRESS | SUBMITTED | REVISION_REQUESTED | APPROVED | COMPLETED | CANCELLED
    writerNotes: text('writer_notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('writer_assignments_writer_idx').on(t.writerUserId),
    index('writer_assignments_status_idx').on(t.status),
  ],
);

export const writerSubmissions = pgTable(
  'writer_submissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    assignmentId: uuid('assignment_id')
      .references(() => writerAssignments.id, { onDelete: 'cascade' })
      .notNull(),
    writerUserId: integer('writer_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    versionNumber: integer('version_number').notNull().default(1),
    title: text('title').notNull(),
    fileAssetId: integer('file_asset_id').references(() => fileAssets.id),
    writerNote: text('writer_note'),
    editorUserId: integer('editor_user_id').references(() => users.id),
    editorFeedback: text('editor_feedback'),
    status: text('status').notNull().default('SUBMITTED'), // SUBMITTED | UNDER_REVIEW | REVISION_REQUESTED | APPROVED
    reviewedAt: timestamp('reviewed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('writer_submissions_assignment_idx').on(t.assignmentId),
    index('writer_submissions_writer_idx').on(t.writerUserId),
  ],
);

export const certificates = pgTable(
  'certificates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    certificateNumber: text('certificate_number').notNull().unique(),
    recipientUserId: integer('recipient_user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    recipientName: text('recipient_name').notNull(),
    certificateType: text('certificate_type').notNull().default('PUBLICATION_DIGITAL'), // PUBLICATION_DIGITAL | PUBLICATION_PHYSICAL | HKI_COPYRIGHT | WRITER_APPRECIATION
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    imprint: text('imprint').notNull().default('KARYA'), // PUSTAKA | KARYA
    isbnOrHkiNumber: text('isbn_or_hki_number'),
    serviceRequestId: integer('service_request_id').references(() => serviceRequests.id),
    bookId: integer('book_id').references(() => books.id),
    clientProjectId: uuid('client_project_id').references(() => clientProjects.id),
    templateStyle: text('template_style').notNull().default('CLASSIC_OBSIDIAN'),
    issueDate: text('issue_date').notNull(),
    status: text('status').notNull().default('ISSUED'), // DRAFT | ISSUED | SHIPPED | REVOKED
    shippingAddress: text('shipping_address'),
    shippingTracking: text('shipping_tracking'),
    issuedByUserId: integer('issued_by_user_id').references(() => users.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('certificates_number_uidx').on(t.certificateNumber),
    index('certificates_recipient_idx').on(t.recipientUserId),
  ],
);

export const financialTransactions = pgTable(
  'financial_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull().unique(),
    direction: text('direction').notNull(), // INCOME | EXPENSE
    category: text('category').notNull(), // ORDER_PAYMENT | SERVICE_PAYMENT | WRITER_HONORARIUM | EDITOR_COMMISSION | PRODUCTION_COST | PRINTING_COST | OPERATIONAL_FEE | OTHER
    title: text('title').notNull(),
    amountIdr: integer('amount_idr').notNull(),
    referenceType: text('reference_type'),
    referenceId: text('reference_id'),
    recipientUserId: integer('recipient_user_id').references(() => users.id),
    recordedByUserId: integer('recorded_by_user_id').references(() => users.id),
    transactionDate: text('transaction_date').notNull(),
    status: text('status').notNull().default('RECORDED'), // RECORDED | APPROVED | PAID
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (t) => [
    index('financial_transactions_dir_idx').on(t.direction),
    index('financial_transactions_cat_idx').on(t.category),
  ],
);

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  manuscripts: many(manuscripts),
  serviceRequests: many(serviceRequests),
  orders: many(orders),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  book: one(books, {
    fields: [orderItems.bookId],
    references: [books.id],
  }),
}));
