import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
  signOut
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const shareButton = $("shareButton");
const stopButton = $("stopButton");
const displayNameInput = $("displayName");

let auth;
let db;
let visitorRef = null;
let watchId = null;
let heartbeatId = null;
let lastPosition = null;
let sharing = false;

displayNameInput.value = localStorage.getItem("visitorDisplayName") || "";

function setStatus(kind, title, message) {
  $("statusDot").className = `status-dot ${kind}`;
  $("statusTitle").textContent = title;
  $("statusText").textContent = message;
}

function cleanName(value) {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

function browserLabel() {
  const ua = navigator.userAgent;
  if (ua.includes("Edg/")) return "Microsoft Edge";
  if (ua.includes("Firefox/")) return "Firefox";
  if (ua.includes("Chrome/")) return "Google Chrome";
  if (ua.includes("Safari/")) return "Safari";
  return "Unknown browser";
}

function showPosition(position) {
  const { latitude, longitude, accuracy } = position.coords;
  $("latitude").textContent = latitude.toFixed(6);
  $("longitude").textContent = longitude.toFixed(6);
  $("accuracy").textContent = `${Math.round(accuracy)} m`;
  $("locationCard").classList.remove("hidden");
}

async function ensureAnonymousUser() {
  if (auth.currentUser && !auth.currentUser.isAnonymous) {
    await signOut(auth);
  }
  if (!auth.currentUser) {
    const result = await signInAnonymously(auth);
    return result.user;
  }
  return auth.currentUser;
}

async function writePresence(position, firstWrite = false) {
  if (!visitorRef) return;
  const name = cleanName(displayNameInput.value);
  localStorage.setItem("visitorDisplayName", name);

  const payload = {
    visitorId: auth.currentUser.uid,
    displayName: name,
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    browser: browserLabel(),
    platform: navigator.platform || "Unknown",
    language: navigator.language || "Unknown",
    userAgent: navigator.userAgent.slice(0, 300),
    status: "online",
    lastSeen: serverTimestamp()
  };

  if (firstWrite) {
    payload.arrivedAt = serverTimestamp();
    payload.sessionId = crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    await setDoc(visitorRef, payload);
  } else {
    await updateDoc(visitorRef, payload);
  }
}

async function startSharing() {
  if (sharing) return;
  shareButton.disabled = true;
  setStatus("waiting", "Requesting permission", "Please answer the browser location prompt.");

  try {
    const user = await ensureAnonymousUser();
    visitorRef = doc(db, "visitors", user.uid);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          lastPosition = position;
          showPosition(position);
          await writePresence(position, true);
          sharing = true;
          shareButton.classList.add("hidden");
          stopButton.classList.remove("hidden");
          setStatus("good", "Location shared", "The owner dashboard can now see this live visit.");

          watchId = navigator.geolocation.watchPosition(
            async (nextPosition) => {
              lastPosition = nextPosition;
              showPosition(nextPosition);
              try {
                await writePresence(nextPosition, false);
              } catch (error) {
                console.error("Location update failed:", error);
              }
            },
            () => {},
            { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 }
          );

          heartbeatId = window.setInterval(async () => {
            if (!lastPosition || !sharing) return;
            try {
              await writePresence(lastPosition, false);
            } catch (error) {
              console.error("Heartbeat failed:", error);
            }
          }, 25000);
        } catch (error) {
          console.error(error);
          setStatus("bad", "Database setup needed", "The location was approved, but Firebase rejected the upload. Check the setup guide and Firestore rules.");
          shareButton.disabled = false;
        }
      },
      (error) => {
        const messages = {
          1: "Location permission was denied. Nothing was uploaded.",
          2: "Your device could not determine a location.",
          3: "The location request timed out."
        };
        setStatus("bad", "Location not shared", messages[error.code] || "The location request failed.");
        shareButton.disabled = false;
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 }
    );
  } catch (error) {
    console.error(error);
    setStatus("bad", "Firebase connection failed", "Add your Firebase configuration and enable Anonymous Authentication.");
    shareButton.disabled = false;
  }
}

async function stopSharing() {
  sharing = false;
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  if (heartbeatId !== null) window.clearInterval(heartbeatId);
  watchId = null;
  heartbeatId = null;

  if (visitorRef) {
    try { await deleteDoc(visitorRef); } catch (error) { console.error(error); }
  }

  visitorRef = null;
  lastPosition = null;
  $("locationCard").classList.add("hidden");
  shareButton.classList.remove("hidden");
  shareButton.disabled = false;
  stopButton.classList.add("hidden");
  setStatus("waiting", "Sharing stopped", "Your live visitor entry was removed.");
}

shareButton.addEventListener("click", startSharing);
stopButton.addEventListener("click", stopSharing);
displayNameInput.addEventListener("change", async () => {
  if (sharing && lastPosition) {
    try { await writePresence(lastPosition, false); } catch (error) { console.error(error); }
  }
});

window.addEventListener("pagehide", () => {
  if (visitorRef && sharing) {
    deleteDoc(visitorRef).catch(() => {});
  }
});

try {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app);

  if (!("geolocation" in navigator)) {
    shareButton.disabled = true;
    setStatus("bad", "Location unavailable", "This browser does not support geolocation.");
  } else {
    // The automatic request happens shortly after the privacy notice is visible.
    window.setTimeout(startSharing, 700);
  }
} catch (error) {
  console.error(error);
  shareButton.disabled = true;
  setStatus("bad", "Setup required", "Open firebase-config.js and add your Firebase Web App configuration.");
}
