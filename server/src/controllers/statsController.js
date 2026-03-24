import mongoose from "mongoose";
import { PracticeSession } from "../models/PracticeSession.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const allowedOperations = [
  "addition",
  "subtraction",
  "multiplication",
  "division",
  "fraction",
  "square",
  "cube",
  "squareRoot",
  "cubeRoot",
  "mixed",
];

const allowedPeriods = ["daily", "weekly", "monthly"];

const buildSessionMatch = (userId, operation) => {
  const match = { userId };
  if (operation && operation !== "all" && allowedOperations.includes(operation)) {
    match["config.operation"] = operation;
  }
  return match;
};

export const getSummaryStats = asyncHandler(async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.user.userId);
  const operation = String(req.query.operation || "all");
  const match = buildSessionMatch(userId, operation);

  const [result] = await PracticeSession.aggregate([
      { $match: match },
      { $unwind: "$questions" },
      {
        $group: {
          _id: null,
          attempted: {
            $sum: {
              $cond: [{ $ne: ["$questions.status", "pending"] }, 1, 0],
            },
          },
          correct: {
            $sum: {
              $cond: [{ $eq: ["$questions.status", "correct"] }, 1, 0],
            },
          },
          wrong: {
            $sum: {
              $cond: [{ $eq: ["$questions.status", "wrong"] }, 1, 0],
            },
          },
          skipped: {
            $sum: {
              $cond: [{ $eq: ["$questions.status", "skipped"] }, 1, 0],
            },
          },
          totalTimeMs: { $sum: "$questions.timeSpentMs" },
          total: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          attempted: 1,
          correct: 1,
          wrong: 1,
          skipped: 1,
          totalTimeMs: 1,
          total: 1,
          accuracy: {
            $cond: [
              { $eq: ["$total", 0] },
              0,
              { $round: [{ $multiply: [{ $divide: ["$correct", "$total"] }, 100] }, 2] },
            ],
          },
        },
      },
    ]);

  res.json({
    success: true,
    data: result || {
      attempted: 0,
      correct: 0,
      wrong: 0,
      skipped: 0,
      totalTimeMs: 0,
      total: 0,
      accuracy: 0,
    },
  });
});

export const getHistory = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, Number(req.query.limit) || 10);
  const skip = (page - 1) * limit;

  const userId = new mongoose.Types.ObjectId(req.user.userId);
  const operation = String(req.query.operation || "all");
  const match = buildSessionMatch(userId, operation);

  const [items, totalCount] = await Promise.all([
      PracticeSession.aggregate([
        { $match: match },
        { $sort: { createdAt: -1 } },
        { $skip: skip },
        { $limit: limit },
        {
          $project: {
            config: 1,
            startedAt: 1,
            completedAt: 1,
            completed: 1,
            createdAt: 1,
            summary: {
              total: { $size: "$questions" },
              correct: {
                $size: {
                  $filter: {
                    input: "$questions",
                    as: "q",
                    cond: { $eq: ["$$q.status", "correct"] },
                  },
                },
              },
              wrong: {
                $size: {
                  $filter: {
                    input: "$questions",
                    as: "q",
                    cond: { $eq: ["$$q.status", "wrong"] },
                  },
                },
              },
              skipped: {
                $size: {
                  $filter: {
                    input: "$questions",
                    as: "q",
                    cond: { $eq: ["$$q.status", "skipped"] },
                  },
                },
              },
              attempted: {
                $size: {
                  $filter: {
                    input: "$questions",
                    as: "q",
                    cond: { $ne: ["$$q.status", "pending"] },
                  },
                },
              },
              totalTimeMs: { $sum: "$questions.timeSpentMs" },
            },
          },
        },
        {
          $addFields: {
            "summary.accuracy": {
              $cond: [
                { $eq: ["$summary.total", 0] },
                0,
                {
                  $round: [
                    { $multiply: [{ $divide: ["$summary.correct", "$summary.total"] }, 100] },
                    2,
                  ],
                },
              ],
            },
          },
        },
      ]),
      PracticeSession.countDocuments(match),
    ]);

  res.json({
    success: true,
    data: {
      page,
      limit,
      totalPages: Math.ceil(totalCount / limit),
      items,
    },
  });
});

export const getPeriodAnalysis = asyncHandler(async (req, res) => {
  const userId = new mongoose.Types.ObjectId(req.user.userId);
  const operation = String(req.query.operation || "all");
  const period = String(req.query.period || "daily");
  const match = buildSessionMatch(userId, operation);

  const safePeriod = allowedPeriods.includes(period) ? period : "daily";
  const dateFormat =
    safePeriod === "daily" ? "%Y-%m-%d" : safePeriod === "weekly" ? "%G-W%V" : "%Y-%m";

  const buckets = await PracticeSession.aggregate([
    { $match: match },
    { $unwind: "$questions" },
    {
      $addFields: {
        periodKey: {
          $dateToString: {
            format: dateFormat,
            date: "$createdAt",
            timezone: "UTC",
          },
        },
      },
    },
    {
      $group: {
        _id: "$periodKey",
        sessionIds: { $addToSet: "$_id" },
        attempted: {
          $sum: {
            $cond: [{ $ne: ["$questions.status", "pending"] }, 1, 0],
          },
        },
        correct: {
          $sum: {
            $cond: [{ $eq: ["$questions.status", "correct"] }, 1, 0],
          },
        },
        wrong: {
          $sum: {
            $cond: [{ $eq: ["$questions.status", "wrong"] }, 1, 0],
          },
        },
        skipped: {
          $sum: {
            $cond: [{ $eq: ["$questions.status", "skipped"] }, 1, 0],
          },
        },
        totalTimeMs: { $sum: "$questions.timeSpentMs" },
        total: { $sum: 1 },
      },
    },
    {
      $project: {
        _id: 0,
        label: "$_id",
        sessions: { $size: "$sessionIds" },
        attempted: 1,
        correct: 1,
        wrong: 1,
        skipped: 1,
        totalTimeMs: 1,
        total: 1,
        accuracy: {
          $cond: [
            { $eq: ["$total", 0] },
            0,
            { $round: [{ $multiply: [{ $divide: ["$correct", "$total"] }, 100] }, 2] },
          ],
        },
      },
    },
    { $sort: { label: 1 } },
  ]);

  res.json({
    success: true,
    data: {
      period: safePeriod,
      operation,
      buckets,
    },
  });
});
