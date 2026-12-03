const os = require("os");
const QRCode = require("qrcode");

const VIRTUAL_KEYWORDS = [
  "docker",
  "veth",
  "br-",
  "virbr",
  "vmnet",
  "vbox",
  "virtual",
  "vethernet",
  "wsl",
  "tailscale",
  "zerotier",
  "hamachi",
  "tun",
  "tap",
  "wg",
  "loopback",
];

function scoreInterface(name, address) {
  let score = 0;
  const lower = name.toLowerCase();

  if (address.startsWith("192.168.")) score += 100;
  else if (address.startsWith("10.")) score += 70;
  else if (/^172\.(1[6-9]|2\d|3[01])\./.test(address)) score += 50;
  else score += 10;

  if (/(wi-fi|wifi|wlan|en0|eth0|enp|wlp|ethernet|lan)/i.test(lower)) {
    score += 30;
  }

  for (const kw of VIRTUAL_KEYWORDS) {
    if (lower.includes(kw)) {
      score -= 80;
      break;
    }
  }

  return score;
}

function getLanInterfaces(port, protocol = "https") {
  const nets = os.networkInterfaces();
  const results = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      const isV4 = net.family === "IPv4" || net.family === 4;
      if (isV4 && !net.internal) {
        results.push({
          name,
          address: net.address,
          url: `${protocol}://${net.address}:${port}`,
          score: scoreInterface(name, net.address),
        });
      }
    }
  }

  results.sort((a, b) => b.score - a.score);

  if (results.length === 0) {
    results.push({
      name: "localhost",
      address: "127.0.0.1",
      url: `${protocol}://127.0.0.1:${port}`,
      score: 0,
    });
  }

  return results.map((item, idx) => ({
    name: item.name,
    address: item.address,
    url: item.url,
    preferred: idx === 0,
  }));
}

async function getNetworkInfoWithQR(httpsPort, httpPort = null, protocol = "https") {
  const interfaces = getLanInterfaces(httpsPort, protocol);
  const enriched = await Promise.all(
    interfaces.map(async (iface) => {
      const qrDataUrl = await QRCode.toDataURL(iface.url, {
        width: 300,
        margin: 2,
        errorCorrectionLevel: "M",
        color: {
          dark: "#111827",
          light: "#ffffff",
        },
      });
      return { ...iface, qrDataUrl };
    })
  );

  return {
    protocol,
    port: httpsPort,
    httpPort,
    hostname: os.hostname(),
    caCertUrl: "/api/ca-cert",
    interfaces: enriched,
    primaryUrl: enriched[0]?.url || `${protocol}://localhost:${httpsPort}`,
  };
}

async function renderTerminalQR(url) {
  try {
    return await QRCode.toString(url, { type: "terminal", small: true });
  } catch (_) {
    return "";
  }
}

module.exports = {
  getLanInterfaces,
  getNetworkInfoWithQR,
  renderTerminalQR,
};
