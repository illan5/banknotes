// "Ana de la Cruz" is "Ana" and "de la Cruz"; "María José García" is "María José" and "García"
const PARTS = /^(.+?) ((?:(?:de|del|la|las|los|da|di|do|dos|van|von|der) )*(\S+))$/iu;

const initial = (word: string) => `${[...word][0].toLocaleUpperCase("es")}.`;

// The ready-made ways to show a name. Without a surname they all give the full name.
export const NAME_STYLES = {
  full: (name: string) => name,
  surname: (name: string) => {
    const [, given, surname] = name.match(PARTS) ?? [];
    return given ? `${initial(given)} ${surname}` : name;
  },
  given: (name: string) => {
    const [, given, , lastWord] = name.match(PARTS) ?? [];
    return given ? `${given} ${initial(lastWord)}` : name;
  },
};
export type NameStyle = keyof typeof NAME_STYLES;

export const isNameStyle = (value: unknown): value is NameStyle =>
  typeof value === "string" && Object.hasOwn(NAME_STYLES, value);

// The ready-made style that gives this display name, if there is one
export const findNameStyle = (name: string, displayName: string): NameStyle | undefined =>
  (Object.keys(NAME_STYLES) as NameStyle[]).find((style) => NAME_STYLES[style](name) === displayName);
