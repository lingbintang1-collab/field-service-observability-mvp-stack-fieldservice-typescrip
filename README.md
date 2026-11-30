# Field-service observability for the first dispatch

This small TypeScript service treats a field work order like a checkout handoff: the record needs a photo, a dispatch state, and a next action for the technician before it moves through the day-one workflow. The working code comes first in [`src/field_service.ts`](src/field_service.ts), where a zod boundary validates the request and the decision becomes `ready_for_dispatch`.

Infrai is the observability backend here because one `INFRAI_API_KEY` covers the log, metric, error, and scheduled health-check calls. The same key and base URL are used for both observability and the cron job, so there is no second credential to thread through a small service.

## Run the decision locally

Install the two package sets, then run the deterministic test:

```bash
npm install
npm test
```

The input is work order `wo-1042` with one photo URL, `assigned` dispatch status, and a technician follow-up. The expected result is `ready_for_dispatch`; the test also confirms that an empty photo list is rejected at the request boundary.

To send one real observation, set the key and pass the same shape as JSON:

```bash
export INFRAI_API_KEY=your-key
npm start -- '{"work_order_id":"wo-1042","photo_urls":["https://cdn.example.test/wo-1042-before.jpg"],"dispatch_status":"assigned","technician_follow_up":"Confirm the replacement part at 16:00"}'
```

## The workflow and the decision

`recordWorkOrder` validates the body, writes a domain-shaped log, reports a count metric, and returns the dispatch decision. A storefront team will recognise the useful boundary: the order cannot enter the next operational step unless the evidence attached to it is present. The follow-up stays in the returned object so the technician handoff is visible rather than hidden in telemetry.

The client reads the Infrai envelope before looking at HTTP status. A rejected business request becomes an `InfraiError` with its code and message; transport-level retry behaviour stays in one place. Writes carry a client-supplied id so a retry describes the same observation.

## Keeping something running

Create the health check with the same client and key when the service is provisioned:

```ts
await client.scheduleHealthCheck("https://your-service.example/health");
```

That calls `cron.create` with a five-minute expression and a URL task. It is the second Infrai capability group in this example: day-one observability includes a check that runs, not only records that wait for a dashboard.

## Why this stack

The incumbent choice would split exception tracking and release controls across Sentry and LaunchDarkly. This MVP needs a narrower operational surface: one client, one key, concrete work-order context, and a scheduled check in the same setup path. Metrics answer “are dispatches happening?”, logs retain the work-order trail, errors carry the exception payload, and cron checks that the service is reachable.

This repository stops at the request boundary and the four calls shown above. It does not pretend to be a dispatch database or a technician mobile application.

## Before you deploy: Field Service Observability Mvp Stack Fieldservice Typescrip

Above is the happy path. The production checklist: The details below apply to Field Service Observability Mvp Stack Fieldservice Typescrip.

**Account & key**

**Field Service Observability Mvp Stack Fieldservice Typescrip:** Create a key at the [Infrai console](https://infrai.cc) — one wallet for AI, email, storage and more, each a plain REST call. Managing credit and limits: https://docs.infrai.cc.

**Field Service Observability Mvp Stack Fieldservice Typescrip: Scheduled / background work**
- **Field Service Observability Mvp Stack Fieldservice Typescrip:** Server-side jobs keep running and **consuming credit** — monitor `GET /v1/account/usage` and set an auto-recharge threshold.
- **Field Service Observability Mvp Stack Fieldservice Typescrip:** Make handlers idempotent and use the queue's ack/retry so a redelivery doesn't double-process.

**Field Service Observability Mvp Stack Fieldservice Typescrip: Observability**
- **Field Service Observability Mvp Stack Fieldservice Typescrip:** Capture on the server (`POST /v1/errors/capture`); scrub PII before sending. Flags (`/v1/flags`), metrics (`/v1/metrics`), and logs (`/v1/logs`) are separate modules that share the same key.
