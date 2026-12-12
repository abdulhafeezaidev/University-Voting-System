import type { IncrementResponse, Options, Store } from "express-rate-limit";
import { cacheService } from "./redis";

export class ResilientRateLimitStore implements Store {
  private windowMs = 60_000;
  public readonly prefix: string;

  constructor(prefix = "rl:") {
    this.prefix = prefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs;
  }

  async increment(key: string): Promise<IncrementResponse> {
    return cacheService.incrementRateLimit(
      `${this.prefix}${key}`,
      this.windowMs
    );
  }

  async decrement(key: string): Promise<void> {
    await cacheService.decrementRateLimit(`${this.prefix}${key}`);
  }

  async resetKey(key: string): Promise<void> {
    await cacheService.resetRateLimit(`${this.prefix}${key}`);
  }
}
