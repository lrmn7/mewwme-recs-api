import { DatabaseConnection } from './connection';

export class DatabaseSchema {
  private db: DatabaseConnection;

  constructor() {
    this.db = DatabaseConnection.getInstance();
  }

  public async initialize(): Promise<void> {
    await this.createTables();
    await this.createIndexes();
    await this.createFunctions();
  }

  private async createTables(): Promise<void> {
    const queries = [
      `CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        username VARCHAR(255) UNIQUE NOT NULL,
        email VARCHAR(255) UNIQUE,
        preferences JSONB NOT NULL DEFAULT '{}',
        embedding FLOAT[],
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`,

      `CREATE TABLE IF NOT EXISTS songs (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        title VARCHAR(500) NOT NULL,
        artist VARCHAR(255) NOT NULL,
        album VARCHAR(255),
        genre TEXT[],
        duration INTEGER NOT NULL,
        audio_features JSONB NOT NULL,
        embedding FLOAT[],
        popularity INTEGER DEFAULT 0,
        release_date DATE,
        spotify_id VARCHAR(255) UNIQUE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`,

      `CREATE TABLE IF NOT EXISTS interactions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        song_id UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
        type VARCHAR(50) NOT NULL,
        timestamp TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
        duration INTEGER,
        context JSONB,
        UNIQUE(user_id, song_id, timestamp)
      )`,

      `CREATE TABLE IF NOT EXISTS user_embeddings_history (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        embedding FLOAT[] NOT NULL,
        model_version VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`,

      `CREATE TABLE IF NOT EXISTS song_embeddings_history (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        song_id UUID NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
        embedding FLOAT[] NOT NULL,
        model_version VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`,

      `CREATE TABLE IF NOT EXISTS training_metrics (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        model_type VARCHAR(50) NOT NULL,
        loss FLOAT NOT NULL,
        accuracy FLOAT,
        precision FLOAT,
        recall FLOAT,
        f1_score FLOAT,
        epoch INTEGER,
        batch_size INTEGER,
        learning_rate FLOAT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`,

      `CREATE TABLE IF NOT EXISTS recommendation_cache (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        recommendations JSONB NOT NULL,
        expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
      )`
    ];

    for (const query of queries) {
      await this.db.query(query);
    }
  }

  private async createIndexes(): Promise<void> {
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)',
      'CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)',
      'CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_songs_title ON songs(title)',
      'CREATE INDEX IF NOT EXISTS idx_songs_artist ON songs(artist)',
      'CREATE INDEX IF NOT EXISTS idx_songs_genre ON songs USING GIN(genre)',
      'CREATE INDEX IF NOT EXISTS idx_songs_popularity ON songs(popularity)',
      'CREATE INDEX IF NOT EXISTS idx_songs_spotify_id ON songs(spotify_id)',
      'CREATE INDEX IF NOT EXISTS idx_interactions_user_id ON interactions(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_interactions_song_id ON interactions(song_id)',
      'CREATE INDEX IF NOT EXISTS idx_interactions_type ON interactions(type)',
      'CREATE INDEX IF NOT EXISTS idx_interactions_timestamp ON interactions(timestamp)',
      'CREATE INDEX IF NOT EXISTS idx_interactions_user_song ON interactions(user_id, song_id)',
      'CREATE INDEX IF NOT EXISTS idx_user_embeddings_user_id ON user_embeddings_history(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_song_embeddings_song_id ON song_embeddings_history(song_id)',
      'CREATE INDEX IF NOT EXISTS idx_training_metrics_model_type ON training_metrics(model_type)',
      'CREATE INDEX IF NOT EXISTS idx_training_metrics_created_at ON training_metrics(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_recommendation_cache_user_id ON recommendation_cache(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_recommendation_cache_expires_at ON recommendation_cache(expires_at)'
    ];

    for (const indexQuery of indexes) {
      await this.db.query(indexQuery);
    }
  }

  private async createFunctions(): Promise<void> {
    const updateTimestampFunction = `
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$ language 'plpgsql';
    `;

    await this.db.query(updateTimestampFunction);

    const triggers = [
      'CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()',
      'CREATE TRIGGER update_songs_updated_at BEFORE UPDATE ON songs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()'
    ];

    for (const trigger of triggers) {
      await this.db.query(trigger);
    }

    const cosineSimilarityFunction = `
      CREATE OR REPLACE FUNCTION cosine_similarity(a FLOAT[], b FLOAT[])
      RETURNS FLOAT AS $$
      DECLARE
        dot_product FLOAT := 0;
        norm_a FLOAT := 0;
        norm_b FLOAT := 0;
        i INTEGER;
      BEGIN
        IF array_length(a, 1) != array_length(b, 1) THEN
          RETURN 0;
        END IF;
        
        FOR i IN 1..array_length(a, 1) LOOP
          dot_product := dot_product + a[i] * b[i];
          norm_a := norm_a + a[i] * a[i];
          norm_b := norm_b + b[i] * b[i];
        END LOOP;
        
        IF norm_a = 0 OR norm_b = 0 THEN
          RETURN 0;
        END IF;
        
        RETURN dot_product / (sqrt(norm_a) * sqrt(norm_b));
      END;
      $$ LANGUAGE plpgsql;
    `;

    await this.db.query(cosineSimilarityFunction);
  }

  public async seedSampleData(): Promise<void> {
    const userCount = await this.db.query('SELECT COUNT(*) FROM users');
    if (parseInt(userCount.rows[0].count) > 0) {
      console.log('Sample data already exists, skipping seed');
      return;
    }

    console.log('Seeding sample data...');

    const sampleUsers = [
      {
        username: 'music_lover_1',
        email: 'user1@example.com',
        preferences: {
          genres: ['pop', 'rock', 'electronic'],
          artists: ['The Beatles', 'Daft Punk', 'Taylor Swift'],
          danceability: 0.7,
          energy: 0.8,
          valence: 0.6,
          tempo: 120,
          acousticness: 0.3,
          instrumentalness: 0.2,
          liveness: 0.1,
          speechiness: 0.1
        }
      },
      {
        username: 'jazz_fan',
        email: 'user2@example.com',
        preferences: {
          genres: ['jazz', 'blues', 'soul'],
          artists: ['Miles Davis', 'John Coltrane', 'Ella Fitzgerald'],
          danceability: 0.4,
          energy: 0.5,
          valence: 0.5,
          tempo: 100,
          acousticness: 0.8,
          instrumentalness: 0.6,
          liveness: 0.3,
          speechiness: 0.1
        }
      }
    ];

    for (const user of sampleUsers) {
      await this.db.query(
        'INSERT INTO users (username, email, preferences) VALUES ($1, $2, $3)',
        [user.username, user.email, JSON.stringify(user.preferences)]
      );
    }

    const sampleSongs = [
      {
        title: 'Bohemian Rhapsody',
        artist: 'Queen',
        album: 'A Night at the Opera',
        genre: ['rock', 'progressive rock'],
        duration: 355,
        audio_features: {
          danceability: 0.3,
          energy: 0.7,
          valence: 0.4,
          tempo: 72,
          acousticness: 0.1,
          instrumentalness: 0.0,
          liveness: 0.1,
          speechiness: 0.1,
          loudness: -8.0,
          key: 0,
          mode: 1,
          time_signature: 4
        },
        popularity: 95
      },
      {
        title: 'One More Time',
        artist: 'Daft Punk',
        album: 'Discovery',
        genre: ['electronic', 'house'],
        duration: 320,
        audio_features: {
          danceability: 0.8,
          energy: 0.9,
          valence: 0.9,
          tempo: 123,
          acousticness: 0.0,
          instrumentalness: 0.0,
          liveness: 0.1,
          speechiness: 0.1,
          loudness: -5.0,
          key: 7,
          mode: 1,
          time_signature: 4
        },
        popularity: 88
      }
    ];

    for (const song of sampleSongs) {
      await this.db.query(
        'INSERT INTO songs (title, artist, album, genre, duration, audio_features, popularity) VALUES ($1, $2, $3, $4, $5, $6, $7)',
        [
          song.title,
          song.artist,
          song.album,
          song.genre,
          song.duration,
          JSON.stringify(song.audio_features),
          song.popularity
        ]
      );
    }

    console.log('Sample data seeded successfully');
  }
}
