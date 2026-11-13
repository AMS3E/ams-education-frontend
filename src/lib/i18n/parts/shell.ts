// Sidebar, sidebar foot (theme + language), the shell around every page.

export const en = {
  // Sidebar
  "nav.dashboard": "Dashboard",
  "nav.articles": "Articles",
  "nav.programs": "Programs",
  "nav.media": "Media",
  "nav.settings": "Settings",
  "nav.menuLabel": "Main menu",

  // Sidebar foot
  "theme.label": "Colour theme",
  "theme.light": "Light",
  "theme.dark": "Dark",
  "theme.system": "System",
  "lang.label": "Language",
  "lang.en": "English",
  "lang.km": "ខ្មែរ",
} as const;

export const km: { [K in keyof typeof en]: string } = {
  "nav.dashboard": "របាយការណ៍ស្ថិតិ",
  "nav.articles": "គ្រប់គ្រងអត្ថបទ",
  "nav.programs": "គ្រប់គ្រងកម្មវិធី",
  "nav.media": "វិចិត្រសាលមេឌៀ",
  "nav.settings": "ការកំណត់",
  "nav.menuLabel": "ម៉ឺនុយទូទៅ",

  "theme.label": "ពណ៌ផ្ទៃ",
  "theme.light": "ភ្លឺ",
  "theme.dark": "ងងឹត",
  "theme.system": "តាមប្រព័ន្ធ",
  "lang.label": "ភាសា",
  "lang.en": "English",
  "lang.km": "ខ្មែរ",
};
