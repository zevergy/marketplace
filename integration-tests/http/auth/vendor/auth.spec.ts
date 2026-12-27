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
        })
    },
})