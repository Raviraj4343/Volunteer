/**
 * models/Mission.js — the core of the app: something people do together
 * (study session, cleanup, event, helping someone). Each mission has its own chat.
 *
 * Connects to:
 *   services/mission.service.js → nearby search, CRUD, join/leave, check-in
 *   models/Message.js           → Message.mission refs this
 *   models/Rating.js            → ratings happen after a mission
 *   utils/serialize.js          → turns this into the shape the frontend expects
 */
import mongoose from "mongoose";
import {
  MISSION_CATEGORIES,
  MISSION_STATUSES,
  STUDY_LEVELS,
  MAX_MISSION_IMAGES,
} from "../config/constants.js";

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

const missionSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 100,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    category: {
      type: String,
      required: true,
      enum: MISSION_CATEGORIES,
      index: true,
    },

    location: {
      name: {
        type: String,
        required: true,
        trim: true,
      },
      area: {
        type: String,
        trim: true,
        default: "",
      },
      city: {
        type: String,
        required: true,
        trim: true,
      },
      point: {
        type: pointSchema,
        required: true,
      },
    },

    startsAt: {
      type: Date,
      required: true,
      index: true,
    },

    durationHours: {
      type: Number,
      required: true,
      min: 0.5,
      max: 24,
    },

    spotsTotal: {
      type: Number,
      required: true,
      min: 2,
      max: 500,
    },

    host: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    members: [
      {
        type: Schema.Types.ObjectId,
        ref: "User",
      },
    ],

    requirements: {
      type: [{ type: String, trim: true }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 10,
        message: "At most 10 requirements are allowed.",
      },
    },

    tags: {
      type: [{ type: String, trim: true }],
      default: [],
      validate: {
        validator: (arr) => arr.length <= 8,
        message: "At most 8 tags are allowed.",
      },
    },

    urgent: {
      type: Boolean,
      default: false,
    },

    study: {
      subject: { type: String, trim: true },
      exam: { type: String, trim: true },
      level: { type: String, enum: STUDY_LEVELS },
    },

    // Photos the host uploaded (Cloudinary). The first one is the cover.
    images: {
      type: [
        {
          _id: false,
          url: { type: String, trim: true, required: true },
          publicId: { type: String, trim: true, required: true },
        },
      ],
      default: [],
      validate: [(list) => list.length <= MAX_MISSION_IMAGES, `Up to ${MAX_MISSION_IMAGES} photos.`],
    },

    // Always images[0] (kept in sync by the service). Older missions only have this field.
    coverImage: {
      url: { type: String, trim: true },
      publicId: { type: String, trim: true },
    },

    status: {
      type: String,
      enum: MISSION_STATUSES,
      default: "upcoming",
      index: true,
    },

    checkIns: [
      {
        user: {
          type: Schema.Types.ObjectId,
          ref: "User",
          required: true,
        },
        at: {
          type: Date,
          default: Date.now,
        },
      },
    ],

    isHidden: {
      type: Boolean,
      default: false,
    },

    cancelledReason: {
      type: String,
      trim: true,
      default: null,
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

// Geospatial and filter/search indexes
missionSchema.index({ "location.point": "2dsphere" });
missionSchema.index({ category: 1, startsAt: 1 });
missionSchema.index({ status: 1, startsAt: 1 });
missionSchema.index({
  title: "text",
  description: "text",
  tags: "text",
  "location.area": "text",
});

// Virtuals (computed, not stored)
missionSchema.virtual("endsAt").get(function () {
  if (!this.startsAt || this.durationHours == null) return null;
  return new Date(this.startsAt.getTime() + this.durationHours * 60 * 60 * 1000);
});

missionSchema.virtual("spotsLeft").get(function () {
  if (this.spotsTotal == null) return 0;
  const taken = Array.isArray(this.members) ? this.members.length : 0;
  return Math.max(this.spotsTotal - taken, 0);
});

export const Mission = mongoose.model("Mission", missionSchema);
