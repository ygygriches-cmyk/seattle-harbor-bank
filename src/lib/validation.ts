import { z } from 'zod';
import { parsePhoneNumberFromString, type CountryCode } from 'libphonenumber-js';
import { isCountryCode, isLocaleCode } from './countries';
import { isValidAbaRouting, isValidPasswordStrength } from './crypto';

export const fieldErrorCodes = {
  required: 'validationRequired',
  email: 'validationEmail',
  passwordWeak: 'validationPasswordWeak',
  passwordMismatch: 'validationPasswordMismatch',
  phone: 'validationPhone',
  country: 'validationCountry',
  address: 'validationAddress',
  amount: 'validationAmount',
  routing: 'validationRouting',
  code: 'validationCode',
  text: 'validationText',
} as const;

export const passwordSchema = z.string().refine(isValidPasswordStrength, fieldErrorCodes.passwordWeak);

export const emailSchema = z
  .string()
  .trim()
  .max(254, fieldErrorCodes.email)
  .email(fieldErrorCodes.email)
  .transform((email) => email.toLowerCase());

export const countrySchema = z
  .string()
  .transform((c) => c.toUpperCase())
  .refine(isCountryCode, fieldErrorCodes.country);

export const languageSchema = z.custom<string>((value) => isLocaleCode(value), fieldErrorCodes.country);

export function normalizePhone(input: string, countryCode: string): string | null {
  try {
    const parsed = input.startsWith('+')
      ? parsePhoneNumberFromString(input)
      : parsePhoneNumberFromString(input, countryCode as CountryCode);
    return parsed?.isValid() ? parsed.number : null;
  } catch {
    return null;
  }
}

export function isValidPhoneForCountry(input: string, countryCode: string): boolean {
  return normalizePhone(input, countryCode) !== null;
}

export function isValidRoutingOrSandbox(input: string, isSandbox = false): boolean {
  const clean = input.replace(/\s+/g, '');
  if (isSandbox && /^SIM-[A-Z0-9-]{3,24}$/i.test(clean)) return true;
  return isValidAbaRouting(clean);
}

export const registrationSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, fieldErrorCodes.required)
      .max(120, fieldErrorCodes.text)
      .refine((v) => /^[\p{L}][\p{L}\s.'-]*$/u.test(v), fieldErrorCodes.text),
    email: emailSchema,
    phone: z.string().trim().min(5, fieldErrorCodes.phone).max(32, fieldErrorCodes.phone),
    phoneCountry: countrySchema.optional(),
    country: countrySchema,
    addressLine1: z.string().trim().min(3, fieldErrorCodes.address).max(160, fieldErrorCodes.text),
    addressLine2: z.string().trim().max(160, fieldErrorCodes.text).optional().default(''),
    city: z.string().trim().min(2, fieldErrorCodes.address).max(100, fieldErrorCodes.text),
    region: z.string().trim().max(100, fieldErrorCodes.text).optional().default(''),
    postalCode: z.string().trim().min(2, fieldErrorCodes.address).max(20, fieldErrorCodes.address),
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, {
      errorMap: () => ({ message: fieldErrorCodes.required }),
    }),
    language: languageSchema.default('en'),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['confirmPassword'], message: fieldErrorCodes.passwordMismatch });
    }
    const phoneCountry = data.phoneCountry || data.country;
    if (!isValidPhoneForCountry(data.phone, phoneCountry)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['phone'], message: fieldErrorCodes.phone });
    }
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;

export function fieldErrorsFromZod(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? 'form');
    if (!out[key]) out[key] = issue.message.startsWith('validation') ? issue.message : fieldErrorCodes.text;
  }
  return out;
}

export function cleanText(value: string, max = 500): string {
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max);
}
