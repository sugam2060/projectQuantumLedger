export type DependencyState = 'up' | 'down';

/** Body of `GET /health/ready`. */
export type ReadinessReport = {
  status: 'ok' | 'error';
  checks: { database: DependencyState; redis: DependencyState };
};
