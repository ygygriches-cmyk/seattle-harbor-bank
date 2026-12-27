# SMS phone verification setup

New customer registrations require both email verification and SMS phone verification. SMS delivery uses Twilio Verify; the application does not generate or auto-approve local codes.

## Configure Twilio

1. Create or sign in to a Twilio account.
2. In the Twilio Console, create a Verify Service and enable SMS as a verification channel.
3. Copy the Account SID, Auth Token, and Verify Service SID.
4. Add these values as server-side environment variables in Vercel (and in `.env.local` for local testing):
   - `TWILIO_ACCOUNT_SID`
   - `TWILIO_AUTH_TOKEN`
   - `TWILIO_VERIFY_SERVICE_SID`
5. Redeploy after setting the variables. Never add real credentials to GitHub or expose them with a `NEXT_PUBLIC_` prefix.

## Apply the database migration

Deploy the migration before using the updated application:

```bash
npx prisma migrate deploy
```

Then regenerate the Prisma client and build:

```bash
npx prisma generate
npm run build
```

The migration adds `phoneVerifiedAt` and `phoneVerificationRequired` to `User`. Existing accounts are not retroactively marked as phone-verified; the new requirement applies to accounts created through the updated registration flow.

## Registration behavior

- Registration sends an SMS verification through Twilio Verify and an email verification link.
- The six-digit code is checked by Twilio; codes are not stored or logged by this application.
- The account remains pending until both email and phone verification are complete.
- Login and session checks reject accounts whose required phone verification is incomplete.
- Without all three Twilio environment variables, new registrations fail closed with a provider-not-configured response. No fake code or automatic verification is used.
