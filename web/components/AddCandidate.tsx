"use client";

import { useState } from "react";
import type { NewCandidate } from "@/lib/types";

const SAMPLE = {
  name: "Ngozi Uche",
  email: "ngozi.uche@example.com",
  cv_text: `Ngozi Uche
ngozi.uche@example.com | +234 809 555 0177

Backend developer, 5 years.

Experience
Senior Developer, LagosPay (2021-present)
- Built payment APIs in PHP 8 and Laravel 11 for 300k users.
- Led REST API design reviews and wrote the versioning policy.
- Ran Laravel queues and background jobs for payouts with Horizon.
- Automated testing with Pest in GitHub Actions.
- Prototyped a refund assistant with LLM APIs and tool calling.

Skills
PHP 8, Laravel, PostgreSQL, Redis, Pest, Docker`,
};

export function AddCandidate({ busy, onSubmit, onClose }: { busy: boolean; onSubmit: (c: NewCandidate) => void; onClose: () => void }) {
  const [form, setForm] = useState<NewCandidate>({ name: "", email: "", cv_text: "" });
  const set = (k: keyof NewCandidate) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="add-title">
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
      >
        <header className="row between">
          <h2 id="add-title">Add a candidate</h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setForm(SAMPLE)}>
            Use sample CV
          </button>
        </header>
        <label>
          Name
          <input name="name" value={form.name} onChange={set("name")} required minLength={2} />
        </label>
        <label>
          <span>
            Email <span className="muted">(optional)</span>
          </span>
          <input name="email" type="email" value={form.email} onChange={set("email")} />
        </label>
        <label>
          CV text
          <textarea name="cv_text" rows={9} value={form.cv_text} onChange={set("cv_text")} required minLength={40} placeholder="Paste the CV as plain text" />
        </label>
        <p className="muted small">Name, email, phone, links, age and date of birth are removed before the AI reads the CV.</p>
        <footer className="row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-gold" disabled={busy}>
            {busy ? "Screening…" : "Add and screen"}
          </button>
        </footer>
      </form>
    </div>
  );
}
