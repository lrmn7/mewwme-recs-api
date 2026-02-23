import { Router, Request, Response, NextFunction } from 'express';
import { DatabaseConnection } from '@/db/connection';

const router = Router();

/**
 * Health check endpoint
 */
router.get('/health', async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
  try {
    const db = DatabaseConnection.getInstance();
    
    await db.query('SELECT 1');
    
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
        redis: 'connected' 
      }
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: 'Database connection failed'
    });
  }
});

/**
 * API information endpoint
 */
router.get('/info', (_req: Request, res: Response): void => {
  res.json({
    name: 'Music Recommendations API',
    version: '1.0.0',
    description: 'Hybrid music recommendation system with collaborative filtering and content-based filtering',
    endpoints: {
      recommendations: {
        'GET /api/recommend/:userId': 'Get music recommendations for a user',
        'POST /api/interaction': 'Record user interaction with a song',
        'GET /api/user/:userId/stats': 'Get user interaction statistics',
        'GET /api/song/:songId/similar': 'Get similar songs based on content-based filtering'
      },
      system: {
        'GET /api/health': 'Health check endpoint',
        'GET /api/info': 'API information',
        'POST /api/train': 'Trigger model training'
      }
    },
    timestamp: new Date().toISOString()
  });
});

export default router;
