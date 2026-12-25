/**
 * The push services browsers really use. The server posts to these
 * addresses, so anything else a browser sends is refused: it could point at
 * a private server.
 */
const HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Samsung Internet
  /^([a-z0-9-]+\.)*push\.services\.mozilla\.com$/, // Firefox
  /^([a-z0-9-]+\.)*push\.apple\.com$/, // Safari
  /^([a-z0-9-]+\.)*notify\.windows\.com$/, // Edge
];

export function isPushEndpoint(value: string): boolean {
  if (!URL.canParse(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    HOSTS.some((host) => host.test(url.hostname))
  );
}
