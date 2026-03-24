import { useMemo, useState } from "react";

const tabItems = [
  { key: "table", label: "Table" },
  { key: "squares", label: "Squares" },
  { key: "cubes", label: "Cubes" },
  { key: "roots", label: "Roots" },
];

export const LearnPage = () => {
  const [activeTab, setActiveTab] = useState("table");
  const [selectedNumber, setSelectedNumber] = useState(17);

  const tableRows = useMemo(() => {
    return Array.from({ length: 20 }, (_, idx) => {
      const multiplier = idx + 1;
      return `${selectedNumber} × ${multiplier} = ${selectedNumber * multiplier}`;
    });
  }, [selectedNumber]);

  const squares = useMemo(() => Array.from({ length: 50 }, (_, i) => `${i + 1}² = ${(i + 1) ** 2}`), []);
  const cubes = useMemo(() => Array.from({ length: 50 }, (_, i) => `${i + 1}³ = ${(i + 1) ** 3}`), []);
  const rootRows = useMemo(
    () =>
      Array.from({ length: 30 }, (_, i) => {
        const n = i + 1;
        return {
          square: `√${n * n} = ${n}`,
          cube: `∛${n * n * n} = ${n}`,
        };
      }),
    []
  );

  return (
    <main className="space-y-6">
      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h1 className="text-2xl font-extrabold text-slate-900">Learn Section</h1>
        <p className="mt-1 text-sm text-slate-600">
          Build fast recall for tables, squares, cubes, square roots, and cube roots.
        </p>
      </section>

      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <div className="mb-4 flex flex-wrap gap-2">
          {tabItems.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
                activeTab === tab.key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === "table" ? (
          <div>
            <label className="mb-3 block max-w-sm">
              <span className="mb-1 block text-sm font-semibold">Select number</span>
              <input
                type="range"
                min="1"
                max="100"
                value={selectedNumber}
                onChange={(e) => setSelectedNumber(Number(e.target.value))}
                className="w-full"
              />
              <span className="text-sm font-medium text-slate-700">{selectedNumber}</span>
            </label>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {tableRows.map((row) => (
                <div key={row} className="rounded-lg bg-amber-50 px-3 py-2 font-semibold text-slate-800">
                  {row}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {activeTab === "squares" ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {squares.map((row) => (
              <div key={row} className="rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-slate-800">
                {row}
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === "cubes" ? (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {cubes.map((row) => (
              <div key={row} className="rounded-lg bg-sky-50 px-3 py-2 font-semibold text-slate-800">
                {row}
              </div>
            ))}
          </div>
        ) : null}

        {activeTab === "roots" ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {rootRows.map((row) => (
              <div key={row.square} className="rounded-lg bg-rose-50 px-3 py-2 font-semibold text-slate-800">
                <p>{row.square}</p>
                <p>{row.cube}</p>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
};
