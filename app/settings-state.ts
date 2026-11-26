export const SETTINGS_STORAGE_KEY = "pcc-settings-v1";

export type Profile = { name: string; email: string; bio: string; image: string };
export type Settings = {
  profile: Profile;
  security: { twoFactorPreview: boolean };
  notifications: { emailAlerts: boolean; pushNotifications: boolean; marketing: boolean };
  appearance: { theme: "light" | "dark"; density: "comfortable" | "compact" };
  privacy: { publicProfile: boolean };
};

export function defaultSettings(): Settings {
  return {
    profile: { name: "Moogie Altanzul", email: "", bio: "", image: "" },
    security: { twoFactorPreview: false },
    notifications: { emailAlerts: true, pushNotifications: false, marketing: false },
    appearance: { theme: "light", density: "comfortable" },
    privacy: { publicProfile: false },
  };
}

export function isProfileImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 400_000 && /^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(value);
}

// Browser storage is untrusted and may contain data from an older app version.
export function readSettings(): Settings {
  const defaults = defaultSettings();
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || "null");
    if (!parsed || typeof parsed !== "object") return defaults;
    const value = parsed as Partial<Settings>;
    return {
      profile: {
        name: typeof value.profile?.name === "string" && value.profile.name.trim() ? value.profile.name.slice(0, 80) : defaults.profile.name,
        email: typeof value.profile?.email === "string" ? value.profile.email.slice(0, 254) : "",
        bio: typeof value.profile?.bio === "string" ? value.profile.bio.slice(0, 500) : "",
        image: isProfileImage(value.profile?.image) ? value.profile.image : "",
      },
      security: { twoFactorPreview: value.security?.twoFactorPreview === true },
      notifications: {
        emailAlerts: typeof value.notifications?.emailAlerts === "boolean" ? value.notifications.emailAlerts : true,
        pushNotifications: value.notifications?.pushNotifications === true,
        marketing: value.notifications?.marketing === true,
      },
      appearance: { theme: value.appearance?.theme === "dark" ? "dark" : "light", density: value.appearance?.density === "compact" ? "compact" : "comfortable" },
      privacy: { publicProfile: value.privacy?.publicProfile === true },
    };
  } catch {
    return defaults;
  }
}

export function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase() || "MA";
}

export async function prepareProfileImage(file: File): Promise<string> {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) throw new Error("Choose a PNG, JPG, or WebP image.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Choose an image smaller than 5 MB.");
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image upload is unavailable in this browser.");
    const size = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = "#fffefa";
    context.fillRect(0, 0, 256, 256);
    context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    bitmap.close();
  }
}
