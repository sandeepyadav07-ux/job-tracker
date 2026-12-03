import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api";

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

// refreshKey changes whenever the board changes, so the stats reload
export default function Stats({ refreshKey }) {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api
      .get("/stats")
      .then((res) => setStats(res.data))
      .catch(() => setStats(null));
  }, [refreshKey]);

  if (!stats) return null;

  return (
    <section className="px-6 pt-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total applications" value={stats.total} />
        <StatCard label="Active (Applied + Interview)" value={stats.active} />
        <StatCard label="Interview rate" value={`${stats.interviewRate}%`} />
        <StatCard label="Offers" value={stats.offers} />
      </div>

      <div className="mt-4 rounded-xl bg-white p-4 shadow-sm">
        <p className="mb-2 text-sm font-medium text-gray-700">
          Applications per week (last 8 weeks)
        </p>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.weekly}>
              <XAxis dataKey="week" fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} width={30} />
              <Tooltip />
              <Bar dataKey="count" name="Applications" fill="#2563eb" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </section>
  );
}
