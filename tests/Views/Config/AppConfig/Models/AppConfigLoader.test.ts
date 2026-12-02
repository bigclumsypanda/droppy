import { describe, expect, it } from "vitest";

import { ConfigError } from "@/Views/Config/AppConfig/Errors/ConfigError";
import { AppConfigLoader } from "@/Views/Config/AppConfig/Models/AppConfigLoader";

describe("loadAppConfig", () => {
  it("rejects secret-looking frontend env variables", () => {
    expect(() => AppConfigLoader.load({ VITE_OPENAI_API_KEY: "sk-..." })).toThrow(ConfigError);
    expect(() => AppConfigLoader.load({ VITE_PROVIDER_TOKEN: "x" })).toThrow(/Refusing/);
  });

  it("rejects every VITE variable outside the explicit public allowlist", () => {
    expect(() => AppConfigLoader.validateFrontendEnv({ VITE_PUBLIC_FLAG: "true" })).toThrow(/VITE_PUBLIC_FLAG/);
  });
});
