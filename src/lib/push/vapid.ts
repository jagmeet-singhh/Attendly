import fs from 'node:fs';
import path from 'node:path';
import { generateVAPIDKeys } from 'web-push';

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
  isEphemeralLocal: boolean;
}

const LOCAL_VAPID_FILE = path.join(process.cwd(), '.attendly-local-vapid.json');

export function getVapidConfig(): VapidConfig {
  const envPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const envPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const envSubject = process.env.VAPID_SUBJECT?.trim() || 'mailto:support@attendly.local';

  if (envPublic && envPrivate) {
    return {
      publicKey: envPublic,
      privateKey: envPrivate,
      subject: envSubject,
      isEphemeralLocal: false,
    };
  }

  try {
    if (fs.existsSync(LOCAL_VAPID_FILE)) {
      const raw = JSON.parse(fs.readFileSync(LOCAL_VAPID_FILE, 'utf8')) as {
        publicKey: string;
        privateKey: string;
      };
      if (raw.publicKey && raw.privateKey) {
        return {
          publicKey: raw.publicKey,
          privateKey: raw.privateKey,
          subject: envSubject,
          isEphemeralLocal: true,
        };
      }
    }
  } catch {
    // Regenerate below if file is unreadable
  }

  const keys = generateVAPIDKeys();
  try {
    fs.writeFileSync(
      LOCAL_VAPID_FILE,
      JSON.stringify({ publicKey: keys.publicKey, privateKey: keys.privateKey }, null, 2),
      'utf8'
    );
  } catch {
    // Read-only filesystem fallback still returns generated keys in memory
  }

  return {
    publicKey: keys.publicKey,
    privateKey: keys.privateKey,
    subject: envSubject,
    isEphemeralLocal: true,
  };
}
