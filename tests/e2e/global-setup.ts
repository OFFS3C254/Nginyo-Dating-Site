import { resetTestNumbers } from "./support";

/** Every run starts from clean test numbers. */
export default async function globalSetup() {
  await resetTestNumbers([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
}
