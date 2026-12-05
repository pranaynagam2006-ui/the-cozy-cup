import { StorySection } from "@/components/commerce/StorySection";
import { ExperienceIntro } from "@/components/3d/ExperienceIntro";

export const metadata = {
  title: "Our Story | The Cozy Cup",
  description: "A neighborhood coffee place for everyday rituals and unhurried moments.",
};

export default function StoryPage() {
  return (
    <div className="py-8">
      <ExperienceIntro
        label="A tactile preview"
        title="A closer look at the coffee ritual."
        description="A good cup has a way of making a little room in the day. Take a look around and stay awhile."
      />
      <StorySection />
    </div>
  );
}
