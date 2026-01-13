import crypto from "crypto";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

let privateKey = null;

function loadPrivateKey() {
  if (privateKey) return privateKey;
  const keyPath =
    process.env.LICENSE_PRIVATE_KEY_PATH ||
    path.join(__dirname, "..", "private.pem");
  try {
    privateKey = fs.readFileSync(keyPath, "utf8");
    return privateKey;
  } catch (err) {
    console.warn("License signing: private key not found at", keyPath, err?.message);
    return null;
  }
}

/**
 * Sign a serial number with SHA256 and the configured private key.
 * Returns the signature as base64, or null if key is missing or signing fails.
 */
export function signSerialNumber(sn) {
  if (sn == null || String(sn).trim() === "") return null;
  const key = loadPrivateKey();
  if (!key) return null;
  try {
    const sign = crypto.createSign("SHA256");
    sign.update(String(sn).trim());
    sign.end();
    return sign.sign(key, "base64");
  } catch (err) {
    console.warn("License signing failed:", err?.message);
    return null;
  }
}

export { loadPrivateKey };
