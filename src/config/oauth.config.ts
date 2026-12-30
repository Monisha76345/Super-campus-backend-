import { registerAs } from "@nestjs/config";

const DEFAULT_ALLOWED_GOOGLE_DOMAINS = ["nmit.ac.in", "nitte.edu.in"];
const DEFAULT_APPLE_CLIENT_IDS = ["com.supercampus.app"];

function parseCsvList(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function uniqueNonEmpty(values: string[]): string[] {
  return [...new Set(values.map((value) => value.trim()).filter(Boolean))];
}

export default registerAs("oauth", () => {
  const googleClientIds = uniqueNonEmpty([
    ...parseCsvList(process.env.GOOGLE_CLIENT_IDS),
    process.env.GOOGLE_WEB_CLIENT_ID ?? "",
    process.env.GOOGLE_IOS_CLIENT_ID ?? "",
    process.env.GOOGLE_ANDROID_CLIENT_ID ?? "",
  ]);

  const configuredGoogleDomains = uniqueNonEmpty(parseCsvList(process.env.GOOGLE_ALLOWED_DOMAINS)).map((domain) =>
    domain.toLowerCase().replace(/^@/, ""),
  );

  const configuredAppleClientIds = uniqueNonEmpty([
    ...parseCsvList(process.env.APPLE_CLIENT_IDS),
    process.env.APPLE_BUNDLE_ID ?? "",
  ]);

  return {
    google: {
      clientIds: googleClientIds,
      allowedDomains: configuredGoogleDomains.length ? configuredGoogleDomains : DEFAULT_ALLOWED_GOOGLE_DOMAINS,
    },
    apple: {
      clientIds: configuredAppleClientIds.length ? configuredAppleClientIds : DEFAULT_APPLE_CLIENT_IDS,
    },
  };
});
