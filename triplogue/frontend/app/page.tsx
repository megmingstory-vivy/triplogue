"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function Home() {
  const [message, setMessage] = useState("checking...");

  useEffect(() => {
    console.log("SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
    console.log("SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        setMessage("error: " + error.message);
      } else {
        const token = data.session?.access_token;
        console.log("ACCESS TOKEN:", token); // ← ここを追加
        setMessage("ok: session=" + (data.session ? "yes" : "no"));
      }
    })();
  }, []);

  return (
    <main style={{ padding: 24 }}>
      <h1>Supabase connection check</h1>
      <p>{message}</p>
    </main>
  );
}
