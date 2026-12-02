import { useAuth } from "../AuthContext";

export default function Board() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="flex items-center justify-between bg-white px-6 py-4 shadow">
        <h1 className="text-xl font-bold">Job Tracker</h1>
        <div className="flex items-center gap-4">
          <span className="text-sm text-gray-600">Hi, {user.name}</span>
          <button
            onClick={logout}
            className="rounded bg-gray-800 px-3 py-1 text-sm text-white hover:bg-gray-700"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="p-6">
        <p className="text-gray-600">The Kanban board will appear here.</p>
      </main>
    </div>
  );
}