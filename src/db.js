import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, onAuthStateChanged } from "firebase/auth";
import { 
  getFirestore, 
  collection, 
  doc, 
  setDoc, 
  getDocs, 
  deleteDoc, 
  onSnapshot 
} from "firebase/firestore";

// Firebase Configuration
const firebaseConfig = {
  apiKey: "AIzaSyCp1RSpKzXwIS2ET2zdYBL0REkWhP5qQ7I",
  authDomain: "gamescorekeeper.firebaseapp.com",
  projectId: "gamescorekeeper",
  storageBucket: "gamescorekeeper.firebasestorage.app",
  messagingSenderId: "490300066748",
  appId: "1:490300066748:web:f81a0cdbf2cf32dff5f9b9",
  measurementId: "G-6N2DSD50ZH"
};

let app, auth, db;
let useLocalStorage = false;
let currentUid = "local_user";
let onDataChangedCallback = null;
let unsubscribeSnapshot = null;

try {
  if (Object.keys(firebaseConfig).length > 0 && firebaseConfig.apiKey) {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
  } else {
    useLocalStorage = true;
    console.log("Firebase config not found. Falling back to LocalStorage.");
  }
} catch (error) {
  useLocalStorage = true;
  console.error("Firebase initialization failed. Falling back to LocalStorage.", error);
}

export function onDataChanged(callback) {
  onDataChangedCallback = callback;
}

function notifyDataChanged(players) {
  if (onDataChangedCallback) {
    onDataChangedCallback(players);
  }
}

export async function initDb() {
  if (useLocalStorage) {
    const data = localStorage.getItem("game_scores");
    let players = data ? JSON.parse(data) : [];
    notifyDataChanged(players);
    return;
  }

  return new Promise((resolve) => {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        currentUid = user.uid;
        setupFirestoreListener();
        resolve(user.uid);
      } else {
        signInAnonymously(auth).catch((error) => {
          console.error("Auth error, falling back to LocalStorage", error);
          useLocalStorage = true;
          initDb();
          resolve(null);
        });
      }
    });
  });
}

function setupFirestoreListener() {
  if (useLocalStorage) return;
  if (unsubscribeSnapshot) unsubscribeSnapshot();
  
  const playersRef = collection(db, "users", currentUid, "players");
  unsubscribeSnapshot = onSnapshot(playersRef, (snapshot) => {
    const players = [];
    snapshot.forEach((doc) => {
      players.push({ id: doc.id, ...doc.data() });
    });
    // Sort locally by creation order or let the UI sort it
    players.sort((a, b) => a.createdAt - b.createdAt);
    notifyDataChanged(players);
  });
}

function getLocalPlayers() {
  const data = localStorage.getItem("game_scores");
  return data ? JSON.parse(data) : [];
}

function saveLocalPlayers(players) {
  localStorage.setItem("game_scores", JSON.stringify(players));
  notifyDataChanged(players);
}

export async function savePlayer(player) {
  if (!player.id) {
    player.id = Date.now().toString();
  }
  if (!player.createdAt) {
    player.createdAt = Date.now();
  }

  if (useLocalStorage) {
    const players = getLocalPlayers();
    const index = players.findIndex(p => p.id === player.id);
    if (index >= 0) {
      players[index] = player;
    } else {
      players.push(player);
    }
    saveLocalPlayers(players);
    return;
  }

  try {
    const playerRef = doc(db, "users", currentUid, "players", player.id);
    await setDoc(playerRef, player);
  } catch (error) {
    console.error("Error saving to Firestore", error);
  }
}

export async function deletePlayer(playerId) {
  if (useLocalStorage) {
    let players = getLocalPlayers();
    players = players.filter(p => p.id !== playerId);
    saveLocalPlayers(players);
    return;
  }

  try {
    const playerRef = doc(db, "users", currentUid, "players", playerId);
    await deleteDoc(playerRef);
  } catch (error) {
    console.error("Error deleting from Firestore", error);
  }
}

export async function updatePlayerScore(playerId, newScore) {
  if (useLocalStorage) {
    const players = getLocalPlayers();
    const player = players.find(p => p.id === playerId);
    if (player) {
      player.score = newScore;
      saveLocalPlayers(players);
    }
    return;
  }

  try {
    const playerRef = doc(db, "users", currentUid, "players", playerId);
    // Fetch and update (since we use snapshot listener, it will auto-update UI)
    // To do it properly we'd use runTransaction, but for simplicity we can just setDoc with merge
    await setDoc(playerRef, { score: newScore }, { merge: true });
  } catch (error) {
    console.error("Error updating score in Firestore", error);
  }
}

export async function resetAllScores() {
  if (useLocalStorage) {
    const players = getLocalPlayers();
    players.forEach(p => p.score = 0);
    saveLocalPlayers(players);
    return;
  }

  try {
    const playersRef = collection(db, "users", currentUid, "players");
    const snapshot = await getDocs(playersRef);
    snapshot.forEach((d) => {
      setDoc(d.ref, { score: 0 }, { merge: true });
    });
  } catch (error) {
    console.error("Error resetting scores in Firestore", error);
  }
}
