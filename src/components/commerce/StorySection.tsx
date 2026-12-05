export function StorySection() {
  return (
    <section
      id="story"
      className="scroll-mt-20 border-t border-stone-900 bg-stone-950/70 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-400">
          A little about us
        </p>
        <h2 className="mt-3 font-serif text-3xl font-semibold text-stone-100 sm:text-4xl">
          Made for the everyday coffee ritual.
        </h2>
        <div className="rounded-3xl border border-stone-800 bg-stone-900/40 p-7 sm:p-10">
          <p className="max-w-3xl font-serif text-2xl leading-relaxed text-stone-200 sm:text-3xl">
            Some days call for a quick espresso. Others deserve a warm seat,
            something from the oven, and nowhere else to be.
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-stone-400">
            At The Cozy Cup, good coffee is an invitation to pause, catch up,
            and make a little space in the day. Drop by for a familiar favorite
            or stay for one more cup.
          </p>
        </div>
      </div>
    </section>
  );
}
