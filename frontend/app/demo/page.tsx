"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { useAuth } from "@/lib/auth-context";

/** A link that opens the app with sample data and no sign-up. */
export default function DemoPage() {
  const router = useRouter();
  const { startDemo } = useAuth();

  useEffect(() => {
    startDemo();
    router.replace("/dashboard");
  }, []);

  return (
    <p role="status" className="py-24 text-center text-muted">
      Opening the demo...
    </p>
  );
}
