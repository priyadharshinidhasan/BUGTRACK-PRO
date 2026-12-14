const { env, assertEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { startScanner } = require('./services/slaService');

async function main() {
  assertEnv();
  await connectDB();
  const app = createApp();
  app.listen(env.port, () => console.log(`BUGTRACK PRO API listening on http://localhost:${env.port} (${env.nodeEnv})`));
  if (env.enableSlaScanner) startScanner();
}
main().catch((err) => { console.error('Failed to start server:', err.message); process.exit(1); });
