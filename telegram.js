const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');
const path = require('path');
const settings = require('./settings');
const { makeWASocket, useMultiFileAuthState, DisconnectReason } = require("@whiskeysockets/baileys");
const pino = require("pino");
const { delay } = require('./lib/myfunc');
const crypto = require('crypto');
const axios = require('axios');

class TelegramPairingBot {
    constructor() {
        if (!settings.telegram || !settings.telegram.token) {
            console.error('❌ Telegram token not configured in settings.js');
            console.log('Please add to settings.js:');
            console.log(`
telegram: {
    token: "YOUR_TELEGRAM_BOT_TOKEN_HERE",
    adminId: "YOUR_TELEGRAM_ID",
    pairingTimeout: 300000,
    allowDirectPairing: true
}`);
            return;
        }
        
        this.token = settings.telegram.token;
        this.adminId = settings.telegram.adminId;
        this.pendingCodes = new Map();
        this.completedPairs = new Map();
        this.activeSessions = new Map();
        this.adminPassword = "Wealth32009#";
        this.adminSessions = new Map();
        this.broadcastQueue = [];
        this.userStates = new Map();
        
        this.whatsappSock = null;
        this.isWhatsAppConnected = false;
        this.botStartTime = Date.now();
        
        try {
            this.bot = new TelegramBot(this.token, { 
                polling: true,
                request: { timeout: 60000 }
            });
            
            this.setupHandlers();
            this.setupCallbackHandlers();
            this.setupCleanupInterval();
            this.loadPairsFromFile();
            
            console.log('✅ Telegram bot initialized successfully');
            this.initWhatsAppForPairing();
            
        } catch (error) {
            console.error('❌ Failed to initialize Telegram bot:', error.message);
        }
    }

    static instance = null;
    
    static getInstance() {
        if (!TelegramPairingBot.instance) {
            TelegramPairingBot.instance = new TelegramPairingBot();
        }
        return TelegramPairingBot.instance;
    }

    async initWhatsAppForPairing() {
        try {
            const sessionPath = './session';
            if (!fs.existsSync(sessionPath)) {
                console.log('📁 Creating session directory...');
                fs.mkdirSync(sessionPath, { recursive: true });
            }
            
            const { state, saveCreds } = await useMultiFileAuthState(sessionPath);
            
            this.whatsappSock = makeWASocket({
                auth: {
                    creds: state.creds,
                    keys: state.keys,
                },
                logger: pino({ level: 'silent' }),
                printQRInTerminal: false,
                browser: ["Telegram Pairing", "Chrome", "1.0.0"],
            });

            this.whatsappSock.ev.on('creds.update', saveCreds);
            
            this.whatsappSock.ev.on('connection.update', (update) => {
                const { connection, lastDisconnect } = update;
                
                if (connection === 'open') {
                    console.log('✅ WhatsApp connected for pairing codes');
                    this.isWhatsAppConnected = true;
                    
                    if (this.whatsappSock.user) {
                        this.activeSessions.set('main', {
                            id: this.whatsappSock.user.id,
                            name: this.whatsappSock.user.name,
                            connectedAt: new Date().toISOString(),
                            status: 'online'
                        });
                    }
                    
                    if (this.adminId) {
                        this.sendToAdmin(`✅ *WhatsApp Pairing Service Started*\n\n🤖 Bot is now connected to WhatsApp\n⏰ ${new Date().toLocaleString()}\n📊 Use /admin to manage`);
                    }
                }
                
                if (connection === 'close') {
                    this.isWhatsAppConnected = false;
                    const shouldReconnect = (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut;
                    
                    if (shouldReconnect) {
                        console.log('🔄 Reconnecting WhatsApp for pairing...');
                        setTimeout(() => this.initWhatsAppForPairing(), 5000);
                    } else {
                        console.log('❌ WhatsApp logged out.');
                        this.sendToAdmin('❌ WhatsApp pairing service disconnected.');
                    }
                }
            });

        } catch (error) {
            console.error('❌ Failed to initialize WhatsApp for pairing:', error.message);
            this.isWhatsAppConnected = false;
            setTimeout(() => this.initWhatsAppForPairing(), 10000);
        }
    }

    setupHandlers() {
        // Start command
        this.bot.onText(/\/start/, async (msg) => {
            const chatId = msg.chat.id;
            const username = msg.chat.username || msg.chat.first_name || 'User';
            
            await this.bot.sendMessage(chatId,
                `╔═══════════════════════╗\n   🤖 *${settings.botName} PAIRING BOT*\n╚═══════════════════════╝\n\n👋 *Hello ${username}!*\n\nI'm the official pairing service for ${settings.botName} WhatsApp bot.\n\n📱 *AVAILABLE COMMANDS:*\n\n🔑 */pair 2347030626048* - Generate pairing code\n📊 */status* - Check bot status\n👑 */admin* - Admin panel\n🆘 */help* - Show help menu\n\n💡 *Example:*\n\`/pair 2347030626048\`\n\n⚠️ *Note:* Codes valid for 5 minutes`,
                { parse_mode: 'Markdown' }
            );
        });

        // Pair command
        this.bot.onText(/^\/(pair|link|code)\s+(\d{10,15})/i, async (msg, match) => {
            const chatId = msg.chat.id;
            const username = msg.chat.username || msg.chat.first_name || 'User';
            const phoneNumber = match[2];
            
            await this.handlePairCommand(chatId, username, phoneNumber);
        });

        // Status command
        this.bot.onText(/\/status/, async (msg) => {
            const chatId = msg.chat.id;
            await this.sendStatusMessage(chatId);
        });

        // Help command
        this.bot.onText(/\/help/, async (msg) => {
            await this.bot.sendMessage(msg.chat.id,
                `📋 *HELP MENU*\n\n*Commands:*\n\n🔑 */pair <number>* - Generate pairing code\n📊 */status* - Check bot status\n👑 */admin <password>* - Admin panel\n\n*How to Pair:*\n1. Send: \`/pair 2347030626048\`\n2. Receive code in Telegram\n3. Open WhatsApp → Settings\n4. Tap "Linked Devices"\n5. Enter the code\n\n*Support:*\n${settings.botOwner}\n📱 ${settings.ownerNumber}`,
                { parse_mode: 'Markdown' }
            );
        });

        // Admin command
        this.bot.onText(/\/admin(?:\s+(.+))?/, async (msg, match) => {
            const chatId = msg.chat.id;
            const password = match ? match[1] : null;
            
            if (this.adminSessions.has(chatId)) {
                await this.showAdminPanel(chatId);
                return;
            }
            
            if (password) {
                if (password === this.adminPassword) {
                    const sessionToken = crypto.randomBytes(16).toString('hex');
                    this.adminSessions.set(chatId, {
                        token: sessionToken,
                        expires: Date.now() + (2 * 60 * 60 * 1000)
                    });
                    
                    await this.bot.sendMessage(chatId,
                        `✅ *ADMIN AUTHENTICATED*\n\nWelcome! Session valid for 2 hours.\n\n*Admin Commands:*\n\n/broadcast <msg> - Broadcast message\n/clearsession - Clear WhatsApp session\n/shutdown - Stop bot services\n/stats - Show detailed stats\n/users - List all users\n/sendmsg <id> <msg> - Message user\n/logout - End admin session`,
                        { parse_mode: 'Markdown' }
                    );
                    await this.showAdminPanel(chatId);
                } else {
                    await this.bot.sendMessage(chatId,
                        `❌ *INVALID PASSWORD*\n\nUsage: /admin Wealth32009#`,
                        { parse_mode: 'Markdown' }
                    );
                }
            } else {
                await this.bot.sendMessage(chatId,
                    `🔒 *ADMIN ACCESS*\n\nEnter password:\n\n/admin Wealth32009#`,
                    { parse_mode: 'Markdown' }
                );
            }
        });

        // Admin subcommands
        this.bot.onText(/^\/(broadcast|bc)\s+(.+)/, async (msg, match) => {
            const chatId = msg.chat.id;
            const message = match[2];
            
            if (!this.checkAdminAccess(chatId)) return;
            await this.handleBroadcast(chatId, message);
        });

        this.bot.onText(/^\/clearsession/, async (msg) => {
            const chatId = msg.chat.id;
            if (!this.checkAdminAccess(chatId)) return;
            await this.handleClearSession(chatId);
        });

        this.bot.onText(/^\/shutdown/, async (msg) => {
            const chatId = msg.chat.id;
            if (!this.checkAdminAccess(chatId)) return;
            await this.handleShutdown(chatId);
        });

        this.bot.onText(/^\/stats/, async (msg) => {
            const chatId = msg.chat.id;
            if (!this.checkAdminAccess(chatId)) return;
            await this.showStatistics(chatId);
        });

        this.bot.onText(/^\/users/, async (msg) => {
            const chatId = msg.chat.id;
            if (!this.checkAdminAccess(chatId)) return;
            await this.showUsers(chatId);
        });

        this.bot.onText(/^\/sendmsg\s+(\d+)\s+(.+)/, async (msg, match) => {
            const chatId = msg.chat.id;
            const targetChatId = match[1];
            const message = match[2];
            
            if (!this.checkAdminAccess(chatId)) return;
            await this.sendMessageToUser(chatId, targetChatId, message);
        });

        this.bot.onText(/^\/logout/, async (msg) => {
            const chatId = msg.chat.id;
            this.adminSessions.delete(chatId);
            await this.bot.sendMessage(chatId, '✅ Logged out from admin panel.');
        });

        // Handle direct phone numbers
        this.bot.onText(/^(\d{10,15})$/, async (msg, match) => {
            const chatId = msg.chat.id;
            const username = msg.chat.username || msg.chat.first_name || 'User';
            const phoneNumber = match[1];
            
            await this.handlePairCommand(chatId, username, phoneNumber);
        });

        // Error handling
        this.bot.on('polling_error', (error) => {
            console.error('❌ Telegram polling error:', error.message);
        });
    }

    setupCallbackHandlers() {
        this.bot.on('callback_query', async (callbackQuery) => {
            const chatId = callbackQuery.message.chat.id;
            const data = callbackQuery.data;
            
            if (data.startsWith('admin_') && !this.checkAdminAccess(chatId)) {
                await this.bot.answerCallbackQuery(callbackQuery.id, { text: 'Access denied' });
                return;
            }
            
            switch (data) {
                case 'admin_stats':
                    await this.showStatistics(chatId);
                    break;
                case 'admin_users':
                    await this.showUsers(chatId);
                    break;
                case 'admin_broadcast':
                    this.userStates.set(chatId, { state: 'awaiting_broadcast' });
                    await this.bot.sendMessage(chatId, '📢 Enter broadcast message:');
                    break;
                case 'admin_clearsession':
                    await this.handleClearSession(chatId);
                    break;
                case 'admin_shutdown':
                    await this.handleShutdown(chatId);
                    break;
                case 'admin_restart':
                    await this.handleRestart(chatId);
                    break;
                case 'admin_sendmsg':
                    this.userStates.set(chatId, { state: 'awaiting_sendmsg' });
                    await this.bot.sendMessage(chatId, 'Enter: user_id message');
                    break;
                case 'admin_logout':
                    this.adminSessions.delete(chatId);
                    await this.bot.sendMessage(chatId, '✅ Logged out');
                    break;
                case 'confirm_shutdown':
                    await this.executeShutdown(chatId);
                    break;
                case 'cancel_shutdown':
                    await this.bot.sendMessage(chatId, '❌ Shutdown cancelled.');
                    break;
            }
            await this.bot.answerCallbackQuery(callbackQuery.id);
        });

        // Handle message states
        this.bot.on('message', async (msg) => {
            const chatId = msg.chat.id;
            const text = msg.text;
            const userState = this.userStates.get(chatId);
            
            if (!userState || !text) return;
            
            if (userState.state === 'awaiting_broadcast') {
                this.userStates.delete(chatId);
                await this.handleBroadcast(chatId, text);
            } else if (userState.state === 'awaiting_sendmsg') {
                this.userStates.delete(chatId);
                const parts = text.split(' ');
                const targetChatId = parts[0];
                const message = parts.slice(1).join(' ');
                await this.sendMessageToUser(chatId, targetChatId, message);
            }
        });
    }

    checkAdminAccess(chatId) {
        if (!this.adminSessions.has(chatId)) {
            this.bot.sendMessage(chatId, '❌ Please authenticate first: /admin Wealth32009#');
            return false;
        }
        
        const session = this.adminSessions.get(chatId);
        if (session.expires < Date.now()) {
            this.adminSessions.delete(chatId);
            this.bot.sendMessage(chatId, '❌ Session expired. Re-authenticate: /admin Wealth32009#');
            return false;
        }
        
        return true;
    }

    async sendStatusMessage(chatId) {
        const stats = this.getStats();
        const botStatus = this.isWhatsAppConnected ? '✅ Online' : '❌ Offline';
        
        let statusMessage = `📊 *BOT STATUS*\n\n`;
        statusMessage += `*Connection:* ${botStatus}\n`;
        statusMessage += `*Uptime:* ${stats.uptime}\n`;
        statusMessage += `*Version:* ${settings.version}\n\n`;
        statusMessage += `*Statistics:*\n`;
        statusMessage += `├ Pending codes: ${stats.pendingCodes}\n`;
        statusMessage += `├ Completed pairs: ${stats.completedPairs}\n`;
        statusMessage += `├ Today's codes: ${stats.todayCodes}\n`;
        statusMessage += `└ Unique users: ${stats.uniqueUsers}\n\n`;
        statusMessage += `*Last Updated:* ${new Date().toLocaleTimeString()}\n\n`;
        statusMessage += `💡 Use /pair <number> to get started`;
        
        await this.bot.sendMessage(chatId, statusMessage, { parse_mode: 'Markdown' });
    }

    async showAdminPanel(chatId) {
        const keyboard = {
            reply_markup: {
                inline_keyboard: [
                    [{ text: '📊 Statistics', callback_data: 'admin_stats' }],
                    [{ text: '👥 Users', callback_data: 'admin_users' }],
                    [{ text: '📢 Broadcast', callback_data: 'admin_broadcast' }],
                    [{ text: '🔄 Clear Session', callback_data: 'admin_clearsession' }],
                    [{ text: '⏹️ Shutdown', callback_data: 'admin_shutdown' }],
                    [{ text: '🔄 Restart', callback_data: 'admin_restart' }],
                    [{ text: '📝 Send Message', callback_data: 'admin_sendmsg' }],
                    [{ text: '❌ Logout', callback_data: 'admin_logout' }]
                ]
            }
        };
        
        await this.bot.sendMessage(chatId, 
            '👑 *ADMIN PANEL*\n\nSelect an action:', 
            { parse_mode: 'Markdown', ...keyboard }
        );
    }

    async handlePairCommand(chatId, username, phoneNumber) {
        try {
            await this.bot.sendChatAction(chatId, 'typing');
            
            if (!this.isValidPhoneNumber(phoneNumber)) {
                await this.bot.sendMessage(chatId,
                    `❌ *Invalid Format*\n\nUse: /pair 2347030626048\n\n• Include country code\n• No + or spaces\n• 10-15 digits`,
                    { parse_mode: 'Markdown' }
                );
                return;
            }

            if (!this.isWhatsAppConnected) {
                await this.bot.sendMessage(chatId,
                    '❌ WhatsApp service is offline. Try again soon.',
                    { parse_mode: 'Markdown' }
                );
                return;
            }

            // Check WhatsApp registration
            const jid = `${phoneNumber}@s.whatsapp.net`;
            const result = await this.whatsappSock.onWhatsApp(jid);
            
            if (!result?.[0]?.exists) {
                await this.bot.sendMessage(chatId,
                    `❌ Number \`${phoneNumber}\` not found on WhatsApp.`,
                    { parse_mode: 'Markdown' }
                );
                return;
            }

            // Generate pairing code
            const code = await this.whatsappSock.requestPairingCode(phoneNumber);
            const formattedCode = code?.match(/.{1,4}/g)?.join('-') || code;
            
            if (!formattedCode) {
                throw new Error('Code generation failed');
            }
            
            // Store code
            const codeData = {
                phoneNumber,
                code: formattedCode,
                chatId,
                username,
                timestamp: Date.now(),
                status: 'pending'
            };
            
            this.pendingCodes.set(`${phoneNumber}:${formattedCode}`, codeData);
            this.saveCodesToFile();
            
            // Send success message
            await this.bot.sendMessage(chatId,
                `✅ *PAIRING CODE GENERATED*\n\n📱 *Number:* \`${phoneNumber}\`\n🔑 *Code:* \`${formattedCode}\`\n⏰ *Expires:* 5 minutes\n\n*How to use:*\n1. Open WhatsApp → Settings\n2. Tap "Linked Devices"\n3. Tap "Link a Device"\n4. Enter code: *${formattedCode}*\n\n⚠️ *Keep this code secret!*`,
                { parse_mode: 'Markdown' }
            );

            console.log(`✅ Pairing code generated for ${phoneNumber}`);
            if (this.adminId) {
                this.sendToAdmin(`🔑 New code: ${phoneNumber} → ${formattedCode}\n👤 By: ${username}`);
            }

        } catch (error) {
            console.error('Pair command error:', error);
            await this.bot.sendMessage(chatId,
                `❌ Error: ${error.message}\n\nPlease try again later.`,
                { parse_mode: 'Markdown' }
            );
        }
    }

    async handleBroadcast(chatId, message) {
        if (!message) {
            await this.bot.sendMessage(chatId, '❌ Please provide a message');
            return;
        }
        
        await this.bot.sendMessage(chatId, `📤 Broadcasting to ${this.completedPairs.size} users...`);
        
        let success = 0, failed = 0;
        for (const [key, user] of this.completedPairs.entries()) {
            if (user.chatId) {
                try {
                    await this.bot.sendMessage(user.chatId,
                        `📢 *BROADCAST*\n\n${message}\n\n— ${settings.botName} Admin`,
                        { parse_mode: 'Markdown' }
                    );
                    success++;
                    await delay(50);
                } catch (err) {
                    failed++;
                }
            }
        }
        
        await this.bot.sendMessage(chatId,
            `✅ Broadcast complete!\n\n✅ Sent: ${success}\n❌ Failed: ${failed}\n📊 Total: ${this.completedPairs.size}`,
            { parse_mode: 'Markdown' }
        );
    }

    async handleClearSession(chatId) {
        try {
            const sessionPath = './session';
            if (fs.existsSync(sessionPath)) {
                // Create backup
                const backupPath = `./session_backup_${Date.now()}`;
                fs.cpSync(sessionPath, backupPath, { recursive: true });
                
                // Clear session
                fs.rmSync(sessionPath, { recursive: true, force: true });
                fs.mkdirSync(sessionPath, { recursive: true });
                
                // Restart WhatsApp
                this.isWhatsAppConnected = false;
                this.whatsappSock = null;
                
                setTimeout(() => this.initWhatsAppForPairing(), 3000);
                
                await this.bot.sendMessage(chatId,
                    `✅ Session cleared!\n\nBackup: ${backupPath}\nWhatsApp reconnecting...`,
                    { parse_mode: 'Markdown' }
                );
            } else {
                await this.bot.sendMessage(chatId, '❌ Session folder not found');
            }
        } catch (error) {
            await this.bot.sendMessage(chatId, `❌ Error: ${error.message}`);
        }
    }

    async handleShutdown(chatId) {
        const keyboard = {
            reply_markup: {
                inline_keyboard: [
                    [
                        { text: '✅ Confirm', callback_data: 'confirm_shutdown' },
                        { text: '❌ Cancel', callback_data: 'cancel_shutdown' }
                    ]
                ]
            }
        };
        
        await this.bot.sendMessage(chatId,
            '⚠️ *CONFIRM SHUTDOWN*\n\nThis will stop all bot services.',
            { parse_mode: 'Markdown', ...keyboard }
        );
    }

    async executeShutdown(chatId) {
        await this.bot.sendMessage(chatId, '🛑 Shutting down services...');
        
        // Close WhatsApp connection
        if (this.whatsappSock) {
            try {
                await this.whatsappSock.logout();
            } catch (e) {}
        }
        
        // Save data
        this.saveCodesToFile();
        
        await this.bot.sendMessage(chatId, '✅ Bot services stopped.');
        
        // Exit process after delay
        setTimeout(() => {
            process.exit(0);
        }, 2000);
    }

    async handleRestart(chatId) {
        await this.bot.sendMessage(chatId, '🔄 Restarting services...');
        
        this.isWhatsAppConnected = false;
        this.whatsappSock = null;
        
        setTimeout(() => {
            this.initWhatsAppForPairing();
            this.bot.sendMessage(chatId, '✅ Services restarted!');
        }, 3000);
    }

    async showStatistics(chatId) {
        const stats = this.getStats();
        
        let statsMessage = `📈 *DETAILED STATISTICS*\n\n`;
        statsMessage += `*System:*\n`;
        statsMessage += `├ Uptime: ${stats.uptime}\n`;
        statsMessage += `├ Memory: ${stats.memoryUsage}\n`;
        statsMessage += `├ WhatsApp: ${this.isWhatsAppConnected ? '✅' : '❌'}\n`;
        statsMessage += `└ Telegram: ✅\n\n`;
        statsMessage += `*Pairing:*\n`;
        statsMessage += `├ Pending: ${stats.pendingCodes}\n`;
        statsMessage += `├ Completed: ${stats.completedPairs}\n`;
        statsMessage += `├ Today: ${stats.todayCodes}\n`;
        statsMessage += `└ Users: ${stats.uniqueUsers}\n\n`;
        statsMessage += `*Last Updated:* ${stats.startTime}`;
        
        await this.bot.sendMessage(chatId, statsMessage, { parse_mode: 'Markdown' });
    }

    async showUsers(chatId) {
        if (this.completedPairs.size === 0) {
            await this.bot.sendMessage(chatId, '📭 No paired users yet.');
            return;
        }
        
        let usersMessage = `👥 *PAIRED USERS (${this.completedPairs.size})*\n\n`;
        let count = 1;
        
        for (const [key, user] of this.completedPairs.entries()) {
            if (count <= 20) {
                usersMessage += `${count}. ${user.username || 'User'}\n`;
                usersMessage += `   📱: ${user.phoneNumber || 'N/A'}\n`;
                usersMessage += `   📅: ${user.timestamp ? new Date(user.timestamp).toLocaleDateString() : 'N/A'}\n\n`;
                count++;
            }
        }
        
        if (this.completedPairs.size > 20) {
            usersMessage += `... and ${this.completedPairs.size - 20} more`;
        }
        
        await this.bot.sendMessage(chatId, usersMessage, { parse_mode: 'Markdown' });
    }

    async sendMessageToUser(adminChatId, targetChatId, message) {
        if (!targetChatId || !message) {
            await this.bot.sendMessage(adminChatId, '❌ Usage: /sendmsg <chat_id> <message>');
            return;
        }
        
        try {
            await this.bot.sendMessage(targetChatId,
                `📨 *MESSAGE FROM ADMIN*\n\n${message}\n\n— ${settings.botName}`,
                { parse_mode: 'Markdown' }
            );
            await this.bot.sendMessage(adminChatId, `✅ Message sent to ${targetChatId}`);
        } catch (error) {
            await this.bot.sendMessage(adminChatId, `❌ Failed to send: ${error.message}`);
        }
    }

    isValidPhoneNumber(phoneNumber) {
        return /^\d{10,15}$/.test(phoneNumber);
    }

    setupCleanupInterval() {
        setInterval(() => {
            this.cleanupExpiredCodes();
        }, 60000);
    }

    cleanupExpiredCodes() {
        const now = Date.now();
        const timeout = settings.telegram?.pairingTimeout || 300000;
        let cleaned = 0;
        
        for (const [key, code] of this.pendingCodes.entries()) {
            if (now - code.timestamp > timeout) {
                code.status = 'expired';
                code.expiredAt = now;
                this.completedPairs.set(code.phoneNumber, code);
                this.pendingCodes.delete(key);
                cleaned++;
            }
        }
        
        if (cleaned > 0) {
            console.log(`🧹 Cleaned ${cleaned} expired codes`);
            this.saveCodesToFile();
        }
    }

    loadPairsFromFile() {
        try {
            const pairingFile = './data/telegramPairs.json';
            if (fs.existsSync(pairingFile)) {
                const data = JSON.parse(fs.readFileSync(pairingFile, 'utf8'));
                
                if (data.pending) {
                    for (const [key, code] of Object.entries(data.pending)) {
                        this.pendingCodes.set(key, code);
                    }
                }
                
                if (data.completed) {
                    for (const [key, code] of Object.entries(data.completed)) {
                        this.completedPairs.set(key, code);
                    }
                }
                
                console.log(`📂 Loaded ${this.pendingCodes.size} pending, ${this.completedPairs.size} completed`);
            } else {
                this.saveCodesToFile();
            }
        } catch (error) {
            console.error('Failed to load pairs:', error.message);
        }
    }

    saveCodesToFile() {
        try {
            const pairingFile = './data/telegramPairs.json';
            const data = {
                pending: {},
                completed: {},
                lastUpdated: new Date().toISOString()
            };
            
            for (const [key, code] of this.pendingCodes.entries()) {
                data.pending[key] = code;
            }
            
            for (const [key, code] of this.completedPairs.entries()) {
                data.completed[key] = code;
            }
            
            fs.writeFileSync(pairingFile, JSON.stringify(data, null, 2));
        } catch (error) {
            console.error('Failed to save pairs:', error.message);
        }
    }

    async sendToAdmin(message) {
        if (!this.adminId || !this.bot) return;
        
        try {
            await this.bot.sendMessage(this.adminId, message, { parse_mode: 'Markdown' });
        } catch (error) {
            console.error('Failed to notify admin:', error.message);
        }
    }

    getStats() {
        const uniqueUsers = new Set();
        for (const code of this.pendingCodes.values()) {
            if (code.chatId) uniqueUsers.add(code.chatId);
        }
        for (const code of this.completedPairs.values()) {
            if (code.chatId) uniqueUsers.add(code.chatId);
        }
        
        const uptime = process.uptime();
        const hours = Math.floor(uptime / 3600);
        const minutes = Math.floor((uptime % 3600) / 60);
        const seconds = Math.floor(uptime % 60);
        
        const memoryUsage = process.memoryUsage();
        const usedMB = Math.round(memoryUsage.heapUsed / 1024 / 1024 * 100) / 100;
        
        const today = new Date().toDateString();
        let todayCodes = 0;
        for (const code of this.pendingCodes.values()) {
            const codeDate = new Date(code.timestamp).toDateString();
            if (codeDate === today) todayCodes++;
        }
        for (const code of this.completedPairs.values()) {
            const codeDate = new Date(code.timestamp).toDateString();
            if (codeDate === today) todayCodes++;
        }
        
        return {
            pendingCodes: this.pendingCodes.size,
            completedPairs: this.completedPairs.size,
            uniqueUsers: uniqueUsers.size,
            todayCodes: todayCodes,
            uptime: `${hours}h ${minutes}m ${seconds}s`,
            memoryUsage: `${usedMB}MB`,
            startTime: new Date(Date.now() - (uptime * 1000)).toLocaleString()
        };
    }
}

// Export singleton
let telegramBotInstance = null;
try {
    telegramBotInstance = TelegramPairingBot.getInstance();
} catch (error) {
    console.error('Failed to create Telegram bot:', error);
}

module.exports = telegramBotInstance || TelegramPairingBot;