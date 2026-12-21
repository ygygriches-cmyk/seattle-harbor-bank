"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { IconCheck, IconShield } from "@/components/Icons";

function VerifyInner() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [message, setMessage] = useState("Verifying your email…");

  useEffect(() => {
    if (!token) {
      setState("error");
      setMessage("Missing verification token.");
      return;
    }
    fetch(`/api/auth/verify?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Verification failed.");
        setState("ok");
        setMessage(d.message || "Email verified successfully.");
      })
      .catch((e) => {
        setState("error");
        setMessage(e.message);
      });
  }, [token]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-lg rounded-3xl border border-navy-100 bg-white p-8 text-center shadow-card">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-navy-900 text-gold-300">
          {state === "ok" ? <IconCheck className="h-7 w-7" /> : <IconShield className="h-7 w-7" />}
        </span>
        <h1 className="mt-4 font-serif text-2xl font-semibold text-navy-950">Email verification</h1>
        <p className={`mt-2 text-sm ${state === "error" ? "text-red-700" : "text-navy-600"}`}>{message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link href="/dashboard" className="rounded-full bg-navy-900 px-6 py-3 text-sm font-semibold text-white hover:bg-navy-800">Go to Dashboard</Link>
          <Link href="/login" className="rounded-full border border-navy-200 px-6 py-3 text-sm font-semibold text-navy-900 hover:bg-navy-50">Sign In</Link>
        </div>
      </div>
    </div>
  );
}

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyInner />
    </Suspense>
  );
}
