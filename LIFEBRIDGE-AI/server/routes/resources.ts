import { Router } from 'express';
import { ResourceSearchRequestSchema } from '../../shared/schemas.ts';
import type { ResourceDiscoveryService } from '../services/resourceService.ts';

export function createResourcesRouter(resourceService: ResourceDiscoveryService) {
  const router = Router();

  router.post('/search', async (req, res, next) => {
    try {
      const parsed = ResourceSearchRequestSchema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({
          error: {
            code: 'INVALID_SEARCH_QUERY',
            message: 'Invalid resource search parameters.',
          },
        });
        return;
      }

      const result = await resourceService.searchResources(parsed.data);
      res.json(result);
    } catch (err) {
      next(err);
    }
  });

  return router;
}
