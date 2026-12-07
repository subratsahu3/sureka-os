export type BuiltinAppId =
  | "terminal"
  | "files"
  | "editor"
  | "notepad"
  | "sheets"
  | "word"
  | "slides"
  | "mail"
  | "browser"
  | "chatgpt"
  | "studio"
  | "kali"
  | "monitor"
  | "calculator"
  | "settings"
  | "runner";

export interface OSWindow {
  id: string;
  appId: BuiltinAppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  props?: {
    filePath?: string;
    initialPrompt?: string;
    customAppPath?: string;
    initialSettingsTab?: "account" | "network" | "system" | "security";
    initialUrl?: string;
  };
}

export interface WallpaperPreset {
  id: string;
  name: string;
  style: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: "kali-dragon",
    name: "Kali Dragon",
    style:
      "radial-gradient(circle at 22% 24%, rgba(54, 123, 240, 0.28), transparent 46%), radial-gradient(circle at 80% 74%, rgba(6, 182, 212, 0.22), transparent 48%), linear-gradient(145deg, #040812 0%, #091426 52%, #05080f 100%)",
  },
  {
    id: "aurora",
    name: "Arch Aurora",
    style:
      "radial-gradient(circle at 18% 22%, rgba(16, 185, 129, 0.24), transparent 45%), radial-gradient(circle at 82% 76%, rgba(56, 189, 248, 0.20), transparent 48%), linear-gradient(135deg, #070b10 0%, #0d1520 50%, #090d14 100%)",
  },
  {
    id: "nord",
    name: "Nordic Slate",
    style:
      "radial-gradient(circle at 75% 20%, rgba(129, 161, 193, 0.24), transparent 45%), radial-gradient(circle at 20% 80%, rgba(136, 192, 208, 0.16), transparent 50%), linear-gradient(160deg, #1b222d 0%, #242b38 55%, #161b22 100%)",
  },
  {
    id: "nebula",
    name: "Midnight Nebula",
    style:
      "radial-gradient(circle at 25% 30%, rgba(168, 85, 247, 0.22), transparent 46%), radial-gradient(circle at 80% 70%, rgba(236, 72, 153, 0.16), transparent 45%), linear-gradient(145deg, #090712 0%, #140f24 55%, #09090b 100%)",
  },
  {
    id: "terminal",
    name: "Kernel Matrix",
    style:
      "radial-gradient(circle at 50% 15%, rgba(34, 197, 94, 0.16), transparent 50%), linear-gradient(180deg, #030704 0%, #07110a 100%)",
  },
];

export interface FirewallRule {
  id: string;
  port: string;
  service: string;
  action: "ALLOW" | "DENY";
}

export interface AuditLogEntry {
  id: string;
  time: string;
  category: "ACCOUNT" | "NETWORK" | "SECURITY" | "SYSTEM";
  message: string;
}

export interface OSSettings {
  wallpaperId: string;
  showBootSplash: boolean;
  username: string;
  hostname: string;
  // Account
  fullName: string;
  email: string;
  avatarColor: string;
  pinLockEnabled: boolean;
  pinCode: string;
  // Network
  wifiEnabled: boolean;
  airplaneMode: boolean;
  vpnEnabled: boolean;
  dnsServer: string;
  // Security
  firewallEnabled: boolean;
  firewallRules: FirewallRule[];
}

export const DEFAULT_FIREWALL_RULES: FirewallRule[] = [
  { id: "fw_ssh", port: "22/tcp", service: "SurekaSSH", action: "ALLOW" },
  { id: "fw_http", port: "3000/tcp", service: "SurekaHTTPD", action: "ALLOW" },
  { id: "fw_ai", port: "11434/tcp", service: "SenkuNeural", action: "ALLOW" },
  { id: "fw_smb", port: "445/tcp", service: "SMB-Share", action: "DENY" },
];

export const DEFAULT_OS_SETTINGS: OSSettings = {
  wallpaperId: "kali-dragon",
  showBootSplash: false,
  username: "admin",
  hostname: "sureka-box",
  fullName: "Sureka Admin",
  email: "admin@sureka.os",
  avatarColor: "#10b981",
  pinLockEnabled: false,
  pinCode: "1234",
  wifiEnabled: true,
  airplaneMode: false,
  vpnEnabled: false,
  dnsServer: "1.1.1.1",
  firewallEnabled: true,
  firewallRules: DEFAULT_FIREWALL_RULES,
};
