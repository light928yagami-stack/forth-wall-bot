// ============================================================
//  PM2 Ecosystem Configuration — THE FORTH WALL Bot
//  Production-ready deployment config for any server
// ============================================================
//  Install PM2:  npm install -g pm2
//  Start bot:    pm2 start ecosystem.config.js
//  Save state:   pm2 save
//  Auto-start:   pm2 startup
// ============================================================

module.exports = {
  apps: [
    {
      name: 'forth-wall-bot',
      script: 'index.js',

      // 🤖 Auto-restart if crash
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 10,
      restart_delay: 5000, // 5 sec wait between restarts

      // 📊 Logging
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      error_file: 'logs/error.log',
      out_file: 'logs/output.log',
      log_file: 'logs/combined.log',
      merge_logs: true,

      // ⏰ Graceful shutdown
      kill_timeout: 10000, // 10s to cleanup before force kill
      listen_timeout: 30000,

      // 🌐 Environment (override via .env file)
      env: {
        NODE_ENV: 'production',
      },
      env_development: {
        NODE_ENV: 'development',
      },
    },
  ],
};
