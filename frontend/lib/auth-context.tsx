"use client";

import {
  GoogleAuthProvider,
  User as FirebaseUser,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { syncUser } from "@/lib/api";
import * as demo from "@/lib/demo";
import { auth } from "@/lib/firebase";
import { User, UserRole } from "@/lib/types";

export type Session =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; user: User; isDemo: boolean };

interface AuthContextValue {
  session: Session;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
  startDemo: () => void;
  setDemoRole: (role: UserRole) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function requireAuth() {
  if (!auth) {
    throw new Error("Sign-in is not configured here. You can still explore the demo.");
  }
  return auth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>({ status: "loading" });
  // Firebase reports a new account before its name is saved, so sign-up leaves the name here.
  const newAccountName = useRef<string | null>(null);
  // Only the latest load may set the session.
  const latestLoad = useRef(0);

  const load = useCallback(async (firebaseUser: FirebaseUser | null) => {
    const current = (latestLoad.current += 1);
    const finish = (next: Session) => {
      if (current === latestLoad.current) {
        setSession(next);
      }
    };

    if (demo.isDemo()) {
      finish({ status: "ready", user: demo.startDemo(), isDemo: true });
      return;
    }
    if (!firebaseUser) {
      finish({ status: "signed-out" });
      return;
    }

    finish({ status: "loading" });
    try {
      const email = firebaseUser.email;
      if (!email) {
        throw new Error("This account has no email address.");
      }
      const user = await syncUser({
        firebase_uid: firebaseUser.uid,
        email,
        name: newAccountName.current || firebaseUser.displayName || email.split("@")[0],
      });
      finish(
        user.status === "active"
          ? { status: "ready", user, isDemo: false }
          : { status: "error", message: "Your account is deactivated. Ask an admin to turn it back on." },
      );
    } catch (error) {
      finish({ status: "error", message: (error as Error).message });
    }
  }, []);

  useEffect(() => {
    // Firebase can take seconds to answer on a slow phone, and the demo does not need it.
    if (!auth || demo.isDemo()) {
      void load(null);
    }
    return auth && onAuthStateChanged(auth, (user) => void load(user));
  }, [load]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      async signIn(email, password) {
        await signInWithEmailAndPassword(requireAuth(), email, password);
      },
      async signUp(name, email, password) {
        newAccountName.current = name;
        try {
          const { user } = await createUserWithEmailAndPassword(requireAuth(), email, password);
          await updateProfile(user, { displayName: name });
        } finally {
          newAccountName.current = null;
        }
      },
      async signInWithGoogle() {
        await signInWithPopup(requireAuth(), new GoogleAuthProvider());
      },
      async resetPassword(email) {
        await sendPasswordResetEmail(requireAuth(), email);
      },
      async signOut() {
        if (demo.isDemo()) {
          demo.stopDemo();
          await load(auth?.currentUser ?? null);
        } else if (auth) {
          await firebaseSignOut(auth);
        }
      },
      retry() {
        void load(auth?.currentUser ?? null);
      },
      startDemo() {
        demo.startDemo();
        void load(null);
      },
      setDemoRole(role) {
        setSession({ status: "ready", user: demo.setDemoRole(role), isDemo: true });
      },
    }),
    [session, load],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
