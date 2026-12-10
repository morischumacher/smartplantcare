// Alle Texte der Web-App in Deutsch und Englisch (Mo’s Standard M9). `de` ist die Quelle der Struktur; `en` muss
// dieselben Schlüssel haben (TypeScript + tools/i18n.test). App-Namen und „momacher“ werden nicht übersetzt.
// Platzhalter: {name} – ersetzt durch fmt().

const de = {
  app: { name: "Plant Care", description: "Feuchte, Licht und Gießempfehlungen für deine Zimmerpflanzen" },
  nav: {
    plants: "Pflanzen",
    species: "Arten",
    settings: "Einstellungen",
    plant: "Pflanze",
    main: "Hauptnavigation",
    signOut: "Abmelden",
    refresh: "Aktualisieren",
    language: "Sprache",
  },
  live: {
    refreshing: "Aktualisiere …",
    pull: "Zum Aktualisieren ziehen",
    release: "Loslassen zum Aktualisieren",
  },
  loader: { default: "Lädt …", plants: "Pflanzen werden geladen …", plant: "Pflanze wird geladen …" },
  login: {
    title: "Anmelden",
    welcome: "Willkommen zurück",
    tagline: "Bodenfeuchte, Licht und Raumklima deiner Pflanzen – und wann sie Wasser brauchen.",
    email: "E-Mail",
    password: "Passwort",
    submit: "Anmelden",
    submitting: "Anmelden …",
    failed: "E-Mail oder Passwort falsch.",
  },
  notFound: {
    title: "Nicht gefunden",
    text: "Diese Seite gibt es nicht (mehr) – vielleicht wurde die Pflanze gelöscht.",
    back: "Zur Übersicht",
  },
  errorPage: {
    title: "Das hat nicht geklappt",
    text: "Die Daten konnten nicht geladen werden. Prüfe die Internetverbindung und versuch es noch einmal.",
    retry: "Nochmal versuchen",
  },
  passkey: {
    signIn: "Mit Passkey anmelden",
    signingIn: "Passkey wird geprüft …",
    or: "oder mit Passwort",
    failed: "Anmeldung mit Passkey hat nicht geklappt. Ist auf diesem Gerät ein Passkey für Plant Care gespeichert?",
    setupTitle: "Passkey",
    setupText: "Mit einem Passkey meldest du dich per Face ID oder Touch ID an – ohne Passwort, sicher gegen Phishing. Er gilt nur für plantcare.momacher.com.",
    setup: "Passkey einrichten",
    settingUp: "Passkey wird eingerichtet …",
    done: "Passkey eingerichtet",
    setupFailed: "Passkey konnte nicht eingerichtet werden.",
  },
  common: { notSignedIn: "Nicht angemeldet", error: "Fehler" },
};

export type Messages = typeof de;
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

const en: Shape<Messages> = {
  app: { name: "Plant Care", description: "Moisture, light and watering advice for your houseplants" },
  nav: {
    plants: "Plants",
    species: "Species",
    settings: "Settings",
    plant: "Plant",
    main: "Main navigation",
    signOut: "Sign out",
    refresh: "Refresh",
    language: "Language",
  },
  live: {
    refreshing: "Refreshing …",
    pull: "Pull to refresh",
    release: "Release to refresh",
  },
  loader: { default: "Loading …", plants: "Loading plants …", plant: "Loading plant …" },
  login: {
    title: "Sign in",
    welcome: "Welcome back",
    tagline: "Soil moisture, light and room climate of your plants – and when they need water.",
    email: "Email",
    password: "Password",
    submit: "Sign in",
    submitting: "Signing in …",
    failed: "Wrong email or password.",
  },
  notFound: {
    title: "Not found",
    text: "This page doesn't exist (any more) – maybe the plant was deleted.",
    back: "Back to overview",
  },
  errorPage: {
    title: "That didn't work",
    text: "The data couldn't be loaded. Check your internet connection and try again.",
    retry: "Try again",
  },
  passkey: {
    signIn: "Sign in with passkey",
    signingIn: "Checking passkey …",
    or: "or with password",
    failed: "Signing in with a passkey didn't work. Is a passkey for Plant Care saved on this device?",
    setupTitle: "Passkey",
    setupText: "With a passkey you sign in with Face ID or Touch ID – no password, safe against phishing. It only works on plantcare.momacher.com.",
    setup: "Set up passkey",
    settingUp: "Setting up passkey …",
    done: "Passkey set up",
    setupFailed: "The passkey couldn't be set up.",
  },
  common: { notSignedIn: "Not signed in", error: "Error" },
};

export const MESSAGES = { de: de as Shape<Messages>, en } as const;
