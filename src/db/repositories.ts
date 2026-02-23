import { DatabaseConnection } from './connection';
import { User, Song, Interaction, InteractionType } from '@/types';

export class UserRepository {
  private db: DatabaseConnection;

  constructor() {
    this.db = DatabaseConnection.getInstance();
  }

  async create(user: Omit<User, 'id' | 'createdAt' | 'updatedAt'>): Promise<User> {
    const result = await this.db.query(
      'INSERT INTO users (username, email, preferences, embedding) VALUES ($1, $2, $3, $4) RETURNING *',
      [user.username, user.email, JSON.stringify(user.preferences), user.embedding]
    );
    return this.mapRowToUser(result.rows[0]);
  }

  async findById(id: string): Promise<User | null> {
    const result = await this.db.query('SELECT * FROM users WHERE id = $1', [id]);
    return result.rows.length > 0 ? this.mapRowToUser(result.rows[0]) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const result = await this.db.query('SELECT * FROM users WHERE username = $1', [username]);
    return result.rows.length > 0 ? this.mapRowToUser(result.rows[0]) : null;
  }

  async updateEmbedding(id: string, embedding: number[]): Promise<void> {
    await this.db.query('UPDATE users SET embedding = $1 WHERE id = $2', [embedding, id]);
  }

  async getAllWithEmbeddings(): Promise<User[]> {
    const result = await this.db.query('SELECT * FROM users WHERE embedding IS NOT NULL');
    return result.rows.map(row => this.mapRowToUser(row));
  }

  async getInteractionHistory(userId: string, limit: number = 1000): Promise<Interaction[]> {
    const result = await this.db.query(
      'SELECT * FROM interactions WHERE user_id = $1 ORDER BY timestamp DESC LIMIT $2',
      [userId, limit]
    );
    return result.rows.map(row => this.mapRowToInteraction(row));
  }

  private mapRowToUser(row: any): User {
    return {
      id: row.id,
      username: row.username,
      email: row.email,
      preferences: row.preferences,
      embedding: row.embedding,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  private mapRowToInteraction(row: any): Interaction {
    return {
      id: row.id,
      userId: row.user_id,
      songId: row.song_id,
      type: row.type as InteractionType,
      timestamp: row.timestamp,
      duration: row.duration,
      context: row.context
    };
  }
}

export class SongRepository {
  private db: DatabaseConnection;

  constructor() {
    this.db = DatabaseConnection.getInstance();
  }

  async create(song: Omit<Song, 'id' | 'createdAt' | 'updatedAt'>): Promise<Song> {
    const result = await this.db.query(
      'INSERT INTO songs (title, artist, album, genre, duration, audio_features, embedding, popularity, release_date, spotify_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *',
      [
        song.title,
        song.artist,
        song.album,
        song.genre,
        song.duration,
        JSON.stringify(song.audioFeatures),
        song.embedding,
        song.popularity,
        song.releaseDate,
        song.spotifyId
      ]
    );
    return this.mapRowToSong(result.rows[0]);
  }

  async findById(id: string): Promise<Song | null> {
    const result = await this.db.query('SELECT * FROM songs WHERE id = $1', [id]);
    return result.rows.length > 0 ? this.mapRowToSong(result.rows[0]) : null;
  }

  async findBySpotifyId(spotifyId: string): Promise<Song | null> {
    const result = await this.db.query('SELECT * FROM songs WHERE spotify_id = $1', [spotifyId]);
    return result.rows.length > 0 ? this.mapRowToSong(result.rows[0]) : null;
  }

  async updateEmbedding(id: string, embedding: number[]): Promise<void> {
    await this.db.query('UPDATE songs SET embedding = $1 WHERE id = $2', [embedding, id]);
  }

  async getAllWithEmbeddings(): Promise<Song[]> {
    const result = await this.db.query('SELECT * FROM songs WHERE embedding IS NOT NULL');
    return result.rows.map(row => this.mapRowToSong(row));
  }

  async getRandomSongs(limit: number = 100): Promise<Song[]> {
    const result = await this.db.query('SELECT * FROM songs ORDER BY RANDOM() LIMIT $1', [limit]);
    return result.rows.map(row => this.mapRowToSong(row));
  }

  async getPopularSongs(limit: number = 100): Promise<Song[]> {
    const result = await this.db.query('SELECT * FROM songs ORDER BY popularity DESC LIMIT $1', [limit]);
    return result.rows.map(row => this.mapRowToSong(row));
  }

  async searchByTitle(title: string, limit: number = 20): Promise<Song[]> {
    const result = await this.db.query(
      'SELECT * FROM songs WHERE title ILIKE $1 ORDER BY popularity DESC LIMIT $2',
      [`%${title}%`, limit]
    );
    return result.rows.map(row => this.mapRowToSong(row));
  }

  async getSongsByGenre(genre: string, limit: number = 50): Promise<Song[]> {
    const result = await this.db.query(
      'SELECT * FROM songs WHERE $1 = ANY(genre) ORDER BY popularity DESC LIMIT $2',
      [genre, limit]
    );
    return result.rows.map(row => this.mapRowToSong(row));
  }

  private mapRowToSong(row: any): Song {
    return {
      id: row.id,
      title: row.title,
      artist: row.artist,
      album: row.album,
      genre: row.genre,
      duration: row.duration,
      audioFeatures: row.audio_features,
      embedding: row.embedding,
      popularity: row.popularity,
      releaseDate: row.release_date,
      spotifyId: row.spotify_id,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }
}

export class InteractionRepository {
  private db: DatabaseConnection;

  constructor() {
    this.db = DatabaseConnection.getInstance();
  }

  async create(interaction: Omit<Interaction, 'id' | 'timestamp'>): Promise<Interaction> {
    const result = await this.db.query(
      'INSERT INTO interactions (user_id, song_id, type, duration, context) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [
        interaction.userId,
        interaction.songId,
        interaction.type,
        interaction.duration,
        interaction.context ? JSON.stringify(interaction.context) : null
      ]
    );
    return this.mapRowToInteraction(result.rows[0]);
  }

  async getUserInteractions(userId: string, limit: number = 1000): Promise<Interaction[]> {
    const result = await this.db.query(
      'SELECT * FROM interactions WHERE user_id = $1 ORDER BY timestamp DESC LIMIT $2',
      [userId, limit]
    );
    return result.rows.map(row => this.mapRowToInteraction(row));
  }

  async getSongInteractions(songId: string, limit: number = 1000): Promise<Interaction[]> {
    const result = await this.db.query(
      'SELECT * FROM interactions WHERE song_id = $1 ORDER BY timestamp DESC LIMIT $2',
      [songId, limit]
    );
    return result.rows.map(row => this.mapRowToInteraction(row));
  }

  async getUserSongInteraction(userId: string, songId: string): Promise<Interaction | null> {
    const result = await this.db.query(
      'SELECT * FROM interactions WHERE user_id = $1 AND song_id = $2 ORDER BY timestamp DESC LIMIT 1',
      [userId, songId]
    );
    return result.rows.length > 0 ? this.mapRowToInteraction(result.rows[0]) : null;
  }

  async getInteractionStats(userId: string): Promise<{ [key: string]: number }> {
    const result = await this.db.query(
      'SELECT type, COUNT(*) as count FROM interactions WHERE user_id = $1 GROUP BY type',
      [userId]
    );
    
    const stats: { [key: string]: number } = {};
    result.rows.forEach(row => {
      stats[row.type] = parseInt(row.count);
    });
    
    return stats;
  }

  private mapRowToInteraction(row: any): Interaction {
    return {
      id: row.id,
      userId: row.user_id,
      songId: row.song_id,
      type: row.type as InteractionType,
      timestamp: row.timestamp,
      duration: row.duration,
      context: row.context
    };
  }
}
