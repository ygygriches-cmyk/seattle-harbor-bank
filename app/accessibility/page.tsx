import LegalPage from "@/components/LegalPage";

export default function AccessibilityPage() {
  return <LegalPage title="Accessibility" summary="We aim to make this sample banking interface usable across screen sizes and assistive technologies. This page describes the demo's intent, not a certified accessibility audit." sections={[
    { title: "Design approach", body: "The interface uses semantic headings, labeled forms, keyboard-operable controls, visible focus styles, responsive layouts, and accessible names for icon-only controls where implemented. Color is not intended to be the only way to convey essential status." },
    { title: "Known limitations", body: "This demonstration has not been tested against every browser, assistive technology, accessibility standard, or user need. Charts, animations, dialogs, and interactive controls may have limitations. Please report any barrier using the Contact page." },
    { title: "Ongoing improvements", body: "Before production, conduct an independent accessibility review, test with people who use assistive technologies, add remediation and support processes, and publish an accessibility contact and status." },
  ]} />;
}
