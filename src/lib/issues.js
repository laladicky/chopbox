export const ORDER_ISSUE_TYPES = [
  "wrong_item",
  "missing_item",
  "not_delivered",
  "poor_quality",
  "other",
];

export const ORDER_ISSUE_STATUSES = [
  "open",
  "in_review",
  "resolved",
  "rejected",
];

export const ACTIVE_ORDER_ISSUE_STATUSES = new Set(["open", "in_review"]);

export function isActiveOrderIssue(issue) {
  return ACTIVE_ORDER_ISSUE_STATUSES.has(issue?.status);
}

export function formatIssueType(value) {
  if (value === "wrong_item") return "Wrong item";
  if (value === "missing_item") return "Missing item";
  if (value === "not_delivered") return "Not delivered";
  if (value === "poor_quality") return "Poor quality";
  if (value === "other") return "Other";
  return value || "Issue";
}

export function formatIssueStatus(value) {
  if (value === "in_review") return "In review";
  if (value === "resolved") return "Resolved";
  if (value === "rejected") return "Rejected";
  return "Open";
}

export function latestOrderIssueForOrder(issues, orderId) {
  return (issues ?? [])
    .filter((issue) => issue.order_id === orderId)
    .sort((left, right) => new Date(right.created_at ?? 0).getTime() - new Date(left.created_at ?? 0).getTime())[0] ?? null;
}

