// The API sends times as "HH:MM:SS"; show them as "HH:MM".
export const formatTime = (value) =>
  typeof value === "string" ? value.slice(0, 5) : value;
