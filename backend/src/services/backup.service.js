import crypto from "node:crypto";
import { createReadStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";
import { env } from "../config/env.js";
import { BackupJob } from "../models/backup-job.model.js";
import { checkBackupFile, writeBackupFile } from "../utils/backup-file.js";
import { auditService } from "./audit.service.js";

/** Version 1 files were not locked. They are listed, but not handed out. */
const FILE_VERSION = 2;

const folder = () => path.resolve(process.cwd(), env.backupStoragePath);

function fail(statusCode, message) {
  return Object.assign(new Error(message), { statusCode });
}

async function checksumOf(file) {
  const hash = crypto.createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

export const backupService = {
  async listBackups() {
    return BackupJob.find().sort({ createdAt: -1 }).select("-storageLocation").lean();
  },

  /** Saves every collection to a locked file, then opens that file again to prove it is complete. */
  async createBackup(actor, backupType = "manual") {
    const backupNumber = `BKP-${Date.now()}`;
    const job = await BackupJob.create({
      backupNumber,
      backupType,
      status: "running",
      startedAt: new Date(),
      triggeredBy: actor?.sub || null,
      retentionUntil: new Date(Date.now() + env.retentionDays * 24 * 60 * 60 * 1000),
    });
    const file = path.join(folder(), `${backupNumber}.rhmsbackup`);

    try {
      await fs.mkdir(folder(), { recursive: true });
      // This backup's own row still says "running", so it is not copied.
      const written = await writeBackupFile(mongoose.connection.db, file, env.backupEncryptionKey, { [BackupJob.collection.collectionName]: { _id: { $ne: job._id } } });
      const found = await checkBackupFile(file, env.backupEncryptionKey);
      if (found.records !== written.records || found.collections !== written.collections) throw new Error("The backup file is not complete.");

      job.set({
        completedAt: new Date(),
        status: "completed",
        storageLocation: file,
        fileVersion: FILE_VERSION,
        encrypted: true,
        collectionCount: written.collections,
        recordCount: written.records,
        checksum: await checksumOf(file),
        size: (await fs.stat(file)).size,
      });
      await job.save();
    } catch (error) {
      await fs.rm(file, { force: true });
      await BackupJob.findByIdAndUpdate(job._id, { completedAt: new Date(), status: "failed", encrypted: false, failureReason: error.message });
      throw error;
    }
    await auditService.record({ actor, action: "backup_created", resourceType: "backup", resourceId: backupNumber, metadata: { records: job.recordCount } });
    const { storageLocation, ...saved } = job.toObject();
    return saved;
  },

  /** The locked file, for the administrator to keep somewhere safe. */
  async openBackup(backupId, actor, ipAddress) {
    const job = await BackupJob.findById(backupId).lean();
    if (!job) throw fail(404, "Backup not found");
    if (job.status !== "completed" || job.fileVersion !== FILE_VERSION) throw fail(409, "This backup cannot be downloaded. Create a new one.");
    const file = path.join(folder(), `${job.backupNumber}.rhmsbackup`);
    const size = await fs.stat(file).then((info) => info.size, () => null);
    if (size === null) throw fail(410, "The server has restarted since then and the file is gone. Create a new backup and download it.");
    await auditService.record({ actor, action: "backup_downloaded", resourceType: "backup", resourceId: job.backupNumber, ipAddress });
    return { stream: createReadStream(file), size, fileName: path.basename(file) };
  },

  async requestRestore(backupId, userId) {
    const backup = await BackupJob.findById(backupId);
    if (!backup) throw fail(404, "Backup not found");

    backup.restoreRequestedAt = new Date();
    backup.restoreRequestedBy = userId;
    backup.restoreStatus = "requested";
    await backup.save();

    const { storageLocation, ...saved } = backup.toObject();
    return saved;
  },
};
