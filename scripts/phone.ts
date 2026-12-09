/**
 * Serves the production build for testing on the Mac and on a phone on the same Wi-Fi,
 * and prints both addresses. Run `pnpm build` first (`pnpm phone` does).
 *
 * Over plain http from another device, phones won't install the app, run it offline or
 * grant persistent storage; on the Mac's localhost all of it works.
 */
import { spawn } from 'node:child_process';
import { networkInterfaces } from 'node:os';

const PORT = '4173';

const lan = Object.values(networkInterfaces())
  .flat()
  .find((address) => address?.family === 'IPv4' && !address.internal)?.address;

console.log(`\nMac:    http://localhost:${PORT}`);
console.log(
  lan ? `Phone:  http://${lan}:${PORT}  (same Wi-Fi)\n` : 'Phone:  no Wi-Fi address found\n',
);

spawn('pnpm', ['exec', 'vite', 'preview', '--host', '--port', PORT, '--strictPort'], {
  stdio: 'inherit',
});
