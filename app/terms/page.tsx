import LegalPage from "@/components/LegalPage";

export default function TermsPage() {
  return <LegalPage title="Terms of use" summary="Seattle Harbor Bank here is a software demonstration, not an operating bank. These sample terms are informational only and have not received legal review." sections={[
    { title: "Demonstration only", body: "The website, account balances, transaction records, card details, savings rates, testimonials, contact details, and banking services shown here are illustrative. The $800,000 starting balance and all subsequent money movement are simulated. They are not deposits, credit, investment products, or payment instructions." },
    { title: "No account or financial service", body: "Using this demonstration does not open a real bank account, create a depositor relationship, issue a real card, or establish access to a financial institution. Do not use the sample account or routing details to send money." },
    { title: "No financial advice or guarantees", body: "Displayed rates, timelines, service claims, and balances are placeholders for interface demonstration and are not offers, guarantees, or financial advice. Any production service would need its own accurate disclosures and contractual terms." },
    { title: "Responsible production use", body: "An operator must replace this sample text with reviewed terms, confirm its legal identity and licensing, implement customer support and dispute processes, and complete security and regulatory reviews before public financial use." },
  ]} />;
}
