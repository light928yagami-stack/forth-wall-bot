<div align="center">
  <h1>🤖 THE FORTH WALL</h1>
  <p><strong>All-in-One Discord Bot</strong></p>
  <p>🎵 Music • ⬆️ Leveling • 📺 YouTube Notifications • 👋 Welcome • 🛡️ Moderation • 🔒 Security</p>
  <p>
    <strong>Language:</strong> Hindi & English — Dono mein kaam karta hai!
  </p>
  <p>
    <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen" alt="Node.js">
    <img src="https://img.shields.io/badge/discord.js-v14-blue" alt="discord.js v14">
    <img src="https://img.shields.io/badge/license-MIT-purple" alt="License">
  </p>
  <hr>
</div>

---

## 📋 Table of Contents

1. [🌟 Features](#-features)
2. [📦 Requirements](#-requirements)
3. [🚀 Quick Setup (5 Minute Mein)](#-quick-setup-5-minute-mein)
4. [🤖 Bot Token Kaise Lein](#-bot-token-kaise-lein)
5. [🔗 Bot Ko Server Mein Invite Karna](#-bot-ko-server-mein-invite-karna)
6. [▶️ Bot Start Karna](#️-bot-start-karna)
7. [🎮 Bot Commands](#-bot-commands)
8. [🔧 Customization](#-customization)
9. [☁️ Deployment (24/7 Hosting)](#️-deployment-247-hosting)
10. [❓ Troubleshooting](#-troubleshooting)
11. [💰 Cost](#-cost)

---

## 🌟 Features

| Category | Commands / Features | Description |
|----------|-------------------|-------------|
| 🎵 **Music** | `/play`, `/skip`, `/stop`, `/queue`, `/nowplaying` | YouTube se gaane bajao — naam ya link do |
| ⬆️ **Leveling** | `/rank`, `/leaderboard` | Har message pe XP milega, level up hoga |
| 🎁 **Level Rewards** | Auto-role on level up | Kisi level pe pohochne par role milega |
| 📺 **YouTube** | Auto-notifications | Naya video aate hi Discord pe post ho jayega |
| 👋 **Welcome** | `/set_welcome` | Auto welcome message + GIF with quick-start guide |
| 🎭 **Auto-Role** | `/set_autorole` | Naye members ko apne aap role mil jayega |
| 🛡️ **Anti-Link** | Auto-mod | discord.gg links auto-delete + progressive punishment |
| 🔨 **Moderation** | `/kick`, `/ban`, `/mute`, `/clear`, `/warn`, `/lock` | Full moderation system |
| 🔒 **Security** | Password protection, captcha verification | Bot sirf authorized servers mein kaam karega |
| 🧠 **Natural Language** | Hindi/English mein baat karo | "is user ko ban karo", "mute @user 10 min" |
| 🏗️ **Server Blueprint** | `/setup_server` | 6 categories, 30+ channels, auto-create |
| ✅ **Captcha Verify** | 2-step verification (captcha + rules) | Bot se verification system |

---

## 📦 Requirements

| Requirement | Version / Details |
|------------|------------------|
| **Node.js** | ≥ 18.0.0 (≥ 22.12.0 recommended for music) |
| **npm** | Comes with Node.js |
| **Discord Bot Token** | Free — Discord Developer Portal se |
| **Internet** | Required for Discord API and YouTube |
| **FFmpeg** | Auto-installed via npm (ffmpeg-static) |

---

## 🚀 Quick Setup (5 Minute Mein)

### Step 1: Files Copy Karo

```
1. Ye folder kisi bhi location mein copy karo
2. Folder ka naam rakh do (jaise "forth-wall-bot")
3. Folder ke ANDAR terminal/cmd kholo
```

### Step 2: .env File Banao

```
1. .env.example file ko copy karo → .env rename karo
2. Ye values bharo (saare zaroori hain):
```

```env
DISCORD_TOKEN=abc123...           # Bot ka token (Discord Developer Portal)
CLIENT_ID=123456789              # Bot ki client ID
GUILD_ID=987654321               # Server ki ID (jahan bot add kiya)
OWNER_ID=123456789               # Aapki personal Discord user ID
BOT_PASSWORD=MyStrongPassword    # Koi strong password daalo
```

### Step 3: Dependencies Install Karo

```bash
npm install
```

### Step 4: Bot Start Karo

```bash
npm start
```

✅ **Bot online!** Ab server mein `/help` type karo.

---

## 🤖 Bot Token Kaise Lein

1. **Website kholo:** [Discord Developer Portal](https://discord.com/developers/applications)
2. **"New Application"** click karo → naam do (jaise "THE FORTH WALL")
3. **"Bot"** tab mein jao (left sidebar)
4. **"Reset Token"** click karo → jo token aaye use copy karo
5. **Neeche "Privileged Gateway Intents"** mein **teeno ON** karo:
   - ✅ Presence Intent
   - ✅ Server Members Intent
   - ✅ Message Content Intent
6. Token `.env` file mein `DISCORD_TOKEN=` ke aage daalo

---

## 🔗 Bot Ko Server Mein Invite Karna

1. **"OAuth2" → "URL Generator"** mein jao
2. **Scopes** mein ✅ `bot` aur ✅ `applications.commands` select karo
3. **Permissions** mein ✅ `Administrator` select karo (recommended)
4. Neeche jo **URL** bana hai, use **browser mein kholo**
5. Server select karo → **"Authorize"** click karo

**Naye server mein bot add karne ke baad:**
- Bot kaam nahi karega jab tak password na daalo
- `/password` command use karo
- Jo password `.env` mein `BOT_PASSWORD=` set kiya hai, woh daalo
- ✅ Bot activate ho jayega!

---

## ▶️ Bot Start Karna

### Windows:

```bash
# Direct
cd forth-wall-bot
npm start

# Ya startup script se (double-click)
scripts/start.bat
```

### Linux / Mac / VPS:

```bash
cd forth-wall-bot
npm install
npm start
```

### PM2 (Recommended for 24/7):

```bash
# PM2 install karo
npm install -g pm2

# Bot start karo
pm2 start ecosystem.config.js

# Status check
pm2 status

# Logs dekho
pm2 logs forth-wall-bot

# Auto-start on server boot
pm2 save
pm2 startup
```

---

## 🎮 Bot Commands

### 🎵 Music
| Command | Kya Karta Hai |
|---------|--------------|
| `/play <song name ya YouTube link>` | Gaana bajao (queue mein add karega) |
| `/skip` | Current gaana skip karo |
| `/stop` | Music band karo, queue clear karo |
| `/queue` | Line mein saare gaane dikhao |
| `/nowplaying` | Abhi jo chal raha hai woh dikhao |

### ⬆️ Leveling
| Command | Kya Karta Hai |
|---------|--------------|
| `/rank [@user]` | Level, XP, rank check karo |
| `/leaderboard` | Server ke top 10 members |

### 🛡️ Moderation (ORV Role Required)
| Command | Kya Karta Hai |
|---------|--------------|
| `/kick @user [reason]` | Member ko server se nikaalo |
| `/ban @user [reason]` | Member ko permanently ban karo |
| `/mute @user [duration] [reason]` | Member ko timeout do |
| `/warn @user [reason]` | Member ko warning do (3 → auto-ban) |
| `/clear <1-100>` | Messages delete karo |
| `/lock <lock/unlock>` | Channel lock ya unlock karo |

### 👋 Welcome & Setup (ORV Required)
| Command | Kya Karta Hai |
|---------|--------------|
| `/set_welcome <channel> [message]` | Welcome channel set karo |
| `/set_autorole <role>` | Auto-role set karo |
| `/setup_server` | Server ka pura structure auto-create karo |
| `/set_announcements <channel>` | YouTube notifs channel |
| `/set_levelup_channel <channel>` | Level-up notifs channel |

### ℹ️ Other
| Command | Kya Karta Hai |
|---------|--------------|
| `/help` | Saare commands dikhao |
| `/password` | Naye server mein bot authorize karo |
| `/leaderboard` | Server leaderboard |
| `/rank [@user]` | Level check |

---

## 🔧 Customization

Bot settings change karni hain to `src/config/config.js` mein karo:

```js
// Leveling Settings
xpPerMessage: 15,       // Har message kitna XP
xpCooldown: 60,         // Kitni der baad dobara XP (seconds)
xpMin: 5,               // Minimum XP per message
xpMax: 20,              // Maximum XP per message

// Colors
embedColor: '#9B59B6',  // Purple theme
errorColor: '#E74C3C',  // Red
successColor: '#2ECC71', // Green
```

---

## ☁️ Deployment (24/7 Hosting)

### Option A: Apne PC Par (Free, Testing)
```bash
npm start
```
⚠️ Computer band kiya to bot band. Sirf testing ke liye.

### Option B: Free Cloud Hosting (Limited)
- **Railway.app** — 500 hrs/month free
- **Render.com** — Free tier (sleeps after inactivity)
- **Fly.io** — Free 256MB RAM

⚠️ Music properly nahi chalega free hosting par (RAM limited).

### Option C: VPS (Recommended ✅) — ₹250-500/month
| Provider | Price | RAM | Setup |
|----------|-------|-----|-------|
| Hostinger VPS | ~₹250/mo | 1GB | Very Easy |
| Hetzner | ~₹300/mo | 2GB | Easy |
| DigitalOcean | ~₹500/mo | 1GB | Easy |

#### VPS Deploy Steps:

```bash
# 1. SSH se connect karo
ssh root@tumhara-vps-ip

# 2. Requirements install karo
sudo apt update && sudo apt upgrade -y
sudo apt install -y nodejs npm ffmpeg git

# 3. Bot download karo
git clone <tumhara-repo-url>
cd forth-wall-bot
npm install

# 4. .env file banao
nano .env
# Saari values bharo

# 5. PM2 se start karo
npm run pm2        # Bot start
npm run pm2:save   # State save
npm run pm2:monit  # Monitor
```

✅ **24/7 chalega!** Kabhi band nahi hoga.

---

## ❓ Troubleshooting

### Music nahi baj rahi?
| Problem | Solution |
|---------|----------|
| "IP discovery" error | Windows Firewall mein node.exe ko allow karo |
| VPN chal raha hai? | VPN/proxy band karo |
| Multiple network adapters | VirtualBox, Hamachi etc. disable karo |
| Voice region galat | Server Settings → Voice Regions → India/Singapore |

### Bot online nahi ho raha?
| Problem | Solution |
|---------|----------|
| Token invalid | Naya token lo Discord Developer Portal se |
| Intents nahi hai | Bot settings mein teeno intents ON karo |
| Bot already online | Pehle waala band karo phir start karo |

### Commands kaam nahi kar rahi?
| Problem | Solution |
|---------|----------|
| Bot naye server mein hai | `/password` command se authorize karo |
| "Missing Permissions" | Bot ko Administrator permission do |
| Slash commands nahi dikhe | Bot ko kick karo → dubara invite karo |

---

## 💰 Cost

| Item | Price |
|------|-------|
| Bot Code | 🆓 **Free** |
| Discord Account | 🆓 **Free** |
| YouTube API | 🆓 **Free** (10k requests/day) |
| npm Packages | 🆓 **Free** |
| Hosting (Apne PC) | 🆓 **Free** |
| Hosting (VPS) | ~₹250-500/month |

---

## 📁 Project Structure

```
forth-wall-bot/
├── index.js                  # 🚀 Main entry point
├── package.json              # 📦 Dependencies & scripts
├── ecosystem.config.js       # ⚙️ PM2 config for production
├── .env.example              # 🔑 Environment variables guide
├── .gitignore
├── README.md                 # 📖 Ye file
├── scripts/
│   ├── start.bat             # 🪟 Windows startup script
│   └── start.vbs             # 🪟 Windows background startup
├── src/
│   ├── config/config.js      # ⚙️ Bot configuration
│   ├── commands/             # 📝 Slash commands
│   │   ├── help.js
│   │   ├── leveling/
│   │   │   ├── rank.js
│   │   │   └── leaderboard.js
│   │   ├── moderation/
│   │   │   ├── ban.js
│   │   │   ├── kick.js
│   │   │   ├── mute.js
│   │   │   ├── warn.js
│   │   │   ├── clear.js
│   │   │   └── lock.js
│   │   ├── music/
│   │   │   ├── play.js
│   │   │   ├── skip.js
│   │   │   ├── stop.js
│   │   │   ├── queue.js
│   │   │   └── nowplaying.js
│   │   └── setup/
│   │       ├── setupserver.js
│   │       ├── setautorole.js
│   │       └── setwelcome.js
│   ├── events/               # 🔌 Discord event handlers
│   │   ├── ready.js
│   │   ├── interactionCreate.js
│   │   ├── messageCreate.js
│   │   ├── guildCreate.js
│   │   ├── guildDelete.js
│   │   ├── guildMemberAdd.js
│   │   ├── guildMemberRemove.js
│   │   └── messageReactionAdd.js
│   └── utils/                # 🛠️ Utility functions
│       ├── database.js
│       ├── leveling.js
│       ├── modLogs.js
│       ├── musicQueue.js
│       ├── captcha.js
│       ├── naturalLanguage.js
│       ├── reactionRoles.js
│       └── youtubeChecker.js
├── data/                     # 💾 Auto-generated data files
│   └── backups/              # 📦 Auto-backups
├── logs/                     # 📋 Log files
└── docs/                     # 📚 Documentation
    └── SETUP_GUIDE.html
```

---

## 📝 License

MIT License — Koi bhi use kar sakta hai, modify kar sakta hai, share kar sakta hai.

---

<div align="center">
  <p><strong>Made with ❤️ by Harsh</strong></p>
  <p>All-in-One Discord Bot | Free | No Subscription</p>
  <hr>
  <p>🐛 Bug mila? Issue kholo | 💡 Idea hai? Suggest karo</p>
</div>
