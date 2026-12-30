import React, { useEffect, useState } from "react";
import { api } from "./api.js";

const maxAvatarSize = 5 * 1024 * 1024;
const avatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

export function UserAvatar({ user, className = "avatar" }) {
  if (user.avatarUrl) return <img className={`${className} avatar-photo`} src={user.avatarUrl} alt="" />;
  return <span className={className}>{user.name.slice(0, 1).toUpperCase()}</span>;
}

function ProfileEditor({ user, onClose, onSaved }) {
  const [name, setName] = useState(user.name);
  const [avatarFile, setAvatarFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(user.avatarUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!avatarFile) {
      setPreviewUrl(removeAvatar ? null : user.avatarUrl);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(avatarFile);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [avatarFile, removeAvatar, user.avatarUrl]);

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    const trimmedName = name.trim();
    if (!trimmedName || trimmedName.length > 40) {
      setError("Name must be between 1 and 40 characters.");
      return;
    }
    if (avatarFile && !avatarTypes.has(avatarFile.type)) {
      setError("Choose a PNG, JPEG, or WebP image.");
      return;
    }
    if (avatarFile && avatarFile.size > maxAvatarSize) {
      setError("Profile pictures must be no larger than 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.set("name", trimmedName);
    if (avatarFile) formData.set("avatar", avatarFile);
    if (removeAvatar) formData.set("removeAvatar", "true");

    setBusy(true);
    try {
      const { user: updatedUser } = await api("/profile", { method: "PUT", body: formData });
      onSaved(updatedUser);
      onClose();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="profile-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="profile-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <div className="profile-dialog-heading">
          <div><p className="eyebrow">YOUR ACCOUNT</p><h2 id="profile-title">Edit profile</h2></div>
          <button type="button" className="profile-close-button" onClick={onClose} aria-label="Close profile editor">×</button>
        </div>
        <form className="profile-form" onSubmit={saveProfile}>
          <div className="profile-avatar-editor">
            {previewUrl ? <img src={previewUrl} alt="Profile preview" /> : <span aria-hidden="true">{name.trim().slice(0, 1).toUpperCase() || "?"}</span>}
            <label className="profile-file-label">
              <span>{avatarFile ? "Choose a different picture" : "Add a profile picture"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(event) => {
                  setAvatarFile(event.target.files?.[0] || null);
                  setRemoveAvatar(false);
                }}
              />
            </label>
            {user.avatarUrl && !removeAvatar && !avatarFile && (
              <button type="button" className="profile-remove-picture" onClick={() => setRemoveAvatar(true)}>Remove picture</button>
            )}
          </div>
          <label className="profile-name-field" htmlFor="profile-name">
            <span>Display name</span>
            <input id="profile-name" autoComplete="name" maxLength={40} value={name} onChange={(event) => setName(event.target.value)} required />
          </label>
          <p className="profile-email"><span>Email</span><strong>{user.email}</strong><small>Email address can’t be changed here.</small></p>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="profile-form-actions">
            <button type="button" className="quiet-button" onClick={onClose}>Cancel</button>
            <button type="submit" className="primary-button" disabled={busy}>{busy ? "Saving…" : "Save profile"}</button>
          </div>
          <p className="profile-picture-hint">PNG, JPEG, or WebP · up to 5 MB</p>
        </form>
      </section>
    </div>
  );
}

export default ProfileEditor;
