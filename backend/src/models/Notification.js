/**
 * models/Notification.js — in-app notifications ("Rohan joined your mission",
 * "Mission starts in 1 hour", "You earned a badge").
 *
 * Connects to:
 *   services/notification.service.js     → creates them (and pushes via Socket.io)
 *   controllers/notification.controller.js → list / mark as read
 *   models/User.js (ref)
 */
import mongoose from "mongoose";
import { NOTIFICATION_TYPES } from "../config/constants.js";

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    body: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    link: {
      type: String,
      trim: true,
      default: "",
    },

    actor: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    readAt: {
      type: Date,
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

notificationSchema.index({ user: 1, createdAt: -1 });
notificationSchema.index({ user: 1, readAt: 1 });
// TTL index: auto-expire notifications after 90 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const Notification = mongoose.model("Notification", notificationSchema);
