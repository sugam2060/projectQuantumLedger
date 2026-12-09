import { ConfigModule } from '@nestjs/config';

// Importing `src/jobs/email/email.module.ts` (directly or through a feature barrel) starts a 5 s
// ConditionalModule timer that only stops once ConfigModule.forRoot() ran. Unit specs never boot AppModule, so
// the timer would fire later and fail whichever suite shares the worker. Resolve it up front without reading
// a .env file.
void ConfigModule.forRoot({ ignoreEnvFile: true });
