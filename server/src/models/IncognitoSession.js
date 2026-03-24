import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    operation: {
      type: String,
      required: true,
    },
    prompt: {
      type: String,
      required: true,
    },
    correctAnswer: {
      type: String,
      required: true,
    },
    userAnswer: {
      type: String,
      default: null,
    },
    status: {
      type: String,
      enum: ["pending", "correct", "wrong", "skipped"],
      default: "pending",
    },
    timeSpentMs: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const incognitoSessionSchema = new mongoose.Schema(
  {
    guestId: {
      type: String,
      required: true,
      index: true,
    },
    config: {
      operation: String,
      selectedOperations: [String],
      min: Number,
      max: Number,
      totalQuestions: Number,
    },
    questions: [questionSchema],
    currentIndex: {
      type: Number,
      default: 0,
    },
    completed: {
      type: Boolean,
      default: false,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: Date,
  },
  { timestamps: true }
);

incognitoSessionSchema.index({ createdAt: 1 }, { expireAfterSeconds: 2592000 });

export const IncognitoSession = mongoose.model("IncognitoSession", incognitoSessionSchema);
