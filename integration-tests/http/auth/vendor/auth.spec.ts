import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { VALID_REGISTRATION_VERIFICATION } from "../../../helpers/registration-verification"

jest.setTimeout(50000)

medusaIntegrationTestRunner({
    testSuite: ({ api }) => {
        describe("Vendor - Auth", () => {
            it("should create a seller", async () => {
                const email = "seller@test.com"
                const password = "somepassword"

                // Register auth identity via /auth/member/emailpass/register
                // (vendor routes authenticate the "member" actor type).
                const registerResponse = await api.post(
                    `/auth/member/emailpass/register`,
                    {
                        email,
                        password,
                    }
                )

                expect(registerResponse.status).toEqual(200)
                const { token } = registerResponse.data

                // Create seller using the token
                const response = await api.post(
                    `/vendor/sellers`,
                    {
                        name: "Test Seller",
                        email: email,
                        member_email: email,
                        currency_code: "usd",
                        verification: VALID_REGISTRATION_VERIFICATION,
                    },
                    {
                        headers: {
                            authorization: `Bearer ${token}`,
                        },
                    }
                )

                expect(response.status).toEqual(201)
                expect(response.data.seller).toEqual(
                    expect.objectContaining({
                        name: "Test Seller",
                        handle: "test-seller",
                        email: email,
                    })
                )
            })

            it("keeps emailpass sign-in working across registration, onboarding and re-login", async () => {
                const email = "relogin@test.com"
                const password = "somepassword"

                const registerResponse = await api.post(
                    `/auth/member/emailpass/register`,
                    { email, password }
                )
                expect(registerResponse.status).toEqual(200)
                const registerHeaders = {
                    headers: {
                        authorization: `Bearer ${registerResponse.data.token}`,
                    },
                }

                const beforeOnboarding = await api.get(
                    `/vendor/sellers`,
                    registerHeaders
                )
                expect(beforeOnboarding.status).toEqual(200)
                expect(beforeOnboarding.data.seller_members).toEqual([])
                expect(beforeOnboarding.data.count).toEqual(0)

                const created = await api.post(
                    `/vendor/sellers`,
                    {
                        name: "Relogin Seller",
                        email,
                        member_email: email,
                        currency_code: "usd",
                        verification: VALID_REGISTRATION_VERIFICATION,
                    },
                    registerHeaders
                )
                expect(created.status).toEqual(201)
                const sellerId = created.data.seller.id

                const loginResponse = await api.post(
                    `/auth/member/emailpass`,
                    { email, password }
                )
                expect(loginResponse.status).toEqual(200)
                const { token } = loginResponse.data

                const decoded = JSON.parse(
                    Buffer.from(token.split(".")[1], "base64url").toString()
                )
                expect(decoded.actor_type).toEqual("member")
                expect(decoded.actor_id).toEqual(expect.any(String))

                const sellers = await api.get(`/vendor/sellers`, {
                    headers: { authorization: `Bearer ${token}` },
                })
                expect(sellers.status).toEqual(200)
                expect(sellers.data.count).toEqual(1)
                expect(sellers.data.seller_members[0]).toEqual(
                    expect.objectContaining({
                        role_id: "role_seller_administration",
                        seller: expect.objectContaining({ id: sellerId }),
                    })
                )
            })

            // Google is not registered in the test config, so the callback
            // fails inside the auth module, the same path a failed Google
            // token exchange takes.
            describe("failed provider callback", () => {
                const SENTINEL_CODE = "sentinel-code-7f3a"
                const SENTINEL_STATE = "sentinel-state-9b2c"

                const callback = () =>
                    api
                        .get(
                            `/auth/member/google/callback?code=${SENTINEL_CODE}&state=${SENTINEL_STATE}`
                        )
                        .catch((e) => e.response)

                const nodeEnv = process.env.NODE_ENV

                afterEach(() => {
                    process.env.NODE_ENV = nodeEnv
                })

                it("returns only a generic 401 outside development", async () => {
                    const response = await callback()

                    expect(process.env.NODE_ENV).toEqual("test")
                    expect(response.status).toEqual(401)
                    expect(response.data).toEqual({
                        type: "unauthorized",
                        message: "Authentication failed",
                    })
                })

                it("returns the generic 401 in production", async () => {
                    process.env.NODE_ENV = "production"

                    const response = await callback()

                    expect(response.status).toEqual(401)
                    expect(response.data).toEqual({
                        type: "unauthorized",
                        message: "Authentication failed",
                    })
                })

                it("returns the real reason in development", async () => {
                    process.env.NODE_ENV = "development"

                    const response = await callback()

                    expect(response.status).toEqual(401)
                    expect(response.data.type).toEqual("unauthorized")
                    expect(response.data.message).not.toEqual("Authentication failed")
                    expect(response.data.message).toMatch(/google/i)
                })

                it.each(["test", "production", "development"])(
                    "never echoes the code or state (NODE_ENV=%s)",
                    async (env) => {
                        process.env.NODE_ENV = env

                        const response = await callback()
                        const body = JSON.stringify(response.data)

                        expect(response.status).toEqual(401)
                        expect(body).not.toContain(SENTINEL_CODE)
                        expect(body).not.toContain(SENTINEL_STATE)
                    }
                )

                it("leaves emailpass login failures unchanged", async () => {
                    const response = await api
                        .post(`/auth/member/emailpass`, {
                            email: "nobody@test.com",
                            password: "wrong-password",
                        })
                        .catch((e) => e.response)

                    expect(response.status).toEqual(401)
                    expect(response.data.message).toEqual("Invalid email or password")
                })
            })
        })
    },
})