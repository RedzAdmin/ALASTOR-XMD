const fs = require('fs');

async function creatorCommand(sock, chatId, message) {
    try {
        const ownerInfo = JSON.parse(fs.readFileSync('./data/owner.json', 'utf8'));
        const settings = require('../settings');
        
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *👑 CREATOR INFO*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*🤖 Bot Name:* ${settings.botName || 'ALASTOR-XD'}\n*👨‍💻 Developer:* ${settings.botOwner || 'CODEBREAKER'}\n*📱 WhatsApp:* ${settings.ownerNumber || '2347030626048'}\n*🌐 Version:* ${settings.version || '3.0.5'}\n*📅 Created:* 2024\n\n*📞 Contact Owner:*\n\`${settings.ownerNumber || '2347030626048'}\`\n\n*💬 Support Group:*\nhttps://chat.whatsapp.com/EgWYHIPowuS1wv54JII6Ff\n\n*📢 Updates Channel:*\nhttps://whatsapp.com/channel/0029Vb70IdY60eBmvtGRT00R\n\n*💻 GitHub:*\nhttps://github.com/RedzAdmin\n\n*🎥 YouTube:*\nunveiledhacking\n\n*Note:* Please be respectful when contacting.`,
            contextInfo: {
                forwardingScore: 1,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363404912601381@newsletter',
                    newsletterName: 'ALASTOR-XD',
                    serverMessageId: -1
                }
            }
        }, { quoted: message });

    } catch (error) {
        console.error('Creator command error:', error);
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *👑 CREATOR*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Name:* CODEBREAKER\n*WhatsApp:* 2347030626048\n*Contact:* @darkempdev\n\n*Bot Information:*\n• Name: ALASTOR-XD\n• Version: 3.0.5\n• Created: 2025\n\nPlease contact for support or queries.`,
            contextInfo: {
                forwardingScore: 1,
                isForwarded: true,
                forwardedNewsletterMessageInfo: {
                    newsletterJid: '120363404912601381@newsletter',
                    newsletterName: 'ALASTOR-XD',
                    serverMessageId: -1
                }
            }
        }, { quoted: message });
    }
}

module.exports = creatorCommand;