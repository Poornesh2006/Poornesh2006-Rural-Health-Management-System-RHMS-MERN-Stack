import { PROJECT_INFO_KEY } from "../constants/project-info.js";
import { SystemSetting } from "../models/system-setting.model.js";

/** The project's name, department and team, from the "projectInfo" setting (null when not set). */
export async function getProjectInfo() {
  return (await SystemSetting.findOne({ key: PROJECT_INFO_KEY }).lean())?.value || null;
}
