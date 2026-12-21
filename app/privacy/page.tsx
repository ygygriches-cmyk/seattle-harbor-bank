import LegalPage from "@/components/LegalPage";

export default function PrivacyPage() {
  return <LegalPage title="Privacy notice" summary="This is a demonstration application. Do not submit real financial, identity, or other sensitive personal information. This sample notice is not a substitute for reviewed legal disclosures." sections={[
    { title: "Information in this demo", body: "If you register, the demo stores the name, email address, phone number, password hash, optional contact details, profile photo, account preferences, sample transaction records, and card or beneficiary records you enter. Passwords are hashed before storage. The demo uses the configured local or hosted database and does not connect to a real bank ledger." },
    { title: "How information is used", body: "Information is used only to demonstrate registration, sign-in, profile management, simulated banking screens, and related features. Sample transfers, deposits, withdrawals, and card controls do not reach payment networks or move real funds." },
    { title: "Retention and deletion", body: "Demo records remain in the configured database until an administrator removes them or the database is reset. A production operator must publish retention periods, customer rights, data processors, and a verified privacy contact before collecting real customer data." },
    { title: "Production requirements", body: "Before real-world use, obtain legal and privacy review, provide a secure verified contact channel, assess applicable financial and privacy laws, establish retention and deletion controls, and connect only authorized infrastructure." },
  ]} />;
}
