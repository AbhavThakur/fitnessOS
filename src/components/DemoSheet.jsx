import React from "react";
import { X } from "lucide-react";
import { DemoViewer } from "./DemoViewer";
import { Modal } from "./Modal";

export function DemoSheet({ name, id, onClose }) {
  return (
    <Modal label={`How to do ${name}`} onClose={onClose}>
      <div className="row-between">
        <h2>{name}</h2>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Close"
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      <DemoViewer name={name} id={id} />
    </Modal>
  );
}
