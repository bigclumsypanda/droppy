/**
 * Mirrors `commands::update::UpdateInstallMode`: replaced in place, installed behind the administrator prompt, or not
 * installable from inside the app (development build, unknown packaging).
 */
export type AppUpdateInstallMode = "automatic" | "elevated" | "manual";
