import { useEffect, useState } from "react";
import {
  CreditCard,
  Globe2,
  Landmark,
  LoaderCircle,
  MapPinned,
  Save,
  Search,
  Smartphone,
  Upload,
} from "lucide-react";
import { api, API_URL, resolveMediaUrl } from "../api/client";
const Switch = ({ on, onClick }) => (
  <button
    type="button"
    className={`settings-switch ${on ? "on" : ""}`}
    onClick={onClick}
  >
    <i />
  </button>
);
function StatesSettings() {
  const [states, setStates] = useState([]),
    [districts, setDistricts] = useState([]),
    [selected, setSelected] = useState(null),
    [search, setSearch] = useState("");
  const load = () => api("/settings/states").then((x) => setStates(x.items));
  useEffect(() => {
    load();
  }, []);
  const select = async (s) => {
    setSelected(s);
    setDistricts((await api(`/settings/states/${s.id}/districts`)).items);
  };
  const toggle = async (type, id, active) => {
    await api(`/settings/geography/${type}/${id}`, {
      method: "PUT",
      body: JSON.stringify({ active }),
    });
    await load();
    if (type === "district" && selected) select(selected);
  };
  return (
    <div className="settings-state-grid">
      <section className="panel settings-list">
        <header className="settings-card-header">
          <span className="settings-card-icon"><MapPinned /></span>
          <div>
            <h2>States We Serve</h2>
            <p>Enable service coverage by state</p>
          </div>
          <b>{states.filter((x) => x.is_active).length}</b>
        </header>
        <div className="settings-search">
          <Search />
          <input
            placeholder="Search states"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {states
          .filter((x) => x.name.toLowerCase().includes(search.toLowerCase()))
          .map((s) => (
            <article
              className={`settings-coverage-row ${selected?.id === s.id ? "selected" : ""}`}
              key={s.id}
              onClick={() => select(s)}
            >
              <span>{s.name.slice(0, 2).toUpperCase()}</span>
              <div>
                <strong>{s.name}</strong>
                <small>
                  {s.active_districts || 0}/{s.district_count} active districts
                </small>
              </div>
              <Switch
                on={Boolean(s.is_active)}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle("state", s.id, !s.is_active);
                }}
              />
            </article>
          ))}
      </section>
      <section className="panel settings-list">
        <header className="settings-card-header">
          <span className="settings-card-icon green"><MapPinned /></span>
          <div>
            <h2>District Coverage</h2>
            <p>{selected ? selected.name : "Select a state"}</p>
          </div>
          <b>{districts.filter((x) => x.is_active).length}</b>
        </header>
        {!selected ? (
          <div className="settings-empty">
            Select a state to manage districts.
          </div>
        ) : (
          districts.map((d) => (
            <article className="settings-coverage-row" key={d.id}>
              <span>{d.name.slice(0, 2).toUpperCase()}</span>
              <div>
                <strong>{d.name}</strong>
                <small>{d.is_active ? "Serving" : "Not serving"}</small>
              </div>
              <Switch
                on={Boolean(d.is_active)}
                onClick={() => toggle("district", d.id, !d.is_active)}
              />
            </article>
          ))
        )}
      </section>
    </div>
  );
}
function FinancialCard({ type, data, onSaved }) {
  const [form, setForm] = useState(data),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState("");
  const set = (k, v) => setForm({ ...form, [k]: v });
  const save = async () => {
    setSaving(true);
    try {
      const x = await api(`/settings/financial/${type}`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setMessage(x.message);
      onSaved();
    } finally {
      setSaving(false);
    }
  };
  return (
    <section className="panel financial-card">
      <header className="settings-card-header">
        <span className="settings-card-icon"><Landmark /></span>
        <div>
          <h2>{type === "offer" ? "Offer" : "Invoice"} Number Settings</h2>
          <p>Current FY numbering and notifications</p>
        </div>
      </header>
      <div className="settings-form">
        <label>
          Prefix
          <input
            value={form.prefix}
            maxLength="20"
            onChange={(e) => set("prefix", e.target.value)}
          />
        </label>
        <label>
          Suffix
          <input
            value={form.suffix}
            maxLength="20"
            onChange={(e) => set("suffix", e.target.value)}
          />
        </label>
        <label>
          Counter Padding
          <input
            type="number"
            min="1"
            max="10"
            value={form.padding}
            onChange={(e) => set("padding", e.target.value)}
          />
        </label>
        <label>
          Starting Counter
          <input
            type="number"
            min="1"
            value={form.startCounter || form.currentCounter + 1}
            onChange={(e) => set("startCounter", e.target.value)}
          />
        </label>
        {[
          ["autoRestart", "Auto Restart"],
          ["notifyFirebase", "Firebase Notification"],
          ["notifyWhatsapp", "WhatsApp Notification"],
        ].map(([k, l]) => (
          <div className="setting-toggle-row" key={k}>
            <span>
              <b>{l}</b>
            </span>
            <Switch on={form[k]} onClick={() => set(k, !form[k])} />
          </div>
        ))}
        <div className="number-preview">
          <span>Next generated number</span>
          <strong>{form.nextPreview}</strong>
        </div>
        {message && <div className="alert success">{message}</div>}
      </div>
      <footer>
        <button className="primary-button" onClick={save} disabled={saving}>
          {saving ? <LoaderCircle className="spin" /> : <Save />}Save Changes
        </button>
      </footer>
    </section>
  );
}
function BankDetailsCard({ data, onSaved }) {
  const [form, setForm] = useState(
    data || {
      bankName: "HDFC Bank Ltd",
      accountNo: "50200089123849",
      ifscCode: "HDFC0001234",
      branchName: "Jaipur Central",
      upiId: "",
      termsAndConditions:
        "1. Goods once sold will be serviced under standard manufacturer warranty. 2. Payment due on receipt.",
    }
  );
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (data) setForm(data);
  }, [data]);

  const set = (k, v) => setForm((prev) => ({ ...prev, [k]: v }));

  const save = async (e) => {
    e?.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    try {
      const res = await api("/settings/financial/bank", {
        method: "PUT",
        body: JSON.stringify(form),
      });
      setMessage(res.message || "Bank and payment details saved successfully");
      onSaved?.();
    } catch (err) {
      setError(err.message || "Failed to save bank details");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="panel financial-card" style={{ gridColumn: "1 / -1" }}>
      <header className="settings-card-header">
        <span className="settings-card-icon green">
          <CreditCard />
        </span>
        <div>
          <h2>Bank & Payment Details (Tax Invoice)</h2>
          <p>Configure bank account details, UPI ID, and default terms & conditions printed on invoices</p>
        </div>
      </header>
      <div className="settings-form">
        <label>
          Bank Name
          <input
            placeholder="e.g. HDFC Bank Ltd"
            value={form.bankName || ""}
            onChange={(e) => set("bankName", e.target.value)}
          />
        </label>
        <label>
          Account Number
          <input
            placeholder="e.g. 50200089123849"
            value={form.accountNo || ""}
            onChange={(e) => set("accountNo", e.target.value.replace(/\s+/g, ""))}
          />
        </label>
        <label>
          IFSC Code
          <input
            placeholder="e.g. HDFC0001234"
            maxLength={11}
            value={form.ifscCode || ""}
            onChange={(e) => set("ifscCode", e.target.value.toUpperCase().replace(/\s+/g, ""))}
          />
        </label>
        <label>
          Branch Name
          <input
            placeholder="e.g. Jaipur Central"
            value={form.branchName || ""}
            onChange={(e) => set("branchName", e.target.value)}
          />
        </label>
        <label className="span-2">
          UPI ID / VPA <span style={{ fontSize: "11px", fontWeight: "normal", color: "#64748b" }}>(Optional)</span>
          <input
            placeholder="e.g. duakenergy@hdfcbank (Optional - leave blank if not applicable)"
            value={form.upiId || ""}
            onChange={(e) => set("upiId", e.target.value.trim())}
          />
        </label>
        <label className="span-2">
          Default Terms & Conditions / Notes
          <textarea
            rows="3"
            placeholder="1. Goods once sold will be serviced under standard manufacturer warranty. 2. Payment due on receipt."
            value={form.termsAndConditions || ""}
            onChange={(e) => set("termsAndConditions", e.target.value)}
          />
        </label>

        {/* Live Invoice Preview Box */}
        <div
          className="span-2"
          style={{
            marginTop: "6px",
            padding: "12px 14px",
            background: "#f8fafc",
            border: "1px solid #e2e8f0",
            borderRadius: "6px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: 700,
                color: "#1e293b",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              Tax Invoice Bottom Preview
            </span>
            <small style={{ fontSize: "10px", color: "#64748b" }}>Live layout as rendered on PDF and Print Modal</small>
          </div>
          <div
            style={{
              fontSize: "11px",
              color: "#475569",
              lineHeight: 1.5,
              background: "#ffffff",
              padding: "12px 14px",
              borderRadius: "4px",
              border: "1px dashed #cbd5e1",
            }}
          >
            <b style={{ color: "#000", display: "block", marginBottom: "3px" }}>Bank & Payment Details:</b>
            <p style={{ margin: "2px 0 0" }}>
              Bank: {form.bankName || "—"} · A/c: {form.accountNo || "—"}
            </p>
            <p style={{ margin: "1px 0 0" }}>
              IFSC: {form.ifscCode || "—"} · Branch: {form.branchName || "—"}
            </p>
            {Boolean(form.upiId?.trim()) && (
              <p style={{ margin: "1px 0 0" }}>
                UPI ID: {form.upiId.trim()}
              </p>
            )}
            {form.termsAndConditions && (
              <p
                style={{
                  margin: "8px 0 0",
                  fontStyle: "italic",
                  color: "#475569",
                  fontSize: "10.5px",
                  whiteSpace: "pre-line",
                  borderTop: "1px dashed #e2e8f0",
                  paddingTop: "6px",
                }}
              >
                {form.termsAndConditions}
              </p>
            )}
          </div>
        </div>

        {error && <div className="alert error span-2">{error}</div>}
        {message && <div className="alert success span-2">{message}</div>}
      </div>
      <footer>
        <button className="primary-button" onClick={save} disabled={saving}>
          {saving ? <LoaderCircle className="spin" /> : <Save />}Save Bank Details
        </button>
      </footer>
    </section>
  );
}
function FinancialSettings() {
  const [data, setData] = useState(null);
  const load = () => api("/settings/financial").then(setData);
  useEffect(() => {
    load();
  }, []);
  return data ? (
    <div className="financial-grid">
      <FinancialCard type="offer" data={data.offer} onSaved={load} />
      <FinancialCard type="invoice" data={data.invoice} onSaved={load} />
      <BankDetailsCard data={data.bank} onSaved={load} />
    </div>
  ) : (
    <div className="settings-empty">Loading financial settings…</div>
  );
}
function WebSettings() {
  const [form, setForm] = useState(null),
    [states, setStates] = useState([]),
    [cities, setCities] = useState([]),
    [logo, setLogo] = useState(null),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState("");
  useEffect(() => {
    Promise.all([api("/settings/web"), api("/form-options")]).then(
      ([settings, options]) => {
        setForm(settings.item);
        if (settings.item?.logoUrl) {
          try {
            localStorage.setItem("duak_brand_logo", settings.item.logoUrl);
          } catch (_) {}
        }
        setStates(options.states || []);
        if (settings.item?.stateId)
          api(`/settings/cities?stateId=${settings.item.stateId}`).then((x) =>
            setCities(x.items),
          ).catch((e) => setError(e.message));
      },
    ).catch((e) => setError(e.message));
  }, []);
  if (!form) return <div className={`settings-empty${error ? " error" : ""}`}>{error || "Loading web settings..."}</div>;
  const set = (k, v) => setForm({ ...form, [k]: v });
  const changeState = async (stateId) => {
    setForm({ ...form, stateId, cityId: "" });
    setCities(
      stateId ? (await api(`/settings/cities?stateId=${stateId}`)).items : [],
    );
  };
  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");

    const cleanMobile = (form.mobile ?? "").replace(/\D/g, "").slice(0, 10);
    if (form.mobile && form.mobile.trim() && cleanMobile.length !== 10) {
      setError("Mobile number must be exactly 10 digits.");
      setSaving(false);
      return;
    }

    const cleanPhone = (form.phone ?? "").replace(/\D/g, "").slice(0, 10);
    if (form.phone && form.phone.trim() && cleanPhone.length !== 10) {
      setError("Phone number must be exactly 10 digits.");
      setSaving(false);
      return;
    }

    try {
      const body = new FormData();
      const payload = {
        ...form,
        mobile: cleanMobile,
        phone: cleanPhone,
        force_update: form.force_update ? "true" : "false",
      };
      [
        "companyName",
        "mobile",
        "phone",
        "email",
        "stateId",
        "cityId",
        "address",
        "gstin",
        "cin",
        "pan",
        "udyam",
        "stateCode",
        "app_version",
        "force_update",
        "update_title",
        "update_message",
        "playstore_url",
        "appstore_url",
        "logoUrl",
      ].forEach((key) => body.append(key, payload[key] ?? ""));
      if (logo) body.append("logo", logo);
      const x = await api("/settings/web", { method: "PUT", body });
      setMessage(x.message);
      if (x.item) {
        const updatedLogoUrl = x.item.logoUrl || form.logoUrl;
        setForm({
          ...form,
          ...x.item,
          logoUrl: updatedLogoUrl,
          mobile: cleanMobile,
          phone: cleanPhone,
        });
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem("duak_brand_logo", updatedLogoUrl);
          } catch (_) {}
          window.dispatchEvent(
            new CustomEvent("duak:logo-changed", {
              detail: { logoUrl: updatedLogoUrl },
            })
          );
        }
      }
      setLogo(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="panel web-settings" onSubmit={save}>
      <header className="settings-card-header">
        <span className="settings-card-icon"><Globe2 /></span>
        <div>
          <h2>Web Settings</h2>
          <p>Company identity and contact information</p>
        </div>
      </header>
      <div className="settings-form web-grid">
        <label>
          Company Name
          <input
            value={form.companyName ?? ""}
            onChange={(e) => set("companyName", e.target.value)}
          />
        </label>
        <label>
          Mobile No.
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit mobile number"
            value={form.mobile ?? ""}
            onChange={(e) => set("mobile", e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </label>
        <label>
          Phone No.
          <input
            type="tel"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit phone number"
            value={form.phone ?? ""}
            onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(0, 10))}
          />
        </label>
        <label>
          Email
          <input
            type="email"
            value={form.email ?? ""}
            onChange={(e) => set("email", e.target.value)}
          />
        </label>
        <label>
          State
          <select
            value={form.stateId || ""}
            onChange={(e) => changeState(e.target.value)}
          >
            <option value="">Select State</option>
            {states.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          City
          <select
            value={form.cityId || ""}
            onChange={(e) => set("cityId", e.target.value)}
            disabled={!form.stateId}
          >
            <option value="">Select City</option>
            {cities.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        </label>
        <label className="span-2">
          Address
          <textarea
            rows="2"
            value={form.address ?? ""}
            onChange={(e) => set("address", e.target.value)}
          />
        </label>
        <label>
          GSTIN
          <input
            maxLength="30"
            value={form.gstin ?? ""}
            onChange={(e) => set("gstin", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          CIN Number
          <input
            maxLength="30"
            value={form.cin ?? ""}
            onChange={(e) => set("cin", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          PAN Number
          <input
            maxLength="20"
            value={form.pan ?? ""}
            onChange={(e) => set("pan", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          UDYAM Registration No.
          <input
            placeholder="e.g. UDYAM-RJ-17-0169535"
            maxLength="40"
            value={form.udyam ?? ""}
            onChange={(e) => set("udyam", e.target.value.toUpperCase())}
          />
        </label>
        <label>
          State Code
          <input
            placeholder="e.g. 08"
            maxLength="10"
            value={form.stateCode ?? ""}
            onChange={(e) => set("stateCode", e.target.value)}
          />
        </label>
        <div className="settings-logo-field">
          <span>Logo</span>
          <label className="web-logo-picker">
            <Upload />
            <span>{logo ? logo.name : "Choose company logo"}</span>
            <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setLogo(e.target.files[0] || null)}
            />
          </label>
          <small>PNG, JPG or WEBP · maximum 2 MB</small>
        </div>
        {(logo || form.logoUrl) && (
          <div className="web-logo-preview">
            <img
              src={
                logo
                  ? URL.createObjectURL(logo)
                  : resolveMediaUrl(form.logoUrl)
              }
              alt="Company logo preview"
              onError={(e) => {
                const fallback = resolveMediaUrl("/api/settings/logo");
                if (e.currentTarget.src !== fallback) {
                  e.currentTarget.src = fallback;
                } else if (e.currentTarget.src !== window.location.origin + "/logoduak.png") {
                  e.currentTarget.src = "/logoduak.png";
                }
              }}
            />
            <span>{logo ? logo.name : "Current logo"}</span>
          </div>
        )}

        <div className="span-2" style={{ marginTop: '14px', borderTop: '1px solid var(--line, #e2e8f0)', paddingTop: '18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span style={{ width: '30px', height: '30px', display: 'grid', placeItems: 'center', borderRadius: '8px', background: '#eff6ff', color: '#0284c7' }}>
              <Smartphone size={17} />
            </span>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: '700', margin: 0, color: '#0f172a' }}>Mobile App Version & Updates</h3>
              <p style={{ fontSize: '12px', margin: '2px 0 0', color: '#64748b' }}>Configure dynamic version checking and update prompts for mobile app users</p>
            </div>
          </div>
        </div>

        <label>
          Latest Mobile App Version
          <input
            placeholder="e.g. 1.4.0"
            value={form.app_version ?? "1.4.0"}
            onChange={(e) => set("app_version", e.target.value)}
          />
          <small style={{ color: '#64748b', fontSize: '11px', marginTop: '2px' }}>When mobile app version is lower/mismatched, update modal will popup automatically</small>
        </label>

        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <div className="setting-toggle-row" style={{ padding: '10px 14px', border: '1px solid var(--line, #e2e8f0)', borderRadius: '8px', background: '#f8fafc' }}>
            <div>
              <b style={{ fontSize: '13px', display: 'block', color: '#0f172a' }}>Force Mandatory Update</b>
              <small style={{ color: '#64748b', fontSize: '11px' }}>Prevent mobile app usage until user updates</small>
            </div>
            <Switch on={Boolean(form.force_update)} onClick={() => set("force_update", !form.force_update)} />
          </div>
        </div>

        <label>
          Update Modal Title
          <input
            placeholder="e.g. App Update Available! 🚀"
            value={form.update_title ?? "App Update Available! 🚀"}
            onChange={(e) => set("update_title", e.target.value)}
          />
        </label>

        <label>
          Android Play Store URL
          <input
            placeholder="https://play.google.com/store/apps/details?id=com.duakenergy"
            value={form.playstore_url ?? ""}
            onChange={(e) => set("playstore_url", e.target.value)}
          />
        </label>

        <label className="span-2">
          Update Message / Description
          <textarea
            rows="2"
            placeholder="A new version of Duak Energy Pvt. Ltd. app is available. Please update to enjoy latest features and improvements."
            value={form.update_message ?? ""}
            onChange={(e) => set("update_message", e.target.value)}
          />
        </label>

        <label className="span-2">
          iOS App Store URL
          <input
            placeholder="https://apps.apple.com/app/idcom.duakenergy"
            value={form.appstore_url ?? ""}
            onChange={(e) => set("appstore_url", e.target.value)}
          />
        </label>

        {error && <div className="alert error span-2">{error}</div>}
        {message && <div className="alert success span-2">{message}</div>}
      </div>
      <footer>
        <button className="primary-button" disabled={saving}>
          <Save />
          {saving ? "Saving…" : "Save Web Settings"}
        </button>
      </footer>
    </form>
  );
}
export default function SettingsPage({ mode }) {
  useEffect(() => {
    document.title = "Settings | Duak Energy Pvt Ltd";
  }, []);

  const titles = {
    states: ["States We Serve", "Manage active service geography"],
    financial: [
      "Financial Settings",
      "Configure numbering and notification behavior",
    ],
    web: ["Web Settings", "Manage public company information"],
  };
  const [title, description] = titles[mode];
  return (
    <section className="page settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">Settings</p>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
      </div>
      {mode === "states" ? (
        <StatesSettings />
      ) : mode === "financial" ? (
        <FinancialSettings />
      ) : (
        <WebSettings />
      )}
    </section>
  );
}
