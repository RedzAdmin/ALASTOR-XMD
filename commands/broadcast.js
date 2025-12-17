const fs = require('fs');
const { isOwner } = require('../lib/isOwner');

async function broadcastCommand(sock, chatId, message, q) {
    try {
        const senderId = message.key.participant || message.key.remoteJid;
        const isOwnerCheck = await isOwner(senderId);
        
        // Check if sender is owner (2347030626048)
        if (!isOwnerCheck && senderId !== '2347030626048@s.whatsapp.net' && !message.key.fromMe) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *🚫 ACCESS DENIED*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nThis command is only for bot owner.\n\n*Owner:* CODEBREAKER\n*Contact:* 2347030626048",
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

        if (!q) {
            // Show broadcast help
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *📢 BROADCAST SYSTEM*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Usage:*\n• .broadcast <message> - Send to all chats\n• .broadcast image - Send with image\n• .broadcast video - Send with video\n• .broadcast status - Check stats\n\n*Examples:*\n.broadcast Hello everyone!\n.broadcast image (reply to image)\n\n⚠️ *Warning:* Sends to ALL chats!",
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

        if (q.toLowerCase() === 'status') {
            // Show broadcast statistics
            const broadcastFile = './data/broadcast.json';
            let stats = { total: 0, lastSent: null, history: [] };
            
            if (fs.existsSync(broadcastFile)) {
                stats = JSON.parse(fs.readFileSync(broadcastFile, 'utf8'));
            }
            
            return await sock.sendMessage(chatId, {
                text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *📊 BROADCAST STATS*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Total Broadcasts:* ${stats.total || 0}\n*Last Sent:* ${stats.lastSent || 'Never'}\n*Today:* ${stats.today || 0} messages\n\n*Recent History:*\n${stats.history?.slice(0, 5).map((h, i) => `${i+1}. ${h.time}: ${h.chats} chats`).join('\n') || 'No history'}`,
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

        // Check for media broadcast
        const quotedMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
        const isMediaBroadcast = ['image', 'video', 'audio', 'document'].includes(q.toLowerCase());
        
        if (isMediaBroadcast && !quotedMessage) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ MEDIA REQUIRED*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nFor media broadcast, reply to the media file.\n\n*Example:*\n1. Send/reply to image\n2. Type: .broadcast image",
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

        // Get all chats from store
        const store = require('../lib/lightweight_store');
        const chats = Object.keys(store.chats || {});
        
        if (chats.length === 0) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ NO CHATS FOUND*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nNo chats available for broadcast.\n\nBot needs to have active chats first.",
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

        // Confirm broadcast
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *⚠️ BROADCAST CONFIRMATION*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Are you sure?*\n\n📢 *Type:* ${isMediaBroadcast ? q.toUpperCase() : 'TEXT'}\n👥 *Recipients:* ${chats.length} chats\n⏰ *Time:* ${new Date().toLocaleString()}\n\n*Type:* \`yes\` to confirm\n*Type:* \`no\` to cancel\n\n⚠️ *This will send to ALL chats!*`,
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

        // Wait for confirmation
        const confirmation = await waitForConfirmation(sock, chatId, senderId, 30000);
        
        if (confirmation !== 'yes') {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ BROADCAST CANCELLED*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nBroadcast was cancelled by user.",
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

        // Start broadcast
        let successCount = 0;
        let failCount = 0;
        
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *🚀 STARTING BROADCAST*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n📤 *Sending to ${chats.length} chats...*\n\nPlease wait, this may take a while.`,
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

        const broadcastMessage = isMediaBroadcast ? null : q;
        
        for (const chat of chats) {
            try {
                // Skip status and broadcast jids
                if (chat.includes('status') || chat.includes('broadcast')) continue;
                
                if (isMediaBroadcast) {
                    // Send media
                    if (q.toLowerCase() === 'image' && quotedMessage?.imageMessage) {
                        await sock.sendMessage(chat, { 
                            image: quotedMessage.imageMessage 
                        });
                    } else if (q.toLowerCase() === 'video' && quotedMessage?.videoMessage) {
                        await sock.sendMessage(chat, { 
                            video: quotedMessage.videoMessage 
                        });
                    } else if (q.toLowerCase() === 'audio' && quotedMessage?.audioMessage) {
                        await sock.sendMessage(chat, { 
                            audio: quotedMessage.audioMessage 
                        });
                    }
                } else {
                    // Send text message
                    await sock.sendMessage(chat, { 
                        text: `📢 *BROADCAST MESSAGE*\n\n${broadcastMessage}\n\n_From: ${settings.botName || 'ALASTOR-XD'}_`,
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
                
                successCount++;
                await new Promise(resolve => setTimeout(resolve, 500)); // Delay between sends
                
            } catch (error) {
                console.error(`Failed to send to ${chat}:`, error.message);
                failCount++;
            }
        }

        // Update broadcast stats
        const broadcastFile = './data/broadcast.json';
        let stats = { total: 0, history: [], today: 0 };
        
        if (fs.existsSync(broadcastFile)) {
            stats = JSON.parse(fs.readFileSync(broadcastFile, 'utf8'));
        }
        
        stats.total = (stats.total || 0) + 1;
        stats.lastSent = new Date().toLocaleString();
        stats.today = (stats.today || 0) + 1;
        
        stats.history = stats.history || [];
        stats.history.unshift({
            time: new Date().toLocaleString(),
            chats: successCount,
            type: isMediaBroadcast ? q : 'text'
        });
        
        if (stats.history.length > 10) stats.history = stats.history.slice(0, 10);
        
        fs.writeFileSync(broadcastFile, JSON.stringify(stats, null, 2));

        // Send completion report
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *✅ BROADCAST COMPLETE*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n📊 *Results:*\n✅ Success: ${successCount} chats\n❌ Failed: ${failCount} chats\n📈 Success Rate: ${((successCount / (successCount + failCount)) * 100).toFixed(1)}%\n\n⏰ *Time:* ${new Date().toLocaleString()}\n📢 *Type:* ${isMediaBroadcast ? q.toUpperCase() : 'Text'}\n\n*Broadcast completed successfully!*`,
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
        console.error('Broadcast command error:', error);
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ BROADCAST ERROR*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nFailed to send broadcast:\n\n${error.message}`,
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

async function waitForConfirmation(sock, chatId, senderId, timeout = 30000) {
    return new Promise((resolve) => {
        const listener = async (msgUpdate) => {
            try {
                const msg = msgUpdate.messages[0];
                if (!msg.message) return;
                
                const msgChatId = msg.key.remoteJid;
                const msgSender = msg.key.participant || msg.key.remoteJid;
                
                if (msgChatId === chatId && msgSender === senderId) {
                    const text = msg.message.conversation?.toLowerCase() || 
                                msg.message.extendedTextMessage?.text?.toLowerCase() || '';
                    
                    if (text === 'yes' || text === 'no') {
                        // Remove listener
                        sock.ev.removeListener('messages.upsert', listener);
                        resolve(text);
                    }
                }
            } catch (error) {
                // Ignore errors
            }
        };
        
        // Add listener
        sock.ev.on('messages.upsert', listener);
        
        // Set timeout
        setTimeout(() => {
            sock.ev.removeListener('messages.upsert', listener);
            resolve('timeout');
        }, timeout);
    });
}

module.exports = broadcastCommand;