import { initializeApp } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  query,
  orderBy,
  deleteDoc,
  doc
} from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import {
  firebaseConfig,
  OWNER_USERNAME,
  OWNER_LOGIN_EMAIL
} from "./firebase-config.js";

const $ = (id) => document.getElementById(id);
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let unsubscribeVisitors = null;
let cachedVisitors = [];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatTime(timestamp) {
  if (!timestamp?.toDate) return "Just now";
  return timestamp.toDate().toLocaleString();
}

function ageMs(timestamp) {
  if (!timestamp?.toMillis) return Number.POSITIVE_INFINITY;
  return Date.now() - timestamp.toMillis();
}

function renderVisitors(visitors) {
  cachedVisitors = visitors;
  const grid = $("visitorGrid");
  grid.innerHTML = "";

  const sorted = [...visitors].sort((a, b) => {
    const aTime = a.lastSeen?.toMillis?.() || 0;
    const bTime = b.lastSeen?.toMillis?.() || 0;
    return bTime - aTime;
  });

  let online = 0;

  for (const visitor of sorted) {
    const active = ageMs(visitor.lastSeen) < 90000;
    if (active) online += 1;

    const name = visitor.displayName || "Anonymous visitor";
    const lat = Number(visitor.latitude);
    const lng = Number(visitor.longitude);
    const mapUrl = Number.isFinite(lat) && Number.isFinite(lng)
      ? `https://www.google.com/maps?q=${encodeURIComponent(`${lat},${lng}`)}`
      : "#";

    const card = document.createElement("article");
    card.className = "visitor-card";
    card.innerHTML = `
      <div class="visitor-top">
        <div>
          <h3>${escapeHtml(name)}</h3>
          <div class="visitor-id">${escapeHtml(visitor.visitorId || "Unknown ID")}</div>
        </div>
        <span class="${active ? "online-pill" : "offline-pill"}">${active ? "ONLINE" : "STALE"}</span>
      </div>

      <div class="info-list">
        <div class="info-row"><span>Location</span><span>${escapeHtml(lat.toFixed(6))}, ${escapeHtml(lng.toFixed(6))}</span></div>
        <div class="info-row"><span>Accuracy</span><span>${escapeHtml(Math.round(Number(visitor.accuracy) || 0))} meters</span></div>
        <div class="info-row"><span>Browser</span><span>${escapeHtml(visitor.browser || "Unknown")}</span></div>
        <div class="info-row"><span>Platform</span><span>${escapeHtml(visitor.platform || "Unknown")}</span></div>
        <div class="info-row"><span>Arrived</span><span>${escapeHtml(formatTime(visitor.arrivedAt))}</span></div>
        <div class="info-row"><span>Last seen</span><span>${escapeHtml(formatTime(visitor.lastSeen))}</span></div>
      </div>

      <a class="map-link" href="${mapUrl}" target="_blank" rel="noopener noreferrer">Open in Google Maps</a>
    `;
    grid.appendChild(card);
  }

  $("onlineCount").textContent = String(online);
  $("updatedText").textContent = `Updated ${new Date().toLocaleTimeString()} · ${visitors.length} stored session${visitors.length === 1 ? "" : "s"}`;
  $("emptyState").classList.toggle("hidden", visitors.length !== 0);
}

function showDashboard() {
  $("loginPanel").classList.add("hidden");
  $("dashboardPanel").classList.remove("hidden");

  if (unsubscribeVisitors) unsubscribeVisitors();

  const visitorsQuery = query(collection(db, "visitors"), orderBy("lastSeen", "desc"));
  unsubscribeVisitors = onSnapshot(
    visitorsQuery,
    (snapshot) => {
      $("dashboardError").classList.add("hidden");
      renderVisitors(snapshot.docs.map((item) => item.data()));
    },
    (error) => {
      console.error(error);
      $("dashboardError").textContent =
        "Firebase blocked the visitor list. Confirm that this account's UID matches the UID in firestore.rules.";
      $("dashboardError").classList.remove("hidden");
    }
  );
}

function showLogin() {
  if (unsubscribeVisitors) {
    unsubscribeVisitors();
    unsubscribeVisitors = null;
  }
  $("dashboardPanel").classList.add("hidden");
  $("loginPanel").classList.remove("hidden");
}

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  $("loginError").textContent = "";

  const username = $("username").value.trim();
  const password = $("password").value;
  const button = event.submitter;
  button.disabled = true;

  try {
    if (username !== OWNER_USERNAME) throw new Error("Invalid owner login.");
    await signInWithEmailAndPassword(auth, OWNER_LOGIN_EMAIL, password);
  } catch (error) {
    console.error(error);
    $("loginError").textContent = "Incorrect username or password.";
  } finally {
    button.disabled = false;
  }
});

$("logoutButton").addEventListener("click", () => signOut(auth));

$("cleanButton").addEventListener("click", async () => {
  const stale = cachedVisitors.filter((visitor) => ageMs(visitor.lastSeen) > 10 * 60 * 1000);
  $("cleanButton").disabled = true;
  try {
    await Promise.all(
      stale.map((visitor) => deleteDoc(doc(db, "visitors", visitor.visitorId)))
    );
  } catch (error) {
    console.error(error);
    $("dashboardError").textContent = "Could not remove one or more stale entries.";
    $("dashboardError").classList.remove("hidden");
  } finally {
    $("cleanButton").disabled = false;
  }
});

onAuthStateChanged(auth, (user) => {
  if (user && !user.isAnonymous) showDashboard();
  else showLogin();
});
