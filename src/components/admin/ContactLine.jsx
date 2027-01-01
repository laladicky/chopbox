const nameOf = (person) => person.business_name || person.full_name || person.username || "Unnamed";

// One labelled row in an admin card: a person with a tap-to-call number, or plain text.
export default function ContactLine({ label, person, text, emptyText = "None" }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <dt className="text-zinc-500 dark:text-zinc-400">{label}</dt>
      <dd className="min-w-0 text-right font-semibold">
        {person ? (
          <>
            <span className="block break-words">{nameOf(person)}</span>
            {person.phone ? <a href={`tel:${person.phone}`} className="underline underline-offset-4">{person.phone}</a> : null}
          </>
        ) : text ?? emptyText}
      </dd>
    </div>
  );
}
