export interface User {
  id: string;
  username: string;
  email?: string;
  preferences: UserPreferences;
  embedding?: number[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserPreferences {
  genres: string[];
  artists: string[];
  danceability: number;
  energy: number;
  valence: number;
  tempo: number;
  acousticness: number;
  instrumentalness: number;
  liveness: number;
  speechiness: number;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  genre: string[];
  duration: number;
  audioFeatures: AudioFeatures;
  embedding?: number[];
  popularity: number;
  releaseDate?: Date;
  spotifyId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AudioFeatures {
  danceability: number;
  energy: number;
  valence: number;
  tempo: number;
  acousticness: number;
  instrumentalness: number;
  liveness: number;
  speechiness: number;
  loudness: number;
  key: number;
  mode: number;
  timeSignature: number;
}

export interface Interaction {
  id: string;
  userId: string;
  songId: string;
  type: InteractionType;
  timestamp: Date;
  duration?: number;
  context?: InteractionContext;
}

export enum InteractionType {
  PLAY = 'play',
  SKIP = 'skip',
  LIKE = 'like',
  DISLIKE = 'dislike',
  REPEAT = 'repeat',
  SHARE = 'share'
}

export interface InteractionContext {
  playlistId?: string;
  sessionId?: string;
  device?: string;
  location?: string;
}

export interface Recommendation {
  songId: string;
  score: number;
  reason: RecommendationReason;
  confidence: number;
}

export enum RecommendationReason {
  COLLABORATIVE_FILTERING = 'collaborative_filtering',
  CONTENT_BASED = 'content_based',
  EXPLORATION = 'exploration',
  TRENDING = 'trending',
  SIMILAR_USER = 'similar_user'
}

export interface RecommendationRequest {
  userId: string;
  limit?: number;
  excludePlayed?: boolean;
  includeExploration?: boolean;
  context?: RecommendationContext;
}

export interface RecommendationContext {
  mood?: string;
  activity?: string;
  timeOfDay?: string;
  playlistId?: string;
}

export interface ModelConfig {
  embeddingDimension: number;
  learningRate: number;
  batchSize: number;
  epochs: number;
  explorationRate: number;
  similarityThreshold: number;
}

export interface TrainingMetrics {
  loss: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1Score: number;
  timestamp: Date;
}

export interface SimilarityResult {
  itemId: string;
  similarity: number;
  type: 'user' | 'song';
}
