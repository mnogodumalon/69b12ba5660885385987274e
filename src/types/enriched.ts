import type { Aufgaben, SchnelleAufgabenerfassung } from './app';

export type EnrichedAufgaben = Aufgaben & {
  aufgabe_kategorieName: string;
};

export type EnrichedSchnelleAufgabenerfassung = SchnelleAufgabenerfassung & {
  schnell_kategorieName: string;
};
