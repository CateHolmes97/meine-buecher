/** Fehler, dessen Meldung direkt angezeigt werden kann (statt „Prüfe die Internetverbindung“). */
export class FriendlyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FriendlyError';
  }
}
