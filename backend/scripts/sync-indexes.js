/**
 * scripts/sync-indexes.js — creates the indexes declared in src/models/*.js.
 *
 * Why: config/db.js turns autoIndex OFF in production (building indexes on every boot
 * is slow and can lock big collections). So on a NEW production database nothing
 * creates them — and nearby search ($geoNear) fails without its 2dsphere index.
 *
 * Run once after the first deploy, and again whenever you add/change an index:
 *   npm run sync-indexes        (uses MONGODB_URI from the environment / .env)
 *
 * syncIndexes() also DROPS indexes that are no longer declared in a schema.
 */
import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { User } from "../src/models/User.js";
import { Mission } from "../src/models/Mission.js";
import { Message } from "../src/models/Message.js";
import { Notification } from "../src/models/Notification.js";
import { Rating } from "../src/models/Rating.js";
import { Report } from "../src/models/Report.js";
import { StudyProfile } from "../src/models/StudyProfile.js";

const models = [User, Mission, Message, Notification, Rating, Report, StudyProfile];

await mongoose.connect(env.MONGODB_URI);
console.log(`Connected to database "${mongoose.connection.db.databaseName}"`);

for (const model of models) {
  const dropped = await model.syncIndexes();
  const names = (await model.listIndexes()).map((i) => i.name);
  console.log(`${model.modelName.padEnd(13)} ${names.join(", ")}${dropped.length ? `  (dropped: ${dropped.join(", ")})` : ""}`);
}

await mongoose.disconnect();
console.log("Indexes are in sync.");
