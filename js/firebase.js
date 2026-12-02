/* ---------------- firebase ---------------- */
const firebaseConfig = {
  apiKey: "AIzaSyDIAc6YYSuPulqLREY19o2Y8xOcL_SkNFo",
  authDomain: "study-manager-d446c.firebaseapp.com",
  projectId: "study-manager-d446c",
  storageBucket: "study-manager-d446c.firebasestorage.app",
  messagingSenderId: "978923860016",
  appId: "1:978923860016:web:134be1b5e53d643add3df5",
};
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
let saveTimer = null;
