export function passwordValidationMessage(value) {
  const nextPassword = String(value ?? "");

  if (nextPassword.length < 8) {
    return "Password must be at least 8 characters.";
  }

  if (!/\d/.test(nextPassword)) {
    return "Password must include at least one number.";
  }

  if (!/[^A-Za-z0-9]/.test(nextPassword)) {
    return "Password must include at least one symbol.";
  }

  return "";
}

export function validatePassword(value) {
  const message = passwordValidationMessage(value);

  if (message) {
    throw new Error(message);
  }

  return String(value ?? "");
}
