const path = require('node:path');

const root = path.resolve(__dirname, '../..');

module.exports = {
  apps: [
    {
      name: 'stranger-chat-api',
      cwd: path.join(root, 'apps/server'),
      script: 'dist/server.js',
      exec_mode: 'fork',
      instances: 1,
      max_memory_restart: '600M',
      kill_timeout: 12000,
      env: { NODE_ENV: 'production' },
    },
    {
      name: 'stranger-chat-web',
      cwd: path.join(root, 'apps/web'),
      script: 'node_modules/next/dist/bin/next',
      args: 'start --port 3000 --hostname 127.0.0.1',
      exec_mode: 'fork',
      instances: 1,
      max_memory_restart: '600M',
      kill_timeout: 10000,
      env: { NODE_ENV: 'production' },
    },
  ],
};
