
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js";

// DG PRODUCTS Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyBvzfuMD2qWCrULUg-OomamKLHOI0SnKt4",
  authDomain: "dg-products.firebaseapp.com",
  projectId: "dg-products",
  storageBucket: "dg-products.firebasestorage.app",
  messagingSenderId: "670726435646",
  appId: "1:670726435646:web:3a44f29d45c2344d71326f"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Firebase Authentication
const auth = getAuth(app);

// Cloud Firestore Database
const db = getFirestore(app);

// Export Firebase Services
export { app, auth, db };
