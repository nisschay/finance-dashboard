"use client";

import { useRouter } from "next/navigation";
import { ReactNode, useEffect, useState } from "react";

import { useAuth } from "@/lib/auth-context";
import { User } from "@/lib/types";

const SLOW_AFTER_MS = 4000;

function Loading() {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div role="status" className="py-24 text-center text-muted">
      <p>{isSlow ? "Waking up the server. This can take up to a minute." : "Loading..."}</p>
    </div>
  );
}

/** Shows its content to signed-in users and sends everyone else to the login page. */
export default function SignedIn({ children }: { children: (user: User) => ReactNode }) {
  const router = useRouter();
  const { session, retry, signOut } = useAuth();

  useEffect(() => {
    if (session.status === "signed-out") {
      router.replace("/login");
    }
  }, [session.status, router]);

  if (session.status === "ready") {
    return children(session.user);
  }

  if (session.status === "error") {
    return (
      <div role="alert" className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-lg font-semibold">We could not load your account</h1>
        <p className="mt-2 text-muted">{session.message}</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" className="btn btn-primary" onClick={retry}>
            Try again
          </button>
          <button type="button" className="btn" onClick={() => void signOut()}>
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return <Loading />;
}
