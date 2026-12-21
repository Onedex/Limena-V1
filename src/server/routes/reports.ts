import { Router } from 'express';
import {
  requireAccountType,
  requireAuth,
  requirePermission,
} from '../../middleware/auth.ts';
import * as reportsSvc from '../services/analyticsReports.service.ts';
import * as adminSvc from '../services/adminModules.service.ts';

export const reportsRouter = Router();

reportsRouter.use(requireAuth);
reportsRouter.use(requireAccountType(['ADMIN', 'SUPERADMIN']));
reportsRouter.use(requirePermission('reports:read'));

reportsRouter.get('/', async (_req, res, next) => {
  try {
    const data = await reportsSvc.getComprehensiveReports();
    res.json(data);
  } catch (err) {
    next(err);
  }
});

reportsRouter.get('/marketplace', async (_req, res, next) => {
  try {
    const data = await adminSvc.listSalesAndMarketplaceData();
    res.json(data);
  } catch (err) {
    next(err);
  }
});
