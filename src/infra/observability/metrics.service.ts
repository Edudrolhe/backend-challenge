import { Injectable } from '@nestjs/common';

type Counters = Record<string, number>;

@Injectable()
export class MetricsService {
  private readonly counters: Counters = {};
  private readonly latencies: number[] = [];

  inc(name: string, labels: Record<string, string> = {}, value = 1): void {
    const key = this.key(name, labels);
    this.counters[key] = (this.counters[key] ?? 0) + value;
  }

  observeLatency(ms: number): void {
    this.latencies.push(ms);
    if (this.latencies.length > 5000) this.latencies.shift();
  }

  snapshot() {
    const sorted = [...this.latencies].sort((a, b) => a - b);
    const p = (q: number) => sorted[Math.floor(sorted.length * q)] ?? 0;
    return {
      counters: { ...this.counters },
      latencyMs: {
        count: sorted.length,
        p50: p(0.5),
        p95: p(0.95),
        p99: p(0.99),
      },
    };
  }

  private key(name: string, labels: Record<string, string>): string {
    const parts = Object.entries(labels).sort(([a], [b]) => a.localeCompare(b));
    return parts.length ? `${name}{${parts.map(([k, v]) => `${k}=${v}`).join(',')}}` : name;
  }
}