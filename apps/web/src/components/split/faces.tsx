import { ME, type SplitPerson } from '@repo/types';

/** Me in Lemon, then each person in the next pastel, as the boards draw them. */
const FACES = ['lilac', 'mint', 'peach', 'sky', 'coral', 'aqua'] as const;

export function faceColor(people: readonly SplitPerson[], key: string): string {
  if (key === ME) return 'var(--color-lemon)';
  const at = Math.max(0, people.findIndex((person) => person.key === key) - 1);
  return `var(--color-${FACES[at % FACES.length]})`;
}

export function Face({ people, person, size = 44 }: { people: readonly SplitPerson[]; person: SplitPerson; size?: number }) {
  return (
    <span aria-hidden="true" className="split-face" style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: faceColor(people, person.key) }}>
      {person.name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** The faces on an item, overlapping as the boards draw them. */
export function FaceStack({ people, keys }: { people: readonly SplitPerson[]; keys: readonly string[] }) {
  return (
    <span className="split-stack" aria-label={people.filter((person) => keys.includes(person.key)).map((person) => person.name).join(', ')}>
      {people
        .filter((person) => keys.includes(person.key))
        .map((person) => (
          <Face key={person.key} people={people} person={person} size={26} />
        ))}
    </span>
  );
}
