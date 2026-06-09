# 🤖 All-in-One Discord Bot

**Music + Leveling + YouTube Notifications + Welcome + Security + Moderation**

> Made with ❤️ by Codebuff | Free | No subscription needed

---

## 📋 Features

| Category | Commands | Description |
|----------|----------|-------------|
| 🎵 **Music** | `/play`, `/skip`, `/stop`, `/queue`, `/nowplaying` | YouTube se gaane bajao |
| ⬆️ **Leveling** | `/rank`, `/leaderboard` | Har message pe XP milega |
| 🎁 **Level Rewards** | `/set_level_reward`, `/remove_level_reward`, `/level_rewards` | Level pe role milega |
| ▶️ **YouTube** | Auto-notify | Naya video → Discord pe post |
| 👋 **Welcome** | `/set_welcome` | Auto welcome + GIF |
| 🎭 **Auto-Role** | `/set_autorole` | Naye members ko role |
| 🛡️ **Anti-Link** | Auto | discord.gg links auto-delete + ban |
| 🔨 **Moderation** | `/kick`, `/ban`, `/mute`, `/clear`, `/warn`, `/warnings` | Full moderation |
| 🔒 **Security** | `/lock`, `/unlock` | Channel lock/unlock |

---

## 🚀 Setup Guide (5 Minute Ka Kaam)

### ⚙️ Step 1: .env File Setup

1. `discord-bot/` folder mein jao
2. `.env.example` ko copy karo aur `.env` rename karo
3. Ye values bharo:

```
DISCORD_TOKEN=abc123...           # Bot ka token
CLIENT_ID=123456789              # Bot ki client ID
GUILD_ID=987654321               # Server ki ID
YOUTUBE_API_KEY=AIzaSy...        # YouTube API key (optional)
YOUTUBE_CHANNEL_ID=UC...         # YouTube channel ID (optional)
```

---

### 🤖 Step 2: Bot Token Kaise Lein (Discord Developer Portal)

1. **Website kholo:** https://discord.com/developers/applications
2. **"New Application"** click karo → naam do (jaise "My Server Bot")
3. **"Bot"** tab mein jao (left sidebar)
4. **"Reset Token"** click karo → jo token aaye use copy karo
5. **Neeche "Privileged Gateway Intents"** mein **teeno ON** karo:
   - ✅ Presence Intent
   - ✅ Server Members Intent
   - ✅ Message Content Intent
6. Token `.env` file mein daalo

---

### 🔗 Step 3: Bot Ko Server Mein Invite Karna

1. **"OAuth2" → "URL Generator"** mein jao
2. **Scopes** mein ✅ `bot` aur ✅ `applications.commands` select karo
3. **Permissions** mein ✅ `Administrator` select karo
4. Neeche jo **URL** bana hai, use **browser mein kholo**
5. Apna server select karo aur **"Authorize"** click karo

---

### 📺 Step 4: YouTube API Key (Optional - Video Notifications Ke Liye)

1. **Google Cloud Console** kholo: https://console.cloud.google.com/apis/credentials
2. **"Create Credentials"** → **"API Key"** click karo
3. Jo key bane use copy karo
4. **YouTube Data API v3** enable karo:
   - "Enable APIs and Services" search karo → "YouTube Data API v3" → Enable
5. API key `.env` file mein daalo
6. Apne YouTube channel ki ID bhi daalo (URL mein `/channel/` ke baad jo hai)

---

### ▶️ Step 5: Bot Start Karna

```
cd discord-bot
npm install
npm start
```

Bot online ho jayega! ✅

---

## 🎮 Bot Commands

### 🎵 Music
```
/play <song name ya YouTube link>    — Gaana bajao
/skip                                — Skip karo
/stop                                — Band karo
/queue                               — Line dikhao
/nowplaying                          — Kya chal raha hai
```

### ⬆️ Leveling
```
/rank [@user]                        — Level check
/leaderboard                         — Top 10 members
```

### 🎁 Level Rewards
```
/set_level_reward <level> <role>     — Level pe role set
/remove_level_reward <role>          — Remove karo
/level_rewards                       — Sab rewards dikhao
```

### 👋 Welcome & Setup
```
/set_welcome <channel> [message]     — Welcome set
/set_autorole <role>                 — Auto-role
/set_announcements <channel>         — YouTube channel
/set_levelup_channel <channel>       — Level-up notifs
```

### 🛡️ Moderation
```
/kick @user [reason]
/ban @user [reason]
/mute @user [duration] [reason]
/clear <1-100>
/warn @user [reason]
/warnings @user
/lock <lock/unlock>
```

### ℹ️ Other
```
/help                                — Saare commands
```

---

## 🔧 Customization

Bot settings change karni hai to `config/config.js` mein Changes karo:

```js
// Leveling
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

## ⚠️ Requirements

- **Node.js ≥ 22.12.0** — Music/voice commands ke liye zaroori hai
- **npm** — Saare dependencies install karne ke liye
- **Discord Bot Token** — Discord Developer Portal se

---

## 💰 Cost

| Item | Price |
|------|-------|
| Bot Code | 🆓 **Free** |
| Discord Account | 🆓 **Free** |
| YouTube API | 🆓 **Free** (10k requests/day) |
| npm Packages | 🆓 **Free** |
| Hosting (apne PC) | 🆓 **Free** |
| Hosting (Oracle Cloud) | 🆓 **Free Forever** |
| Hosting (Paid VPS) | ₹150-500/month |

---

## 🆘 Need Help?

- Discord ke commands ke liye `/help` use karo
- `.env` file sahi se bharna mat bhoolna
- Bot token **kisi ko mat dena**! Woh aapka password hai

---

**Enjoy your bot! 🎉**
