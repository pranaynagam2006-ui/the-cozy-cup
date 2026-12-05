import { MenuSection } from "@/components/commerce/MenuSection";
import { ExperienceIntro } from "@/components/3d/ExperienceIntro";

export const metadata = {
  title: "Menu | The Cozy Cup",
  description: "Explore the espresso bar, daily brews, and fresh bakes at The Cozy Cup.",
};

export default function MenuPage() {
  return (
    <div className="py-8">
      <ExperienceIntro
        label="Interactive menu preview"
        title="Explore the cup in three dimensions."
        description="Turn the 3D object, then browse espresso favorites, familiar brews, and fresh bakes from our kitchen."
      />
      <MenuSection />
    </div>
  );
}
