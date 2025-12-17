//=============By CODEBREAKER 
const settings = {
  packname: 'ALASTOR-XD',
  author: 'CODEBREAKER',
  botName: "ALASTOR-XD",
  botOwner: 'CODEBREAKER',
  ownerNumber: '2347030626048',
  giphyApiKey: 'NrSjG6var2uiuSYDm0xTqCX0xcFgGj4s',
  commandMode: "public",
  maxStoreMessages: 20, 
  storeWriteInterval: 10000,
  description: "This is a bot for managing group commands and automating tasks.",
  version: "3.0.5",
  updateZipUrl: "https://github.com/RedzAdmin/Alastor-MD/archive/refs/heads/main.zip",
  
  // ADD TELEGRAM CONFIG HERE
  telegram: {
    token: "8555378538:AAG7irqbmS7BkxyuHdxlHgJIar8gyHqmqjc", // Get from @BotFather
    adminId: "7711882574", // Optional: for notifications
    pairingTimeout: 300000, // 5 minutes
    allowDirectPairing: true // Set to true if you want users to pair via Telegram directly
  }
};

module.exports = settings;