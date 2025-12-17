const fs = require('fs');

async function unpairCommand(sock, chatId, message, q) {
    try {
        if (!q) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *🤖 UNPAIR DEVICE*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Usage:* `.unpair <number>`\n*Example:* `.unpair 2347030626048`\n\n*Note:* Removes pairing information from bot database",
                contextInfo: {
                    forwardingScore: 1,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: '120363404912601381@newsletter',
                        newsletterName: 'ALASTOR-XD',
                        serverMessageId: -1
                    }
                }
            });
        }

        const number = q.replace(/[^0-9]/g, '');
        
        if (!number || number.length < 10) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ INVALID NUMBER*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nPlease provide valid WhatsApp number\n\n*Format:* 2347030626048 (no +, no spaces)",
                contextInfo: {
                    forwardingScore: 1,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: '120363404912601381@newsletter',
                        newsletterName: 'ALASTOR-XD',
                        serverMessageId: -1
                    }
                }
            });
        }

        // Remove from Telegram pairing database if exists
        let telegramRemoved = false;
        const pairingFile = './data/telegramPairs.json';
        
        if (fs.existsSync(pairingFile)) {
            let pairs = JSON.parse(fs.readFileSync(pairingFile, 'utf8'));
            
            // Check and remove from pending
            if (pairs.pending) {
                let pendingKeys = Object.keys(pairs.pending);
                for (const key of pendingKeys) {
                    if (key.startsWith(`${number}:`)) {
                        delete pairs.pending[key];
                        telegramRemoved = true;
                    }
                }
            }
            
            // Check and remove from completed
            if (pairs.completed && pairs.completed[number]) {
                delete pairs.completed[number];
                telegramRemoved = true;
            }
            
            fs.writeFileSync(pairingFile, JSON.stringify(pairs, null, 2));
        }

        // Also remove from Telegram bot memory if available
        try {
            const TelegramBot = require('../telegram');
            const telegramBot = TelegramBot.getInstance();
            
            if (telegramBot && telegramBot.pendingCodes) {
                // Remove from pending codes
                let keysToDelete = [];
                for (const [key, codeData] of telegramBot.pendingCodes.entries()) {
                    if (codeData.phoneNumber === number) {
                        keysToDelete.push(key);
                    }
                }
                keysToDelete.forEach(key => telegramBot.pendingCodes.delete(key));
                
                // Remove from completed pairs
                if (telegramBot.completedPairs.has(number)) {
                    telegramBot.completedPairs.delete(number);
                }
                
                telegramRemoved = telegramRemoved || keysToDelete.length > 0;
            }
        } catch (error) {
            console.log('Telegram bot not available for cleanup');
        }

        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *✅ UNPAIR COMPLETE*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n📱 *Number:* ${number}\n🔧 *Status:* ${telegramRemoved ? '✅ Removed from database' : '❌ Not found in database'}\n\n💡 *What was removed:*\n• Pending pairing codes\n• Pairing history\n• Telegram bot records\n\n⚠️ *Note:*\nThis only removes records from bot database.\nTo unlink device from WhatsApp:\n1. Open WhatsApp → Settings\n2. Go to Linked Devices\n3. Find device and tap "Log out"`,
            contextInfo: {
                forwardingScore: 1,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363404912601381@newsletter',
                    newsletterName: 'ALASTOR-XD',
                    serverMessageId: -1
                }
            }
        });

    } catch (error) {
        console.error('Unpair command error:', error);
        await sock.sendMessage(chatId, {
            text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ ERROR*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nFailed to process command.",
            contextInfo: {
                forwardingScore: 1,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363404912601381@newsletter',
                    newsletterName: 'ALASTOR-XD',
                    serverMessageId: -1
                }
            }
        });
    }
}

module.exports = unpairCommand;