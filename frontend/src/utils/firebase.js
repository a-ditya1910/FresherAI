
import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "fresherai-eb08a.firebaseapp.com",
  projectId: "fresherai-eb08a",
  storageBucket: "fresherai-eb08a.firebasestorage.app",
  messagingSenderId: "806569384644",
  appId: "1:806569384644:web:9d6e440b6e7fe288240791"
};


const app = initializeApp(firebaseConfig);

const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export {auth , provider}