import { useEffect, useMemo, useRef, useState } from "react";
import api from "../api/apiClient";
import { useAuth } from "../context/useAuth";
import { useStopwatch } from "../hooks/useStopwatch";

const operations = [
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

const defaultMixedOperations = ["addition", "multiplication", "subtraction"];
const selectableMixedOperations = operations.filter((item) => item.value !== "mixed");

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const NumberSliderControl = ({ label, value, min, max, onChange }) => {
  const decrease = () => onChange(clamp(value - 1, min, max));
  const increase = () => onChange(clamp(value + 1, min, max));

  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold">
        {label}: {value}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={decrease}
          className="rounded-md border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-100"
          aria-label={`Decrease ${label.toLowerCase()}`}
        >
          ↓
        </button>
        <input
          type="range"
          min={String(min)}
          max={String(max)}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="w-full"
        />
        <button
          type="button"
          onClick={increase}
          className="rounded-md border border-slate-300 px-3 py-1 font-semibold text-slate-700 hover:bg-slate-100"
          aria-label={`Increase ${label.toLowerCase()}`}
        >
          ↑
        </button>
      </div>
    </label>
  );
};

const getGuestId = () => {
  const key = "maths_daily_guest_id";
  let value = localStorage.getItem(key);
  if (!value) {
    value = crypto.randomUUID();
    localStorage.setItem(key, value);
  }
  return value;
};

export const PracticePage = () => {
  const { isAuthenticated } = useAuth();

  const [mode, setMode] = useState("user");
  const [operation, setOperation] = useState("addition");
  const [selectedMixedOperations, setSelectedMixedOperations] = useState(defaultMixedOperations);
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(50);
  const [totalQuestions, setTotalQuestions] = useState(10);

  const [sessionInfo, setSessionInfo] = useState(null);
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [pendingNextQuestion, setPendingNextQuestion] = useState(null);
  const [answer, setAnswer] = useState("");
  const [answerInputError, setAnswerInputError] = useState("");
  const [modalFeedback, setModalFeedback] = useState(null);
  const [awaitingSessionClose, setAwaitingSessionClose] = useState(false);
  const [isSubmittingAnswer, setIsSubmittingAnswer] = useState(false);
  const [questionTimeSnapshotMs, setQuestionTimeSnapshotMs] = useState(null);
  const [sessionSummary, setSessionSummary] = useState(null);
  const [sessionDetail, setSessionDetail] = useState(null);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const summaryAutoCloseTimerRef = useRef(null);

  const isAwaitingNext = Boolean(modalFeedback && pendingNextQuestion);
  const isAwaitingSummaryClose = Boolean(modalFeedback && awaitingSessionClose);

  const activeQuestionKey = useMemo(() => {
    if (!currentQuestion || isSubmittingAnswer || isAwaitingNext || isAwaitingSummaryClose) return "idle";
    return `${sessionInfo?.sessionId}-${currentQuestion.index}`;
  }, [currentQuestion, isAwaitingNext, isAwaitingSummaryClose, isSubmittingAnswer, sessionInfo]);

  const { elapsedMs } = useStopwatch(activeQuestionKey);
  const displayTimerSeconds = Math.floor(((questionTimeSnapshotMs ?? elapsedMs) || 0) / 1000);

  const summaryInsights = useMemo(() => {
    if (!sessionSummary) {
      return {
        averagePerQuestionSeconds: 0,
        averagePerAttemptedSeconds: 0,
      };
    }

    const averagePerQuestionSeconds =
      sessionSummary.total > 0 ? Number((sessionSummary.totalTimeMs / 1000 / sessionSummary.total).toFixed(2)) : 0;
    const averagePerAttemptedSeconds =
      sessionSummary.attempted > 0
        ? Number((sessionSummary.totalTimeMs / 1000 / sessionSummary.attempted).toFixed(2))
        : 0;

    return {
      averagePerQuestionSeconds,
      averagePerAttemptedSeconds,
    };
  }, [sessionSummary]);

  const isValidAnswerByOperation = (value, questionOperation) => {
    const trimmed = String(value ?? "").trim();
    if (!trimmed) {
      return false;
    }

    if (questionOperation === "fraction") {
      return /^-?\d+\/-?\d+$/.test(trimmed);
    }

    return /^-?\d+(\.\d+)?$/.test(trimmed);
  };

  useEffect(() => {
    return () => {
      if (summaryAutoCloseTimerRef.current) {
        clearTimeout(summaryAutoCloseTimerRef.current);
      }
    };
  }, []);

  const updateMin = (nextMin) => {
    const safeMin = clamp(nextMin, 1, 100);
    setMin(safeMin);
    if (safeMin > max) {
      setMax(safeMin);
    }
  };

  const updateMax = (nextMax) => {
    const safeMax = clamp(nextMax, 1, 200);
    setMax(safeMax);
    if (safeMax < min) {
      setMin(safeMax);
    }
  };

  const updateTotalQuestions = (nextTotal) => {
    setTotalQuestions(clamp(nextTotal, 1, 50));
  };

  const toggleMixedOperation = (value) => {
    setSelectedMixedOperations((prev) => {
      if (prev.includes(value)) {
        return prev.filter((item) => item !== value);
      }
      return [...prev, value];
    });
  };

  const startSession = async () => {
    setLoading(true);
    setError("");
    setSessionSummary(null);
    setSessionDetail(null);
    setShowSummaryModal(false);
    setModalFeedback(null);
    setPendingNextQuestion(null);
    setAwaitingSessionClose(false);
    setQuestionTimeSnapshotMs(null);
    setAnswerInputError("");

    try {
      if (mode === "user" && !isAuthenticated) {
        setError("Please login first for user mode, or use incognito mode.");
        return;
      }

      if (operation === "mixed" && selectedMixedOperations.length === 0) {
        setError("Please select at least one operation for mixed practice.");
        return;
      }

      const payload = {
        mode,
        operation,
        min,
        max,
        totalQuestions,
      };

      if (operation === "mixed") {
        payload.selectedOperations = selectedMixedOperations;
      }

      if (mode === "incognito") {
        payload.guestId = getGuestId();
      }

      const { data } = await api.post("/practice/start", payload);
      setSessionInfo({ sessionId: data.data.sessionId, sessionType: data.data.sessionType });
      setCurrentQuestion(data.data.question);
      setPendingNextQuestion(null);
      setModalFeedback(null);
      setAwaitingSessionClose(false);
      setQuestionTimeSnapshotMs(null);
      setAnswerInputError("");
      setAnswer("");
    } catch (apiError) {
      setError(apiError?.response?.data?.message || "Unable to start session");
    } finally {
      setLoading(false);
    }
  };

  const sendAnswer = async (skipped) => {
    if (!sessionInfo || !currentQuestion) return;

    if (!skipped) {
      const normalizedAnswer = String(answer ?? "").trim();
      if (!normalizedAnswer) {
        setAnswerInputError("Please enter your answer.");
        return;
      }

      if (!isValidAnswerByOperation(normalizedAnswer, currentQuestion.operation)) {
        setAnswerInputError(
          currentQuestion.operation === "fraction"
            ? "Use numbers only in fraction format like 3/4."
            : "Only numeric answers are allowed."
        );
        return;
      }
    }

    setAnswerInputError("");

    const frozenTimeSpentMs = Math.max(0, Number(questionTimeSnapshotMs ?? elapsedMs) || 0);

    setQuestionTimeSnapshotMs(frozenTimeSpentMs);
    setIsSubmittingAnswer(true);
    setLoading(true);
    setError("");

    try {
      const payload = {
        sessionType: sessionInfo.sessionType,
        answer,
        skipped,
        timeSpentMs: frozenTimeSpentMs,
      };

      if (sessionInfo.sessionType === "incognito") {
        payload.guestId = getGuestId();
      }

      const { data } = await api.post(`/practice/${sessionInfo.sessionId}/answer`, payload);
      setModalFeedback(data.data.justAnswered);

      if (data.data.completed) {
        setSessionSummary(data.data.summary);
        setPendingNextQuestion(null);
        setAwaitingSessionClose(true);

        const detailParams = new URLSearchParams({ sessionType: sessionInfo.sessionType });
        if (sessionInfo.sessionType === "incognito") {
          detailParams.set("guestId", getGuestId());
        }

        const detailResponse = await api.get(
          `/practice/${sessionInfo.sessionId}/result?${detailParams.toString()}`
        );
        setSessionDetail(detailResponse.data.data);

        if (summaryAutoCloseTimerRef.current) {
          clearTimeout(summaryAutoCloseTimerRef.current);
        }
        summaryAutoCloseTimerRef.current = setTimeout(() => {
          closeModalAfterSession();
        }, 1100);
      } else {
        setPendingNextQuestion(data.data.question);
      }

      setAnswer("");
    } catch (apiError) {
      setError(apiError?.response?.data?.message || "Could not submit answer");
    } finally {
      setIsSubmittingAnswer(false);
      setLoading(false);
    }
  };

  const goToNextQuestion = () => {
    if (!pendingNextQuestion) return;
    setCurrentQuestion(pendingNextQuestion);
    setPendingNextQuestion(null);
    setModalFeedback(null);
    setQuestionTimeSnapshotMs(null);
    setAnswerInputError("");
  };

  const closeModalAfterSession = () => {
    if (summaryAutoCloseTimerRef.current) {
      clearTimeout(summaryAutoCloseTimerRef.current);
      summaryAutoCloseTimerRef.current = null;
    }
    setCurrentQuestion(null);
    setModalFeedback(null);
    setAwaitingSessionClose(false);
    setPendingNextQuestion(null);
    setQuestionTimeSnapshotMs(null);
    setAnswerInputError("");
    setShowSummaryModal(true);
  };

  return (
    <main className="space-y-6">
      <section className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
        <h1 className="text-2xl font-extrabold text-slate-900">Daily Practice</h1>
        <p className="mt-1 text-sm text-slate-600">
          Configure operation, range, and question count. Questions open one by one in a full-screen modal for easier mobile practice.
        </p>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur lg:max-w-2xl">
          <h2 className="text-lg font-bold text-slate-900">Setup</h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="block">
              <span className="mb-1 block text-sm font-semibold">Mode</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("user")}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                    mode === "user"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  User
                </button>
                <button
                  type="button"
                  onClick={() => setMode("incognito")}
                  className={`rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                    mode === "incognito"
                      ? "border-slate-900 bg-slate-900 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  Incognito
                </button>
              </div>
            </div>

            <label className="block">
              <span className="mb-1 block text-sm font-semibold">Operation</span>
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              >
                {operations.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {operation === "mixed" ? (
            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <p className="text-sm font-semibold text-slate-900">Operations in mixed mode</p>
              <p className="mt-1 text-xs text-slate-600">
                Questions are distributed nearly equally across selected operations, and remainder goes to the last selected operation.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {selectableMixedOperations.map((item) => (
                  <label key={item.value} className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2 py-1.5">
                    <input
                      type="checkbox"
                      checked={selectedMixedOperations.includes(item.value)}
                      onChange={() => toggleMixedOperation(item.value)}
                    />
                    <span className="text-sm text-slate-800">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-4 space-y-4">
            <NumberSliderControl label="Minimum number" value={min} min={1} max={100} onChange={updateMin} />
            <NumberSliderControl label="Maximum number" value={max} min={1} max={200} onChange={updateMax} />
            <NumberSliderControl
              label="Questions"
              value={totalQuestions}
              min={1}
              max={50}
              onChange={updateTotalQuestions}
            />
          </div>

          <button
            type="button"
            onClick={startSession}
            disabled={loading}
            className="mt-4 w-full rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-700 disabled:opacity-70"
          >
            {loading ? "Starting..." : "Start Practice"}
          </button>

          {error ? <p className="mt-3 text-sm font-semibold text-rose-600">{error}</p> : null}
        </div>

        <div className="rounded-2xl border border-white/60 bg-white/80 p-5 shadow-sm backdrop-blur">
          <h2 className="text-lg font-bold text-slate-900">Session Status</h2>
          {currentQuestion ? (
            <p className="mt-4 text-sm text-slate-700">
              Practice is in progress. Question modal is open in full-screen mode for focused answering.
            </p>
          ) : (
            <p className="mt-4 text-sm text-slate-600">Start a session to begin practice.</p>
          )}

          {sessionSummary ? (
            <div className="mt-4 rounded-lg bg-slate-100 p-4 text-sm text-slate-800">
              <h3 className="font-bold">Session Complete</h3>
              <p>Attempted: {sessionSummary.attempted}</p>
              <p>Correct: {sessionSummary.correct}</p>
              <p>Wrong: {sessionSummary.wrong}</p>
              <p>Skipped: {sessionSummary.skipped}</p>
              <p>Total: {sessionSummary.total}</p>
              <p>Accuracy: {sessionSummary.accuracy}%</p>
              <p>Total Time: {(sessionSummary.totalTimeMs / 1000).toFixed(1)}s</p>
            </div>
          ) : null}

        </div>
      </section>

      {currentQuestion ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/85">
          <div className="flex min-h-screen items-center justify-center p-0 sm:p-4">
            <section className="flex min-h-screen w-full flex-col bg-white p-4 sm:min-h-0 sm:max-w-2xl sm:rounded-2xl sm:p-6">
              <div className="flex items-center justify-between rounded-lg bg-slate-900 px-3 py-2 text-white">
                <span className="text-sm font-semibold">
                  Q{currentQuestion.index} / {currentQuestion.totalQuestions}
                </span>
                <span className="text-sm font-semibold">Timer: {displayTimerSeconds}s</span>
              </div>

              <p className="mt-3 text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                {operation === "mixed" ? "Mixed Practice" : "Single Operation Practice"}
              </p>

              <div className="mt-4 flex flex-1 items-center">
                <div className="w-full rounded-2xl bg-amber-100 p-6 text-center text-3xl font-extrabold text-slate-900 sm:text-4xl">
                  {currentQuestion.prompt}
                </div>
              </div>

              <div className="mt-5 space-y-3">
                <input
                  value={answer}
                  onChange={(e) => {
                    setAnswer(e.target.value);
                    if (answerInputError) {
                      setAnswerInputError("");
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (loading) return;

                    if (isAwaitingNext) {
                      goToNextQuestion();
                      return;
                    }

                    if (isAwaitingSummaryClose) {
                      closeModalAfterSession();
                      return;
                    }

                    sendAnswer(false);
                  }}
                  placeholder="Type your answer"
                  disabled={loading || isAwaitingNext || isAwaitingSummaryClose}
                  inputMode="decimal"
                  className="w-full rounded-lg border border-slate-300 px-3 py-3 text-lg"
                />

                {answerInputError ? <p className="text-sm font-semibold text-rose-600">{answerInputError}</p> : null}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => sendAnswer(false)}
                    disabled={loading || isAwaitingNext || isAwaitingSummaryClose}
                    className="rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-70"
                  >
                    {loading ? "Submitting..." : "Submit"}
                  </button>
                  <button
                    type="button"
                    onClick={() => sendAnswer(true)}
                    disabled={loading || isAwaitingNext || isAwaitingSummaryClose}
                    className="rounded-lg bg-slate-300 px-4 py-3 font-semibold text-slate-800 hover:bg-slate-400 disabled:opacity-70"
                  >
                    Skip
                  </button>
                </div>

                {modalFeedback ? (
                  <div
                    className={`rounded-lg p-3 text-sm font-semibold ${
                      modalFeedback.status === "correct"
                        ? "bg-emerald-100 text-emerald-800"
                        : modalFeedback.status === "skipped"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    <p>Status: {modalFeedback.status.toUpperCase()}</p>
                    <p>Your answer: {modalFeedback.userAnswer ?? "Skipped"}</p>
                    <p>Correct answer: {modalFeedback.correctAnswer}</p>
                    <p>Time: {(modalFeedback.timeSpentMs / 1000).toFixed(1)}s</p>
                  </div>
                ) : null}

                {isAwaitingNext ? (
                  <button
                    type="button"
                    onClick={goToNextQuestion}
                    className="w-full rounded-lg bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-700"
                  >
                    Next Question (or press Enter)
                  </button>
                ) : null}

                {isAwaitingSummaryClose ? (
                  <p className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-700">
                    Preparing summary... opening automatically.
                  </p>
                ) : null}
              </div>
            </section>
          </div>
        </div>
      ) : null}

      {showSummaryModal && sessionSummary ? (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-0 sm:p-4">
          <section className="min-h-screen w-full bg-white p-4 sm:mx-auto sm:min-h-0 sm:max-w-6xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-slate-900">Test Summary</h2>
              <button
                type="button"
                onClick={() => setShowSummaryModal(false)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["Attempted", sessionSummary.attempted],
                ["Correct", sessionSummary.correct],
                ["Wrong", sessionSummary.wrong],
                ["Skipped", sessionSummary.skipped],
                ["Total", sessionSummary.total],
                ["Accuracy", `${sessionSummary.accuracy}%`],
                ["Total Time", `${(sessionSummary.totalTimeMs / 1000).toFixed(1)}s`],
                ["Avg / Question", `${summaryInsights.averagePerQuestionSeconds}s`],
                ["Avg / Attempted", `${summaryInsights.averagePerAttemptedSeconds}s`],
                ["Correct Ratio", `${sessionSummary.correct}/${sessionSummary.total}`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
                  <p className="mt-1 text-xl font-extrabold text-slate-900">{value}</p>
                </div>
              ))}
            </div>

            {sessionDetail ? (
              <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
                <h3 className="text-base font-bold text-slate-900">Per-Question Details</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Session {sessionDetail.sessionId} | Operation: {sessionDetail.config?.operation}
                </p>

                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-600">
                        <th className="px-2 py-2">Question</th>
                        <th className="px-2 py-2">Your Answer</th>
                        <th className="px-2 py-2">Correct Answer</th>
                        <th className="px-2 py-2">Status</th>
                        <th className="px-2 py-2">Time (s)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sessionDetail.questions?.map((item) => (
                        <tr key={`${item.prompt}-${item.correctAnswer}`} className="border-b border-slate-100">
                          <td className="px-2 py-2">{item.prompt}</td>
                          <td className="px-2 py-2">{item.userAnswer ?? "Skipped"}</td>
                          <td className="px-2 py-2">{item.correctAnswer}</td>
                          <td className="px-2 py-2">
                            <span
                              className={`rounded-full px-2 py-0.5 text-xs font-bold uppercase ${
                                item.status === "correct"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : item.status === "skipped"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-rose-100 text-rose-800"
                              }`}
                            >
                              {item.status}
                            </span>
                          </td>
                          <td className="px-2 py-2">{((item.timeSpentMs ?? 0) / 1000).toFixed(1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-600">Loading detailed question breakdown...</p>
            )}
          </section>
        </div>
      ) : null}
    </main>
  );
};
