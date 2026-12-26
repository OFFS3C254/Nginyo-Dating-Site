import { resetTestLogins } from "./support";

/** Every run starts from clean test logins. */
export default async function globalSetup() {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);
  await resetTestLogins([...range(1, 37), ...range(200, 299)]);
}
