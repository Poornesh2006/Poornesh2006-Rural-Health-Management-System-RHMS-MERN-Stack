/** First rows of `app_releases`. Later versions are added in Settings; the app always reads the database. */
const releasedAt = new Date("2026-12-30T00:00:00.000Z");
export const FIRST_APP_RELEASES = [
  {
    platform: "android",
    version: "1.0.0",
    versionCode: 1,
    downloadUrl: "/downloads/rhms-1.0.0.apk",
    fileSizeBytes: 514040,
    releasedAt,
    notes: "First version of the Android app. It opens full screen and shows notifications.",
    notesTa: "Android செயலியின் முதல் பதிப்பு. முழுத் திரையில் திறக்கும், அறிவிப்புகளைக் காட்டும்.",
    published: true,
  },
  {
    platform: "web",
    version: "2.1.0",
    versionCode: 1,
    downloadUrl: "",
    fileSizeBytes: 0,
    releasedAt,
    notes: "Install from the browser on phones and computers. It updates by itself.",
    notesTa: "தொலைபேசியிலும் கணினியிலும் உலாவியிலிருந்து நிறுவலாம். தானாகவே புதுப்பித்துக்கொள்ளும்.",
    published: true,
  },
];

export const ANDROID_1_0_1 = {
  ...FIRST_APP_RELEASES[0],
  version: "1.0.1",
  versionCode: 2,
  downloadUrl: "/downloads/rhms-1.0.1.apk",
};
