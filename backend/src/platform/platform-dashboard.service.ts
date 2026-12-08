import { Injectable } from '@nestjs/common';
import { PlatformDashboardRepository } from './platform-dashboard.repository';
import type { PlatformSummary } from './types';

/** Read-only overview numbers for the Fortis staff home screen. */
@Injectable()
export class PlatformDashboardService {
  constructor(private readonly repository: PlatformDashboardRepository) {}

  summary(platformUserId: string): Promise<PlatformSummary> {
    return this.repository.summary(platformUserId);
  }
}
