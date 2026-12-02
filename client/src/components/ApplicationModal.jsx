import { useState } from "react";
import api from "../api";
import { STATUSES } from "../constants";

function toForm(app, defaultStatus) {
  return {
    company: app?.company ?? "",
    role: app?.role ?? "",
    status: app?.status ?? defaultStatus ?? "WISHLIST",
    location: app?.location ?? "",
    salary: app?.salary ?? "",
    jobUrl: app?.jobUrl ?? "",
    appliedDate: app?.appliedDate ? app.appliedDate.slice(0, 10) : "",
    notes: app?.notes ?? "",
  };
}

export default function ApplicationModal({
  application,
  defaultStatus,
  onClose,
  onSaved,
}) {
  const editing = Boolean(application);
  const [form, setForm] = useState(toForm(application, defaultStatus));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function update(field, value) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    // Empty text boxes become null, which the API accepts
    const payload = {
      company: form.company.trim(),
      role: form.role.trim(),
      location: form.location.trim() || null,
      salary: form.salary.trim() || null,
      jobUrl: form.jobUrl.trim() || null,
      appliedDate: form.appliedDate || null,
      notes: form.notes.trim() || null,
    };

    try {
      let res;
      if (editing) {
        // Status is changed by dragging, not by this form
        res = await api.put(`/applications/${application.id}`, payload);
      } else {
        res = await api.post("/applications", {
          ...payload,
          status: form.status,
        });
      }
      onSaved(res.data.application);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || "Could not save");
    } finally {
      setSubmitting(false);
    }
  }

  const input = "w-full border rounded px-3 py-2 mb-3";
  const label = "block text-sm font-medium mb-1";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-lg"
      >
        <h2 className="mb-4 text-xl font-bold">
          {editing ? "Edit application" : "Add application"}
        </h2>

        {error && (
          <p className="mb-3 rounded bg-red-100 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <label className={label}>Company *</label>
        <input
          className={input}
          value={form.company}
          onChange={(e) => update("company", e.target.value)}
          required
        />

        <label className={label}>Role *</label>
        <input
          className={input}
          value={form.role}
          onChange={(e) => update("role", e.target.value)}
          required
        />

        {!editing && (
          <>
            <label className={label}>Status</label>
            <select
              className={input}
              value={form.status}
              onChange={(e) => update("status", e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </>
        )}

        <label className={label}>Location</label>
        <input
          className={input}
          value={form.location}
          onChange={(e) => update("location", e.target.value)}
        />

        <label className={label}>Salary</label>
        <input
          className={input}
          value={form.salary}
          onChange={(e) => update("salary", e.target.value)}
          placeholder="e.g. 12-15 LPA"
        />

        <label className={label}>Job link</label>
        <input
          type="url"
          className={input}
          value={form.jobUrl}
          onChange={(e) => update("jobUrl", e.target.value)}
          placeholder="https://..."
        />

        <label className={label}>Date applied</label>
        <input
          type="date"
          className={input}
          value={form.appliedDate}
          onChange={(e) => update("appliedDate", e.target.value)}
        />

        <label className={label}>Notes</label>
        <textarea
          className={input}
          rows={3}
          value={form.notes}
          onChange={(e) => update("notes", e.target.value)}
        />

        <div className="mt-2 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded px-4 py-2 text-gray-600 hover:bg-gray-100"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}