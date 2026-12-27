const { spawn } = require('node:child_process');
const { once } = require('node:events');

async function withServer(run) {
  // Port 0 gives every test run a fresh origin, isolated from the SQLite profile.
  const server = spawn('python3', ['-u', '-m', 'http.server', '0', '--bind', '127.0.0.1'], {
    cwd: require('node:path').resolve(__dirname, '..'),
    stdio: ['ignore', 'pipe', 'ignore'],
  });
  const closed = once(server, 'exit');
  try {
    const port = await Promise.race([
      once(server.stdout, 'data').then(([chunk]) => String(chunk).match(/port (\d+)/)?.[1]),
      closed.then(() => null),
    ]);
    if (!port) throw Error('Test HTTP server did not start');
    await run('http://127.0.0.1:' + port);
  } finally {
    server.kill();
    await closed;
  }
}
module.exports = withServer;
