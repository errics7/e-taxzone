// Kelas Tailwind bersama untuk modul E-Bupot — mengikuti pola halaman SPT
// (bg-blue-900 primer, border-gray-300, rounded-lg, focus ring blue-500).
export const FOCUS = "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2";
export const FIELD = "text-sm border border-gray-300 rounded px-2 py-1.5 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100";
export const BTN_BASE = `inline-flex items-center justify-center text-center leading-5 whitespace-nowrap [&>svg]:shrink-0 gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${FOCUS} disabled:opacity-50 disabled:cursor-not-allowed`;
export const BTN_PRIMARY = `${BTN_BASE} bg-blue-900 hover:bg-blue-800 text-white`;
export const BTN_DANGER = `${BTN_BASE} bg-red-600 hover:bg-red-700 text-white`;
export const BTN_SUCCESS = `${BTN_BASE} bg-green-600 hover:bg-green-700 text-white`;
export const BTN_OUTLINE = `${BTN_BASE} bg-white border border-blue-900 text-blue-900 hover:bg-blue-50`;
export const BTN_TOOL = `inline-flex items-center justify-center text-center leading-5 whitespace-nowrap [&>svg]:shrink-0 gap-1.5 px-3 py-1.5 border border-gray-300 rounded text-sm bg-white hover:bg-gray-50 transition-colors ${FOCUS} disabled:opacity-50 disabled:cursor-not-allowed`;
