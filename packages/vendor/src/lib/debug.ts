type ViteMeta = ImportMeta & { env?: { DEV?: boolean } }

const STORAGE_KEY = "mercur_debug"

// Always on in dev builds. In any build, run
// localStorage.setItem("mercur_debug", "1") for every scope, or
// localStorage.setItem("mercur_debug", "onboarding,auth") for some, then reload.
const isEnabled = (scope: string) => {
  if ((import.meta as ViteMeta).env?.DEV) {
    return true
  }
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    if (!value) {
      return false
    }
    return value === "1" || value.split(",").includes(scope)
  } catch {
    return false
  }
}

export const debug = (scope: string, message: string, data?: unknown) => {
  if (!isEnabled(scope)) {
    return
  }
  console.debug(`[${scope}] ${message}`, data ?? "")
}
