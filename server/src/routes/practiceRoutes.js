import { Router } from "express";
import { body } from "express-validator";
import {
  getSessionResult,
  startPractice,
  submitAnswer,
} from "../controllers/practiceController.js";
import { optionalAuth } from "../middleware/auth.js";

const router = Router();

const operations = [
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

const mixableOperations = operations.filter((item) => item !== "mixed");

router.post(
  "/start",
  optionalAuth,
  [
    body("operation").isIn(operations).withMessage("Invalid operation"),
    body("min").isInt({ min: 1 }).withMessage("Min should be >= 1"),
    body("max").isInt({ min: 1 }).withMessage("Max should be >= 1"),
    body("totalQuestions").isInt({ min: 1, max: 100 }).withMessage("Question count must be 1-100"),
    body("mode").isIn(["user", "incognito"]).withMessage("Invalid mode"),
    body("guestId").optional().isString(),
    body("selectedOperations")
      .optional()
      .isArray({ min: 1 })
      .withMessage("selectedOperations should be a non-empty array"),
    body("selectedOperations.*")
      .optional()
      .isIn(mixableOperations)
      .withMessage("Invalid operation inside selectedOperations"),
    body().custom((payload) => {
      if (payload.operation !== "mixed") {
        return true;
      }

      if (!Array.isArray(payload.selectedOperations) || payload.selectedOperations.length === 0) {
        throw new Error("selectedOperations required for mixed mode");
      }

      return true;
    }),
  ],
  startPractice
);

router.post(
  "/:sessionId/answer",
  optionalAuth,
  [
    body("sessionType").isIn(["user", "incognito"]).withMessage("Invalid sessionType"),
    body("answer").optional(),
    body("skipped").isBoolean().withMessage("Skipped must be boolean"),
    body("timeSpentMs").isInt({ min: 0 }).withMessage("timeSpentMs must be >= 0"),
    body("guestId").optional().isString(),
  ],
  submitAnswer
);

router.get("/:sessionId/result", optionalAuth, getSessionResult);

export default router;
