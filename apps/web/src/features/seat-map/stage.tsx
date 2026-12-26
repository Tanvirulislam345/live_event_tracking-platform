/** Shows where the front is. The light falls on the first rows. */
export function Stage() {
  return (
    <div className="relative mx-auto max-w-3xl text-center font-semibold">
      <p className="relative z-10 rounded-b-[50%_100%] bg-brand pt-3 pb-5 text-ink">Stage</p>
      <div
        aria-hidden
        className="mx-auto -mt-4 h-10 lg:h-14 bg-linear-to-b from-brand/45 to-transparent [clip-path:polygon(6%_0,94%_0,100%_100%,0_100%)]"
      />
    </div>
  );
}
