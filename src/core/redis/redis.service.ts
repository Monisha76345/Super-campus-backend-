import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import Redis from "ioredis";
import { rethrowServiceError } from "src/core/common/http/service-error";
import {
  MILLISECONDS_PER_SECOND,
  REDIS_DEFAULT_DB,
  REDIS_DEFAULT_HOST,
  REDIS_DEFAULT_PORT,
  REDIS_MAX_RECONNECT_ATTEMPTS,
  REDIS_MAX_RECONNECT_DELAY_MS,
  REDIS_MAX_RETRIES_PER_REQUEST,
  REDIS_RECONNECT_STEP_MS,
} from "./constants/redis.constants";
import { describeCacheKey, errorMessage, parseCachedValue } from "./helpers/cache-value.helper";
import { MemoryCacheEntry } from "./types/redis.types";

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client: Redis | null = null;
  private keyPrefix: string | undefined;
  private isConnected = false;
  private readonly memoryStore = new Map<string, MemoryCacheEntry>();

  constructor(private readonly configService: ConfigService) {}

  async onModuleInit(): Promise<void> {
    try {
      this.logger.debug("Initialising the Redis client");
      const host = this.configService.get<string>("redis.host") ?? REDIS_DEFAULT_HOST;
      const port = this.configService.get<number>("redis.port") ?? REDIS_DEFAULT_PORT;
      const password = this.configService.get<string>("redis.password");
      const db = this.configService.get<number>("redis.db") ?? REDIS_DEFAULT_DB;
      this.keyPrefix = this.configService.get<string>("redis.keyPrefix") || undefined;
      this.client = new Redis({
        host,
        port,
        password,
        db,
        lazyConnect: false,
        maxRetriesPerRequest: REDIS_MAX_RETRIES_PER_REQUEST,
        enableOfflineQueue: false,
        retryStrategy: (times) => {
          if (times > REDIS_MAX_RECONNECT_ATTEMPTS) {
            return null;
          }
          return Math.min(times * REDIS_RECONNECT_STEP_MS, REDIS_MAX_RECONNECT_DELAY_MS);
        },
        ...(this.keyPrefix ? { keyPrefix: this.keyPrefix } : {}),
      });

      this.client.on("connect", () => {
        this.isConnected = true;
        this.logger.log("Connected to Redis successfully");
      });

      this.client.on("error", (err) => {
        this.isConnected = false;
        this.logger.warn(`Redis unavailable (${err.message}). Using in-memory fallback for local development.`);
      });

      this.client.on("close", () => {
        this.isConnected = false;
      });

      if (this.keyPrefix) {
        this.logger.log(`Redis key prefix enabled: ${this.keyPrefix}`);
      }
    } catch (error) {
      rethrowServiceError(error, this.logger, "RedisService.onModuleInit", "Could not start the cache");
    }
  }

  onModuleDestroy(): void {
    this.client?.disconnect();
    this.client = null;
  }

  getClient(): Redis {
    if (!this.client) {
      throw new Error("Redis client not initialized");
    }
    return this.client;
  }

  /** Configured prefix (e.g. `supercampus:`) — ioredis applies it to all commands automatically. */
  getKeyPrefix(): string | undefined {
    return this.keyPrefix;
  }

  async get<T = string>(key: string): Promise<T | null> {
    try {
      this.logger.debug(`Reading cache key=${describeCacheKey(key)}`);
      if (this.isConnected && this.client) {
        try {
          const value = await this.client.get(key);
          if (value === null) return null;
          return parseCachedValue<T>(value);
        } catch (error) {
          this.logger.warn(`Redis get failed (${errorMessage(error)}), falling back to memory store`);
        }
      }

      const item = this.memoryStore.get(key);
      if (!item) return null;
      if (item.expiresAt && Date.now() > item.expiresAt) {
        this.memoryStore.delete(key);
        return null;
      }
      return parseCachedValue<T>(item.value);
    } catch (error) {
      rethrowServiceError(error, this.logger, `RedisService.get key=${describeCacheKey(key)}`, "Could not read cached data");
    }
  }

  async set(key: string, value: string | object, ttlSeconds?: number): Promise<void> {
    try {
      this.logger.debug(`Writing cache key=${describeCacheKey(key)} ttlSeconds=${ttlSeconds ?? "none"}`);
      const serialized = typeof value === "string" ? value : JSON.stringify(value);
      if (this.isConnected && this.client) {
        try {
          if (ttlSeconds) {
            await this.client.setex(key, ttlSeconds, serialized);
          } else {
            await this.client.set(key, serialized);
          }
          return;
        } catch (error) {
          this.logger.warn(`Redis set failed (${errorMessage(error)}), falling back to memory store`);
        }
      }

      this.memoryStore.set(key, {
        value: serialized,
        expiresAt: ttlSeconds ? Date.now() + ttlSeconds * MILLISECONDS_PER_SECOND : undefined,
      });
    } catch (error) {
      rethrowServiceError(error, this.logger, `RedisService.set key=${describeCacheKey(key)}`, "Could not save cached data");
    }
  }

  async del(key: string): Promise<void> {
    try {
      this.logger.debug(`Deleting cache key=${describeCacheKey(key)}`);
      if (this.isConnected && this.client) {
        try {
          await this.client.del(key);
        } catch (error) {
          this.logger.warn(`Redis del failed (${errorMessage(error)}), removing from memory store only`);
        }
      }
      this.memoryStore.delete(key);
    } catch (error) {
      rethrowServiceError(error, this.logger, `RedisService.del key=${describeCacheKey(key)}`, "Could not clear cached data");
    }
  }
}
