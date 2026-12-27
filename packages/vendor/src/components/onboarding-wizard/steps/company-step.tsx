import { Heading, Input } from "@medusajs/ui";
import i18n from "i18next";
import { useTranslation } from "react-i18next";
import * as z from "zod";

import {
  FormExtensionZone,
  useExtendableForm,
} from "@mercurjs/dashboard-shared";

import { Form } from "@components/common/form";
import { StepActions } from "./step-actions";
import { StepProps } from "./types";

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const upperTrim = (v: string) => v.trim().toUpperCase();

const CompanyStepSchema = z.object({
  pan: z
    .string()
    .transform(upperTrim)
    .pipe(
      z.string().regex(PAN_REGEX, i18n.t("onboarding.wizard.company.panInvalid")),
    ),
  gstin: z
    .string()
    .transform(upperTrim)
    .pipe(
      z
        .string()
        .regex(GSTIN_REGEX, i18n.t("onboarding.wizard.company.gstinInvalid")),
    ),
  cin: z.string().optional(),
  corporate_name: z.string().optional(),
  registration_number: z.string().optional(),
  tax_id: z.string().optional(),
});

type CompanyStepValues = z.infer<typeof CompanyStepSchema>;

type CompanyStepProps = StepProps<CompanyStepValues & {
  additional_data?: Record<string, unknown>;
}>;

export const CompanyStep = ({
  onSubmit,
  onSkip,
  isLast,
  isPending,
}: CompanyStepProps) => {
  const { t } = useTranslation();

  const form = useExtendableForm({
    schema: CompanyStepSchema,
    model: "seller",
    zone: "onboarding",
    tab: "company",
    defaultValues: {
      pan: "",
      gstin: "",
      cin: "",
      corporate_name: "",
      registration_number: "",
      tax_id: "",
    },
  });

  const handleSubmit = form.handleSubmit(async (data) => {
    await onSubmit(data);
  });

  return (
    <div className="flex flex-col gap-y-8">
      <Heading level="h2" className="text-ui-fg-base text-lg">
        {t("onboarding.wizard.company.title")}
      </Heading>

      <Form {...form}>
        <form onSubmit={handleSubmit} className="flex flex-col gap-y-6">
          <div className="flex flex-col gap-y-4">
            <Form.Field
              control={form.control}
              name="pan"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label>
                    {t("onboarding.wizard.company.pan")}
                  </Form.Label>
                  <Form.Control>
                    <Input
                      {...field}
                      autoComplete="off"
                      className="uppercase"
                      data-testid="onboarding-company-pan-input"
                    />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <Form.Field
              control={form.control}
              name="gstin"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label>
                    {t("onboarding.wizard.company.gstin")}
                  </Form.Label>
                  <Form.Control>
                    <Input
                      {...field}
                      autoComplete="off"
                      className="uppercase"
                      data-testid="onboarding-company-gstin-input"
                    />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <Form.Field
              control={form.control}
              name="cin"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label optional>
                    {t("onboarding.wizard.company.cin")}
                  </Form.Label>
                  <Form.Control>
                    <Input
                      {...field}
                      autoComplete="off"
                      className="uppercase"
                      data-testid="onboarding-company-cin-input"
                    />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <Form.Field
              control={form.control}
              name="corporate_name"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label optional>
                    {t("onboarding.wizard.company.corporateName")}
                  </Form.Label>
                  <Form.Control>
                    <Input {...field} />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <Form.Field
              control={form.control}
              name="registration_number"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label optional>
                    {t("onboarding.wizard.company.registrationNumber")}
                  </Form.Label>
                  <Form.Control>
                    <Input {...field} />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <Form.Field
              control={form.control}
              name="tax_id"
              render={({ field }) => (
                <Form.Item>
                  <Form.Label optional>
                    {t("onboarding.wizard.company.taxId")}
                  </Form.Label>
                  <Form.Control>
                    <Input {...field} />
                  </Form.Control>
                  <Form.ErrorMessage />
                </Form.Item>
              )}
            />
            <FormExtensionZone
              model="seller"
              zone="onboarding"
              tab="company"
              control={form.control}
            />
          </div>
          <StepActions onSkip={onSkip} isLast={isLast} isPending={isPending} />
        </form>
      </Form>
    </div>
  );
};
