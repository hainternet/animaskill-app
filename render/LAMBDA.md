# Setting up Remotion on AWS Lambda

You do this once. Afterwards every "Approve and animate" renders on AWS and the MP4 lands in the customer's chat.
Use the region closest to you: `eu-central-1` (Frankfurt). Rendering a 15-second video costs about a cent or two.

## 1. AWS account
Create an account at aws.amazon.com (or use an existing one) and sign in to the AWS console.

## 2. A role for the render function
In the repo folder on your Mac:
```bash
npx remotion lambda policies role
```
It prints a JSON policy. In the AWS console: **IAM → Policies → Create policy → JSON**, paste it, name it
`remotion-lambda-policy`. Then **IAM → Roles → Create role**: trusted entity "AWS service", use case **Lambda**,
attach `remotion-lambda-policy`, and name the role exactly **`remotion-lambda-role`**.

## 3. A user with access keys
```bash
npx remotion lambda policies user
```
In **IAM → Users → Create user**, name it `remotion-user`. Open it, **Add permissions → Create inline policy → JSON**,
paste the printed policy and save. Then **Security credentials → Create access key** (use case "Application running
outside AWS"). Copy both keys now; the secret is shown only once.

## 4. Deploy the function and the site
Create a file named `.env` in the repo folder:
```
REMOTION_AWS_ACCESS_KEY_ID=AKIA...
REMOTION_AWS_SECRET_ACCESS_KEY=...
REMOTION_AWS_REGION=eu-central-1
```
Then:
```bash
npx remotion lambda policies validate     # should end with "All permissions are correct"
npm run lambda:deploy                     # prints the function name
npm run lambda:site                       # prints the serve URL
```
Run `npm run lambda:site` again whenever the files in `video/` change (new elements, motion fixes).

## 5. Tell the app
In Cloudflare Pages → your project → Settings → Variables and Secrets, add (as secrets):

| Name | Value |
|---|---|
| `REMOTION_AWS_ACCESS_KEY_ID` | the access key |
| `REMOTION_AWS_SECRET_ACCESS_KEY` | the secret key |
| `REMOTION_REGION` | `eu-central-1` |
| `REMOTION_FUNCTION_NAME` | from `lambda:deploy` |
| `REMOTION_SERVE_URL` | from `lambda:site` |

Redeploy the Pages project. Without these, the app simulates the render and plays the animation in the browser.
Voice, music and logo files must be public URLs (the Supabase buckets are), so Lambda can fetch them.
