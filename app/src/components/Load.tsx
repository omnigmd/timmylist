// AREDL's loader (Load.tsx): a white ring spinning, 48px, centred in whatever holds it.
export function Load() {
  return (
    <div className="h-full w-full grid place-items-center">
      <div className="h-12 w-12 rounded-full border-4 border-white border-t-transparent animate-spin" aria-label="Loading" />
    </div>
  );
}

// AREDL's page loading screen (its router's defaultPendingComponent): the loader in a screen-tall box
export function PagePending() {
  return (
    <div className="w-full min-h-[calc(100vh-200px)] flex items-center justify-center">
      <Load />
    </div>
  );
}
