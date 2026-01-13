import emptyEntriesUrl from "../../assets/empty-entries.svg";

const NOTHING_FOUND_IMAGE = "/nothing-found.jpg";

type EmptySearchStateProps = {
  message: string;
  /** Optional image (e.g. /nothing-found.jpg). Defaults to empty-entries.svg when omitted. */
  imageSrc?: string;
};

export function EmptySearchState({ message, imageSrc = emptyEntriesUrl }: EmptySearchStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center sm:py-16">
      <img src={imageSrc} alt="" className="h-24 w-auto opacity-90 sm:h-28 object-contain" />
      <p className="mt-6 text-lg font-semibold text-slate-900 sm:text-xl">{message}</p>
    </div>
  );
}

/** Use for empty server or profile list / no-results states with the shared nothing-found image. */
export function NothingFoundState({ message }: { message: string }) {
  return <EmptySearchState message={message} imageSrc={NOTHING_FOUND_IMAGE} />;
}
