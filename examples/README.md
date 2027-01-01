# Which WhatsApp groups are waiting for a reply?

Use **SuperSkope** to check existing groups on one linked number. The examples use GET requests only. They never send a WhatsApp message, mark a chat as read or change a group.

## Try two fictional groups offline

Save [unanswered-groups.mjs](./unanswered-groups.mjs) and run it with **Node.js 24.2+**. No packages, account or API key required.

```sh
node unanswered-groups.mjs
```

You should see `example: true` and two matches, **Orchard delivery** and **Studio proofs**. Each row shows the group name when known, its ID for review and the latest incoming time in UTC. The report gives the time window and flags partial coverage. Message text stays out of the report.

## Connect your number for a live read

1. [Create a SuperSkope workspace](https://app.superskope.com/signup?utm_source=integration_examples&utm_medium=referral&utm_campaign=unanswered_groups) or use an existing one. [Link the business number](https://docs.superskope.com/guides/connect), review which conversations are shared and confirm it.
2. In **API and MCP → API keys**, select that number and only the groups you need. Set an expiry. Grant `chats:read` and `messages:read` for unanswered groups. The two group directory requests in **Postman** use `groups:read` instead. No write permissions are needed.
3. Use an approved private machine or workflow runner. The raw API responses can contain message text and member identifiers. Keep tokens, group IDs and results out of source control, shared logs and public workspaces.

### Node.js

Inject the key as `SUPERSKOPE_API_KEY` through your secret manager, then run the following command.

```sh
node unanswered-groups.mjs --live
```

The command prints one JSON report. A failed read exits with a nonzero status and no partial rows. If you already use the [JavaScript SDK](https://docs.superskope.com/developers/sdk-mcp#read-across-many-chats), the equivalent call is `client.storedInbox({ view: 'unanswered', kind: 'group', since, until, limit: 100, offset })`.

### Postman

1. Import the [collection](./superskope.postman_collection.json) and [environment](./superskope.postman_environment.json). Select the imported environment. Open the saved examples under each request to inspect fictional responses without clicking **Send**.
2. For live reads, add the key to [Postman Vault](https://learning.postman.com/docs/use/postman-vault/manage-vault-secrets/) as `superskope-api-key`. Restrict its allowed domain to `api.superskope.com`. The collection supplies the Bearer prefix.
3. Use **List existing groups**. Copy an allowed `id` into the local `groupId` value before using **Inspect a permitted group**. For another directory page, copy `nextOffset` to `groupsOffset`.
4. **Find unanswered groups** works independently. Leave `until` unchecked on the first request. While `hasMore` is true, keep the first response’s `until` in `inboxUntil`, enable the `until` parameter and set `inboxOffset` to each returned `nextOffset`. For a fresh run, reset both offsets to zero and uncheck `until`.

### n8n

1. Import [unanswered-groups.n8n.json](./unanswered-groups.n8n.json) into a private **n8n** project. Leave it unpublished. Run **Try fictional data** and inspect **Private group list**. This branch uses two sample pages and needs no network access.
2. For a live read, open **Read permitted groups** and select a **Bearer Auth** credential containing the key without a prefix. Set the [workflow time zone](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.scheduletrigger/) and choose your hour. The schedule defaults to 08:00.
3. Test the schedule branch manually. Review **Private group list** in the execution view. A successful empty result produces one summary with zero matches. Request failures stop the workflow. Check your instance’s retention settings before using live data.
4. Publish only when ready for scheduled reads. Execution saving is disabled in the example. Scheduled runs discard their results, with no email, webhook or WhatsApp delivery. Use a manual run to see the current list.

## Interpret the list

- **Unanswered** means the last visible message in the past 24 hours came from outside the team. A registered teammate replying “Checking” removes the group even if a promised quote is still due. Read the conversation before closing a task.
- The stored inbox covers recorded messages since linking. Private groups, missing history and older conversations can leave gaps. `total` counts matches. This view gives no count of all groups checked.
- The time range uses inclusive Unix seconds. Each page keeps the same end time. Permissions, late messages and edits can still change the list during a read. Start again if totals change or a group repeats.
- For HTTP 401 or 403 check the key, permissions and selected conversations. For 409 review number sharing and access. For 422 narrow the time window or group selection. For 429 wait until the rate limit resets.

Built by [SuperSkope](https://superskope.com/?utm_source=integration_examples&utm_medium=referral&utm_campaign=unanswered_groups). See the [API quickstart](https://docs.superskope.com/developers/quickstart), [group API](https://docs.superskope.com/developers/groups) and [stored inbox guide](https://docs.superskope.com/developers/sdk-mcp#read-across-many-chats).

## Check the last-sender rule

Run the exercise against 100 fictional conversations. The first command scores the rule. The second writes the labelled examples to a file. Ten endings repeat across ten settings. The mix is deliberate and cannot predict real-world accuracy.

```sh
node reply-benchmark.mjs
node reply-benchmark.mjs --data > groups.json
```

Run the example tests from this directory with `node --test examples.test.mjs`.
