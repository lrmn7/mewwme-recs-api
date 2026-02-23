import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';
import { RecommendationRequest, Interaction, InteractionType } from '@/types';
import { HybridRecommendationEngine } from '@/models/hybrid-engine';
import { UserRepository, SongRepository, InteractionRepository } from '@/db/repositories';
import { ModelConfig } from '@/types';

export default class RecommendationController {
  private recommendationEngine: HybridRecommendationEngine;
  private userRepo: UserRepository;
  private songRepo: SongRepository;
  private interactionRepo: InteractionRepository;

  constructor() {
    const config: ModelConfig = {
      embeddingDimension: parseInt(process.env.EMBEDDING_DIMENSION || '64'),
      learningRate: parseFloat(process.env.LEARNING_RATE || '0.001'),
      batchSize: parseInt(process.env.BATCH_SIZE || '32'),
      epochs: parseInt(process.env.EPOCHS || '100'),
      explorationRate: parseFloat(process.env.EXPLORATION_RATE || '0.1'),
      similarityThreshold: parseFloat(process.env.SIMILARITY_THRESHOLD || '0.7')
    };

    this.recommendationEngine = new HybridRecommendationEngine(config);
    this.userRepo = new UserRepository();
    this.songRepo = new SongRepository();
    this.interactionRepo = new InteractionRepository();
  }

  /**
   * GET /recommend/:userId
   * Get music recommendations for a user
   */
  public getRecommendations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;
      const { limit, excludePlayed, includeExploration } = req.query;

      const schema = Joi.object({
        userId: Joi.string().uuid().required(),
        limit: Joi.number().integer().min(1).max(100).optional(),
        excludePlayed: Joi.boolean().optional(),
        includeExploration: Joi.boolean().optional()
      });

      const { error, value } = schema.validate({
        userId,
        limit: limit ? parseInt(limit as string) : undefined,
        excludePlayed: excludePlayed === 'true',
        includeExploration: includeExploration !== 'false'
      });

      if (error) {
        res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d: any) => d.message)
        });
        return;
      }

      const user = await this.userRepo.findById(value.userId);
      if (!user) {
        res.status(404).json({
          error: 'User not found',
          userId: value.userId
        });
        return;
      }

      const request: RecommendationRequest = {
        userId: value.userId,
        limit: value.limit || 20,
        excludePlayed: value.excludePlayed,
        includeExploration: value.includeExploration
      };

      const recommendations = await this.recommendationEngine.getRecommendations(request);

      const enrichedRecommendations = await Promise.all(
        recommendations.map(async (rec) => {
          const song = await this.songRepo.findById(rec.songId);
          return {
            ...rec,
            song: song ? {
              id: song.id,
              title: song.title,
              artist: song.artist,
              album: song.album,
              genre: song.genre,
              duration: song.duration,
              popularity: song.popularity
            } : null
          };
        })
      );

      res.json({
        userId: value.userId,
        recommendations: enrichedRecommendations,
        total: enrichedRecommendations.length,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /interaction
   * Record user interaction with a song
   */
  public recordInteraction = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const schema = Joi.object({
        userId: Joi.string().uuid().required(),
        songId: Joi.string().uuid().required(),
        type: Joi.string().valid(...Object.values(InteractionType)).required(),
        duration: Joi.number().integer().min(0).optional(),
        context: Joi.object({
          playlistId: Joi.string().uuid().optional(),
          sessionId: Joi.string().optional(),
          device: Joi.string().optional(),
          location: Joi.string().optional()
        }).optional()
      });

      const { error, value } = schema.validate(req.body);
      if (error) {
        res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d: any) => d.message)
        });
        return;
      }

      const user = await this.userRepo.findById(value.userId);
      if (!user) {
        res.status(404).json({
          error: 'User not found',
          userId: value.userId
        });
        return;
      }

      const song = await this.songRepo.findById(value.songId);
      if (!song) {
        res.status(404).json({
          error: 'Song not found',
          songId: value.songId
        });
        return;
      }

      const interaction: Omit<Interaction, 'id' | 'timestamp'> = {
        userId: value.userId,
        songId: value.songId,
        type: value.type,
        duration: value.duration,
        context: value.context
      };

      const createdInteraction = await this.interactionRepo.create(interaction);

      res.status(201).json({
        interaction: {
          id: createdInteraction.id,
          userId: createdInteraction.userId,
          songId: createdInteraction.songId,
          type: createdInteraction.type,
          timestamp: createdInteraction.timestamp,
          duration: createdInteraction.duration,
          context: createdInteraction.context
        },
        message: 'Interaction recorded successfully'
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /user/:userId/stats
   * Get user interaction statistics
   */
  public getUserStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { userId } = req.params;

      const schema = Joi.object({
        userId: Joi.string().uuid().required()
      });

      const { error, value } = schema.validate({ userId });
      if (error) {
        res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d: any) => d.message)
        });
        return;
      }

      const user = await this.userRepo.findById(value.userId);
      if (!user) {
        res.status(404).json({
          error: 'User not found',
          userId: value.userId
        });
        return;
      }

      const stats = await this.interactionRepo.getInteractionStats(value.userId);
      const interactions = await this.interactionRepo.getUserInteractions(value.userId, 100);

      res.json({
        userId: value.userId,
        stats,
        recentInteractions: interactions.slice(0, 10),
        totalInteractions: interactions.length,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * GET /song/:songId/similar
   * Get similar songs based on content-based filtering
   */
  public getSimilarSongs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { songId } = req.params;
      const { limit } = req.query;

      const schema = Joi.object({
        songId: Joi.string().uuid().required(),
        limit: Joi.number().integer().min(1).max(50).optional()
      });

      const { error, value } = schema.validate({
        songId,
        limit: limit ? parseInt(limit as string) : undefined
      });

      if (error) {
        res.status(400).json({
          error: 'Validation error',
          details: error.details.map((d: any) => d.message)
        });
        return;
      }

      const song = await this.songRepo.findById(value.songId);
      if (!song) {
        res.status(404).json({
          error: 'Song not found',
          songId: value.songId
        });
        return;
      }

      const allSongs = await this.songRepo.getAllWithEmbeddings();
      const similarSongs = allSongs
        .filter(s => s.id !== value.songId)
        .map(otherSong => ({
          songId: otherSong.id,
          similarity: this.calculateSimilarity(song, otherSong),
          song: {
            id: otherSong.id,
            title: otherSong.title,
            artist: otherSong.artist,
            album: otherSong.album,
            genre: otherSong.genre
          }
        }))
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, value.limit || 10);

      res.json({
        songId: value.songId,
        similarSongs,
        total: similarSongs.length,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      next(error);
    }
  };

  /**
   * POST /train
   * Trigger model training
   */
  public trainModel = async (_req: Request, res: Response, _next: NextFunction): Promise<void> => {
    try {
      res.json({
        message: 'Model training started',
        timestamp: new Date().toISOString()
      });
      this.recommendationEngine.train().catch(error => {
        console.error('Training failed:', error);
      });

    } catch (error) {
      _next(error);
    }
  };

  /**
   * Calculate similarity between two songs
   */
  private calculateSimilarity(song1: any, song2: any): number {
    const features = ['danceability', 'energy', 'valence', 'acousticness', 'instrumentalness'];
    let similarity = 0;
    let count = 0;

    for (const feature of features) {
      if (song1.audioFeatures[feature] !== undefined && song2.audioFeatures[feature] !== undefined) {
        similarity += 1 - Math.abs(song1.audioFeatures[feature] - song2.audioFeatures[feature]);
        count++;
      }
    }

    return count > 0 ? similarity / count : 0;
  }
}
