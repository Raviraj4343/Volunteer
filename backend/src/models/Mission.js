import mongoose from "mongoose";
import{
  MISSION_CATEGORIES,MISSION_STATUSES,STUDY_LEVELS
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
    // TODO: complete mission fields in Step 2 (see git history / LEARNING_PATH.md)
  },
  { timestamps: true }
);

export const Mission = mongoose.model("Mission", missionSchema);