type Envelope<T> = { ok: boolean; data?: T; error?: { code?: string; message?: string }; metadata?: unknown };

export class InfraiError extends Error {
  code: string;
  status: number;
  constructor(code: string, message: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export class InfraiClient {
  private key: string;
  private baseUrl = "https://api.infrai.cc";

  constructor(key = process.env.INFRAI_API_KEY ?? "") {
    this.key = key;
    if (!this.key) throw new Error("INFRAI_API_KEY is required");
  }

  async request<T>(method: string, path: string, body?: unknown, writeId?: string): Promise<T> {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.key}`,
        "Content-Type": "application/json"
      };
      if (writeId) headers["Idempotency-Key"] = writeId;
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
      });
      const envelope = await response.json() as Envelope<T>;
      if (envelope.ok) return envelope.data as T;
      if (response.status === 429 && attempt < 3) {
        const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
        const delay = retryAfter > 0 ? retryAfter * 1000 : 250 * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
        continue;
      }
      const error = envelope.error ?? {};
      throw new InfraiError(error.code ?? "REQUEST_REJECTED", error.message ?? "Infrai request rejected", response.status);
    }
    throw new Error("request retry limit reached");
  }

  capture(exception: unknown, context: Record<string, unknown>) {
    return this.request("POST", "/v1/errors/capture", { exception, context }, `error-${context.work_order_id}`);
  }

  reportMetric(name: string, value: number, dimensions: Record<string, string>) {
    return this.request("POST", "/v1/metrics/report", {
      name,
      value,
      type: "counter",
      tags: dimensions
    }, `metric-${name}-${dimensions.work_order_id}`);
  }

  ingestLog(message: string, context: Record<string, unknown>) {
    return this.request("POST", "/v1/logs/ingest", {
      entries: [{ level: "info", message, context }]
    }, `log-${context.work_order_id}`);
  }

  scheduleHealthCheck(task: string) {
    return this.request("POST", "/v1/cron/create", { cron_expr: "*/5 * * * *", task }, "health-check-field-service");
  }
}
