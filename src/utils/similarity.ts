import { UserPreferences, AudioFeatures, SimilarityResult } from '@/types';

export class SimilarityCalculator {
  /**
   * Calculate cosine similarity between two vectors
   */
  public static cosineSimilarity(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same length');
    }

    let dotProduct = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < vectorA.length; i++) {
      dotProduct += (vectorA[i] || 0) * (vectorB[i] || 0);
      normA += (vectorA[i] || 0) * (vectorA[i] || 0);
      normB += (vectorB[i] || 0) * (vectorB[i] || 0);
    }

    if (normA === 0 || normB === 0) {
      return 0;
    }

    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  /**
   * Calculate Euclidean distance between two vectors
   */
  public static euclideanDistance(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same length');
    }

    let sum = 0;
    for (let i = 0; i < vectorA.length; i++) {
      const diff = (vectorA[i] || 0) - (vectorB[i] || 0);
      sum += diff * diff;
    }

    return Math.sqrt(sum);
  }

  /**
   * Calculate Manhattan distance between two vectors
   */
  public static manhattanDistance(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same length');
    }

    let sum = 0;
    for (let i = 0; i < vectorA.length; i++) {
      sum += Math.abs((vectorA[i] || 0) - (vectorB[i] || 0));
    }

    return sum;
  }

  /**
   * Calculate weighted similarity between user preferences and song audio features
   */
  public static calculateUserSongSimilarity(
    userPreferences: UserPreferences,
    audioFeatures: AudioFeatures,
    weights?: Partial<UserPreferences>
  ): number {
    const defaultWeights = {
      danceability: 0.2,
      energy: 0.2,
      valence: 0.2,
      acousticness: 0.1,
      instrumentalness: 0.1,
      tempo: 0.1,
      liveness: 0.05,
      speechiness: 0.05
    };

    const finalWeights = { ...defaultWeights, ...weights };
    let similarity = 0;
    let totalWeight = 0;

    for (const [feature, weight] of Object.entries(finalWeights)) {
      if (typeof weight === 'number' && weight > 0) {
        const userValue = userPreferences[feature as keyof UserPreferences];
        const songValue = audioFeatures[feature as keyof AudioFeatures];

        if (typeof userValue === 'number' && typeof songValue === 'number') {
          let featureSimilarity: number;

          if (feature === 'tempo') {
            const normalizedUserValue = userValue / 200;
            const normalizedSongValue = songValue / 200;
            featureSimilarity = 1 - Math.abs(normalizedUserValue - normalizedSongValue);
          } else {
            featureSimilarity = 1 - Math.abs(userValue - songValue);
          }

          similarity += weight * featureSimilarity;
          totalWeight += weight;
        }
      }
    }

    return totalWeight > 0 ? similarity / totalWeight : 0;
  }

  /**
   * Calculate similarity between two songs based on audio features
   */
  public static calculateSongSimilarity(
    songA: AudioFeatures,
    songB: AudioFeatures
  ): number {
    const features = [
      'danceability',
      'energy',
      'valence',
      'acousticness',
      'instrumentalness',
      'liveness',
      'speechiness'
    ] as const;

    let similarity = 0;
    let count = 0;

    for (const feature of features) {
      const valueA = songA[feature];
      const valueB = songB[feature];

      if (typeof valueA === 'number' && typeof valueB === 'number') {
        similarity += 1 - Math.abs(valueA - valueB);
        count++;
      }
    }
    const tempoSimilarity = 1 - Math.abs(songA.tempo - songB.tempo) / 200;
    similarity += tempoSimilarity;
    count++;

    return count > 0 ? similarity / count : 0;
  }

  /**
   * Find most similar items using cosine similarity
   */
  public static findMostSimilar<T>(
    targetVector: number[],
    candidates: Array<{ id: string; vector: number[] }>,
    limit: number = 10
  ): SimilarityResult[] {
    const similarities: SimilarityResult[] = [];

    for (const candidate of candidates) {
      try {
        const similarity = this.cosineSimilarity(targetVector, candidate.vector);
        similarities.push({
          itemId: candidate.id,
          similarity,
          type: 'song'
        });
      } catch (error) {
        console.warn(`Error calculating similarity for ${candidate.id}:`, error);
      }
    }

    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, limit);
  }

  /**
   * Calculate Jaccard similarity for categorical features
   */
  public static jaccardSimilarity(setA: Set<string>, setB: Set<string>): number {
    const intersection = new Set([...setA].filter(x => setB.has(x)));
    const union = new Set([...setA, ...setB]);

    return union.size > 0 ? intersection.size / union.size : 0;
  }

  /**
   * Calculate genre similarity between two genre arrays
   */
  public static calculateGenreSimilarity(genresA: string[], genresB: string[]): number {
    const setA = new Set(genresA);
    const setB = new Set(genresB);

    return this.jaccardSimilarity(setA, setB);
  }

  /**
   * Normalize vector to unit length
   */
  public static normalizeVector(vector: number[]): number[] {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    
    if (magnitude === 0) {
      return vector;
    }

    return vector.map(val => val / magnitude);
  }

  /**
   * Calculate Pearson correlation coefficient
   */
  public static pearsonCorrelation(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have the same length');
    }

    const n = vectorA.length;
    const meanA = vectorA.reduce((sum, val) => sum + val, 0) / n;
    const meanB = vectorB.reduce((sum, val) => sum + val, 0) / n;

    let numerator = 0;
    let sumSqA = 0;
    let sumSqB = 0;

    for (let i = 0; i < n; i++) {
      const diffA = (vectorA[i] || 0) - meanA;
      const diffB = (vectorB[i] || 0) - meanB;
      
      numerator += diffA * diffB;
      sumSqA += diffA * diffA;
      sumSqB += diffB * diffB;
    }

    const denominator = Math.sqrt(sumSqA * sumSqB);
    
    return denominator === 0 ? 0 : numerator / denominator;
  }
}
