import { VisitHoursSection } from "@/components/commerce/VisitHoursSection";
import { ExperienceIntro } from "@/components/3d/ExperienceIntro";

export const metadata = {
  title: "Visit | The Cozy Cup",
  description: "Find The Cozy Cup in Indiranagar, Bengaluru, and plan your visit.",
};

export default function VisitPage() {
  return (
    <div className="py-8">
      <ExperienceIntro
        label="Visit the experience"
        title="Your next coffee is closer than you think."
        description="Find our address, opening hours, and contact details, then come by for a cup."
      />
      <VisitHoursSection />
    </div>
  );
}
