import { z } from "zod";
import { Device } from "../models/device.model.js";

const deviceSchema = z.object({ deviceId: z.string().trim().min(2, "Enter the device ID"), name: z.string().trim().min(2, "Enter a name") });

export const deviceService = {
  async listDevices(tenant) {
    return Device.find({ facility: tenant.facilityId }).sort({ createdAt: -1 }).lean();
  },

  async registerDevice(payload, actor, tenant) {
    const { deviceId, name } = deviceSchema.parse(payload || {});
    return Device.findOneAndUpdate(
      { deviceId },
      {
        deviceId,
        organization: tenant.organizationId,
        facility: tenant.facilityId,
        deviceType: payload.deviceType || "workstation",
        assignedUser: actor.sub,
        name,
        platform: payload.platform || "",
        appVersion: payload.appVersion || "",
        lastSeen: new Date(),
        pushToken: payload.pushToken || "",
        trustedStatus: true,
      },
      { returnDocument: "after", upsert: true },
    ).lean();
  },

  async revokeDevice(deviceId) {
    const device = await Device.findOneAndUpdate(
      { deviceId },
      { trustedStatus: false, revokedAt: new Date() },
      { returnDocument: "after" },
    ).lean();

    if (!device) {
      const error = new Error("Device not found");
      error.statusCode = 404;
      throw error;
    }

    return device;
  },
};
