/**
 * English is the complete source language: every key the app uses must exist here. Conventions:
 * `src/Views/Translations/README.md`.
 */
import app from "./app.json";
import common from "./common.json";
import editor from "./editor.json";
import error from "./error.json";
import home from "./home.json";
import onboarding from "./onboarding.json";
import project from "./project.json";
import settings from "./settings.json";
import startup from "./startup.json";
import voice from "./voice.json";

export const en = { app, common, editor, error, home, onboarding, project, settings, startup, voice } as const;
