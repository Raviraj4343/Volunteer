/**
 * models/Report.js — a user flags a mission, user or message as unsafe/spam.
 * Admins review these in the moderation queue.
 *
 * Connects to:
 *   controllers/report.controller.js → POST /reports  (frontend: ReportDialog)
 *   controllers/admin.controller.js  → list + resolve reports
 *   models/User.js (reporter, resolvedBy)
 */
import mongoose from "mongoose";
import { REPORT_TARGETS, REPORT_REASONS, REPORT_STATUSES } from "../config/constants.js";

const { Schema } = mongoose;

const TARGET_MODEL_MAP = {
  mission: "Mission",
  user: "User",
  message: "Message",
};

const reportSchema = new Schema(
  {
    reporter: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    targetType: {
      type: String,
      enum: REPORT_TARGETS,
      required: true,
    },

    targetId: {
      type: Schema.Types.ObjectId,
      required: true,
      refPath: "targetModel",
    },

    targetModel: {
      type: String,
      enum: ["Mission", "User", "Message"],
      required: true,
      default: function () {
        return TARGET_MODEL_MAP[this.targetType];
      },
    },

    reason: {
      type: String,
      enum: REPORT_REASONS,
      required: true,
    },

    details: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "open",
    },

    resolvedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    resolutionNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

reportSchema.pre("validate", function () {
  if (this.targetType && !this.targetModel) {
    this.targetModel = TARGET_MODEL_MAP[this.targetType];
  }
});

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, targetId: 1 }, { unique: true });

export const Report = mongoose.model("Report", reportSchema);
