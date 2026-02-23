import { Recommendation, RecommendationReason } from '@/types';

export class RecommendationRanker {
  /**
   * Rank recommendations by combining multiple signals
   */
  public static rankRecommendations(
    recommendations: Recommendation[],
    weights: {
      score: number;
      confidence: number;
      recency: number;
      popularity: number;
      diversity: number;
    } = {
      score: 0.4,
      confidence: 0.2,
      recency: 0.1,
      popularity: 0.2,
      diversity: 0.1
    }
  ): Recommendation[] {
    return recommendations
      .map(rec => ({
        ...rec,
        score: this.calculateWeightedScore(rec, weights)
      }))
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Calculate weighted score for ranking
   */
  private static calculateWeightedScore(
    recommendation: Recommendation,
    weights: any
  ): number {
    let weightedScore = 0;
    
    weightedScore += recommendation.score * weights.score;
    
    weightedScore += recommendation.confidence * weights.confidence;
    
    const reasonMultiplier = this.getReasonMultiplier(recommendation.reason);
    weightedScore *= reasonMultiplier;
    
    return weightedScore;
  }

  /**
   * Get multiplier based on recommendation reason
   */
  private static getReasonMultiplier(reason: RecommendationReason): number {
    switch (reason) {
      case RecommendationReason.COLLABORATIVE_FILTERING:
        return 1.0;
      case RecommendationReason.CONTENT_BASED:
        return 0.9;
      case RecommendationReason.SIMILAR_USER:
        return 0.8;
      case RecommendationReason.TRENDING:
        return 0.7;
      case RecommendationReason.EXPLORATION:
        return 0.6;
      default:
        return 0.5;
    }
  }

  /**
   * Apply diversity filtering to avoid too similar recommendations
   */
  public static applyDiversityFilter(
    recommendations: Recommendation[],
    _maxSimilarity: number = 0.8
  ): Recommendation[] {
    const filtered: Recommendation[] = [];
    const seen = new Set<string>();

    for (const rec of recommendations) {
      if (!seen.has(rec.songId)) {
        filtered.push(rec);
        seen.add(rec.songId);
      }
    }

    return filtered;
  }

  /**
   * Balance exploration and exploitation
   */
  public static balanceExplorationExploitation(
    recommendations: Recommendation[],
    explorationRatio: number = 0.2
  ): Recommendation[] {
    const exploitation = recommendations.filter(
      rec => rec.reason !== RecommendationReason.EXPLORATION
    );
    const exploration = recommendations.filter(
      rec => rec.reason === RecommendationReason.EXPLORATION
    );

    const exploitationCount = Math.floor(recommendations.length * (1 - explorationRatio));
    const explorationCount = recommendations.length - exploitationCount;

    return [
      ...exploitation.slice(0, exploitationCount),
      ...exploration.slice(0, explorationCount)
    ];
  }

  /**
   * Apply recency boost to recent songs
   */
  public static applyRecencyBoost(
    recommendations: Recommendation[],
    recentSongIds: Set<string>,
    boostFactor: number = 1.2
  ): Recommendation[] {
    return recommendations.map(rec => ({
      ...rec,
      score: recentSongIds.has(rec.songId) 
        ? rec.score * boostFactor 
        : rec.score
    }));
  }

  /**
   * Apply popularity penalty to avoid over-recommending popular songs
   */
  public static applyPopularityPenalty(
    recommendations: Recommendation[],
    songPopularity: Map<string, number>,
    penaltyFactor: number = 0.9
  ): Recommendation[] {
    return recommendations.map(rec => {
      const popularity = songPopularity.get(rec.songId) || 0;
      const penalty = Math.pow(penaltyFactor, popularity / 100);
      
      return {
        ...rec,
        score: rec.score * penalty
      };
    });
  }

  /**
   * Apply user preference alignment
   */
  public static applyUserPreferenceAlignment(
    recommendations: Recommendation[],
    userPreferences: any,
    songFeatures: Map<string, any>,
    alignmentWeight: number = 0.3
  ): Recommendation[] {
    return recommendations.map(rec => {
      const features = songFeatures.get(rec.songId);
      if (!features) return rec;

      const alignment = this.calculatePreferenceAlignment(userPreferences, features);
      const adjustedScore = rec.score * (1 + alignment * alignmentWeight);

      return {
        ...rec,
        score: Math.min(adjustedScore, 1.0)
      };
    });
  }

  /**
   * Calculate preference alignment score
   */
  private static calculatePreferenceAlignment(
    userPreferences: any,
    songFeatures: any
  ): number {
    const features = ['danceability', 'energy', 'valence', 'acousticness'];
    let alignment = 0;
    let count = 0;

    for (const feature of features) {
      if (userPreferences[feature] !== undefined && songFeatures[feature] !== undefined) {
        const userValue = userPreferences[feature];
        const songValue = songFeatures[feature];
        const match = 1 - Math.abs(userValue - songValue);
        alignment += match;
        count++;
      }
    }

    return count > 0 ? alignment / count : 0;
  }

  /**
   * Apply temporal context (time of day, day of week)
   */
  public static applyTemporalContext(
    recommendations: Recommendation[],
    timeContext: {
      hour: number;
      dayOfWeek: number;
      isWeekend: boolean;
    },
    songFeatures: Map<string, any>,
    contextWeight: number = 0.2
  ): Recommendation[] {
    return recommendations.map(rec => {
      const features = songFeatures.get(rec.songId);
      if (!features) return rec;

      const contextScore = this.calculateTemporalContextScore(timeContext, features);
      const adjustedScore = rec.score * (1 + contextScore * contextWeight);

      return {
        ...rec,
        score: Math.min(adjustedScore, 1.0)
      };
    });
  }

  /**
   * Calculate temporal context score
   */
  private static calculateTemporalContextScore(
    timeContext: any,
    songFeatures: any
  ): number {
    let score = 0;
    if (timeContext.hour >= 6 && timeContext.hour < 12) {
      score += songFeatures.acousticness * 0.5;
      score += (1 - songFeatures.energy) * 0.5;
    }
    else if (timeContext.hour >= 12 && timeContext.hour < 18) {
      score += (1 - Math.abs(songFeatures.energy - 0.6)) * 0.5;
    }
    else {
      score += songFeatures.energy * 0.3;
      score += songFeatures.danceability * 0.3;
    }
    if (timeContext.isWeekend) {
      score += songFeatures.energy * 0.2;
      score += songFeatures.danceability * 0.2;
    }

    return Math.min(score, 1.0);
  }

  /**
   * Apply social context (what friends are listening to)
   */
  public static applySocialContext(
    recommendations: Recommendation[],
    socialSignals: Map<string, number>,
    socialWeight: number = 0.15
  ): Recommendation[] {
    return recommendations.map(rec => {
      const socialScore = socialSignals.get(rec.songId) || 0;
      const adjustedScore = rec.score * (1 + socialScore * socialWeight);

      return {
        ...rec,
        score: Math.min(adjustedScore, 1.0)
      };
    });
  }

  /**
   * Final ranking with all factors combined
   */
  public static finalRanking(
    recommendations: Recommendation[],
    context: {
      userPreferences: any;
      songFeatures: Map<string, any>;
      songPopularity: Map<string, number>;
      recentSongIds: Set<string>;
      socialSignals: Map<string, number>;
      timeContext: any;
    },
    limit: number = 20
  ): Recommendation[] {
    let ranked = recommendations;
    ranked = this.applyRecencyBoost(ranked, context.recentSongIds);
    ranked = this.applyPopularityPenalty(ranked, context.songPopularity);
    ranked = this.applyUserPreferenceAlignment(
      ranked, 
      context.userPreferences, 
      context.songFeatures
    );
    ranked = this.applyTemporalContext(
      ranked, 
      context.timeContext, 
      context.songFeatures
    );
    ranked = this.applySocialContext(ranked, context.socialSignals);
    ranked = this.rankRecommendations(ranked);
    ranked = this.applyDiversityFilter(ranked);
    ranked = this.balanceExplorationExploitation(ranked);

    return ranked.slice(0, limit);
  }
}
