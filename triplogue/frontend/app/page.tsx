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
        const token = data.session?.access_token;
        console.log("ACCESS TOKEN:", token); // ← ここを追加
        setMessage("ok: session=" + (data.session ? "yes" : "no"));
      }
    })();
  }, []);

  const loginOnce = async () => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: "megmingstory@gmail.com",
      password: "trip2512",
    });

    console.log("login error", error);
    console.log("login session", data?.session);
    console.log("LOGIN ACCESS TOKEN:", data?.session?.access_token);
  };

  return (
    <main style={{ padding: 24 }}>
      <h1>Supabase connection check</h1>
      <p>{message}</p>
      <button onClick={loginOnce} style={{ marginTop: 16 }}>
        login (temp)
      </button>
    </main>
  );
}
