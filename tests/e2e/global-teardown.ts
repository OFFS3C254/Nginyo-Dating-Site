import { resetTestLogins } from "./support";

/** No test staff stay behind: a leftover owner would block `pnpm staff:owner`. */
export default async function globalTeardown() {
  await resetTestLogins([31, 32, 33, 289]);
}
