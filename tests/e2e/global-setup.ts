import { resetTestNumbers } from "./support";

/** Every run starts from clean test numbers. */
export default async function globalSetup() {
  await resetTestNumbers(Array.from({ length: 20 }, (_, i) => i + 1));
}
