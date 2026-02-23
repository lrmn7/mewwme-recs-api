import { Router } from 'express';
import RecommendationController from './recommendation';

const router = Router();
const recommendationController = new RecommendationController();

router.get('/recommend/:userId', recommendationController.getRecommendations);
router.post('/interaction', recommendationController.recordInteraction);
router.get('/user/:userId/stats', recommendationController.getUserStats);
router.get('/song/:songId/similar', recommendationController.getSimilarSongs);
router.post('/train', recommendationController.trainModel);

export default router;
