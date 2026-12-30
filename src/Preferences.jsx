import React, { useState } from "react";
import { unlockAmbientAudio } from "./ambient-audio.js";

export const PREFERENCES_KEY = "studyville.preferences.v1";
export const DEFAULT_PREFERENCES = {
  theme: "meadow",
  ambientSound: false,
  buildingReveal: true,
  reducedMotion: false,
};

export function loadPreferences() {
  try {
    const saved = window.localStorage.getItem(PREFERENCES_KEY);
    if (!saved) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(saved);
    return {
      theme: ["meadow", "lavender", "sand", "ocean", "sky", "rose", "citrus"].includes(parsed.theme) ? parsed.theme : "meadow",
      ambientSound: parsed.ambientSound === true,
      buildingReveal: parsed.buildingReveal !== false,
      reducedMotion: parsed.reducedMotion === true,
    };
  } catch (error) {
    console.error("Could not load StudyVille preferences.", error);
    return DEFAULT_PREFERENCES;
  }
}

function PreferenceToggle({ checked, label, onChange }) {
  return (
    <label className="preference-toggle">
      <span>{label}</span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  );
}

function PreferencesMenu({ preferences, onChange, error }) {
  const [open, setOpen] = useState(false);

  function update(key, value) {
    if (key === "ambientSound" && value) {
      unlockAmbientAudio().catch((error) => {
        console.error("Could not enable ambient audio.", error);
      });
    }
    onChange({ ...preferences, [key]: value });
  }

  return (
    <div className="settings-wrap">
      <button
        className="settings-button"
        type="button"
        aria-label="Calm settings"
        aria-expanded={open}
        aria-controls="calm-settings-panel"
        onClick={() => setOpen((current) => !current)}
      >
        ☼
      </button>
      {open && (
        <section className="settings-panel" id="calm-settings-panel" aria-label="Calm settings">
          <div className="settings-heading"><h2>Calm settings</h2><button type="button" onClick={() => setOpen(false)} aria-label="Close settings">×</button></div>
          <label className="preference-select">
            <span>Color mood</span>
            <select value={preferences.theme} onChange={(event) => update("theme", event.target.value)}>
              <option value="meadow">Meadow</option>
              <option value="lavender">Lavender</option>
              <option value="sand">Warm sand</option>
              <option value="ocean">Ocean blue</option>
              <option value="sky">Sky blue</option>
              <option value="rose">Rose</option>
              <option value="citrus">Citrus</option>
            </select>
          </label>
          <PreferenceToggle checked={preferences.ambientSound} label="Soft rain ambience" onChange={(value) => update("ambientSound", value)} />
          <PreferenceToggle checked={preferences.buildingReveal} label="Building reveal" onChange={(value) => update("buildingReveal", value)} />
          <PreferenceToggle checked={preferences.reducedMotion} label="Reduced motion" onChange={(value) => update("reducedMotion", value)} />
          <p className="settings-hint">Enable rain here, then start a focus session. Sound is off by default.</p>
          {error && <p className="settings-error" role="status">{error}</p>}
        </section>
      )}
    </div>
  );
}

export default PreferencesMenu;
