const focus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-1";
const base = `inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${focus}`;

export const primaryButton = `${base} bg-blue-600 text-white hover:bg-blue-700`;
export const secondaryButton = `${base} border border-gray-200 bg-white text-gray-700 hover:bg-gray-50`;
export const dangerButton = `${base} bg-red-600 text-white hover:bg-red-700`;
export const iconButton = `inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 hover:text-gray-800 disabled:cursor-not-allowed disabled:opacity-40 ${focus}`;
export const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-normal text-gray-900 placeholder:text-gray-500 focus:border-transparent focus:outline-none focus:ring-2 focus:ring-blue-500";
export const cardClass = "rounded-xl border border-gray-200 bg-white shadow-sm";
