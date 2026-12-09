import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const mime = {
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', mjs: 'text/javascript; charset=utf-8',
};
// 게임에 필요한 파일만 제공하고 서버는 PC 내부 주소에만 바인딩한다.
const publicFiles = new Set([
  '/index.html', '/styles.css', '/src/main.mjs', '/src/levels.mjs',
  '/src/game.mjs', '/src/deduction.mjs', '/src/hints.mjs',
]);
const args = process.argv.slice(2);
const explicitPort = args.find((argument) => argument.startsWith('--port='));
const port = explicitPort ? Number(explicitPort.slice('--port='.length)) : 4173;
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('포트는 0~65535 범위의 정수로 지정하세요.');
  process.exit(1);
}

const server = createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const [pathname] = request.url.split('?');
  const file = pathname === '/' ? '/index.html' : pathname;
  if (file === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  if (!publicFiles.has(file)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(new URL(`.${file}`, import.meta.url));
    response.writeHead(200, {
      'Content-Type': mime[file.split('.').at(-1)],
      'Content-Length': body.length,
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      'X-Content-Type-Options': 'nosniff',
    }).end(request.method === 'HEAD' ? undefined : body);
  } catch (error) {
    console.error(error.message);
    response.writeHead(500).end();
  }
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && !explicitPort) {
    server.listen(0, '127.0.0.1');
    return;
  }
  console.error(`게임 서버를 시작할 수 없습니다. ${error.message}`);
  process.exitCode = 1;
});

server.on('listening', () => {
  const url = `http://127.0.0.1:${server.address().port}/`;
  console.log(`잔향 수색  ${url}`);
  console.log('종료하려면 이 창에서 Ctrl+C를 누르세요.');
  if (args.includes('--open') && !args.includes('--no-open') && process.platform === 'win32') {
    const browser = spawn('explorer.exe', [url], { windowsHide: true, detached: true, stdio: 'ignore' });
    browser.on('error', () => console.log(`브라우저 주소창에서 ${url}을 여세요.`));
    browser.unref();
  }
});

server.listen(port, '127.0.0.1');
