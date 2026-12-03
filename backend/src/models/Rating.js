/**
 * models/Rating.js — after a mission ends, members rate each other
 * (did they show up? were they helpful?). Feeds the reliability score.
 *
 * Connects to:
 *   services/rating.service.js → creates ratings + recalculates User.reliability
 *   models/User.js, models/Mission.js (refs)
 */
import mongoose from "mongoose";

const { Schema } = mongoose;

const ratingSchema = new Schema(
  {
    mission: {
      type: Schema.Types.ObjectId,
      ref: "Mission",
      required: true,
    },

    rater: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    ratee: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    score: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: Number.isInteger,
        message: "Score must be a whole number from 1 to 5.",
      },
    },

    showedUp: {
      type: Boolean,
      required: true,
    },

    comment: {
      type: String,
      trim: true,
      maxlength: 300,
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

// One rating per rater->ratee pair per mission
ratingSchema.index({ mission: 1, rater: 1, ratee: 1 }, { unique: true });
ratingSchema.index({ ratee: 1, createdAt: -1 });

export const Rating = mongoose.model("Rating", ratingSchema);
