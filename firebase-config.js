// Replace every placeholder with the Web App configuration from Firebase.
// This configuration is public by design. Firestore Security Rules protect the data.

export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE_PROJECT_ID.firebaseapp.com",
  projectId: "PASTE_PROJECT_ID",
  storageBucket: "PASTE_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "PASTE_MESSAGING_SENDER_ID",
  appId: "PASTE_APP_ID"
};

// The dashboard displays this short username.
// Firebase still signs in through the owner email configured below.
export const OWNER_USERNAME = "1";
export const OWNER_LOGIN_EMAIL = "owner@example.com";
