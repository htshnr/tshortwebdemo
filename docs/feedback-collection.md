# Post-Watch Feedback Collection

## Flow

1. The watch page shows the feedback modal after a video reaches `ended`.
2. The browser stores the latest rating for that show in localStorage so the
   homepage can recompute personalized recommendations immediately.
3. `app/api/feedback/route.js` writes submitted feedback directly to DynamoDB.
4. Signed-in homepages read the viewer's latest ratings from DynamoDB, merge
   them with newer local ratings, and hydrate the `For you` rail.
5. The CMS remains a content operations console.
## Stored Signal

The feedback endpoint accepts:

- `showSlug`
- `showTitle`
- `opinion`: `negative`, `meh`, or `loved`
- `feedbackText`

The API adds `feedbackId`, `createdAt`, and the authenticated user identity when
available. Anonymous feedback is stored with `userId: "anonymous"`.

## AWS Resources

- DynamoDB feedback table: `trueshort-feedback`
- Feedback GSI: `ShowFeedbackIndex` on `showSlug` and `createdAt`
- Viewer feedback GSI: `UserFeedbackIndex` on `userId` and `createdAt`


## Environment

```bash
AWS_REGION=us-east-1
TRUESHORT_FEEDBACK_TABLE=trueshort-feedback
```
