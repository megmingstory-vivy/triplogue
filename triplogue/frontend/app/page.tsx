"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase/client";

export default function Home() {
  const [message, setMessage] = useState("checking...");

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.auth.getSession();
      if (error) {
        setMessage("error: " + error.message);
      } else {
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
