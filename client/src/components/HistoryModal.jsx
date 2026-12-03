import { useEffect, useState } from "react";
import api from "../api";
import { STATUSES } from "../constants";

const TYPES = [
  { key: "HR", label: "HR" },
  { key: "TECHNICAL", label: "Technical" },
  { key: "MANAGERIAL", label: "Managerial" },
  { key: "ASSIGNMENT", label: "Assignment" },
  { key: "OTHER", label: "Other" },
];

function statusLabel(key) {
  return STATUSES.find((s) => s.key === key)?.label ?? key;
}

function typeLabel(key) {
  return TYPES.find((t) => t.key === key)?.label ?? key;
}

function HistoryTab({ application }) {
  const [history, setHistory] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/applications/${application.id}/history`)
      .then((res) => setHistory(res.data.history))
      .catch(() => setError("Could not load history"));
  }, [application.id]);

  if (error) {
    return <p className="rounded bg-red-100 px-3 py-2 text-sm text-red-700">{error}</p>;
  }
  if (!history) return <p className="text-gray-500">Loading...</p>;
  if (history.length === 0) {
    return (
      <p className="text-sm text-gray-500">
        No history yet. Move this card to start recording.
      </p>
    );
  }

  return (
    <ul className="space-y-3 border-l-2 border-gray-200 pl-4">
      {history.map((h) => (
        <li key={h.id}>
          <p className="text-sm font-medium">
            {h.oldStatus
              ? `${statusLabel(h.oldStatus)} → ${statusLabel(h.newStatus)}`
              : `Added to ${statusLabel(h.newStatus)}`}
          </p>
          <p className="text-xs text-gray-500">
            {new Date(h.changedAt).toLocaleString()}
          </p>
        </li>
      ))}
    </ul>
  );
}

function InterviewsTab({ application }) {
  const [interviews, setInterviews] = useState(null);
  const [error, setError] = useState("");
  const [round, setRound] = useState(1);
  const [type, setType] = useState("TECHNICAL");
  const [date, setDate] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get(`/applications/${application.id}/interviews`)
      .then((res) => {
        setInterviews(res.data.interviews);
        setRound(res.data.interviews.length + 1);
      })
      .catch(() => setError("Could not load interviews"));
  }, [application.id]);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await api.post(`/applications/${application.id}/interviews`, {
        round: Number(round),
        type,
        date: date || null,
        feedback: feedback.trim() || null,
      });
      const next = [...interviews, res.data.interview].sort((a, b) => a.round - b.round);
      setInterviews(next);
      setRound(next.length + 1);
      setDate("");
      setFeedback("");
    } catch (err) {
      setError(err.response?.data?.error || "Could not save");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id) {
    if (!window.confirm("Delete this interview round?")) return;
    try {
      await api.delete(`/interviews/${id}`);
      setInterviews((prev) => prev.filter((i) => i.id !== id));
    } catch {
      setError("Could not delete");
    }
  }

  const input = "w-full border rounded px-3 py-2 text-sm";

  return (
    <div>
      {error && (
        <p className="mb-3 rounded bg-red-100 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {!interviews && !error && <p className="text-gray-500">Loading...</p>}

      {interviews && interviews.length === 0 && (
        <p className="mb-4 text-sm text-gray-500">No interview rounds logged yet.</p>
      )}

      {interviews && interviews.length > 0 && (
        <ul className="mb-4 space-y-3">
          {interviews.map((i) => (
            <li key={i.id} className="rounded border bg-gray-50 p-3">
              <div className="flex items-start justify-between">
                <p className="text-sm font-medium">
                  Round {i.round} · {typeLabel(i.type)}
                </p>
                <button
                  onClick={() => handleDelete(i.id)}
                  className="text-xs text-red-600 hover:underline"
                >
                  Delete
                </button>
              </div>
              {i.date && (
                <p className="text-xs text-gray-500">
                  {new Date(i.date).toLocaleDateString()}
                </p>
              )}
              {i.feedback && <p className="mt-1 text-sm text-gray-700">{i.feedback}</p>}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="space-y-2 border-t pt-4">
        <p className="text-sm font-medium">Add a round</p>
        <div className="flex gap-2">
          <input
            type="number"
            min="1"
            className={`${input} w-20`}
            value={round}
            onChange={(e) => setRound(e.target.value)}
          />
          <select className={input} value={type} onChange={(e) => setType(e.target.value)}>
            {TYPES.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <input
          type="date"
          className={input}
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <textarea
          className={input}
          rows={2}
          placeholder="Feedback or notes"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
        <button
          type="submit"
          disabled={saving}
          className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Add round"}
        </button>
      </form>
    </div>
  );
}

export default function HistoryModal({ application, onClose }) {
  const [tab, setTab] = useState("history");

  const tabClass = (name) =>
    `px-3 py-1 text-sm rounded ${
      tab === name ? "bg-gray-800 text-white" : "text-gray-600 hover:bg-gray-100"
    }`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-full w-full max-w-md overflow-y-auto rounded-xl bg-white p-6 shadow-lg">
        <h2 className="text-xl font-bold">{application.company}</h2>
        <p className="mb-4 text-sm text-gray-600">{application.role}</p>

        <div className="mb-4 flex gap-2">
          <button className={tabClass("history")} onClick={() => setTab("history")}>
            History
          </button>
          <button className={tabClass("interviews")} onClick={() => setTab("interviews")}>
            Interviews
          </button>
        </div>

        {tab === "history" ? (
          <HistoryTab application={application} />
        ) : (
          <InterviewsTab application={application} />
        )}

        <div className="mt-5 flex justify-end">
          <button
            onClick={onClose}
            className="rounded bg-gray-800 px-4 py-2 text-white hover:bg-gray-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}