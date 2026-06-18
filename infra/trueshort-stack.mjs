import * as cdk from "aws-cdk-lib";
import * as dynamodb from "aws-cdk-lib/aws-dynamodb";
import * as iam from "aws-cdk-lib/aws-iam";

function output(scope, id, value) {
  new cdk.CfnOutput(scope, id, {
    value,
    exportName: `Trueshort${id}`,
  });
}

function table(scope, id, props) {
  return new dynamodb.Table(scope, id, {
    billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
    deletionProtection: true,
    pointInTimeRecoverySpecification: {
      pointInTimeRecoveryEnabled: true,
    },
    // Retain stateful data by default; destructive cleanup should be an explicit production decision.
    removalPolicy: cdk.RemovalPolicy.RETAIN,
    ...props,
  });
}

function tableAndIndexes(tableResource) {
  return [tableResource.tableArn, `${tableResource.tableArn}/index/*`];
}

export class TrueshortStack extends cdk.Stack {
  constructor(scope, id, props = {}) {
    super(scope, id, props);

    const catalogTable = table(this, "CatalogTable", {
      tableName: "trueshort-catalog",
      partitionKey: { name: "pk", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "sk", type: dynamodb.AttributeType.STRING },
    });

    catalogTable.addGlobalSecondaryIndex({
      indexName: "DistributionReadinessIndex",
      partitionKey: { name: "distributionStatus", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "readinessScore", type: dynamodb.AttributeType.NUMBER },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const usersTable = table(this, "UsersTable", {
      tableName: "trueshort-users",
      partitionKey: { name: "userId", type: dynamodb.AttributeType.STRING },
    });

    usersTable.addGlobalSecondaryIndex({
      indexName: "EmailIndex",
      partitionKey: { name: "email", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const feedbackTable = table(this, "FeedbackTable", {
      tableName: "trueshort-feedback",
      partitionKey: { name: "feedbackId", type: dynamodb.AttributeType.STRING },
    });

    feedbackTable.addGlobalSecondaryIndex({
      indexName: "ShowFeedbackIndex",
      partitionKey: { name: "showSlug", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    feedbackTable.addGlobalSecondaryIndex({
      indexName: "UserFeedbackIndex",
      partitionKey: { name: "userId", type: dynamodb.AttributeType.STRING },
      sortKey: { name: "createdAt", type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.ALL,
    });

    const webAppRuntimeUser = iam.User.fromUserName(
      this,
      "WebAppRuntimeUser",
      "trueshort-webapp-runtime"
    );

    const webAppRuntimePolicy = new iam.ManagedPolicy(this, "WebAppRuntimePolicy", {
      managedPolicyName: "trueshort-webapp-runtime-policy",
      description:
        "Least-privilege AWS access for the Trueshort Next.js server runtime. Attach this to the web hosting IAM role, never to browser clients.",
      statements: [
        new iam.PolicyStatement({
          sid: "CatalogCmsAccess",
          actions: [
            "dynamodb:DescribeTable",
            "dynamodb:DeleteItem",
            "dynamodb:GetItem",
            "dynamodb:PutItem",
            "dynamodb:Query",
            "dynamodb:UpdateItem",
          ],
          resources: tableAndIndexes(catalogTable),
        }),
        new iam.PolicyStatement({
          sid: "ViewerAccountAccess",
          actions: [
            "dynamodb:DescribeTable",
            "dynamodb:PutItem",
            "dynamodb:Query",
            "dynamodb:UpdateItem",
          ],
          resources: tableAndIndexes(usersTable),
        }),
        new iam.PolicyStatement({
          sid: "PostWatchFeedbackAccess",
          actions: ["dynamodb:DescribeTable", "dynamodb:PutItem", "dynamodb:Query"],
          resources: tableAndIndexes(feedbackTable),
        }),
      ],
    });
    webAppRuntimePolicy.attachToUser(webAppRuntimeUser);

    output(this, "AwsRegion", this.region);
    output(this, "CatalogTableName", catalogTable.tableName);
    output(this, "UsersTableName", usersTable.tableName);
    output(this, "FeedbackTableName", feedbackTable.tableName);
    output(this, "WebAppRuntimePolicyArn", webAppRuntimePolicy.managedPolicyArn);
  }
}
