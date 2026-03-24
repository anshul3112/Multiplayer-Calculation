import { validationResult } from "express-validator";
import { IncognitoSession } from "../models/IncognitoSession.js";
import { PracticeSession } from "../models/PracticeSession.js";
import { generateQuestions } from "../services/questionService.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

const sanitizeAnswer = (value) => String(value ?? "").trim();

const summarizeQuestions = (questions) => {
  const attempted = questions.filter((q) => q.status !== "pending").length;
  const correct = questions.filter((q) => q.status === "correct").length;
  const wrong = questions.filter((q) => q.status === "wrong").length;
  const skipped = questions.filter((q) => q.status === "skipped").length;
  const totalTimeMs = questions.reduce((acc, q) => acc + (q.timeSpentMs || 0), 0);

  return {
    attempted,
    correct,
    wrong,
    skipped,
    total: questions.length,
    totalTimeMs,
    accuracy: questions.length ? Number(((correct / questions.length) * 100).toFixed(2)) : 0,
  };
};

const getSessionModel = (sessionType) => {
  if (sessionType === "incognito") {
    return IncognitoSession;
  }
  return PracticeSession;
};

const getQuestionPayload = (question, index, totalQuestions) => ({
  index: index + 1,
  totalQuestions,
  operation: question.operation,
  prompt: question.prompt,
});

export const startPractice = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, errors.array()[0].msg);
  }

  const { operation, min, max, totalQuestions, mode, guestId, selectedOperations } = req.body;

  if (mode === "user" && !req.user?.userId) {
    throw new ApiError(401, "Please login for user mode");
  }

  if (mode === "incognito" && !guestId) {
    throw new ApiError(400, "Guest ID required for incognito mode");
  }

  const questions = generateQuestions({ operation, min, max, totalQuestions, selectedOperations });

  const basePayload = {
    config: { operation, selectedOperations, min, max, totalQuestions },
    questions,
    currentIndex: 0,
    completed: false,
    startedAt: new Date(),
  };

  let session;
  let sessionType;

  if (mode === "incognito") {
    session = await IncognitoSession.create({ ...basePayload, guestId });
    sessionType = "incognito";
  } else {
    session = await PracticeSession.create({
      ...basePayload,
      userId: req.user.userId,
      mode: "user",
    });
    sessionType = "user";
  }

  res.status(201).json({
    success: true,
    data: {
      sessionId: session._id,
      sessionType,
      question: getQuestionPayload(session.questions[0], 0, totalQuestions),
    },
  });
});

export const submitAnswer = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    throw new ApiError(400, errors.array()[0].msg);
  }

  const { sessionType, answer, skipped, timeSpentMs, guestId } = req.body;
  const SessionModel = getSessionModel(sessionType);

  const session = await SessionModel.findById(req.params.sessionId);
  if (!session) {
    throw new ApiError(404, "Session not found");
  }

  if (sessionType === "user") {
    if (!req.user?.userId || String(session.userId) !== req.user.userId) {
      throw new ApiError(403, "Not allowed");
    }
  } else if (!guestId || session.guestId !== guestId) {
    throw new ApiError(403, "Not allowed");
  }

  if (session.completed) {
    throw new ApiError(400, "Session already completed");
  }

  const idx = session.currentIndex;
  const question = session.questions[idx];

  if (!question) {
    throw new ApiError(400, "No active question");
  }

  const normalizedAnswer = sanitizeAnswer(answer);
  const normalizedCorrect = sanitizeAnswer(question.correctAnswer);

  if (skipped) {
    question.status = "skipped";
    question.userAnswer = null;
  } else {
    question.userAnswer = normalizedAnswer;
    question.status = normalizedAnswer === normalizedCorrect ? "correct" : "wrong";
  }

  question.timeSpentMs = Math.max(0, Number(timeSpentMs) || 0);

  session.currentIndex += 1;
  if (session.currentIndex >= session.questions.length) {
    session.completed = true;
    session.completedAt = new Date();
  }

  await session.save();

  const justAnswered = {
    status: question.status,
    correctAnswer: question.correctAnswer,
    userAnswer: question.userAnswer,
    timeSpentMs: question.timeSpentMs,
  };

  if (session.completed) {
    const summary = summarizeQuestions(session.questions);
    return res.json({
      success: true,
      data: {
        completed: true,
        justAnswered,
        summary,
      },
    });
  }

  const nextQuestion = session.questions[session.currentIndex];

  return res.json({
    success: true,
    data: {
      completed: false,
      justAnswered,
      question: getQuestionPayload(nextQuestion, session.currentIndex, session.questions.length),
    },
  });
});

export const getSessionResult = asyncHandler(async (req, res) => {
  const { sessionType, guestId } = req.query;
  const SessionModel = getSessionModel(sessionType);

  const session = await SessionModel.findById(req.params.sessionId).lean();
  if (!session) {
    throw new ApiError(404, "Session not found");
  }

  if (sessionType === "user") {
    if (!req.user?.userId || String(session.userId) !== req.user.userId) {
      throw new ApiError(403, "Not allowed");
    }
  } else if (!guestId || session.guestId !== guestId) {
    throw new ApiError(403, "Not allowed");
  }

  const summary = summarizeQuestions(session.questions);

  res.json({
    success: true,
    data: {
      sessionId: session._id,
      sessionType,
      config: session.config,
      completed: session.completed,
      summary,
      questions: session.questions,
    },
  });
});
