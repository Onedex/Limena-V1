import { Router } from 'express';
import {
  authController,
  authorsController,
  booksController,
  cmsController,
  ordersController,
  paymentsController,
  quotationsController,
  rolesController,
  servicesController,
  submissionsController,
  superadminOpsController,
  userManagementController,
  usersController,
} from '../controllers/v1.controllers.ts';
import { createRateLimiter } from '../middleware/security.ts';
import {
  requirePermission,
  requireV1AccountType,
  requireV1Auth,
  requireV1Reauth,
  requireV1Role,
} from '../middleware/v1Auth.ts';

export const v1Router = Router();

const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  keyPrefix: 'v1-auth',
});

// 1. Health & Meta
v1Router.get('/health', (_req, res) => {
  res.json({ ok: true, version: 'v1', service: 'limena-api' });
});

// 2. Authentication, Email Verification, Password Reset, Invitations, 2FA & Sessions
v1Router.get('/auth/superadmin-status', authController.superadminStatus);
v1Router.post('/auth/superadmin-setup', authRateLimiter, authController.setupSuperadmin);
v1Router.post('/auth/register', authRateLimiter, authController.register);
v1Router.post('/auth/verify-email', authRateLimiter, authController.verifyEmail);
v1Router.post('/auth/resend-verification', authRateLimiter, authController.resendVerification);
v1Router.post('/auth/login', authRateLimiter, authController.login);
v1Router.post('/auth/login/2fa', authRateLimiter, authController.verifyTwoFactor);
v1Router.post('/auth/forgot-password', authRateLimiter, authController.forgotPassword);
v1Router.post('/auth/reset-password', authRateLimiter, authController.resetPassword);
v1Router.get('/auth/invitations/:token', authController.inspectInvitation);
v1Router.post('/auth/invitations/accept', authRateLimiter, authController.acceptInvitation);

v1Router.get('/auth/me', requireV1Auth, authController.me);
v1Router.post('/auth/reauthenticate', requireV1Auth, authController.reauthenticate);
v1Router.post('/auth/change-password', requireV1Auth, authController.changePassword);
v1Router.post(
  '/auth/2fa/setup',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  authController.setup2fa,
);
v1Router.post(
  '/auth/2fa/enable',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  authController.enable2fa,
);
v1Router.post(
  '/auth/2fa/disable',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  authController.disable2fa,
);
v1Router.get('/auth/sessions', requireV1Auth, authController.listSessions);
v1Router.delete('/auth/sessions/:sessionId', requireV1Auth, authController.revokeSession);
v1Router.post('/auth/logout-all', requireV1Auth, authController.logoutAll);
v1Router.post('/auth/logout', requireV1Auth, authController.logout);

// 2b. Account & RBAC Management (/admin/* & /superadmin/*)
v1Router.get(
  '/admin/departments',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  userManagementController.listCatalog,
);
v1Router.get(
  '/admin/users',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('users:manage'),
  userManagementController.listUsers,
);
v1Router.post(
  '/admin/writers',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('authors:manage'),
  userManagementController.createWriter,
);
v1Router.post(
  '/admin/users/:id/resend-invitation',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('authors:manage'),
  userManagementController.resendInvitation,
);
v1Router.patch(
  '/admin/users/:id/status',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('users:manage'),
  userManagementController.updateStatus,
);

v1Router.post(
  '/superadmin/admins',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  userManagementController.createAdmin,
);
v1Router.patch(
  '/superadmin/admins/:id/permissions',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  requireV1Reauth(),
  userManagementController.updateAdminPermissions,
);
v1Router.post(
  '/superadmin/superadmins',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  requireV1Reauth(),
  userManagementController.createSuperadmin,
);
v1Router.post(
  '/superadmin/users/:id/logout-all',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  requireV1Reauth(),
  userManagementController.forceLogoutAll,
);
v1Router.post(
  '/superadmin/migration-review/:id/resolve',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  userManagementController.resolveMigrationReview,
);
v1Router.get(
  '/superadmin/overview',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  superadminOpsController.executiveOverview,
);
v1Router.get(
  '/superadmin/config',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  superadminOpsController.getConfig,
);
v1Router.patch(
  '/superadmin/config',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  requireV1Reauth(),
  superadminOpsController.updateConfig,
);
v1Router.get(
  '/superadmin/monitoring',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  superadminOpsController.monitoring,
);
v1Router.get(
  '/superadmin/backup',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  requireV1Reauth(),
  superadminOpsController.backup,
);

// 3. User Management (Admin + Self profile access)
v1Router.get(
  '/users',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('users:manage'),
  usersController.list,
);
v1Router.get('/users/:id', requireV1Auth, usersController.detail);
v1Router.patch('/users/:id', requireV1Auth, usersController.update);
v1Router.delete(
  '/users/:id',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  usersController.remove,
);

// 4. Role & Permission Management (Superadmin for mutations, Admin/Superadmin for read)
v1Router.get(
  '/roles',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  rolesController.list,
);
v1Router.get(
  '/roles/permissions',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  rolesController.listPermissions,
);
v1Router.post(
  '/roles',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  rolesController.create,
);
v1Router.patch(
  '/roles/users/:userId',
  requireV1Auth,
  requireV1AccountType(['SUPERADMIN']),
  rolesController.assignUser,
);

// 5. Book, Imprint & Category Management
v1Router.get('/books/taxonomy', booksController.taxonomy);
v1Router.get('/books', booksController.list);
v1Router.get('/books/:slugOrId', booksController.detail);
v1Router.post(
  '/books',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('books:write'),
  booksController.create,
);
v1Router.patch(
  '/books/:id',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('books:write'),
  booksController.update,
);
v1Router.delete(
  '/books/:id',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('books:delete'),
  booksController.remove,
);

// 6. Author Management
v1Router.get('/authors', authorsController.list);
v1Router.get('/authors/:id', authorsController.detail);
v1Router.put(
  '/authors/profile',
  requireV1Auth,
  requireV1AccountType(['WRITER']),
  authorsController.upsertProfile,
);

// 7. Submissions & Editorial Curation (Limena Pustaka — Writer & Staff only; Customer blocked)
v1Router.get(
  '/submissions',
  requireV1Auth,
  requireV1AccountType(['WRITER', 'ADMIN', 'SUPERADMIN']),
  submissionsController.list,
);
v1Router.post(
  '/submissions',
  requireV1Auth,
  requireV1AccountType(['WRITER']),
  submissionsController.create,
);
v1Router.post(
  '/submissions/:id/versions',
  requireV1Auth,
  requireV1AccountType(['WRITER']),
  submissionsController.addVersion,
);
v1Router.post(
  '/submissions/:id/reviews',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('submissions:evaluate'),
  submissionsController.addReview,
);
v1Router.post(
  '/submissions/:id/decisions',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('submissions:evaluate'),
  submissionsController.decide,
);
v1Router.post(
  '/submissions/:id/grade-b-consent',
  requireV1Auth,
  requireV1AccountType(['WRITER']),
  submissionsController.gradeBConsent,
);

// 8. Limena Karya Services & Requests (Customer & Staff only; Writer blocked from Customer flows)
v1Router.get('/services', servicesController.listCatalog);
v1Router.get(
  '/services/requests',
  requireV1Auth,
  requireV1AccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  servicesController.listRequests,
);
v1Router.post(
  '/services/requests',
  requireV1Auth,
  requireV1AccountType(['CUSTOMER']),
  servicesController.createRequest,
);

// 9. Quotations Management
v1Router.get(
  '/quotations',
  requireV1Auth,
  requireV1AccountType(['CUSTOMER', 'ADMIN', 'SUPERADMIN']),
  quotationsController.list,
);
v1Router.post(
  '/quotations',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('quotations:issue'),
  quotationsController.create,
);
v1Router.post(
  '/quotations/:id/respond',
  requireV1Auth,
  requireV1AccountType(['CUSTOMER']),
  quotationsController.respond,
);

// 10. Cart, Orders & Shipments
v1Router.get('/orders/cart', requireV1Auth, ordersController.getCart);
v1Router.post('/orders/cart', requireV1Auth, ordersController.upsertCartItem);
v1Router.get('/orders', requireV1Auth, ordersController.list);
v1Router.post('/orders', requireV1Auth, ordersController.create);
v1Router.patch(
  '/orders/:id/shipment',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('orders:manage'),
  ordersController.updateShipment,
);

// 11. Payments & Invoices
v1Router.get('/payments/invoices', requireV1Auth, paymentsController.listInvoices);
v1Router.post('/payments/invoices/:invoiceId', requireV1Auth, paymentsController.submitForInvoice);
v1Router.patch(
  '/payments/:paymentId/verify',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('payments:verify'),
  paymentsController.verify,
);

// 12. CMS Articles, Notifications & Audit Logs
v1Router.get('/cms/articles', (req, res, next) => {
  // Attach user context only when caller asks for drafts (?all=true)
  if (req.query.all === 'true') {
    requireV1Auth(req, res, () => {
      cmsController.listArticles(req, res, next);
    });
    return;
  }
  cmsController.listArticles(req, res, next);
});
v1Router.get('/cms/articles/:slug', cmsController.getArticle);
v1Router.post(
  '/cms/articles',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('cms:publish'),
  cmsController.createArticle,
);
v1Router.patch(
  '/cms/articles/:id',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('cms:publish'),
  cmsController.updateArticle,
);
v1Router.delete(
  '/cms/articles/:id',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('cms:publish'),
  cmsController.removeArticle,
);
v1Router.get('/notifications', requireV1Auth, cmsController.listNotifications);
v1Router.patch('/notifications/:id/read', requireV1Auth, cmsController.markNotificationRead);
v1Router.post('/notifications/read-all', requireV1Auth, cmsController.markAllNotificationsRead);
v1Router.get(
  '/audit-logs',
  requireV1Auth,
  requireV1AccountType(['ADMIN', 'SUPERADMIN']),
  requirePermission('audit:read'),
  cmsController.listAuditLogs,
);
