import { BTN_PRIMARY as P, BTN_DANGER as D, BTN_SUCCESS as S, BTN_OUTLINE as O, BTN_TOOL as T } from "../EBupot/ui";
// Gaya bersama E-Faktur = gaya E-Bupot (satu sumber, tidak menduplikasi).
export * from "../EBupot/ui";
export const TH = "px-3 py-2 text-left font-medium whitespace-nowrap";
export const MENU_ITEM = "w-full text-left px-3 py-2 text-sm hover:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed disabled:hover:bg-transparent";

// Penyelarasan tombol E-Faktur: isi (ikon + teks) selalu tepat di tengah, baik tombol <button> maupun tautan <a>.
const CENTER = "justify-center text-center leading-5 whitespace-nowrap [&>svg]:shrink-0";
export const BTN_PRIMARY = `${P} ${CENTER}`;
export const BTN_DANGER = `${D} ${CENTER}`;
export const BTN_SUCCESS = `${S} ${CENTER}`;
export const BTN_OUTLINE = `${O} ${CENTER}`;
export const BTN_TOOL = `${T} ${CENTER}`;
