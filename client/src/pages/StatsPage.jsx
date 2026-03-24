import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import api from "../api/apiClient";
import { useAuth } from "../context/useAuth";

const operationTypes = [
  { value: "all", label: "All" },
  { value: "addition", label: "Addition" },
  { value: "subtraction", label: "Subtraction" },
  { value: "multiplication", label: "Multiplication" },
  { value: "division", label: "Division" },
  { value: "fraction", label: "Fraction" },
  { value: "square", label: "Square" },
  { value: "cube", label: "Cube" },
  { value: "squareRoot", label: "Square Root" },
  { value: "cubeRoot", label: "Cube Root" },
  { value: "mixed", label: "Mixed" },
];

const periodOptions = [
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" },
];

export const StatsPage = () => {
  const { isAuthenticated } = useAuth();
  const [summary, setSummary] = useState(null);
  const [history, setHistory] = useState([]);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [historySessionSummary, setHistorySessionSummary] = useState(null);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedType, setSelectedType] = useState("all");
  const [selectedPeriod, setSelectedPeriod] = useState("daily");
  const [periodBuckets, setPeriodBuckets] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      if (!isAuthenticated) return;
      setError("");
      try {
        const typeQuery = `operation=${encodeURIComponent(selectedType)}`;
        const [summaryRes, historyRes, periodRes] = await Promise.all([
          api.get(`/stats/summary?${typeQuery}`),
          api.get(`/stats/history?page=${page}&limit=8&${typeQuery}`),
          api.get(`/stats/period-analysis?period=${encodeURIComponent(selectedPeriod)}&${typeQuery}`),
        ]);
        setSummary(summaryRes.data.data);
        setHistory(historyRes.data.data.items || []);
        setTotalPages(historyRes.data.data.totalPages || 1);
        setPeriodBuckets(periodRes.data.data?.buckets || []);
      } catch (apiError) {
        setError(apiError?.response?.data?.message || "Could not fetch stats");
      }
    };

    load();
  }, [isAuthenticated, page, selectedType, selectedPeriod]);

  const chartData = useMemo(() => {
    const chronological = history.slice().reverse();
    return chronological.map((session, idx) => {
      const total = session.summary?.total ?? 0;
      const totalTimeSeconds = (session.summary?.totalTimeMs ?? 0) / 1000;
      const avgTimePerQuestionSeconds = total > 0 ? Number((totalTimeSeconds / total).toFixed(2)) : 0;

      return {
        name: `S${idx + 1}`,
        xLabel: `S${idx + 1}`,
        date: new Date(session.createdAt).toLocaleDateString(),
        sessionId: session._id,
        operation: session.config?.operation ?? "unknown",
        accuracy: session.summary?.accuracy ?? 0,
        attempted: session.summary?.attempted ?? 0,
        correct: session.summary?.correct ?? 0,
        wrong: session.summary?.wrong ?? 0,
        skipped: session.summary?.skipped ?? 0,
        totalTimeSeconds: Number(totalTimeSeconds.toFixed(1)),
        avgTimePerQuestionSeconds,
        summarySnapshot: session.summary || null,
      };
    });
  }, [history]);

  const operationAnalysis = useMemo(() => {
    const map = new Map();

    history.forEach((session) => {
      const key = session.config?.operation ?? "unknown";
      const current = map.get(key) || {
        operation: key,
        sessions: 0,
        attempted: 0,
        correct: 0,
        wrong: 0,
        skipped: 0,
        total: 0,
        totalTimeMs: 0,
      };

      current.sessions += 1;
      current.attempted += session.summary?.attempted ?? 0;
      current.correct += session.summary?.correct ?? 0;
      current.wrong += session.summary?.wrong ?? 0;
      current.skipped += session.summary?.skipped ?? 0;
      current.total += session.summary?.total ?? 0;
      current.totalTimeMs += session.summary?.totalTimeMs ?? 0;

      map.set(key, current);
    });

    return [...map.values()]
      .map((item) => ({
        ...item,
        accuracy: item.total > 0 ? Number(((item.correct / item.total) * 100).toFixed(2)) : 0,
        avgTimePerQuestionSeconds:
          item.total > 0 ? Number((item.totalTimeMs / 1000 / item.total).toFixed(2)) : 0,
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }, [history]);

  const periodChartData = useMemo(
    () =>
      periodBuckets.map((bucket) => ({
        ...bucket,
        avgTimePerQuestionSeconds:
          bucket.total > 0 ? Number(((bucket.totalTimeMs || 0) / 1000 / bucket.total).toFixed(2)) : 0,
      })),
    [periodBuckets]
  );

  const periodInsights = useMemo(() => {
    if (!periodChartData.length) {
      return {
        latestLabel: "N/A",
        latestAccuracy: 0,
        latestAvgTime: 0,
        accuracyDelta: 0,
        sessionsInLatest: 0,
      };
    }

    const latest = periodChartData[periodChartData.length - 1];
    const previous = periodChartData.length > 1 ? periodChartData[periodChartData.length - 2] : null;

    return {
      latestLabel: latest.label,
      latestAccuracy: Number((latest.accuracy || 0).toFixed(2)),
      latestAvgTime: Number((latest.avgTimePerQuestionSeconds || 0).toFixed(2)),
      accuracyDelta: Number(((latest.accuracy || 0) - (previous?.accuracy || latest.accuracy || 0)).toFixed(2)),
      sessionsInLatest: latest.sessions || 0,
    };
  }, [periodChartData]);

  const trendInsights = useMemo(() => {
    if (chartData.length === 0) {
      return {
        latestAccuracy: 0,
        accuracyDelta: 0,
        latestAvgTime: 0,
        speedDelta: 0,
        consistencyScore: 0,
      };
    }

    const latest = chartData[chartData.length - 1];
    const previous = chartData.length > 1 ? chartData[chartData.length - 2] : null;

    const avgAccuracy = chartData.reduce((sum, row) => sum + row.accuracy, 0) / chartData.length;
    const variance =
      chartData.reduce((sum, row) => sum + (row.accuracy - avgAccuracy) ** 2, 0) / chartData.length;
    const standardDeviation = Math.sqrt(variance);
    const consistencyScore = Number(Math.max(0, 100 - standardDeviation).toFixed(2));

    return {
      latestAccuracy: Number(latest.accuracy.toFixed(2)),
      accuracyDelta: Number((latest.accuracy - (previous?.accuracy ?? latest.accuracy)).toFixed(2)),
      latestAvgTime: Number(latest.avgTimePerQuestionSeconds.toFixed(2)),
      speedDelta: Number(
        (latest.avgTimePerQuestionSeconds - (previous?.avgTimePerQuestionSeconds ?? latest.avgTimePerQuestionSeconds)).toFixed(
          2
        )
      ),
      consistencyScore,
    };
  }, [chartData]);

  const bestOperation = useMemo(() => {
    if (!operationAnalysis.length) return null;
    return operationAnalysis.reduce((best, current) => (current.accuracy > best.accuracy ? current : best));
  }, [operationAnalysis]);

  const weakOperation = useMemo(() => {
    if (!operationAnalysis.length) return null;
    return operationAnalysis.reduce((worst, current) => (current.accuracy < worst.accuracy ? current : worst));
  }, [operationAnalysis]);

  const detailInsights = useMemo(() => {
    const detailSummary = sessionDetail?.summary;
    if (!detailSummary) {
      return {
        averagePerQuestionSeconds: 0,
        averagePerAttemptedSeconds: 0,
      };
    }

    return {
      averagePerQuestionSeconds:
        detailSummary.total > 0
          ? Number((detailSummary.totalTimeMs / 1000 / detailSummary.total).toFixed(2))
          : 0,
      averagePerAttemptedSeconds:
        detailSummary.attempted > 0
          ? Number((detailSummary.totalTimeMs / 1000 / detailSummary.attempted).toFixed(2))
          : 0,
    };
  }, [sessionDetail]);

  const loadSessionDetail = async (sessionId, sessionSummary) => {
    setDetailLoading(true);
    setDetailModalOpen(true);
    setHistorySessionSummary(sessionSummary || null);
    setError("");
    try {
      const { data } = await api.get(`/practice/${sessionId}/result?sessionType=user`);
      setSessionDetail(data.data);
    } catch (apiError) {
      setError(apiError?.response?.data?.message || "Could not fetch session detail");
      setSessionDetail(null);
      setDetailModalOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeHistoryModal = () => {
    setHistoryModalOpen(false);
    setDetailModalOpen(false);
    setSessionDetail(null);
    setHistorySessionSummary(null);
  };

  const closeDetailModal = () => {
    setDetailModalOpen(false);
    setSessionDetail(null);
    setHistorySessionSummary(null);
  };

  const openSessionByPayload = (payload) => {
    const row = payload?.payload || payload;
    if (!row?.sessionId) {
      return;
    }
    loadSessionDetail(row.sessionId, row.summarySnapshot);
  };

  const openSessionFromGraph = (event) => {
    const clickedPayload = event?.activePayload?.[0]?.payload;
    if (!clickedPayload?.sessionId) {
      return;
    }
    openSessionByPayload(clickedPayload);
  };

  if (!isAuthenticated) {
    return (
      <main className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h1 className="text-2xl font-extrabold text-slate-900">Stats</h1>
        <p className="mt-2 text-sm text-slate-700">Please login to view detailed analytics and history.</p>
      </main>
    );
  }

  return (
    <main className="space-y-6">
      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h1 className="text-2xl font-extrabold text-slate-900">Daily Practice Stats</h1>
        <p className="mt-1 text-sm text-slate-600">
          Detailed analysis: attempted, right, wrong, skipped, accuracy percentage, and history trends.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {operationTypes.map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => {
                setSelectedType(item.value);
                setPage(1);
              }}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                selectedType === item.value
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {error ? <p className="mt-3 text-sm font-semibold text-rose-600">{error}</p> : null}
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Attempted", summary?.attempted ?? 0],
          ["Correct", summary?.correct ?? 0],
          ["Wrong", summary?.wrong ?? 0],
          ["Skipped", summary?.skipped ?? 0],
          ["Total", summary?.total ?? 0],
          ["Accuracy %", summary?.accuracy ?? 0],
          ["Correct/Total", `${summary?.correct ?? 0}/${summary?.total ?? 0}`],
          ["Total Time (s)", ((summary?.totalTimeMs ?? 0) / 1000).toFixed(1)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-white/60 bg-white/80 p-4 shadow-sm backdrop-blur">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h2 className="text-lg font-bold text-slate-900">Detailed Performance Graph</h2>
        <p className="mt-1 text-sm text-slate-600">
          Click any point or bar to open detailed session analysis with full question-level breakdown.
        </p>
        <div className="mt-4 h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={chartData} onClick={openSessionFromGraph}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="xLabel" angle={-24} textAnchor="end" interval={0} height={70} />
              <YAxis yAxisId="left" domain={[0, 100]} />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar yAxisId="left" dataKey="accuracy" name="Accuracy %" radius={[6, 6, 0, 0]} onClick={openSessionByPayload}>
                {chartData.map((entry) => (
                  <Cell key={entry.sessionId} fill={entry.accuracy >= 70 ? "#059669" : entry.accuracy >= 40 ? "#d97706" : "#dc2626"} />
                ))}
                <LabelList
                  dataKey="accuracy"
                  position="top"
                  formatter={(value) => `${Number(value).toFixed(0)}%`}
                  style={{ fontSize: 11, fontWeight: 700, fill: "#0f172a" }}
                />
              </Bar>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgTimePerQuestionSeconds"
                name="Avg Time / Question (s)"
                stroke="#1d4ed8"
                strokeWidth={2}
                dot={{ r: 4 }}
                activeDot={{ r: 6, onClick: openSessionByPayload, style: { cursor: "pointer" } }}
                onClick={openSessionByPayload}
              >
                <LabelList
                  dataKey="avgTimePerQuestionSeconds"
                  position="top"
                  formatter={(value) => `${Number(value).toFixed(1)}s`}
                  style={{ fontSize: 11, fontWeight: 600, fill: "#1e3a8a" }}
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">Session</th>
                <th className="px-3 py-2">Date</th>
                <th className="px-3 py-2">Operation</th>
                <th className="px-3 py-2">Accuracy</th>
                <th className="px-3 py-2">Avg Time / Q (s)</th>
                <th className="px-3 py-2">Attempted</th>
                <th className="px-3 py-2">Correct</th>
                <th className="px-3 py-2">Wrong</th>
                <th className="px-3 py-2">Skipped</th>
              </tr>
            </thead>
            <tbody>
              {chartData.map((row) => (
                <tr key={row.sessionId} className="border-b border-slate-100">
                  <td className="px-3 py-2 font-semibold text-slate-800">{row.name}</td>
                  <td className="px-3 py-2">{row.date}</td>
                  <td className="px-3 py-2">{row.operation}</td>
                  <td className="px-3 py-2">{row.accuracy}%</td>
                  <td className="px-3 py-2">{row.avgTimePerQuestionSeconds}</td>
                  <td className="px-3 py-2">{row.attempted}</td>
                  <td className="px-3 py-2 text-emerald-700">{row.correct}</td>
                  <td className="px-3 py-2 text-rose-700">{row.wrong}</td>
                  <td className="px-3 py-2 text-amber-700">{row.skipped}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Daily / Weekly / Monthly Analysis</h2>
          <div className="flex flex-wrap gap-2">
            {periodOptions.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setSelectedPeriod(item.value)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                  selectedPeriod === item.value
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-1 text-sm text-slate-600">
          Detailed {selectedPeriod} performance view with accuracy, speed, attempts, and session volume.
        </p>

        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={periodChartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="label" angle={-24} textAnchor="end" interval={0} height={70} />
              <YAxis yAxisId="left" domain={[0, 100]} />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Bar yAxisId="right" dataKey="sessions" name="Sessions" fill="#64748b" radius={[6, 6, 0, 0]}>
                <LabelList dataKey="sessions" position="top" style={{ fontSize: 11, fontWeight: 700, fill: "#334155" }} />
              </Bar>
              <Line
                yAxisId="left"
                type="monotone"
                dataKey="accuracy"
                name="Accuracy %"
                stroke="#059669"
                strokeWidth={2}
                dot={{ r: 4 }}
              >
                <LabelList
                  dataKey="accuracy"
                  position="top"
                  formatter={(value) => `${Number(value).toFixed(0)}%`}
                  style={{ fontSize: 11, fontWeight: 700, fill: "#065f46" }}
                />
              </Line>
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="avgTimePerQuestionSeconds"
                name="Avg Time / Q (s)"
                stroke="#1d4ed8"
                strokeWidth={2}
                dot={{ r: 4 }}
              >
                <LabelList
                  dataKey="avgTimePerQuestionSeconds"
                  position="top"
                  formatter={(value) => `${Number(value).toFixed(1)}s`}
                  style={{ fontSize: 11, fontWeight: 600, fill: "#1e3a8a" }}
                />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            ["Latest Bucket", periodInsights.latestLabel],
            ["Latest Accuracy", `${periodInsights.latestAccuracy}%`],
            ["Accuracy Delta", `${periodInsights.accuracyDelta > 0 ? "+" : ""}${periodInsights.accuracyDelta}%`],
            ["Latest Avg Time", `${periodInsights.latestAvgTime}s`],
            ["Sessions in Latest", periodInsights.sessionsInLatest],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">{selectedPeriod.toUpperCase()} Bucket</th>
                <th className="px-3 py-2">Sessions</th>
                <th className="px-3 py-2">Attempted</th>
                <th className="px-3 py-2">Correct</th>
                <th className="px-3 py-2">Wrong</th>
                <th className="px-3 py-2">Skipped</th>
                <th className="px-3 py-2">Accuracy</th>
                <th className="px-3 py-2">Avg Time / Q (s)</th>
              </tr>
            </thead>
            <tbody>
              {periodChartData.map((bucket) => (
                <tr key={bucket.label} className="border-b border-slate-100">
                  <td className="px-3 py-2">{bucket.label}</td>
                  <td className="px-3 py-2">{bucket.sessions}</td>
                  <td className="px-3 py-2">{bucket.attempted}</td>
                  <td className="px-3 py-2 text-emerald-700">{bucket.correct}</td>
                  <td className="px-3 py-2 text-rose-700">{bucket.wrong}</td>
                  <td className="px-3 py-2 text-amber-700">{bucket.skipped}</td>
                  <td className="px-3 py-2">{bucket.accuracy}%</td>
                  <td className="px-3 py-2">{bucket.avgTimePerQuestionSeconds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h2 className="text-lg font-bold text-slate-900">Real-World Analysis</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Latest Accuracy", `${trendInsights.latestAccuracy}%`],
            ["Accuracy Change", `${trendInsights.accuracyDelta > 0 ? "+" : ""}${trendInsights.accuracyDelta}%`],
            ["Latest Avg Time", `${trendInsights.latestAvgTime}s`],
            ["Speed Change", `${trendInsights.speedDelta > 0 ? "+" : ""}${trendInsights.speedDelta}s`],
            ["Consistency Score", `${trendInsights.consistencyScore}/100`],
            ["Best Operation", bestOperation ? `${bestOperation.operation} (${bestOperation.accuracy}%)` : "N/A"],
            ["Needs Focus", weakOperation ? `${weakOperation.operation} (${weakOperation.accuracy}%)` : "N/A"],
            ["Sessions Tracked", history.length],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
              <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
            </div>
          ))}
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-600">
                <th className="px-3 py-2">Operation</th>
                <th className="px-3 py-2">Sessions</th>
                <th className="px-3 py-2">Accuracy</th>
                <th className="px-3 py-2">Correct</th>
                <th className="px-3 py-2">Wrong</th>
                <th className="px-3 py-2">Skipped</th>
                <th className="px-3 py-2">Avg Time / Q (s)</th>
              </tr>
            </thead>
            <tbody>
              {operationAnalysis.map((item) => (
                <tr key={item.operation} className="border-b border-slate-100">
                  <td className="px-3 py-2">{item.operation}</td>
                  <td className="px-3 py-2">{item.sessions}</td>
                  <td className="px-3 py-2">{item.accuracy}%</td>
                  <td className="px-3 py-2 text-emerald-700">{item.correct}</td>
                  <td className="px-3 py-2 text-rose-700">{item.wrong}</td>
                  <td className="px-3 py-2 text-amber-700">{item.skipped}</td>
                  <td className="px-3 py-2">{item.avgTimePerQuestionSeconds}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h2 className="text-lg font-bold text-slate-900">Detailed History Analysis</h2>
        <p className="mt-1 text-sm text-slate-600">Open full history in a modal for easier browsing on small screens.</p>
        <button
          type="button"
          onClick={() => setHistoryModalOpen(true)}
          className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700"
        >
          Open History Analysis
        </button>
      </section>

      {historyModalOpen ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-0 sm:p-4">
          <section className="min-h-screen w-full bg-white p-4 sm:mx-auto sm:min-h-0 sm:max-w-6xl sm:rounded-2xl sm:p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">History Analysis</h2>
              <button
                type="button"
                onClick={closeHistoryModal}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600">
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Operation</th>
                    <th className="px-3 py-2">Attempted</th>
                    <th className="px-3 py-2">Correct</th>
                    <th className="px-3 py-2">Wrong</th>
                    <th className="px-3 py-2">Skipped</th>
                    <th className="px-3 py-2">Accuracy</th>
                    <th className="px-3 py-2">Time (s)</th>
                    <th className="px-3 py-2">Detail</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((item) => (
                    <tr key={item._id} className="border-b border-slate-100">
                      <td className="px-3 py-2">{new Date(item.createdAt).toLocaleString()}</td>
                      <td className="px-3 py-2">{item.config?.operation}</td>
                      <td className="px-3 py-2">{item.summary?.attempted ?? 0}</td>
                      <td className="px-3 py-2 text-emerald-700">{item.summary?.correct ?? 0}</td>
                      <td className="px-3 py-2 text-rose-700">{item.summary?.wrong ?? 0}</td>
                      <td className="px-3 py-2 text-amber-700">{item.summary?.skipped ?? 0}</td>
                      <td className="px-3 py-2">{item.summary?.accuracy ?? 0}%</td>
                      <td className="px-3 py-2">{((item.summary?.totalTimeMs ?? 0) / 1000).toFixed(1)}</td>
                      <td className="px-3 py-2">
                        <button
                          type="button"
                          onClick={() => loadSessionDetail(item._id, item.summary)}
                          className="rounded-lg bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-700"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page === 1}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Previous
              </button>
              <p className="text-sm font-semibold text-slate-700">
                Page {page} / {totalPages}
              </p>
              <button
                type="button"
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page >= totalPages}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50"
              >
                Next
              </button>
            </div>

          </section>
        </div>
      ) : null}

      {detailModalOpen ? (
        <div className="fixed inset-0 z-[70] overflow-y-auto bg-slate-950/85 p-0 sm:p-4">
          <section className="min-h-screen w-full bg-white p-4 sm:mx-auto sm:min-h-0 sm:max-w-6xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-extrabold text-slate-900">Session Detail Summary</h3>
              <button
                type="button"
                onClick={closeDetailModal}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            {detailLoading ? <p className="mt-4 text-sm text-slate-600">Loading session details...</p> : null}

            {sessionDetail ? (
              <>
                <p className="mt-2 text-sm text-slate-600">
                  Session {sessionDetail.sessionId} | Operation: {sessionDetail.config?.operation}
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    ["Attempted", sessionDetail.summary?.attempted ?? historySessionSummary?.attempted ?? 0],
                    ["Correct", sessionDetail.summary?.correct ?? historySessionSummary?.correct ?? 0],
                    ["Wrong", sessionDetail.summary?.wrong ?? historySessionSummary?.wrong ?? 0],
                    ["Skipped", sessionDetail.summary?.skipped ?? historySessionSummary?.skipped ?? 0],
                    ["Total", sessionDetail.summary?.total ?? historySessionSummary?.total ?? 0],
                    ["Accuracy", `${sessionDetail.summary?.accuracy ?? historySessionSummary?.accuracy ?? 0}%`],
                    [
                      "Total Time",
                      `${((sessionDetail.summary?.totalTimeMs ?? historySessionSummary?.totalTimeMs ?? 0) / 1000).toFixed(1)}s`,
                    ],
                    ["Avg / Question", `${detailInsights.averagePerQuestionSeconds}s`],
                    ["Avg / Attempted", `${detailInsights.averagePerAttemptedSeconds}s`],
                    ["Correct Ratio", `${sessionDetail.summary?.correct ?? 0}/${sessionDetail.summary?.total ?? 0}`],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                      <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
                  <h4 className="text-base font-bold text-slate-900">Per-Question Details</h4>
                  <div className="mt-3 overflow-x-auto">
                    <table className="min-w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-600">
                          <th className="px-3 py-2">Question</th>
                          <th className="px-3 py-2">Your Answer</th>
                          <th className="px-3 py-2">Correct Answer</th>
                          <th className="px-3 py-2">Status</th>
                          <th className="px-3 py-2">Time (s)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {sessionDetail.questions?.map((question) => (
                          <tr key={`${question.prompt}-${question.correctAnswer}`} className="border-b border-slate-100">
                            <td className="px-3 py-2">{question.prompt}</td>
                            <td className="px-3 py-2">{question.userAnswer ?? "Skipped"}</td>
                            <td className="px-3 py-2">{question.correctAnswer}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${
                                  question.status === "correct"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : question.status === "skipped"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-rose-100 text-rose-800"
                                }`}
                              >
                                {question.status}
                              </span>
                            </td>
                            <td className="px-3 py-2">{((question.timeSpentMs ?? 0) / 1000).toFixed(1)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            ) : null}
          </section>
        </div>
      ) : null}
    </main>
  );
};
