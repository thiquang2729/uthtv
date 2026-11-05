const { spawn } = require('child_process');
const path = require('path');

console.log('=====================================================');
console.log('🚀 Khởi động Hệ thống Chấm công & Quản lý thiết bị UTH-TV');
console.log('=====================================================');

const isWindows = process.platform === 'win32';
const npmCmd = isWindows ? 'npm.cmd' : 'npm';

// 1. Start Server
const serverProcess = spawn(npmCmd, ['run', 'start:prod'], {
  cwd: path.join(__dirname, 'server'),
  stdio: 'pipe',
  shell: true,
});

serverProcess.stdout.on('data', (data) => {
  process.stdout.write(`[SERVER] ${data}`);
});

serverProcess.stderr.on('data', (data) => {
  process.stderr.write(`[SERVER ERR] ${data}`);
});

// 2. Start Client (Vite)
const clientProcess = spawn(npmCmd, ['run', 'dev'], {
  cwd: path.join(__dirname, 'client'),
  stdio: 'pipe',
  shell: true,
});

clientProcess.stdout.on('data', (data) => {
  process.stdout.write(`[CLIENT] ${data}`);
});

clientProcess.stderr.on('data', (data) => {
  process.stderr.write(`[CLIENT ERR] ${data}`);
});

const cleanup = () => {
  console.log('\nĐang dừng các dịch vụ...');
  try {
    serverProcess.kill();
    clientProcess.kill();
  } catch (e) {}
  process.exit();
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
