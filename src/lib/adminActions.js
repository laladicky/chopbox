// Which admin roles the database lets run each action. Keep this in step with the admin_* functions:
// supabase/activation/super_admin_actions.sql opens the "admin" only ones to super admins.
const ADMIN_ONLY = ["admin"];
const ANY_ADMIN = ["admin", "super_admin"];

const ACTION_ROLES = {
  cancelOrder: ANY_ADMIN,
  refundOnTheWay: ADMIN_ONLY,
  releaseRider: ADMIN_ONLY,
  messageStudent: ADMIN_ONLY,
  updateComplaint: ADMIN_ONLY,
};

export const canRun = (action, role) => ACTION_ROLES[action].includes(role);
export const hasLockedActions = (role) => Object.keys(ACTION_ROLES).some((action) => !canRun(action, role));
