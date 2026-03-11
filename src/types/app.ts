// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Kategorien {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kategorie_name?: string;
    kategorie_beschreibung?: string;
    kategorie_farbe?: LookupValue;
  };
}

export interface Aufgaben {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    aufgabe_titel?: string;
    aufgabe_beschreibung?: string;
    aufgabe_kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    aufgabe_faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    aufgabe_prioritaet?: LookupValue;
    aufgabe_erledigt?: boolean;
    aufgabe_notizen?: string;
  };
}

export interface SchnelleAufgabenerfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    schnell_titel?: string;
    schnell_kategorie?: string; // applookup -> URL zu 'Kategorien' Record
    schnell_faelligkeitsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    schnell_prioritaet?: LookupValue;
  };
}

export const APP_IDS = {
  KATEGORIEN: '69b12b8d1dca96190c57f814',
  AUFGABEN: '69b12b913630c92b977a13d2',
  SCHNELLE_AUFGABENERFASSUNG: '69b12b92a19cc58fe061e891',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  kategorien: {
    kategorie_farbe: [{ key: "rot", label: "Rot" }, { key: "blau", label: "Blau" }, { key: "gruen", label: "Grün" }, { key: "gelb", label: "Gelb" }, { key: "orange", label: "Orange" }, { key: "lila", label: "Lila" }, { key: "grau", label: "Grau" }],
  },
  aufgaben: {
    aufgabe_prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }, { key: "sehr_hoch", label: "Sehr hoch" }],
  },
  schnelle_aufgabenerfassung: {
    schnell_prioritaet: [{ key: "niedrig", label: "Niedrig" }, { key: "mittel", label: "Mittel" }, { key: "hoch", label: "Hoch" }, { key: "sehr_hoch", label: "Sehr hoch" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'kategorien': {
    'kategorie_name': 'string/text',
    'kategorie_beschreibung': 'string/textarea',
    'kategorie_farbe': 'lookup/select',
  },
  'aufgaben': {
    'aufgabe_titel': 'string/text',
    'aufgabe_beschreibung': 'string/textarea',
    'aufgabe_kategorie': 'applookup/select',
    'aufgabe_faelligkeitsdatum': 'date/date',
    'aufgabe_prioritaet': 'lookup/select',
    'aufgabe_erledigt': 'bool',
    'aufgabe_notizen': 'string/textarea',
  },
  'schnelle_aufgabenerfassung': {
    'schnell_titel': 'string/text',
    'schnell_kategorie': 'applookup/select',
    'schnell_faelligkeitsdatum': 'date/date',
    'schnell_prioritaet': 'lookup/select',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateKategorien = StripLookup<Kategorien['fields']>;
export type CreateAufgaben = StripLookup<Aufgaben['fields']>;
export type CreateSchnelleAufgabenerfassung = StripLookup<SchnelleAufgabenerfassung['fields']>;