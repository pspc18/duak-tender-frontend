import { useEffect, useState } from "react";
import { Eye, EyeOff, LockKeyhole, UserRound, ShieldCheck } from "lucide-react";
import { useAuth } from "../auth/AuthContext";
import { resolveMediaUrl } from "../api/client";
export default function LoginPage() {
  const [logoUrl, setLogoUrl] = useState(() => {
    const cached = typeof localStorage !== 'undefined' ? localStorage.getItem('duak_brand_logo') : null;
    return cached ? resolveMediaUrl(cached) : resolveMediaUrl('/api/settings/logo');
  });
  useEffect(() => {
    document.title = "Login | Duak Energy Pvt Ltd";
  }, []);
  const { login } = useAuth();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    identifier: "",
    password: "",
  });
  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(form);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="login-page">
      <section className="login-intro">
        <div className="login-brand">
          <img
            src={logoUrl}
            alt="Duak Energy"
            style={{ height: "48px", width: "auto", objectFit: "contain" }}
            onError={(e) => {
              const fallbackApi = resolveMediaUrl('/api/settings/logo');
              if (e.currentTarget.src !== fallbackApi && e.currentTarget.src !== `${fallbackApi}?t=0`) {
                e.currentTarget.src = `${fallbackApi}?t=0`;
              } else if (e.currentTarget.src !== window.location.origin + '/logoduak.png') {
                e.currentTarget.src = '/logoduak.png';
              }
            }}
          />
          <span>
            <b>Duak Energy Pvt Ltd</b>
            <small>Smart Energy Solution</small>
          </span>
        </div>
        <div className="intro-copy">
          <span className="eyebrow">
            <ShieldCheck size={16} /> Secure workspace
          </span>
          <h1>
            One network.
            <br />
            Every level connected.
          </h1>
          <p>
            Manage circles, divisions, sub divisions, field teams and financial partners
            through a clear, permission-controlled hierarchy.
          </p>
        </div>
        <div className="role-flow">
          <span>Admin</span>
          <i />
          <span>Circle</span>
          <i />
          <span>Division</span>
          <i />
          <span>Sub Division</span>
        </div>
      </section>
      <section className="login-panel">
        <form className="login-card" onSubmit={submit}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px" }}>
              <img
                src={logoUrl}
                alt="Duak Energy"
                style={{ height: "36px", width: "auto", objectFit: "contain" }}
                onError={(e) => {
                  const fallbackApi = resolveMediaUrl('/api/settings/logo');
                  if (e.currentTarget.src !== fallbackApi && e.currentTarget.src !== `${fallbackApi}?t=0`) {
                    e.currentTarget.src = `${fallbackApi}?t=0`;
                  } else if (e.currentTarget.src !== window.location.origin + '/logoduak.png') {
                    e.currentTarget.src = '/logoduak.png';
                  }
                }}
              />
              <div>
                <b style={{ fontSize: "13px", fontWeight: 800, color: "var(--text)", display: "block", letterSpacing: "0.5px" }}>DUAK ENERGY PVT. LTD.</b>
                <small style={{ color: "var(--muted)", fontSize: "10px", textTransform: "uppercase", letterSpacing: "0.5px" }}>Smart Energy Solution</small>
              </div>
            </div>
            <p className="eyebrow">Welcome back</p>
            <h2>Sign in to your account</h2>
            <p>Enter your credentials to continue.</p>
          </div>
          {error && <div className="alert error">{error}</div>}
          <label>
            Email, mobile number or username
            <div className="input-wrap">
              <UserRound size={18} />
              <input
                type="text"
                inputMode="text"
                autoComplete="username"
                placeholder="Email, mobile number or username"
                value={form.identifier}
                onChange={(e) => setForm({ ...form, identifier: e.target.value })}
                required
                autoFocus
              />
            </div>
          </label>
          <label>
            Password
            <div className="input-wrap">
              <LockKeyhole size={18} />
              <input
                type={show ? "text" : "password"}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Enter your password"
                required
              />
              <button
                type="button"
                className="icon-button"
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </label>
          <button className="primary-button full" disabled={busy}>
            {busy ? (
              <>
                <span className="spinner" />
                Signing in…
              </>
            ) : (
              "Sign in securely"
            )}
          </button>
          <small className="form-note">
            Protected by encrypted sessions and role-based access.
          </small>
        </form>
      </section>
    </main>
  );
}
