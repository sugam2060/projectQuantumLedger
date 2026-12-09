# health

Probes for the orchestrator. Both routes are public (`@Public()`) and skip the throttler (`@SkipThrottle()`).

| Method | Path            | Result                                                                                                               |
| ------ | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| GET    | `/health/live`  | `200 { status: "ok" }`. The process answers; no dependency is touched.                                               |
| GET    | `/health/ready` | `200 { status: "ok", checks: { database: "up", redis: "up" } }`, or `503` with the same shape and `status: "error"`. |

## Rules

- Readiness runs `SELECT 1` (as `fortis_app`, through `HealthRepository`) and a Redis `PING`, in parallel, each with a 2 s timeout. A hung dependency reports `down` instead of hanging the probe.
- Responses carry no error text or connection details; the reason is logged (`Readiness: <name> is down (...)`).
- Point the liveness probe at `/live` only. A failing database must not restart the process; use `/ready` to take the instance out of rotation.
- The queue (BullMQ) is deliberately not part of readiness: it shares Redis, and mail is retried by the queue.

## Tests

`test/health.service.spec.ts`, `test/health.controller.spec.ts`; the live app is covered in `../../test/app/health.e2e-spec.ts`.
