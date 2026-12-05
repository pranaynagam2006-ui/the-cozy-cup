import { ReservationSection } from "@/components/commerce/ReservationSection";
import { ExperienceIntro } from "@/components/3d/ExperienceIntro";

export const metadata = {
  title: "Reserve | The Cozy Cup",
  description: "Request a table at The Cozy Cup in Indiranagar, Bengaluru.",
};

export default function ReservationsPage() {
  return (
    <div className="py-8">
      <ExperienceIntro
        label="Interactive reservation experience"
        title="Choose a seat for your coffee moment."
        description="Find a place to settle in, then send us a table request. Our team will confirm your reservation shortly."
      />
      <ReservationSection />
    </div>
  );
}
