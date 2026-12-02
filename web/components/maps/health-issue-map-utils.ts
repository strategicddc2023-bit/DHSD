export type AreaIssueSummary = {
  count: number;
  dominantIssue: string;
  issueCounts: Map<string, number>;
};

export function summarizeHealthIssuesByArea<T extends { issue: string }>(
  records: T[],
  keyOf: (record: T) => string
) {
  const summaries = new Map<string, AreaIssueSummary>();

  records.forEach((record) => {
    const key = keyOf(record);
    const issue = record.issue.trim();
    if (!key || !issue) return;

    const summary = summaries.get(key) ?? {
      count: 0,
      dominantIssue: issue,
      issueCounts: new Map<string, number>(),
    };
    const issueCount = (summary.issueCounts.get(issue) ?? 0) + 1;
    summary.count += 1;
    summary.issueCounts.set(issue, issueCount);

    const dominantCount = summary.issueCounts.get(summary.dominantIssue) ?? 0;
    if (
      issueCount > dominantCount
      || (issueCount === dominantCount && issue.localeCompare(summary.dominantIssue, "th") < 0)
    ) {
      summary.dominantIssue = issue;
    }
    summaries.set(key, summary);
  });

  return summaries;
}

export function mapColorWithOpacity(hex: string, opacity: number) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

export function mapOpacityForCount(count: number, max: number) {
  if (count <= 0 || max <= 0) return 0.12;
  const ratio = count / max;
  if (ratio >= 0.75) return 0.86;
  if (ratio >= 0.5) return 0.7;
  if (ratio >= 0.25) return 0.54;
  return 0.38;
}

export function topHealthIssuesLabel(summary: AreaIssueSummary | undefined) {
  if (!summary) return "ไม่มีข้อมูล";
  return [...summary.issueCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th"))
    .slice(0, 3)
    .map(([issue, count]) => `${issue}: ${count.toLocaleString("th-TH")}`)
    .join("<br/>");
}
