import { SceneShell } from "./SceneShell";

interface ExperienceIntroProps {
  label: string;
  title: string;
  description: string;
}

export function ExperienceIntro({
  label,
  title,
  description,
}: ExperienceIntroProps) {
  return (
    <section className="relative overflow-hidden border-b border-stone-900 bg-stone-950 py-10 sm:py-14">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="space-y-5 lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
            {label}
          </p>
          <h1 className="font-serif text-4xl font-semibold leading-tight text-stone-100 sm:text-5xl">
            {title}
          </h1>
          <p className="max-w-xl text-sm leading-7 text-stone-400 sm:text-base">
            {description}
          </p>
          <p className="text-xs text-stone-500">
            Drag the 3D object to explore, then take a closer look around the
            site.
          </p>
        </div>
        <div className="lg:col-span-7">
          <SceneShell compact />
        </div>
      </div>
    </section>
  );
}
