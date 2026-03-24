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

const practiceSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    mode: {
      type: String,
      enum: ["user"],
      default: "user",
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

practiceSessionSchema.index({ userId: 1, createdAt: -1 });
 
export const PracticeSession = mongoose.model("PracticeSession", practiceSessionSchema);
