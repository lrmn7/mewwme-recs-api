import { Song, Recommendation, RecommendationReason } from '@/types';

export class ExplorationStrategy {
  private explorationRate: number;
  private decayFactor: number;
  private minExplorationRate: number;

  constructor(
    explorationRate: number = 0.1,
    decayFactor: number = 0.99,
    minExplorationRate: number = 0.05
  ) {
    this.explorationRate = explorationRate;
    this.decayFactor = decayFactor;
    this.minExplorationRate = minExplorationRate;
  }

  /**
   * Epsilon-greedy exploration strategy
   * Returns true if should explore (choose random action)
   */
  public shouldExplore(): boolean {
    return Math.random() < this.explorationRate;
  }

  /**
   * Decay exploration rate over time
   */
  public decayExplorationRate(): void {
    this.explorationRate = Math.max(
      this.explorationRate * this.decayFactor,
      this.minExplorationRate
    );
  }

  /**
   * Get exploration recommendations using epsilon-greedy
   */
  public getEpsilonGreedyRecommendations(
    allSongs: Song[],
    playedSongIds: Set<string>,
    limit: number
  ): Recommendation[] {
    const unplayedSongs = allSongs.filter(song => !playedSongIds.has(song.id));
    const shuffledSongs = this.shuffleArray(unplayedSongs);
    
    return shuffledSongs.slice(0, limit).map(song => ({
      songId: song.id,
      score: 0.3,
      reason: RecommendationReason.EXPLORATION,
      confidence: 0.1
    }));
  }

  /**
   * Thompson Sampling for exploration
   * Selects songs based on uncertainty and potential reward
   */
  public getThompsonSamplingRecommendations(
    allSongs: Song[],
    playedSongIds: Set<string>,
    songStats: Map<string, { plays: number; likes: number }>,
    limit: number
  ): Recommendation[] {
    const unplayedSongs = allSongs.filter(song => !playedSongIds.has(song.id));
    const recommendations: Recommendation[] = [];

    for (const song of unplayedSongs) {
      const stats = songStats.get(song.id) || { plays: 0, likes: 0 };
      
      const alpha = stats.likes + 1;
      const beta = stats.plays - stats.likes + 1;
      
      const sample = this.sampleFromBeta(alpha, beta);
      
      recommendations.push({
        songId: song.id,
        score: sample,
        reason: RecommendationReason.EXPLORATION,
        confidence: this.calculateUncertainty(alpha, beta)
      });
    }

    return recommendations
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /**
   * Upper Confidence Bound (UCB) exploration
   */
  public getUCBRecommendations(
    allSongs: Song[],
    playedSongIds: Set<string>,
    songStats: Map<string, { plays: number; likes: number }>,
    totalPlays: number,
    limit: number,
    confidenceLevel: number = 2.0
  ): Recommendation[] {
    const unplayedSongs = allSongs.filter(song => !playedSongIds.has(song.id));
    const recommendations: Recommendation[] = [];

    for (const song of unplayedSongs) {
      const stats = songStats.get(song.id) || { plays: 0, likes: 0 };
      
      if (stats.plays === 0) {
        recommendations.push({
          songId: song.id,
          score: 1.0,
          reason: RecommendationReason.EXPLORATION,
          confidence: 1.0
        });
      } else {
        const averageReward = stats.likes / stats.plays;
        const uncertainty = confidenceLevel * Math.sqrt(
          Math.log(totalPlays) / stats.plays
        );
        
        const ucb = averageReward + uncertainty;
        
        recommendations.push({
          songId: song.id,
          score: ucb,
          reason: RecommendationReason.EXPLORATION,
          confidence: uncertainty
        });
      }
    }

    return recommendations
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /**
   * Diversity-based exploration
   * Selects songs that are different from recently played songs
   */
  public getDiversityRecommendations(
    allSongs: Song[],
    playedSongIds: Set<string>,
    recentSongs: Song[],
    limit: number
  ): Recommendation[] {
    const unplayedSongs = allSongs.filter(song => !playedSongIds.has(song.id));
    const recommendations: Recommendation[] = [];

    for (const song of unplayedSongs) {
      let diversityScore = 0;
      
      for (const recentSong of recentSongs) {
        const genreSimilarity = this.calculateGenreSimilarity(song.genre, recentSong.genre);
        const audioSimilarity = this.calculateAudioSimilarity(song.audioFeatures, recentSong.audioFeatures);
        diversityScore += (1 - genreSimilarity) + (1 - audioSimilarity);
      }
      
      const avgDiversityScore = recentSongs.length > 0 ? diversityScore / recentSongs.length : 1;
      
      recommendations.push({
        songId: song.id,
        score: avgDiversityScore,
        reason: RecommendationReason.EXPLORATION,
        confidence: avgDiversityScore
      });
    }

    return recommendations
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  /**
   * Cold start exploration for new users
   * Uses popularity and trending songs
   */
  public getColdStartRecommendations(
    allSongs: Song[],
    limit: number
  ): Recommendation[] {
    const sortedSongs = allSongs
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, limit * 3); 

    const shuffledSongs = this.shuffleArray(sortedSongs);
    
    return shuffledSongs.slice(0, limit).map(song => ({
      songId: song.id,
      score: song.popularity / 100,
      reason: RecommendationReason.TRENDING,
      confidence: 0.5
    }));
  }

  /**
   * Sample from Beta distribution
   */
  private sampleFromBeta(alpha: number, beta: number): number {
    const gamma1 = this.sampleFromGamma(alpha, 1);
    const gamma2 = this.sampleFromGamma(beta, 1);
    
    return gamma1 / (gamma1 + gamma2);
  }

  /**
   * Sample from Gamma distribution (simplified)
   */
  private sampleFromGamma(shape: number, scale: number): number {
    let sum = 0;
    for (let i = 0; i < Math.floor(shape); i++) {
      sum -= Math.log(Math.random());
    }
    
    const remainder = shape - Math.floor(shape);
    if (remainder > 0) {
      sum -= Math.log(Math.random()) * remainder;
    }
    
    return sum * scale;
  }

  /**
   * Calculate uncertainty for Thompson sampling
   */
  private calculateUncertainty(alpha: number, beta: number): number {
    const total = alpha + beta;
    return Math.sqrt((alpha * beta) / (total * total * (total + 1)));
  }

  /**
   * Calculate genre similarity
   */
  private calculateGenreSimilarity(genresA: string[], genresB: string[]): number {
    const setA = new Set(genresA);
    const setB = new Set(genresB);
    
    const intersection = new Set([...setA].filter(x => setB.has(x)));
    const union = new Set([...setA, ...setB]);
    
    return union.size > 0 ? intersection.size / union.size : 0;
  }

  /**
   * Calculate audio feature similarity
   */
  private calculateAudioSimilarity(featuresA: any, featuresB: any): number {
    const features = ['danceability', 'energy', 'valence', 'acousticness', 'instrumentalness'];
    let similarity = 0;
    let count = 0;

    for (const feature of features) {
      if (featuresA[feature] !== undefined && featuresB[feature] !== undefined) {
        similarity += 1 - Math.abs(featuresA[feature] - featuresB[feature]);
        count++;
      }
    }

    return count > 0 ? similarity / count : 0;
  }

  /**
   * Shuffle array using Fisher-Yates algorithm
   */
  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = temp;
    }
    return shuffled;
  }

  /**
   * Get current exploration rate
   */
  public getExplorationRate(): number {
    return this.explorationRate;
  }

  /**
   * Set exploration rate
   */
  public setExplorationRate(rate: number): void {
    this.explorationRate = Math.max(0, Math.min(1, rate));
  }
}
