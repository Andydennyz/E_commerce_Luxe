import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

crons.interval(
  "expire workspace trials",
  { minutes: 60 },
  internal.workspaces.expireTrials,
  {},
);

crons.interval(
  "prune old client diagnostics",
  { hours: 24 },
  internal.platformDiagnostics.cleanupOldClientErrors,
  {},
);

export default crons;
