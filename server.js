
const express = require("express");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PORT = process.env.PORT || 3000;
const TOKEN = process.env.LOVENSE_TOKEN;
const UID = process.env.LOVENSE_UID;
const SECRET = process.env.APP_SECRET;

let remote = null;

function authorize(req, res, next) {
  if (!SECRET || req.headers["x-app-secret"] !== SECRET) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  next();
}

app.get("/", (req, res) => {
  res.send("Lovense ChatGPT Bridge is running");
});

app.get("/health", (req, res) => {
  res.json({ status: "online" });
});

// Lovense Remote callback
app.post("/api/lovense/callback", (req, res) => {
  const data = req.body;

  if (data.uid !== UID) {
    return res.status(403).json({ error: "Invalid user" });
  }

  remote = {
    uid: data.uid,
    appType: data.appType,
    platform: data.platform,
    toys: data.toys || {},
    connected: true
  };

  res.json({ code: 200, message: "OK" });
});

// Generate Lovense connection QR
app.post("/api/lovense/qr", authorize, async (req, res) => {
  try {
    if (!TOKEN || !UID) {
      return res.status(500).json({ error: "Missing configuration" });
    }

    const response = await fetch(
      "https://api.lovense-api.com/api/lan/getQrCode",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token: TOKEN,
          uid: UID,
          uname: "My Hush 2",
          v: 2
        })
      }
    );

    const result = await response.json();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: "Lovense connection failed" });
  }
});

// Control Hush 2
app.post("/api/lovense/command", authorize, async (req, res) => {
  try {
    const { strength, timeSec, stop } = req.body;

    if (!TOKEN || !UID) {
      return res.status(500).json({ error: "Missing configuration" });
    }

    const level = Number(strength);
    const duration = Number(timeSec);

    if (!stop && (!Number.isInteger(level) || level < 0 || level > 20)) {
      return res.status(400).json({ error: "Invalid strength" });
    }

    if (!stop && (!Number.isFinite(duration) || duration < 2 || duration > 60)) {
      return res.status(400).json({ error: "Invalid duration" });
    }

    const payload = {
      token: TOKEN,
      uid: UID,
      command: "Function",
      action: stop ? "Stop" : `Vibrate:${level}`,
      timeSec: stop ? 0 : duration,
      apiVer: 1
    };

    const response = await fetch(
      "https://api.lovense-api.com/api/lan/v2/command",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }
    );

    const result = await response.json();
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: "Command failed" });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Lovense bridge running on port " + PORT);
});
