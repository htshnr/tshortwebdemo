export function isAwsAvailabilityError(error) {
  const name = error?.name ?? error?.Code ?? error?.code;
  const status = error?.$metadata?.httpStatusCode;

  return (
    name === "ExpiredTokenException" ||
    name === "ExpiredToken" ||
    name === "AwsAppCredentialsMissingError" ||
    name === "UnrecognizedClientException" ||
    name === "InvalidClientTokenId" ||
    name === "CredentialsProviderError" ||
    name === "AccessDeniedException" ||
    name === "ResourceNotFoundException" ||
    status === 400 ||
    status === 401 ||
    status === 403
  );
}

// Keep API responses/logs useful without exposing full AWS exception objects.
export function describeAwsError(error) {
  const name = error?.name ?? error?.Code ?? error?.code ?? "AWSUnavailable";

  return {
    name,
    status: error?.$metadata?.httpStatusCode,
    message: error?.message,
  };
}

export function logAwsServiceError(scope, error) {
  console.error(`[trueshort:${scope}] AWS request failed.`, describeAwsError(error));
}
