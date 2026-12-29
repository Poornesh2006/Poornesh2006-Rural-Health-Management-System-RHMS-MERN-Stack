/*
 * Reads every index the Mongoose models declare. Used by `npm run db:check`
 * to confirm the database has them, i.e. that a migration was written.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mongoose from "mongoose";

const modelsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../models");

export async function loadAllModels() {
  for (const file of fs.readdirSync(modelsDir).filter((name) => name.endsWith(".model.js")).sort()) {
    await import(pathToFileURL(path.join(modelsDir, file)).href);
  }
  return mongoose.models;
}

/** [{ collection, key, options }] for every model, options limited to the ones that matter. */
export async function declaredIndexes() {
  const models = await loadAllModels();
  const list = [];
  for (const model of Object.values(models)) {
    for (const [key, raw] of model.schema.indexes()) {
      const options = {};
      for (const name of ["unique", "sparse", "expireAfterSeconds", "partialFilterExpression"]) {
        if (raw[name] !== undefined) options[name] = raw[name];
      }
      if (raw.weights) options.weights = raw.weights;
      list.push({ collection: model.collection.collectionName, key, options });
    }
  }
  return list.sort((a, b) => (a.collection + JSON.stringify(a.key)).localeCompare(b.collection + JSON.stringify(b.key)));
}
