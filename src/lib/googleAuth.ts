import { initializeApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from "firebase/auth";

const firebaseConfig = {
  projectId: "thinking-honor-c9nlt",
  appId: "1:675228873271:web:5881c2542b9af84ae4c5b2",
  apiKey: "AIzaSyAUAsFusNammjcW0mCl_PMaLotFgWFqNdM",
  authDomain: "thinking-honor-c9nlt.firebaseapp.com",
  storageBucket: "thinking-honor-c9nlt.firebasestorage.app",
  messagingSenderId: "675228873271",
  measurementId: ""
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
provider.addScope("https://www.googleapis.com/auth/calendar.events");
provider.addScope("https://www.googleapis.com/auth/gmail.send");

let isSigningIn = false;
let cachedAccessToken: string | null = typeof window !== "undefined" ? localStorage.getItem("google_access_token") : null;

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    const storedToken = localStorage.getItem("google_access_token") || cachedAccessToken;
    if (user) {
      if (storedToken) {
        cachedAccessToken = storedToken;
        localStorage.setItem("google_access_token", storedToken);
        if (onAuthSuccess) onAuthSuccess(user, storedToken);
      } else if (!isSigningIn) {
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      // Do not clear the local storage google_access_token on Firebase's uninitialized state
      if (storedToken) {
        // If we have a local storage token but user state is null, we can still report success with a dummy/partial user or keep the token
        if (onAuthSuccess) onAuthSuccess({ email: auth.currentUser?.email || "" } as User, storedToken);
      } else {
        if (onAuthFailure) onAuthFailure();
      }
    }
  });
};

export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to get access token from Google Auth");
    }

    cachedAccessToken = credential.accessToken;
    localStorage.setItem("google_access_token", cachedAccessToken);
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error("Google Sign in error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = async (): Promise<string | null> => {
  return cachedAccessToken || localStorage.getItem("google_access_token");
};

export const logoutGoogle = async () => {
  await auth.signOut();
  cachedAccessToken = null;
  localStorage.removeItem("google_access_token");
};
