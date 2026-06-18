import { beforeAll, describe, expect, it } from "vitest";
import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { TrueshortStack } from "@/infra/trueshort-stack.mjs";

describe("Trueshort CDK stack", () => {
  let template;
  let templateJson;

  beforeAll(() => {
    const app = new cdk.App();
    const stack = new TrueshortStack(app, "TestStack", {
      env: {
        account: "123456789012",
        region: "us-east-1",
      },
    });

    template = Template.fromStack(stack);
    templateJson = template.toJSON();
  }, 20_000);

  it("defines the AWS resources required by the webapp", () => {
    template.resourceCountIs("AWS::DynamoDB::Table", 3);
    template.resourceCountIs("AWS::SQS::Queue", 0);
    template.resourceCountIs("AWS::Lambda::Function", 0);
    template.hasResourceProperties("AWS::DynamoDB::Table", {
      BillingMode: "PAY_PER_REQUEST",
      DeletionProtectionEnabled: true,
      TableName: "trueshort-catalog",
    });
    template.hasResourceProperties("AWS::DynamoDB::Table", {
      GlobalSecondaryIndexes: [
        {
          IndexName: "EmailIndex",
          KeySchema: [
            {
              AttributeName: "email",
              KeyType: "HASH",
            },
          ],
          Projection: {
            ProjectionType: "ALL",
          },
        },
      ],
      TableName: "trueshort-users",
    });
    template.hasResourceProperties("AWS::DynamoDB::Table", {
      GlobalSecondaryIndexes: Match.arrayWith([
        {
          IndexName: "ShowFeedbackIndex",
          KeySchema: [
            {
              AttributeName: "showSlug",
              KeyType: "HASH",
            },
            {
              AttributeName: "createdAt",
              KeyType: "RANGE",
            },
          ],
          Projection: {
            ProjectionType: "ALL",
          },
        },
        {
          IndexName: "UserFeedbackIndex",
          KeySchema: [
            {
              AttributeName: "userId",
              KeyType: "HASH",
            },
            {
              AttributeName: "createdAt",
              KeyType: "RANGE",
            },
          ],
          Projection: {
            ProjectionType: "ALL",
          },
        },
      ]),
      TableName: "trueshort-feedback",
    });
    template.resourceCountIs("AWS::IAM::ManagedPolicy", 1);
    template.hasResourceProperties("AWS::IAM::ManagedPolicy", {
      ManagedPolicyName: "trueshort-webapp-runtime-policy",
      Users: ["trueshort-webapp-runtime"],
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Sid: "CatalogCmsAccess",
            Action: Match.arrayWith(["dynamodb:GetItem", "dynamodb:Query", "dynamodb:UpdateItem"]),
          }),
          Match.objectLike({
            Sid: "ViewerAccountAccess",
            Action: Match.arrayWith(["dynamodb:PutItem", "dynamodb:Query", "dynamodb:UpdateItem"]),
          }),
          Match.objectLike({
            Sid: "PostWatchFeedbackAccess",
            Action: Match.arrayWith(["dynamodb:PutItem", "dynamodb:Query"]),
          }),
        ]),
      },
    });
  });

  it("exports the environment values consumed by Next.js", () => {
    const exports = Object.values(templateJson.Outputs).map((output) => output.Export?.Name);

    expect(exports).toEqual(
      expect.arrayContaining([
        "TrueshortCatalogTableName",
        "TrueshortFeedbackTableName",
        "TrueshortUsersTableName",
        "TrueshortWebAppRuntimePolicyArn",
      ])
    );
  });
});
