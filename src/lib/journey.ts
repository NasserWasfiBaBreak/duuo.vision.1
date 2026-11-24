// How the client filled in their quote, shown on the summary to highlight how little typing it took.
export interface JourneyStats {
  seconds: number | null;
  typedCount: number;
  autoFilledCount: number;
  recordCheckedAutomatically: boolean;
}

export function formatDuration(seconds: number) {
  if (seconds < 60) return `${seconds} seconds`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes} min ${rest} s` : `${minutes} min`;
}
