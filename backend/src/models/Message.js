/**
 * models/Message.js — one chat message inside a mission's group chat.
 *
 * Connects to:
 *   sockets/chat.socket.js         → creates messages in real time
 *   services/chat.service.js       → saves + loads history (cursor pagination)
 *   controllers/chat.controller.js → GET /missions/:id/messages
 *   models/Mission.js, models/User.js (refs)
 */
import mongoose from "mongoose";
import { CHAT } from "../config/constants.js";

const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    mission: {
      type: Schema.Types.ObjectId,
      ref: "Mission",
      required: true,
    },

    // Not required — system messages ("Rohan joined the mission") have no sender.
    sender: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    type: {
      type: String,
      enum: ["text", "image", "system"],
      default: "text",
    },

    text: {
      type: String,
      trim: true,
      maxlength: CHAT.MAX_MESSAGE_LENGTH,
      required: function () {
        return this.type === "text";
      },
    },

    imageUrl: {
      type: String,
      trim: true,
      default: null,
    },

    deletedAt: {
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

// Fast cursor-paginated history lookup per mission, newest first
messageSchema.index({ mission: 1, createdAt: -1 });

export const Message = mongoose.model("Message", messageSchema);
