import dns from 'node:dns';
import net from 'node:net';
import { DailyLogFile } from './logfile.js';
import { startServer } from './server.js';

// Docker/NAS alatt gyakran nincs működő IPv6 útvonal, a Node pedig az AAAA címet próbálná
// először: a kimenő kérések (képkeresés) ilyenkor időtúllépéssel elbuknak. IPv4 az első.
dns.setDefaultResultOrder('ipv4first');
net.setDefaultAutoSelectFamilyAttemptTimeout(500);

// A LaunchAgent a GMS_LOG_DIR változóval adja meg a naplómappát (~/Library/Logs/GMS);
// enélkül (kézi indításkor) a napló a standard kimenetre megy.
const logDir = process.env.GMS_LOG_DIR;
const logFile = logDir ? new DailyLogFile(logDir) : null;

try {
  const app = await startServer(undefined, {
    logger: logFile ? { level: 'info', stream: logFile } : true,
  });
  const shutdown = () => {
    // Ha egy futó képkeresés (külső szerver, hibák, újrapróbálkozás) elhúzódik, ne ez tartsa
    // vissza a leállást: néhány másodperc után kilépünk, a megszakított kártya később újra sorra kerül.
    setTimeout(() => process.exit(0), 5000).unref();
    void app.close().then(() => {
      logFile?.close();
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
} catch (err) {
  // Foglalt port vagy hibás beállítás: naplóba írunk és kilépünk, a launchd újrapróbálja.
  const message = `A GMS szerver nem indult el: ${(err as Error).message}`;
  logFile?.write(`${JSON.stringify({ level: 50, time: Date.now(), msg: message })}\n`);
  console.error(message);
  process.exit(1);
}
