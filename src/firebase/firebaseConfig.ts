import AsyncStorage from "@react-native-async-storage/async-storage";
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  // @ts-expect-error Firebase 13.4.0 TypeScript export tanımı sorunu
  getReactNativePersistence,
  initializeAuth,
} from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCbU267BTJu5GTIB8RsxapRSExxs8vjqPY",
  authDomain: "arabam-60477.firebaseapp.com",
  projectId: "arabam-60477",
  storageBucket: "arabam-60477.firebasestorage.app",
  messagingSenderId: "375296879199",
  appId: "1:375296879199:web:5bd3ba1a8e1173bd7909ea",
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

let authInstance;

try {
  authInstance = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch {
  authInstance = getAuth(app);
}

export const auth = authInstance;

export const db = getFirestore(app);

export default app;
