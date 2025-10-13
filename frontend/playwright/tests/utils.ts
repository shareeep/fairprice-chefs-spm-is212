export function uniqueName(prefix = 'E2E Project') {
  return `${prefix} ${Date.now()}`;
}

export function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}
