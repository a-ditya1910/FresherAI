import fs from "fs";
import { initializeApp, cert } from "firebase-admin/app";

// on the server the key comes from an env var, locally from the json file
const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT
  ? JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)
  : JSON.parse(fs.readFileSync(new URL("../serviceAccountKey.json", import.meta.url)));

export const app = initializeApp({
  credential: cert(serviceAccount),
});
