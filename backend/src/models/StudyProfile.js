/**
 * models/StudyProfile.js — what a user wants to study, for which exam, at what
 * level, and when they're free. Used to match study mates.
 *
 * Connects to:
 *   services/study.service.js       → matching logic
 *   controllers/study.controller.js → GET/PUT /study/profile, GET /study/matches
 *   models/User.js (ref)
 */
import mongoose from "mongoose";
import { STUDY_LEVELS, WEEKDAYS, TIME_SLOTS } from "../config/constants.js";

const { Schema } = mongoose;

const pointSchema = new Schema(
  {
    type: {
      type: String,
      enum: ["Point"],
      required: true,
      default: "Point",
    },
    coordinates: {
      type: [Number],
      required: true,
      validate: {
        validator: function (coordinates) {
          return (
            Array.isArray(coordinates) &&
            coordinates.length === 2 &&
            coordinates.every(Number.isFinite) &&
            coordinates[0] >= -180 &&
            coordinates[0] <= 180 &&
            coordinates[1] >= -90 &&
            coordinates[1] <= 90
          );
        },
        message: "Invalid GeoJSON coordinates. Expected [longitude, latitude].",
      },
    },
  },
  { _id: false }
);

const availabilitySchema = new Schema(
  {
    day: {
      type: String,
      enum: WEEKDAYS,
      required: true,
    },
    slots: {
      type: [{ type: String, enum: TIME_SLOTS }],
      default: [],
    },
  },
  { _id: false }
);

const studyProfileSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    subjects: {
      type: [{ type: String, trim: true }],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 10,
        message: "Provide between 1 and 10 subjects.",
      },
    },

    subjectsLower: {
      type: [{ type: String, trim: true, lowercase: true }],
      default: [],
    },

    exam: {
      type: String,
      trim: true,
      default: "",
    },

    level: {
      type: String,
      enum: STUDY_LEVELS,
      required: true,
    },

    availability: {
      type: [availabilitySchema],
      default: [],
    },

    mode: {
      type: String,
      enum: ["in_person", "online", "either"],
      default: "either",
    },

    location: {
      type: pointSchema,
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 280,
      default: "",
    },

    isActive: {
      type: Boolean,
      default: true,
      index: true,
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

studyProfileSchema.pre("save", function () {
  if (Array.isArray(this.subjects)) {
    this.subjectsLower = this.subjects.map((s) => s.trim().toLowerCase());
  }
});

studyProfileSchema.pre("findOneAndUpdate", function () {
  const update = this.getUpdate();
  const subjects = update?.$set?.subjects ?? update?.subjects;
  if (Array.isArray(subjects)) {
    const lower = subjects.map((s) => s.trim().toLowerCase());
    if (update.$set) {
      update.$set.subjectsLower = lower;
    } else {
      update.subjectsLower = lower;
    }
  }
});

studyProfileSchema.index({ location: "2dsphere" }, { sparse: true });
studyProfileSchema.index({ exam: 1, level: 1 });
studyProfileSchema.index({ subjects: 1 });
studyProfileSchema.index({ subjectsLower: 1 });

export const StudyProfile = mongoose.model("StudyProfile", studyProfileSchema);
