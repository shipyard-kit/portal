import { Palette } from "lucide-react";

import type { UserCenterFeaturePlugin } from "./types";

export const preferencesPlugin: UserCenterFeaturePlugin = {
  id: "user-center.preferences",
  sidebarSections: [
    {
      id: "preferences",
      title: "Preferences",
      labels: {
        zh: "偏好设置",
        en: "Preferences",
      },
      order: 30,
    },
  ],
  routes: [
    {
      id: "appearance",
      path: "/panel/appearance",
      label: "Appearance",
      labels: {
        zh: "个性化",
        en: "Appearance",
      },
      description: "个性化主题设置",
      icon: Palette,
      loader: () => import("../routes/theme"),
      guard: { requireLogin: true },
      redirect: { unauthenticated: "/login" },
      sidebar: { section: "preferences", order: 30 },
    },
  ],
};
