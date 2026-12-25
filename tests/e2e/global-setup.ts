import { resetTestNumbers } from "./support";

/** Every run starts from clean test numbers. */
export default async function globalSetup() {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  await resetTestNumbers([...range(1, 20), ...range(200, 299)]);
}
