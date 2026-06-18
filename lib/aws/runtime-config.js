import { NodeHttpHandler } from "@smithy/node-http-handler";

export class AwsAppCredentialsMissingError extends Error {
  constructor() {
    super(
      [
        "AWS app credentials are not configured.",
        "Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY in .env.local or deployment secrets.",
      ].join(" ")
    );
    this.name = "AwsAppCredentialsMissingError";
  }
}

export function getAwsRegion() {
  return process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? "us-east-1";
}

function staticCredentialsFromEnv() {
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

  if (!accessKeyId || !secretAccessKey) {
    return null;
  }

  return {
    accessKeyId,
    secretAccessKey,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  };
}

function hasAwsRuntimeCredentialsProvider() {
  return Boolean(
    process.env.AWS_EXECUTION_ENV ||
      process.env.AWS_CONTAINER_CREDENTIALS_RELATIVE_URI ||
      process.env.AWS_CONTAINER_CREDENTIALS_FULL_URI ||
      process.env.AWS_WEB_IDENTITY_TOKEN_FILE
  );
}

function awsTimeoutMs(name, fallback) {
  const value = Number(process.env[name]);

  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export function getAwsClientConfig() {
  const credentials = staticCredentialsFromEnv();
  const config = {
    region: getAwsRegion(),
    maxAttempts: 3,
    // Static shells now read catalog data during dev/build. Keep AWS failures
    // bounded so Next does not appear stuck at "Compiling / ..." for ages.
    requestHandler: new NodeHttpHandler({
      connectionTimeout: awsTimeoutMs("AWS_CONNECTION_TIMEOUT_MS", 1500),
      requestTimeout: awsTimeoutMs("AWS_REQUEST_TIMEOUT_MS", 5000),
    }),
  };

  if (credentials) {
    return {
      ...config,
      credentials,
    };
  }

  if (hasAwsRuntimeCredentialsProvider()) {
    return config;
  }

  return {
    ...config,
    credentials: async () => {
      throw new AwsAppCredentialsMissingError();
    },
  };
}
