import { LandingPage } from "~/components/landing/LandingPage";
import { env } from "~/env";

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Yappr",
  applicationCategory: "EducationalApplication",
  operatingSystem: "Web",
  url: env.NEXT_PUBLIC_APP_URL,
  description:
    "AI speaking coach that helps people practice speaking confidently in real-life scenarios with instant fluency, grammar, clarity, and filler-word feedback.",
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingPage />
    </>
  );
}
