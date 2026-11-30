export function shouldShowOpeningExperience(authChecked: boolean, hasSession: boolean): boolean {
  return authChecked && !hasSession;
}
