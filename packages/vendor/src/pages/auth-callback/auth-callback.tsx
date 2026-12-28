import { useEffect, useRef, useState } from "react"
import { Button, Text } from "@medusajs/ui"
import { useTranslation } from "react-i18next"
import { Link, useNavigate, useSearchParams } from "react-router-dom"

import AvatarBox from "@components/common/logo-box/avatar-box"
import { AuthLayout } from "@components/layout/auth-layout"
import { useCompleteGoogleSignIn } from "@hooks/api"
import { debug } from "@lib/debug"

type TokenPayload = {
  actor_id?: string
  user_metadata?: { email?: string }
}

const readToken = (token: string): TokenPayload => {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")
    return JSON.parse(atob(part)) as TokenPayload
  } catch {
    return {}
  }
}

export const AuthCallbackPage = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)
  const { mutateAsync } = useCompleteGoogleSignIn()

  useEffect(() => {
    if (started.current) {
      return
    }
    started.current = true

    const params = Object.fromEntries(searchParams.entries())
    if (!params.code) {
      // Never render URL text: anyone can craft /auth/callback?error=<text>.
      // The log omits values like state.
      debug("auth-callback", "no code in callback", {
        error: params.error,
        params: Object.keys(params),
      });
      setError(t("login.google.failed"))
      return
    }

    mutateAsync(params)
      .then(({ token }) => {
        const payload = readToken(token)
        // Onboarding and store-select read the email from router state and
        // bounce to /login without it.
        const next = payload.actor_id ? "/store-select" : "/onboarding"
        debug("auth-callback", `signed in, going to ${next}`);
        navigate(next, {
          replace: true,
          state: { email: payload.user_metadata?.email },
        })
      })
      .catch((e: Error) => {
        debug("auth-callback", "sign-in failed", e);
        setError(e.message || t("login.google.failed"))
      })
  }, [mutateAsync, navigate, searchParams, t])

  return (
    <AuthLayout>
      <AvatarBox />
      <div className="mt-6 flex flex-col items-center gap-y-4">
        {error ? (
          <>
            <Text size="small" className="text-ui-fg-error">
              {error}
            </Text>
            <Button size="small" variant="secondary" asChild>
              <Link to="/login">{t("login.google.backToLogin")}</Link>
            </Button>
          </>
        ) : (
          <Text size="small" className="text-ui-fg-subtle">
            {t("login.google.signingIn")}
          </Text>
        )}
      </div>
    </AuthLayout>
  )
}
