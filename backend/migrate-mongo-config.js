/*
 * migrate-mongo settings. Migrations live in ./migrations and run in file-name
 * (date) order. Each run is recorded in the `changelog` collection.
 * The database address comes from MONGODB_URI in backend/.env only.
 */
import dotenv from "dotenv";

dotenv.config();

const config = {
  mongodb: {
    url: process.env.MONGODB_URI || "mongodb://localhost:27017/rhms",
    options: {},
  },
  migrationsDir: "migrations",
  changelogCollectionName: "changelog",
  lockCollectionName: "changelog_lock",
  lockTtl: 300,
  migrationFileExtension: ".js",
  useFileHash: false,
  moduleSystem: "esm",
};

export default config;
