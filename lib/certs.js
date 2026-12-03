const fs = require("fs");
const path = require("path");
const os = require("os");
const crypto = require("crypto");
const forge = require("node-forge");
const { getLanInterfaces } = require("./network");

const DATA_DIR = path.join(__dirname, "..", "data");
const CERTS_DIR = path.join(DATA_DIR, "certs");
const CA_KEY_FILE = path.join(CERTS_DIR, "ca.key");
const CA_CERT_FILE = path.join(CERTS_DIR, "ca.crt");
const SERVER_KEY_FILE = path.join(CERTS_DIR, "server.key");
const SERVER_CERT_FILE = path.join(CERTS_DIR, "server.crt");
const IPS_META_FILE = path.join(CERTS_DIR, "ips.json");

function randomSerialHex() {
  // Leading 01 ensures positive ASN.1 integer
  return "01" + crypto.randomBytes(12).toString("hex");
}

function getAllLocalIPs() {
  const ifaces = getLanInterfaces(3443, "https");
  const ipSet = new Set(["127.0.0.1"]);
  for (const iface of ifaces) {
    if (iface.address && /^\d+\.\d+\.\d+\.\d+$/.test(iface.address)) {
      ipSet.add(iface.address);
    }
  }
  return Array.from(ipSet).sort();
}

function ensureCA() {
  if (fs.existsSync(CA_KEY_FILE) && fs.existsSync(CA_CERT_FILE)) {
    const caKeyPem = fs.readFileSync(CA_KEY_FILE, "utf8");
    const caCertPem = fs.readFileSync(CA_CERT_FILE, "utf8");
    return {
      caKey: forge.pki.privateKeyFromPem(caKeyPem),
      caCert: forge.pki.certificateFromPem(caCertPem),
      caCertPem,
    };
  }

  console.log("[HTTPS] Erzeuge lokale Root-CA für HR inter ComLab (einmalig)...");
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = randomSerialHex();

  const now = new Date();
  cert.validity.notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  cert.validity.notAfter = new Date(now.getTime() + 3650 * 24 * 60 * 60 * 1000); // 10 Jahre

  const attrs = [
    { name: "commonName", value: "HR inter ComLab Local CA" },
    { name: "organizationName", value: "Hans Richter - HR inter ComLab" },
    { name: "countryName", value: "DE" },
  ];
  cert.setSubject(attrs);
  cert.setIssuer(attrs);
  cert.setExtensions([
    { name: "basicConstraints", cA: true, critical: true },
    { name: "keyUsage", keyCertSign: true, cRLSign: true, digitalSignature: true, critical: true },
    { name: "subjectKeyIdentifier" },
  ]);

  cert.sign(keys.privateKey, forge.md.sha256.create());

  const caKeyPem = forge.pki.privateKeyToPem(keys.privateKey);
  const caCertPem = forge.pki.certificateToPem(cert);

  fs.writeFileSync(CA_KEY_FILE, caKeyPem, { mode: 0o600 });
  fs.writeFileSync(CA_CERT_FILE, caCertPem, "utf8");

  return { caKey: keys.privateKey, caCert: cert, caCertPem };
}

function generateServerCert(caKey, caCert, ips) {
  console.log(`[HTTPS] Erzeuge lokales Server-Zertifikat für: localhost, ${ips.join(", ")}`);
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = randomSerialHex();

  const now = new Date();
  cert.validity.notBefore = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  // 820 Tage (unterhalb des 825-Tage-Limits moderner Browser/iOS)
  cert.validity.notAfter = new Date(now.getTime() + 820 * 24 * 60 * 60 * 1000);

  const host = os.hostname();
  const subjectAttrs = [
    { name: "commonName", value: ips.find((ip) => ip !== "127.0.0.1") || "localhost" },
    { name: "organizationName", value: "Hans Richter - HR inter ComLab" },
    { name: "countryName", value: "DE" },
  ];

  const altNames = [
    { type: 2, value: "localhost" },
  ];
  if (host && /^[a-zA-Z0-9.-]+$/.test(host)) {
    altNames.push({ type: 2, value: host });
    if (!host.includes(".")) {
      altNames.push({ type: 2, value: `${host}.local` });
    }
  }
  for (const ip of ips) {
    altNames.push({ type: 7, ip });
  }

  cert.setSubject(subjectAttrs);
  cert.setIssuer(caCert.subject.attributes);
  cert.setExtensions([
    { name: "basicConstraints", cA: false },
    { name: "keyUsage", digitalSignature: true, keyEncipherment: true, critical: true },
    { name: "extKeyUsage", serverAuth: true },
    { name: "subjectAltName", altNames },
    { name: "subjectKeyIdentifier" },
  ]);

  cert.sign(caKey, forge.md.sha256.create());

  const serverKeyPem = forge.pki.privateKeyToPem(keys.privateKey);
  const serverCertPem = forge.pki.certificateToPem(cert);

  fs.writeFileSync(SERVER_KEY_FILE, serverKeyPem, { mode: 0o600 });
  fs.writeFileSync(SERVER_CERT_FILE, serverCertPem, "utf8");
  fs.writeFileSync(IPS_META_FILE, JSON.stringify({ ips, generatedAt: now.toISOString() }, null, 2), "utf8");

  return { key: serverKeyPem, cert: serverCertPem };
}

function ensureHttpsCertificates() {
  if (!fs.existsSync(CERTS_DIR)) {
    fs.mkdirSync(CERTS_DIR, { recursive: true });
  }

  const { caKey, caCert, caCertPem } = ensureCA();
  const currentIps = getAllLocalIPs();

  let needRegen = !fs.existsSync(SERVER_KEY_FILE) || !fs.existsSync(SERVER_CERT_FILE);

  if (!needRegen && fs.existsSync(IPS_META_FILE)) {
    try {
      const meta = JSON.parse(fs.readFileSync(IPS_META_FILE, "utf8"));
      const oldIps = Array.isArray(meta.ips) ? meta.ips : [];
      // Regenerate if any new LAN IP appeared
      for (const ip of currentIps) {
        if (!oldIps.includes(ip)) {
          needRegen = true;
          break;
        }
      }
      // Also check expiry (< 30 days left)
      const existingCert = forge.pki.certificateFromPem(fs.readFileSync(SERVER_CERT_FILE, "utf8"));
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      if (existingCert.validity.notAfter.getTime() - Date.now() < thirtyDaysMs) {
        needRegen = true;
      }
    } catch (_) {
      needRegen = true;
    }
  } else if (!fs.existsSync(IPS_META_FILE)) {
    needRegen = true;
  }

  let key;
  let cert;
  if (needRegen) {
    const generated = generateServerCert(caKey, caCert, currentIps);
    key = generated.key;
    cert = generated.cert;
  } else {
    key = fs.readFileSync(SERVER_KEY_FILE, "utf8");
    cert = fs.readFileSync(SERVER_CERT_FILE, "utf8");
  }

  return {
    key,
    cert,
    ca: caCertPem,
    caCertPath: CA_CERT_FILE,
    caCertPem,
  };
}

module.exports = {
  CERTS_DIR,
  CA_CERT_FILE,
  ensureHttpsCertificates,
};
