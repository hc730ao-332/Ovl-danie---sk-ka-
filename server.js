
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

// Lovense callback
app.post("/api/lovense/callback", (req, res) => {
  const data = req.body || {};

  remote = {
    uid: data.uid,
    domain: data.domain,
    httpPort: data.httpPort,
    wsPort: data.wsPort,
    httpsPort: data.httpsPort,
    toys: data.toys || {},
    connected: true
  };

  res.json({ code: 200, message: "OK" });
});

// Generate Lovense QR code
app.post("/api/lovense/qr", authorize, async (req, res) => {
  try {
    if (!TOKEN || !UID) {
      return res.status(500).json({ error: "Missing Lovense settings" });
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
          utoken: SECRET,
          v: 2
        })
      }
    );

    const result = await response.json();
    res.status(response.status).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Check connection
app.get("/api/lovense/status", authorize, (req, res) => {
  res.json({
    connected: !!remote,
    remote: remote
  });
});

// Control Lovense toy
app.post("/api/lovense/command", authorize, async (req, res) => {
  try {
    const { strength, timeSec, stop } = req.body;

    if (!TOKEN || !UID) {
      return res.status(500).json({ error: "Missing Lovense settings" });
    }

    const duration = Number(timeSec || 5);
    const level = Math.max(0, Math.min(20, Number(strength || 0)));

    if (!stop && (!Number.isFinite(duration) || duration < 1)) {
      return res.status(400).json({ error: "Invalid duration" });
    }

    const payload = {
      token: TOKEN,
      uid: UID,
      command: "Function",
      action: stop ? "Stop" : `Vibrate:${level}`,
      timeSec: stop ? 0 : duration,
      apiVer: 2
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
    res.status(response.status).json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Lovense bridge running on port " + PORT);
});
