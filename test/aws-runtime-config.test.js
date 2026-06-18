import { describe, expect, it, vi } from "vitest";

import { getAwsClientConfig } from "@/lib/aws/runtime-config";

function clearAwsCredentialEnv() {
  vi.stubEnv("AWS_ACCESS_KEY_ID", "");
  vi.stubEnv("AWS_SECRET_ACCESS_KEY", "");
  vi.stubEnv("AWS_SESSION_TOKEN", "");
  vi.stubEnv("AWS_EXECUTION_ENV", "");
  vi.stubEnv("AWS_CONTAINER_CREDENTIALS_RELATIVE_URI", "");
  vi.stubEnv("AWS_CONTAINER_CREDENTIALS_FULL_URI", "");
  vi.stubEnv("AWS_WEB_IDENTITY_TOKEN_FILE", "");
}

describe("AWS runtime config", () => {
  it("uses explicit app credentials from environment variables", async () => {
    clearAwsCredentialEnv();
    vi.stubEnv("AWS_ACCESS_KEY_ID", "app-key");
    vi.stubEnv("AWS_SECRET_ACCESS_KEY", "app-secret");
    vi.stubEnv("AWS_SESSION_TOKEN", "app-session");

    const config = getAwsClientConfig();

    expect(config.credentials).toEqual({
      accessKeyId: "app-key",
      secretAccessKey: "app-secret",
      sessionToken: "app-session",
    });
  });

  it("does not fall through to local shared profiles", async () => {
    clearAwsCredentialEnv();

    const config = getAwsClientConfig();

    await expect(config.credentials()).rejects.toMatchObject({
      name: "AwsAppCredentialsMissingError",
    });
  });

  it("allows AWS runtime credential providers", () => {
    clearAwsCredentialEnv();
    vi.stubEnv("AWS_EXECUTION_ENV", "AWS_Lambda_nodejs22.x");

    expect(getAwsClientConfig()).not.toHaveProperty("credentials");
  });
});
