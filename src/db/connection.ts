import { Pool, PoolClient } from 'pg';
import { createClient, RedisClientType } from 'redis';
import { config } from 'dotenv';

config();

export class DatabaseConnection {
  private static instance: DatabaseConnection;
  private pgPool: Pool;
  private redisClient: RedisClientType;

  private constructor() {
    this.pgPool = new Pool({
      connectionString: process.env.DATABASE_URL || 'postgresql://localhost:5432/music_recommendations',
      max: 20,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });

    this.redisClient = createClient({
      url: process.env.REDIS_URL || 'redis://localhost:6379',
    });

    this.redisClient.on('error', (err: any) => {
      console.error('Redis Client Error:', err);
    });
  }

  public static getInstance(): DatabaseConnection {
    if (!DatabaseConnection.instance) {
      DatabaseConnection.instance = new DatabaseConnection();
    }
    return DatabaseConnection.instance;
  }

  public async connect(): Promise<void> {
    try {
      await this.redisClient.connect();
      console.log('Connected to Redis');
      
      const client = await this.pgPool.connect();
      await client.query('SELECT NOW()');
      client.release();
      console.log('Connected to PostgreSQL');
    } catch (error) {
      console.error('Database connection failed:', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    await this.redisClient.disconnect();
    await this.pgPool.end();
  }

  public getPool(): Pool {
    return this.pgPool;
  }

  public getRedisClient(): RedisClientType {
    return this.redisClient;
  }

  public async query(text: string, params?: any[]): Promise<any> {
    const client = await this.pgPool.connect();
    try {
      const result = await client.query(text, params);
      return result;
    } finally {
      client.release();
    }
  }

  public async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pgPool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}
