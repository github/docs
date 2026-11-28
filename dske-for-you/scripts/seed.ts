// Explicit, idempotent seed (TODO §5): the 6 spaces, the 20-item menu and the wallet receiver setting.
// Never overwrites a price or setting that already exists. Usage: DATABASE_URL=… pnpm db:seed
import "dotenv/config";

import { seedWorkspace } from "../server/workspace/catalog";
import { requireDb } from "../server/workspace/core";

async function main() {
  const db = await requireDb();
  await seedWorkspace(db);
  console.log("[seed] spaces, menu and settings are present (existing rows left unchanged)");
  process.exit(0);
}

main().catch((error) => {
  console.error("[seed] failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
