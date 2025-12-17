const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const fs = require('fs');
const path = require('path');

async function savestatusCommand(sock, chatId, message) {
    try {
        // Check if message is from status broadcast
        const isFromStatus = message.key?.remoteJid === 'status@broadcast';
        
        // If not quoted and not from status, show help
        if (!isFromStatus && !message.message?.extendedTextMessage?.contextInfo?.quotedMessage) {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *📱 SAVE STATUS*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n*Usage:*\n1. Reply to a status with `.savestatus`\n2. Or view status and use command\n\n*Supported:*\n📸 Images | 🎥 Videos | 🎵 Audio | 📝 Text\n\n*Note:* Works with WhatsApp status updates",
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

        let mediaMessage = null;
        let mediaType = null;
        let captionText = '';

        if (isFromStatus) {
            // Handle direct status message
            mediaMessage = message.message;
            captionText = mediaMessage?.imageMessage?.caption || 
                         mediaMessage?.videoMessage?.caption || 
                         mediaMessage?.extendedTextMessage?.text || '';
        } else {
            // Handle quoted message
            mediaMessage = message.message?.extendedTextMessage?.contextInfo?.quotedMessage;
            captionText = mediaMessage?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage?.caption ||
                         mediaMessage?.extendedTextMessage?.contextInfo?.quotedMessage?.videoMessage?.caption ||
                         mediaMessage?.extendedTextMessage?.text || 
                         mediaMessage?.conversation || '';
        }

        // Determine media type
        if (mediaMessage?.imageMessage) {
            mediaType = 'image';
        } else if (mediaMessage?.videoMessage) {
            mediaType = 'video';
        } else if (mediaMessage?.audioMessage) {
            mediaType = 'audio';
        } else if (mediaMessage?.extendedTextMessage?.text || mediaMessage?.conversation) {
            mediaType = 'text';
        } else {
            return await sock.sendMessage(chatId, {
                text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ UNSUPPORTED*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nCould not detect media type.\nMake sure you're replying to a valid status.",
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

        // Processing message
        await sock.sendMessage(chatId, {
            text: "╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *⏳ PROCESSING*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nDownloading status content...\nPlease wait...",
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

        // Create temp directory
        const tempDir = path.join(process.cwd(), 'temp');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        const timestamp = Date.now();
        let filePath = '';
        let savedType = '';

        try {
            switch (mediaType) {
                case 'image':
                    filePath = path.join(tempDir, `status_image_${timestamp}.jpg`);
                    savedType = '📸 Image';
                    await downloadAndSave(mediaMessage.imageMessage, filePath, 'image');
                    break;
                    
                case 'video':
                    filePath = path.join(tempDir, `status_video_${timestamp}.mp4`);
                    savedType = '🎥 Video';
                    await downloadAndSave(mediaMessage.videoMessage, filePath, 'video');
                    break;
                    
                case 'audio':
                    filePath = path.join(tempDir, `status_audio_${timestamp}.ogg`);
                    savedType = '🎵 Audio';
                    await downloadAndSave(mediaMessage.audioMessage, filePath, 'audio');
                    break;
                    
                case 'text':
                    const text = mediaMessage.extendedTextMessage?.text || mediaMessage.conversation || '';
                    filePath = path.join(tempDir, `status_text_${timestamp}.txt`);
                    savedType = '📝 Text';
                    fs.writeFileSync(filePath, text);
                    break;
            }

            // Verify file was created
            if (!fs.existsSync(filePath)) {
                throw new Error('File download failed');
            }

            const fileSize = fs.statSync(filePath).size;
            
            if (fileSize > 100 * 1024 * 1024) { // 100MB limit
                fs.unlinkSync(filePath);
                throw new Error('File too large (max 100MB)');
            }

            // Prepare caption
            let finalCaption = `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *✅ STATUS SAVED*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\n`;
            finalCaption += `${savedType} Status Saved Successfully!\n\n`;
            
            if (captionText) {
                finalCaption += `*Caption:* ${captionText}\n`;
            }
            
            finalCaption += `\n📁 *File:* ${path.basename(filePath)}\n`;
            finalCaption += `📊 *Size:* ${formatFileSize(fileSize)}\n`;
            finalCaption += `⏰ *Saved:* ${new Date().toLocaleTimeString()}`;

            // Send the saved file
            const sendOptions = {
                caption: finalCaption,
                contextInfo: {
                    forwardingScore: 1,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: '120363404912601381@newsletter',
                        newsletterName: 'ALASTOR-XD',
                        serverMessageId: -1
                    }
                }
            };

            const fileBuffer = fs.readFileSync(filePath);

            if (mediaType === 'image') {
                await sock.sendMessage(chatId, { 
                    image: fileBuffer, 
                    ...sendOptions 
                }, { quoted: message });
            } else if (mediaType === 'video') {
                await sock.sendMessage(chatId, { 
                    video: fileBuffer, 
                    ...sendOptions 
                }, { quoted: message });
            } else if (mediaType === 'audio') {
                await sock.sendMessage(chatId, { 
                    audio: fileBuffer,
                    mimetype: 'audio/ogg',
                    ...sendOptions 
                }, { quoted: message });
            } else if (mediaType === 'text') {
                await sock.sendMessage(chatId, {
                    document: fileBuffer,
                    fileName: `status_${timestamp}.txt`,
                    mimetype: 'text/plain',
                    ...sendOptions
                }, { quoted: message });
            }

            console.log(`✅ Status saved: ${filePath} (${formatFileSize(fileSize)})`);

            // Cleanup after 60 seconds
            setTimeout(() => {
                if (fs.existsSync(filePath)) {
                    fs.unlinkSync(filePath);
                    console.log(`🧹 Cleaned temp file: ${filePath}`);
                }
            }, 60000);

        } catch (downloadError) {
            console.error('Download error:', downloadError);
            throw new Error(`Failed to download ${mediaType}: ${downloadError.message}`);
        }

    } catch (error) {
        console.error('Save status error:', error);
        await sock.sendMessage(chatId, {
            text: `╭━━━━━━━━━━━━━━━━━━┈⊷\n┃✮│➣ *❌ ERROR*\n╰━━━━━━━━━━━━━━━━━━┈⊷\n\nFailed to save status:\n\n${error.message}\n\nPlease try again or contact support.`,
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

async function downloadAndSave(mediaMessage, filePath, type) {
    try {
        const stream = await downloadContentFromMessage(mediaMessage, type);
        const buffer = await streamToBuffer(stream);
        fs.writeFileSync(filePath, buffer);
    } catch (error) {
        throw new Error(`Download failed: ${error.message}`);
    }
}

async function streamToBuffer(stream) {
    const chunks = [];
    for await (const chunk of stream) {
        chunks.push(chunk);
    }
    return Buffer.concat(chunks);
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' Bytes';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
}

module.exports = savestatusCommand;