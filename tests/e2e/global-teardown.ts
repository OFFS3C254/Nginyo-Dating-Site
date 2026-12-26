import { resetTestNumbers } from "./support";

/** No test staff stay behind: a leftover owner would block `pnpm staff:owner`. */
export default async function globalTeardown() {
  await resetTestNumbers([31, 32, 33, 289]);
}
