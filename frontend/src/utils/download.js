import { api } from "../services/api";

/**
 * Saves a PDF (or other file) that needs a sign-in. Works on phones too: the
 * file is fetched first, then handed to the browser as a normal download.
 */
export async function downloadFile(url, fileName) {
  try {
    const response = await api.get(url, { responseType: "blob" });
    const objectUrl = URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = objectUrl;
    link.download = fileName;
    document.body.append(link);
    link.click();
    link.remove();
    // Safari on iPhone reads the file a moment after the click.
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
  } catch (error) {
    // The error body came back as a blob too; turn it into a readable message.
    if (error.response?.data instanceof Blob) {
      error.response.data = JSON.parse((await error.response.data.text()) || "{}");
    }
    throw error;
  }
}
