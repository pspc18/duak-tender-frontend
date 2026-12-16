import React, { useState, useEffect } from "react";
import { KeyRound, Eye, EyeOff, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import Modal from "./Modal";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function ChangePasswordModal({ isOpen = true, onClose }) {
  const { user } = useAuth();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [currentReadOnly, setCurrentReadOnly] = useState(true);

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Clear inputs and enable anti-autofill readOnly whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setError("");
      setSuccess("");
      setCurrentReadOnly(true);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isAdmin = user?.role?.code === "ADMIN";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!isAdmin && !currentPassword.trim()) {
      return setError("Please enter your current password");
    }

    if (!newPassword || newPassword.length < 6) {
      return setError("New password must be at least 6 characters long");
    }

    if (newPassword !== confirmPassword) {
      return setError("New password and confirmation do not match");
    }

    if (currentPassword && newPassword === currentPassword) {
      return setError("New password cannot be the same as your current password");
    }

    setLoading(true);

    try {
      const payload = {
        newPassword: newPassword,
        password: newPassword,
        confirmPassword: confirmPassword,
        confirm_password: confirmPassword,
      };
      if (currentPassword && currentPassword.trim()) {
        payload.currentPassword = currentPassword.trim();
        payload.oldPassword = currentPassword.trim();
      }

      const res = await api("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setSuccess(res?.message || "Password changed successfully!");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        onClose?.();
      }, 1500);
    } catch (err) {
      setError(err?.message || "Failed to update password. Please check your current password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Change Password"
      subtitle={user ? `Update login password for ${user.name} (${user.role?.name || user.role?.code || 'User'})` : 'Update your account login password'}
      width="440px"
    >
      <form
        onSubmit={handleSubmit}
        autoComplete="off"
        style={{ padding: "18px 22px", display: "flex", flexDirection: "column", gap: "14px", position: "relative" }}
      >
        {/* Hidden dummy fields to absorb browser credential autofill heuristics */}
        <input
          type="text"
          name="prevent_autofill_username"
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="username"
          style={{ position: "absolute", top: "-9999px", left: "-9999px", opacity: 0, height: 0, width: 0, pointerEvents: "none" }}
        />
        <input
          type="password"
          name="prevent_autofill_password"
          tabIndex={-1}
          aria-hidden="true"
          autoComplete="current-password"
          style={{ position: "absolute", top: "-9999px", left: "-9999px", opacity: 0, height: 0, width: 0, pointerEvents: "none" }}
        />

        {error && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "6px",
              background: "#fef2f2",
              border: "1px solid #fecaca",
              color: "#b91c1c",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: "6px",
              background: "#f0fdf4",
              border: "1px solid #bbf7d0",
              color: "#15803d",
              fontSize: "12px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        {/* Current Password Field */}
        <div>
          <label
            style={{
              display: "block",
              fontSize: "11.5px",
              fontWeight: 700,
              color: "#334155",
              marginBottom: "5px",
            }}
          >
            Current Password {!isAdmin && <span style={{ color: "#ef4444" }}>*</span>}
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              type={showCurrent ? "text" : "password"}
              name="current_password_no_autofill"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={isAdmin ? "Enter current password (optional for Admin)" : "Enter current password"}
              required={!isAdmin}
              readOnly={currentReadOnly}
              onFocus={() => setCurrentReadOnly(false)}
              onClick={() => setCurrentReadOnly(false)}
              autoComplete="one-time-code"
              disabled={loading || Boolean(success)}
              className="change-password-input"
              style={{
                width: "100%",
                height: "36px",
                padding: "0 38px 0 12px",
                fontSize: "12.5px",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                outline: "none",
                background: "#ffffff",
                color: "#1e293b",
                transition: "border-color 0.15s ease",
              }}
            />
            <button
              type="button"
              onClick={() => setShowCurrent(!showCurrent)}
              tabIndex={-1}
              style={{
                position: "absolute",
                right: "8px",
                background: "transparent",
                border: "none",
                padding: "4px",
                cursor: "pointer",
                color: "#64748b",
                display: "grid",
                placeItems: "center",
              }}
              title={showCurrent ? "Hide password" : "Show password"}
            >
              {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {/* New Password Field */}
        <div>
          <label
            style={{
              display: "block",
              fontSize: "11.5px",
              fontWeight: 700,
              color: "#334155",
              marginBottom: "5px",
            }}
          >
            New Password <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              type={showNew ? "text" : "password"}
              name="new_password_no_autofill"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password (min. 6 characters)"
              required
              minLength={6}
              autoComplete="new-password"
              disabled={loading || Boolean(success)}
              className="change-password-input"
              style={{
                width: "100%",
                height: "36px",
                padding: "0 38px 0 12px",
                fontSize: "12.5px",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                outline: "none",
                background: "#ffffff",
                color: "#1e293b",
                transition: "border-color 0.15s ease",
              }}
            />
            <button
              type="button"
              onClick={() => setShowNew(!showNew)}
              tabIndex={-1}
              style={{
                position: "absolute",
                right: "8px",
                background: "transparent",
                border: "none",
                padding: "4px",
                cursor: "pointer",
                color: "#64748b",
                display: "grid",
                placeItems: "center",
              }}
              title={showNew ? "Hide password" : "Show password"}
            >
              {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <small style={{ fontSize: "10.5px", color: "#64748b", marginTop: "4px", display: "block" }}>
            Must be at least 6 characters long.
          </small>
        </div>

        {/* Confirm Password Field */}
        <div>
          <label
            style={{
              display: "block",
              fontSize: "11.5px",
              fontWeight: 700,
              color: "#334155",
              marginBottom: "5px",
            }}
          >
            Confirm New Password <span style={{ color: "#ef4444" }}>*</span>
          </label>
          <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
            <input
              type={showConfirm ? "text" : "password"}
              name="confirm_password_no_autofill"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
              minLength={6}
              autoComplete="new-password"
              disabled={loading || Boolean(success)}
              className="change-password-input"
              style={{
                width: "100%",
                height: "36px",
                padding: "0 38px 0 12px",
                fontSize: "12.5px",
                border: "1px solid #cbd5e1",
                borderRadius: "6px",
                outline: "none",
                background: "#ffffff",
                color: "#1e293b",
                transition: "border-color 0.15s ease",
              }}
            />
            <button
              type="button"
              onClick={() => setShowConfirm(!showConfirm)}
              tabIndex={-1}
              style={{
                position: "absolute",
                right: "8px",
                background: "transparent",
                border: "none",
                padding: "4px",
                cursor: "pointer",
                color: "#64748b",
                display: "grid",
                placeItems: "center",
              }}
              title={showConfirm ? "Hide password" : "Show password"}
            >
              {showConfirm ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            gap: "10px",
            marginTop: "8px",
            paddingTop: "12px",
            borderTop: "1px solid #e2e8f0",
          }}
        >
          <button
            type="button"
            className="secondary-button"
            onClick={onClose}
            disabled={loading}
            style={{ height: "34px", padding: "0 14px", fontSize: "12px" }}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="primary-button"
            disabled={loading || Boolean(success)}
            style={{
              height: "34px",
              padding: "0 16px",
              fontSize: "12px",
              fontWeight: 700,
              gap: "6px",
              display: "inline-flex",
              alignItems: "center",
            }}
          >
            {loading ? (
              <>
                <Loader2 size={14} className="spin" />
                <span>Updating…</span>
              </>
            ) : (
              <>
                <KeyRound size={14} />
                <span>Update Password</span>
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
