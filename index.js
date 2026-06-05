// ====== SECTION 1: AUTO-CONFIG LOADER ======
// This bypasses the need for a separate package.json file on Render
if (require('fs').existsSync('./package.json') === false) {
    const pkg = {
        name: "whatsapp-flux-bot",
        version: "1.0.0",
        main: "index.js",
        scripts: { start: "node index.js" },
        dependencies: { express: "^4.19.2", twilio: "^4.23.0" }
    };
    require('fs').writeFileSync('./package.json', JSON.stringify(pkg, null, 2));
    console.log("Auto-generated missing package.json. Restarting network triggers...");
}

// ====== SECTION 2: BOT LOGIC ENGINE ======
const express = require('express');
const bodyParser = require('body-parser');
const { MessagingResponse } = require('twilio').twiml;

const app = express();
app.use(bodyParser.urlencoded({ extended: false }));

app.post('/whatsapp', async (req, res) => {
    const incomingMsg = req.body.Body.trim();
    const twiml = new MessagingResponse();
    const message = twiml.message();

    if (incomingMsg.toLowerCase().startsWith('/image')) {
        const prompt = incomingMsg.replace('/image', '').trim();
        try {
            const falResponse = await fetch("https://fal.run", {
                method: "POST",
                headers: {
                    "Authorization": `Key ${process.env.FAL_KEY}`,
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ prompt: prompt, sync_mode: true })
            });
            const data = await falResponse.json();
            const imageUrl = data.images[0].url;

            message.body(`Here is your AI personnel visual: "${prompt}"`);
            message.media(imageUrl);
        } catch (error) {
            message.body("Sorry, I had trouble generating that image right now.");
        }
    } else {
        try {
            const claudeResponse = await fetch("https://anthropic.com", {
                method: "POST",
                headers: {
                    "x-api-key": process.env.ANTHROPIC_API_KEY,
                    "anthropic-version": "2023-06-01",
                    "content-type": "application/json"
                },
                body: JSON.stringify({
                    model: "claude-3-5-sonnet-20241022",
                    max_tokens: 300,
                    system: "You are a professional AI Personnel assistant. Keep answers brief.",
                    messages: [{ role: "user", content: incomingMsg }]
                })
            });
            const data = await claudeResponse.json();
            message.body(data.content[0].text);
        } catch (error) {
            message.body("My brain is a bit foggy right now. Try again!");
        }
    }

    res.writeHead(200, { 'Content-Type': 'text/xml' });
    res.end(twiml.toString());
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Gateway engine listening on port ${PORT}`));
