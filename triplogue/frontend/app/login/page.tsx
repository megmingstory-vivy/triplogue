//---- 最低限必要なもの ----//
// state: email, password
// state: isLoading, error
// onSubmit で supabase.auth.signInWithPassword({ email, password })
// 成功時 router.replace("/")（暫定でOK）

export default function LoginPage() {
  return (
    <main
      style={{
        minHeight: "100dvh",
        display: "grid",
        placeItems: "center",
        padding: 24,
      }}
    >
      <div style={{ width: "100%", maxWidth: 420 }}>
        <h1 style={{ fontSize: 24, marginBottom: 16 }}>ログイン</h1>
      </div>
    </main>
  );
}
