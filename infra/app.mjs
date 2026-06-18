#!/usr/bin/env bun

import * as cdk from "aws-cdk-lib";
import { TrueshortStack } from "./trueshort-stack.mjs";

const app = new cdk.App();

new TrueshortStack(app, "TrueshortProductionStack", {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT ?? process.env.AWS_ACCOUNT_ID,
    region: process.env.CDK_DEFAULT_REGION ?? process.env.AWS_REGION ?? "us-east-1",
  },
});
