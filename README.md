# AMA Board

A serverless, single-organization AMA board prototype. Participants can submit questions under a cute Padlet-style pseudonym (adjective + noun, stable per browser), vote, comment, filter the board, and display a selected question in presentation mode.

**Production hostname:** [https://ama.anyhowonly.com](https://ama.anyhowonly.com)

## Run locally

```bash
npm ci
npm run dev
```

The frontend sends state-changing actions through AppSync and reloads saved board data from DynamoDB. `amplify/schema.graphql` defines the AWS AppSync contract, while `infrastructure/template.yaml` provisions its deployable backend and hosting infrastructure.

## AWS target

- S3 and CloudFront for the React application
- Cognito User Pools for organization admins, board owners, and delegated moderators
- AppSync GraphQL subscriptions for live board and presentation updates
- Lambda resolvers for authorization, pseudonym assignment, vote transactions, and moderation
- DynamoDB for boards, questions, comments, votes, members, and participant identities
- CloudWatch and AWS Budgets for observability and cost controls

Public and unlisted boards are in scope. Private boards, multi-organization tenancy, file attachments, and comment pre-moderation are intentionally excluded from the first MVP.

### Persisted application state

DynamoDB stores boards and board settings, questions, comments, per-participant votes, the selected presentation question, moderator memberships, organisation defaults, and each signed-in user's posting-identity preference. Local React state only reflects AppSync responses, so refreshing a board reloads its questions and comments from DynamoDB instead of fixture data.

Moderators, board owners, and organisation administrators can post one **Official reply** beneath a question. The reply is stored separately from participant comments and atomically changes the question to answered, closing further voting and commenting. The same roles can also **Mark as answered** without a reply body, recategorize a question using the board’s configured categories, or delete a question from the card options menu. These roles can also export a professional PDF report of every question and selectively include official replies, comments, vote totals, authors, and timestamps. Board pages poll for question changes every few seconds while the tab is visible (and refresh immediately when the tab becomes visible again) so participants see new posts, votes, and replies without a manual refresh.

Every board's **Share** dialog provides its canonical URL, a one-click copy action, a phone-scannable QR code, and an SVG download suitable for presentation slides or event signage. QR generation happens entirely in the browser, so the board URL is not sent to an external QR service.

Board administrators can configure up to ten question categories. Organisation administrators and board owners can permanently delete a board from the Boards administration tab; the in-app confirmation requires the exact board title and deletes its questions, official replies, comments, votes, and memberships without using a browser-native JavaScript confirmation dialog.

Board views contain real **All**, **Unanswered**, and **Archived** status filters and do not display fabricated hosts, schedules, or participant totals. The administration Users tab reads the complete Cognito user pool and provides an in-app role manager for organisation administrator access and board-by-board moderator assignments.

The public landing page deliberately offers login and a single **Explore the interactive demo** action; board creation is kept inside authenticated administration. The `/boards/demo` experience is self-contained, uses sample questions, and resets its temporary posting, voting, and commenting changes when the visitor leaves.

## Deploy to AWS

The infrastructure is configured to serve Askboard at `ama.anyhowonly.com` through Route 53, an ACM certificate, and CloudFront. The `anyhowonly.com` public hosted zone must already exist in the AWS account; the deployment script discovers it automatically or accepts `HOSTED_ZONE_ID` explicitly.

Prerequisites:

1. An AWS account and locally configured AWS credentials.
2. AWS CLI and AWS SAM CLI.
3. Node.js 20 or later.
4. A local Python interpreter compatible with the Lambda runtime declared in `infrastructure/template.yaml`, or a container runtime when using `sam build --use-container`.
5. The `anyhowonly.com` public hosted zone in Route 53 in the deploying AWS account.

Deploy a development stack with:

```bash
./scripts/deploy.sh dev
```

Deployments use `npm ci` against the committed `package-lock.json` for reproducible installs. If the lockfile is missing, `scripts/deploy.sh` falls back to `npm install`.

The deployment script does not hard-code or preflight a local Python executable. SAM reads the Lambda runtime from the infrastructure template. If the matching interpreter is not installed locally and a container runtime is available, run the deployment with `SAM_BUILD_USE_CONTAINER=true` to make SAM build in its runtime container.

Set `ADMIN_EMAIL` to the initial organisation administrator when deploying. Cognito creates the account, adds it to the `Admins` group, and sends a temporary-password invitation. The default is `admin@anyhowonly.com`, but an actively monitored mailbox should be supplied:

```bash
ADMIN_EMAIL=your.name@anyhowonly.com ./scripts/deploy.sh production
```

The deployment generates the browser's Cognito and AppSync configuration from CloudFormation outputs. On the first login, the form handles Cognito's temporary-password challenge and asks the administrator to choose a permanent password. Permanent passwords must contain at least 12 characters, including an uppercase letter, a lowercase letter, a number, and a symbol; the form displays and validates each requirement. Once signed in, the administrator can open board settings and invite additional moderators by email.

Authenticated users keep their account identity in the top-right menu. Organization administrators receive an **Admin panel** entry inside that menu and an **Administration** tab in personal settings; regular members do not. Administrators use `/admin` for organization-wide users, board creation, and defaults, while board-specific controls remain under `/boards/<board-id>/settings`. Participant totals are not fabricated when analytics have not been connected.

The script discovers the Route 53 zone for `anyhowonly.com`, builds the frontend, deploys a small certificate stack in `us-east-1`, and deploys the main SAM/CloudFormation application stack in `ap-southeast-1`. It then uploads `dist/` to the private S3 origin, invalidates CloudFront, and prints the application, AppSync, and Cognito outputs. The application URL is `https://ama.anyhowonly.com`.

AWS CloudShell has limited persistent storage. The deployment script removes stale `dist/` and SAM build output before deployment, releases the packaged SAM output before building the frontend, and clears npm's download cache only when less than 512 MB remains. If CloudShell still reports `No space left on device`, inspect usage with `df -h` and `du -sh ~/* ~/.npm 2>/dev/null | sort -h` before rerunning the script.

CloudFront requires its ACM certificate to be in `us-east-1`, even when the application runs elsewhere. The separate `askboard-<environment>-certificate` stack satisfies that restriction while the main stack defaults to `ap-southeast-1`. Set `AWS_REGION` only if you want the main application stack in another region; it does not change the certificate region.

```bash
MONTHLY_BUDGET_USD=20 \
AWS_REGION=ap-southeast-1 \
HOSTED_ZONE_ID=Z123456789EXAMPLE \
DOMAIN_NAME=ama.anyhowonly.com \
./scripts/deploy.sh production
```

`HOSTED_ZONE_ID` is optional when the AWS identity can list Route 53 hosted zones. `API_KEY_EXPIRES_EPOCH` can also override the automatically generated 364-day API-key expiry.

### Deploy from GitHub Actions (OIDC)

CI deploys the same way as a local run: `.github/workflows/deploy.yml` assumes an IAM role via GitHub’s OIDC provider and runs `./scripts/deploy.sh <environment>`. There is no automatic deploy on push; start a run from the Actions tab with **workflow_dispatch**.

**One-time AWS setup**

1. In IAM, create an OIDC identity provider if the account does not already have one for GitHub Actions:
   - Provider URL: `https://token.actions.githubusercontent.com`
   - Audience: `sts.amazonaws.com`
2. Create an IAM role that trusts that provider. Scope the trust to this repository (and preferably `main` or a specific GitHub Environment). Example trust policy condition keys:
   - `token.actions.githubusercontent.com:aud` = `sts.amazonaws.com`
   - `token.actions.githubusercontent.com:sub` = `repo:benjaminleejuyi/AMAB:ref:refs/heads/main` (tighten further with `environment:production` if you add GitHub Environments)
3. Attach deploy permissions to the role. The script creates and updates CloudFormation/SAM stacks, IAM roles for Lambdas, Route 53 records, S3, CloudFront, Cognito, AppSync, and a `us-east-1` certificate stack. For an initial bootstrap, `AdministratorAccess` is simplest; a tighter alternative is `PowerUserAccess` plus `IAMFullAccess` (or an equivalent custom policy covering the services the template manages).
4. Note the role ARN.

**One-time GitHub setup**

1. Repository **Settings → Secrets and variables → Actions**.
2. Add a repository secret named `AWS_ROLE_ARN` with the IAM role ARN from above.
3. Optionally add a repository variable `AWS_REGION` (defaults to `ap-southeast-1` when unset). The certificate stack always deploys in `us-east-1` via `scripts/deploy.sh`.

**Trigger a deploy**

1. Open **Actions → Deploy → Run workflow**.
2. Choose `dev` or `production`.
3. Optionally set `admin_email` for the initial Cognito organisation administrator (otherwise `deploy.sh` uses `admin@anyhowonly.com`).
4. Run the workflow from the branch that contains the workflow file (typically `main` after merge).

The workflow permissions are `id-token: write` and `contents: read` only. It does not store long-lived AWS access keys.

### Resolving deployment-script merge conflicts

If GitHub reports a conflict in `scripts/deploy.sh`, do not choose **Accept both changes** between the old single-region check and the new regional-stack implementation. Keep the version that defines both `DEPLOY_REGION` and `CERTIFICATE_REGION`, and remove any block that requires `DEPLOY_REGION` to equal `us-east-1`.

The current script prints `2026-08-22-regional-stack-v2` when it starts. If that version is not shown in CloudShell, update the checkout before deploying. Verify it with:

```bash
grep -n 'SCRIPT_VERSION\|DEPLOY_REGION\|CERTIFICATE_REGION' scripts/deploy.sh
grep -n 'CloudFront ACM certificates must' scripts/deploy.sh || true
```

The second command must produce no output.

The stack creates:

- Cognito User Pool and browser client
- AppSync API, API key, schema, Lambda data source, and resolvers
- Python Lambda resolver backend
- Encrypted, point-in-time-recoverable DynamoDB table
- Private S3 web bucket and CloudFront distribution with origin access control
- A separate `us-east-1` stack containing the DNS-validated ACM certificate for `ama.anyhowonly.com`
- Route 53 IPv4 and IPv6 alias records pointing the hostname to CloudFront
- AppSync logging roles, least-privilege application roles, X-Ray, and a monthly AWS Budget

To delete the CloudFormation-managed resources while retaining the DynamoDB data table:

```bash
./scripts/delete.sh dev
```

> The generated AppSync API key is intended for public/unlisted board access and expires within one year. Rotate it before expiry. For production, do not expose the key beyond the web application and add AWS WAF or a bot challenge before enabling unrestricted anonymous posting.
