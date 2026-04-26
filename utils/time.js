export const getTimeAgo = (value) => {
  if (!value || value === "Just now") return "Just now";

  try {
    let isoString = String(value).replace(" ", "T");

    if (!isoString.includes("Z") && !isoString.includes("+")) {
      isoString += "Z";
    }

    const date = new Date(isoString);
    const time = date.getTime();

    if (!Number.isFinite(time)) return "";

    const diffMs = Date.now() - time;
    const diffMins = Math.max(0, Math.floor(diffMs / 60000));

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;

    return date.toLocaleDateString();
  } catch (_error) {
    return "Just now";
  }
};

export default getTimeAgo;
