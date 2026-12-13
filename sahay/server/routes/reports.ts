import { Router } from 'express';
import { ZodError } from 'zod';
import type { ReportService } from '../services/reportService.ts';

export function createReportsRouter(reportService: ReportService) {
  const router = Router();

  router.post('/', async (req, res, next) => {
    try {
      const report = await reportService.createReport(req.body);
      res.status(201).json({ report });
    } catch (err) {
      if (err instanceof ZodError) {
        res.status(400).json({
          error: {
            code: 'INVALID_REPORT_PAYLOAD',
            message: 'Report payload failed schema validation.',
          },
        });
        return;
      }
      next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const page = Number(req.query.page || 1);
      const limit = Number(req.query.limit || 10);
      const result = await reportService.listReports(
        Number.isFinite(page) ? page : 1,
        Number.isFinite(limit) ? limit : 10,
      );
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const report = await reportService.getReportById(req.params.id);
      if (!report) {
        res.status(404).json({
          error: {
            code: 'REPORT_NOT_FOUND',
            message: 'Incident report not found.',
          },
        });
        return;
      }
      res.json({ report });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
