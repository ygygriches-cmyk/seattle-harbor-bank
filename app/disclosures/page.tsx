import LegalPage from "@/components/LegalPage";

export default function DisclosuresPage() {
  return <LegalPage title="Important disclosures" summary="Seattle Harbor Bank is a demonstration brand in this application. It is not represented as a chartered or insured bank, and no real financial services are connected." sections={[
    { title: "Sample funds and activity", body: "All account balances, including the illustrative $800,000 opening balance, deposits, credits, debits, transfers, payments, withdrawals, statements, savings values, and cards are simulated. No real money is held, received, paid, or moved." },
    { title: "No deposit insurance or card network", body: "This demo is not a bank and is not FDIC-insured. No card is issued by a card network. Any sample account number, card number, transaction reference, rate, or routing-like information is fictional and should not be used for financial activity." },
    { title: "Sample testimonials and claims", body: "Any customer quotations or service claims on the marketing pages are identified as sample content and do not represent verified customer reviews or operating capabilities." },
    { title: "Before launch", body: "A real financial provider must confirm its legal name, charter, insurance status, licenses, product terms, rates, fees, privacy notices, complaint channels, and required federal and state disclosures before publishing customer-facing claims." },
  ]} />;
}
