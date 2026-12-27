import React, { useContext, useState } from "react";
import {
  AvatarContext,
  BODIES,
  HAIR_COLOURS,
  HAIR_STYLES,
  readAvatar,
  SKINS,
  TOPS,
} from "../lib/avatar";
import { Athlete } from "./Athlete";
import { Modal } from "./Modal";

function Choices({ legend, options, value, onChange }) {
  return (
    <fieldset className="avatar-choices">
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o.key} title={o.label}>
          <input
            type="radio"
            name={legend}
            value={o.key}
            aria-label={o.label}
            checked={value === o.key}
            onChange={() => onChange(o.key)}
          />
          {o.color ? (
            <span className="swatch" style={{ background: o.color }} />
          ) : (
            <span>{o.label}</span>
          )}
        </label>
      ))}
    </fieldset>
  );
}

export function AvatarSheet({ onSave, onClose }) {
  const [draft, setDraft] = useState(useContext(AvatarContext));
  const [isSaving, setIsSaving] = useState(false);
  const set = (key) => (value) => setDraft((was) => ({ ...was, [key]: value }));
  const setBody = (body) =>
    setDraft(({ skin, hairColour }) => readAvatar({ body, skin, hairColour }));

  const save = async (e) => {
    e.preventDefault();
    setIsSaving(true);
    if (await onSave(draft)) onClose();
    else setIsSaving(false);
  };

  return (
    <Modal label="Change how you look" onClose={onClose} keepOnBackdrop>
      <h2>Your look</h2>
      <div className="avatar-preview">
        <AvatarContext.Provider value={draft}>
          <Athlete place="stand" muscles={[]} />
        </AvatarContext.Provider>
      </div>
      <form className="card-stack" onSubmit={save}>
        <Choices
          legend="Body"
          options={BODIES}
          value={draft.body}
          onChange={setBody}
        />
        <Choices
          legend="Skin"
          options={SKINS}
          value={draft.skin}
          onChange={set("skin")}
        />
        <Choices
          legend="Hair"
          options={HAIR_STYLES}
          value={draft.hair}
          onChange={set("hair")}
        />
        <Choices
          legend="Hair colour"
          options={HAIR_COLOURS}
          value={draft.hairColour}
          onChange={set("hairColour")}
        />
        <Choices
          legend="Top"
          options={TOPS}
          value={draft.top}
          onChange={set("top")}
        />
        {draft.body === "man" && (
          <label className="row">
            <input
              type="checkbox"
              checked={draft.beard}
              onChange={(e) => set("beard")(e.target.checked)}
            />
            Beard
          </label>
        )}
        <div className="row-wrap">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : "Save"}
          </button>
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
