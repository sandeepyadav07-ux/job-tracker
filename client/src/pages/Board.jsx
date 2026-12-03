import { useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import api from "../api";
import { useAuth } from "../AuthContext";
import { STATUSES } from "../constants";
import Column from "../components/Column";
import { CardView } from "../components/Card";
import ApplicationModal from "../components/ApplicationModal";
import HistoryModal from "../components/HistoryModal";
import Stats from "../components/Stats";

function moveCard(apps, id, status, index) {
  const moving = apps.find((a) => a.id === id);
  const others = apps.filter((a) => a.id !== id);
  const result = [];

  for (const s of STATUSES) {
    const column = others
      .filter((a) => a.status === s.key)
      .sort((a, b) => a.position - b.position);

    if (s.key === status) {
      column.splice(Math.min(index, column.length), 0, { ...moving, status });
    }
    column.forEach((a, i) => result.push({ ...a, position: i }));
  }
  return result;
}

export default function Board() {
  const { user, logout } = useAuth();
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeCard, setActiveCard] = useState(null);
  const [modal, setModal] = useState(null);
  const [historyApp, setHistoryApp] = useState(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [statsKey, setStatsKey] = useState(0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    loadApplications();
  }, []);

  async function loadApplications() {
    try {
      const res = await api.get("/applications");
      setApplications(res.data.applications);
      setError("");
    } catch {
      setError("Could not load applications. Is the server running?");
    } finally {
      setLoading(false);
    }
  }

  function refreshStats() {
    setStatsKey((k) => k + 1);
  }

  function columnCards(statusKey, list = applications) {
    return list
      .filter((a) => a.status === statusKey)
      .sort((a, b) => a.position - b.position);
  }

  function visibleCards(statusKey) {
    const q = search.trim().toLowerCase();
    return columnCards(statusKey).filter(
      (a) =>
        !q ||
        a.company.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q)
    );
  }

  function handleSaved(saved) {
    setApplications((prev) =>
      prev.some((a) => a.id === saved.id)
        ? prev.map((a) => (a.id === saved.id ? saved : a))
        : [...prev, saved]
    );
    refreshStats();
  }

  async function handleDelete(app) {
    if (!window.confirm(`Delete ${app.company} - ${app.role}?`)) return;
    try {
      await api.delete(`/applications/${app.id}`);
      setApplications((prev) => prev.filter((a) => a.id !== app.id));
      refreshStats();
    } catch {
      setError("Could not delete the application");
    }
  }

  function handleDragStart({ active }) {
    setActiveCard(applications.find((a) => a.id === active.id) || null);
  }

  async function handleDragEnd({ active, over }) {
    setActiveCard(null);
    if (!over) return;

    if (search.trim()) {
      setError("Clear the search box to move cards.");
      return;
    }

    const card = applications.find((a) => a.id === active.id);
    if (!card) return;

    let status;
    let index;

    if (typeof over.id === "string") {
      status = over.id;
      const cards = columnCards(status);
      index = status === card.status ? cards.length - 1 : cards.length;
    } else {
      const overCard = applications.find((a) => a.id === over.id);
      if (!overCard) return;
      status = overCard.status;
      index = columnCards(status).findIndex((a) => a.id === over.id);
    }

    const currentIndex = columnCards(card.status).findIndex(
      (a) => a.id === card.id
    );
    if (status === card.status && index === currentIndex) return;

    const previous = applications;
    setApplications(moveCard(applications, card.id, status, index));

    try {
      await api.patch(`/applications/${card.id}/status`, {
        status,
        position: index,
      });
      setError("");
      refreshStats();
    } catch {
      setApplications(previous);
      setError("Could not save the move. It has been undone.");
    }
  }

  const shownStatuses =
    filter === "ALL" ? STATUSES : STATUSES.filter((s) => s.key === filter);

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-white px-6 py-4 shadow">
        <h1 className="text-xl font-bold">Job Tracker</h1>
        <div className="flex items-center gap-4">
          <button
            onClick={() => setModal({ application: null, status: "WISHLIST" })}
            className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
          >
            + Add application
          </button>
          <span className="text-sm text-gray-600">Hi, {user.name}</span>
          <button
            onClick={logout}
            className="rounded bg-gray-800 px-3 py-1 text-sm text-white hover:bg-gray-700"
          >
            Log out
          </button>
        </div>
      </header>

      <Stats refreshKey={statsKey} />

      <div className="flex flex-wrap items-center gap-3 px-6 pt-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search company or role..."
          className="w-64 rounded border bg-white px-3 py-2 text-sm"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded border bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.key} value={s.key}>
              {s.label}
            </option>
          ))}
        </select>
        {(search || filter !== "ALL") && (
          <button
            onClick={() => {
              setSearch("");
              setFilter("ALL");
            }}
            className="text-sm text-blue-600 hover:underline"
          >
            Clear
          </button>
        )}
      </div>

      {error && (
        <p className="mx-6 mt-4 rounded bg-red-100 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <p className="p-6 text-gray-600">Loading...</p>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveCard(null)}
        >
          <main className="flex items-start gap-4 overflow-x-auto p-6">
            {shownStatuses.map((status) => (
              <Column
                key={status.key}
                status={status}
                cards={visibleCards(status.key)}
                onAdd={(key) => setModal({ application: null, status: key })}
                onEdit={(app) => setModal({ application: app })}
                onDelete={handleDelete}
                onHistory={setHistoryApp}
              />
            ))}
          </main>

          <DragOverlay>
            {activeCard ? <CardView app={activeCard} /> : null}
          </DragOverlay>
        </DndContext>
      )}

      {modal && (
        <ApplicationModal
          application={modal.application}
          defaultStatus={modal.status}
          onClose={() => setModal(null)}
          onSaved={handleSaved}
        />
      )}

      {historyApp && (
        <HistoryModal
          application={historyApp}
          onClose={() => setHistoryApp(null)}
        />
      )}
    </div>
  );
}
