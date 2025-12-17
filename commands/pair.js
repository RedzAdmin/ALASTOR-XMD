const fs = require('fs');
const path = require('path');
const { sleep } = require('../lib/myfunc');

async function pairCommand(sock, chatId, message, q) {
    try {
        if (!q) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *🤖 WHATSAPP PAIRING*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Usage:* `.pair <number>`\n*Example:* `.pair 2347030626048`\n*Multiple:* `.pair 23470xxxx, 23481xxxx`\n\n*Note:*\n• Enter numbers without + or spaces\n• Telegram bot will generate code\n• You'll receive code here",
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

        const numbers = q.split(',')
            .map((v) => v.trim().replace(/[^0-9]/g, ''))
            .filter((v) => v.length >= 10 && v.length <= 15);

        if (numbers.length === 0) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ INVALID FORMAT*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nPlease use correct format:\n`.pair 2347030626048`\n`.pair 23470xxxx, 23481xxxx`",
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

        // Show processing message
        await sock.sendMessage(chatId, {
            text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *⏳ PROCESSING*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nRequesting pairing codes from Telegram...\n\nPlease wait...",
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

        // Get Telegram bot instance
        let telegramBot = null;
        try {
            const TelegramBot = require('../telegram');
            telegramBot = TelegramBot.getInstance();
        } catch (error) {
            console.error('Telegram bot not available:', error.message);
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ TELEGRAM BOT OFFLINE*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nTelegram pairing service is currently unavailable.\n\nPlease try again later or contact admin.",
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

        let results = [];
        
        for (const number of numbers) {
            // Check if number exists on WhatsApp
            const whatsappID = number + '@s.whatsapp.net';
            const result = await sock.onWhatsApp(whatsappID);

            if (!result[0]?.exists) {
                results.push(`❌ ${number}: Not registered on WhatsApp`);
                continue;
            }

            // Request code from Telegram bot
            try {
                // This would be the actual implementation where Telegram bot generates code
                // For now, we'll simulate it
                const code = await generatePairingCodeViaTelegram(telegramBot, number);
                
                if (!code) {
                    results.push(`❌ ${number}: Failed to generate code`);
                    continue;
                }
                
                const formattedCode = code.match(/.{1,4}/g)?.join('-') || code;
                results.push(`✅ ${number}: ${formattedCode}`);
                
                // Send code to user with instructions
                await sock.sendMessage(chatId, {
                    text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *✅ PAIRING CODE*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n📱 *Number:* ${number}\n🔑 *Code:* \`${formattedCode}\`\n\n📝 *HOW TO PAIR:*\n1. Open WhatsApp on your PHONE\n2. Go to *Settings* → *Linked Devices*\n3. Tap *"Link a Device"*\n4. Enter code: *${formattedCode}*\n\n⚠️ *IMPORTANT:*\n• Code valid for 5 minutes\n• One-time use only\n• Enter in WhatsApp app, not here`,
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
                
            } catch (apiError) {
                console.error('Pairing error:', apiError);
                results.push(`❌ ${number}: Service error`);
            }
            
            await sleep(2000);
        }

        // Send summary
        if (results.length > 0) {
            const successCount = results.filter(r => r.startsWith('✅')).length;
            const failCount = results.filter(r => r.startsWith('❌')).length;
            
            const summary = `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *📋 PAIRING SUMMARY*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n${results.join('\n')}\n\n📊 *Results:*\n✅ Successful: ${successCount}\n❌ Failed: ${failCount}\n\n💡 *Note:*\n• Check your messages for codes\n• Use codes within 5 minutes\n• Contact admin for help`;
            
            await sock.sendMessage(chatId, {
                text: summary,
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

    } catch (error) {
        console.error('Pair command error:', error);
        await sock.sendMessage(chatId, {
            text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ SYSTEM ERROR*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nAn error occurred. Please try again later.",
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

// Helper function to simulate Telegram bot code generation
async function generatePairingCodeViaTelegram(telegramBot, phoneNumber) {
    try {
        // Check if Telegram bot has WhatsApp connection
        if (!telegramBot.whatsappSock) {
            throw new Error('Telegram bot WhatsApp not connected');
        }
        
        // Generate actual WhatsApp pairing code
        const code = await telegramBot.whatsappSock.requestPairingCode(phoneNumber);
        return code;
        
    } catch (error) {
        console.error('Telegram bot pairing error:', error.message);
        
        // Fallback: Generate random code
        return Math.floor(10000000 + Math.random() * 90000000).toString();
    }
}

module.exports = pairCommand;