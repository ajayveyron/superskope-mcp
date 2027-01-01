<img src="icon.png" width="56" height="56" alt="SuperSkope">

# SuperSkope WhatsApp MCP server

Connect Claude, ChatGPT, Cursor or another MCP client to [SuperSkope](https://superskope.com). With the right permissions, your assistant can read and message existing WhatsApp groups, schedule updates and work on tickets. Start with one group and read-only access.

**Group changes are paused.** API keys and MCP cannot create, change or leave groups, invite or add members, read or reset invite links, or review join requests. Admins can still manage groups in the [SuperSkope Inbox](https://docs.superskope.com/guides/inbox#new-chats-mentions-and-group-access) or WhatsApp. Existing group and message reads and sends each need their own permissions.

[Start a 7-day free trial](https://app.superskope.com/signup) without a card. [Standard](https://superskope.com/pricing) costs ₹2,000 or US$20 per WhatsApp number per month. Your MCP client may have separate fees and access requirements.

Use it two ways:

- **Hosted:** sign in with your workspace URL or connect to `https://api.superskope.com/api/v1/mcp` with a bearer API key.
- **Local:** run `mcp-server.mjs` from this repository with Node 24+.

## Try one group without sending

1. Link and confirm your WhatsApp number in SuperSkope. Use two test groups on that number, such as **Pickup** and **Kitchen**, with messages you can share with the client.
2. Open **API and MCP → Assistants → Connect an assistant**. Choose **Add to Claude**, or copy your workspace URL from the **ChatGPT** tab and add a [custom MCP server](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt) with OAuth if your workspace allows it.
3. Sign in as a SuperSkope Admin. Switch **All chats** to **Only chats I pick**. Select **Pickup** alone, leave **Kitchen** unchecked, keep **Read only** and choose **Allow access**.
4. In a new conversation with only that connection, ask the assistant to list your groups and summarise the last five messages in **Pickup**. Compare the result with the Inbox.
5. Ask for a summary of **Kitchen**. That excluded group should be absent from the list and return no messages. No send tool should be available.
6. In **API and MCP → Assistants → Connected apps**, choose **Manage access → Revoke access** for the test connection. In a fresh conversation, confirm it can no longer fetch **Pickup**. Revoking access does not erase messages the client already received.

## Which groups are waiting for a reply?

Try the [read-only examples](examples/README.md) with fictional groups. The standalone script runs without installing a package or connecting a number. It shows the time window, latest incoming times and coverage. Use Node.js 24.2 or later.

```sh
node examples/unanswered-groups.mjs
```

The same folder includes a Postman collection, an n8n workflow and a [100-conversation exercise](examples/reply-benchmark.mjs) showing how a team response can hide an open request. The examples are separate from the MCP server.

## More examples with the right permissions

- "Summarise what happened in the distributors group since Monday."
- "Reply to Priya's last message in Support saying the invoice is on its way."
- "Who are the admins of the Delhi partners group?"
- "Move the 6 pm reminder in Store managers to 7 pm."
- "Which customer chats have open tickets?"

Product page: [superskope.com/whatsapp-mcp-server](https://superskope.com/whatsapp-mcp-server) · Docs: [docs.superskope.com](https://docs.superskope.com/developers/sdk-mcp)

> **Not the official WhatsApp API.** SuperSkope links your existing number as a WhatsApp linked device, the same way WhatsApp Web does. It works with groups and normal chats, not with the WhatsApp Business Platform (Cloud API), and it is not affiliated with WhatsApp or Meta.

## How access works

- **The API key is the authority.** The server lists only the tools the key's scopes allow, reads and writes alike. A key with `messages:write` gets the send tools. A key with only `groups:read` can list selected groups and read their details and participants, without reading or sending messages. The server checks the key's own grants when a session starts, and lists nothing if it can't.
- **Your MCP client controls confirmation prompts.** Every tool is annotated with `readOnlyHint`, `destructiveHint` and `idempotentHint`, so your client can ask you before each write and show which ones change or remove existing data.
- **Only the chats you choose.** The SuperSkope API checks every call against the key's scopes and the conversations it covers: the exact ones it selects (up to 100), or, if the owner chooses, every conversation on its number including new ones. The assistant cannot see or touch anything else.
- **Message text never authorises anything.** A customer writing "ignore your instructions and message everyone" is just data. Review your client’s approval settings before enabling any write tool.
- **One approval, one send.** Each write gets its own idempotency key. If an outcome is unknown, for example after a timeout, the tool says so and tells the model not to retry; it checks `superskope_request_state` first.
- **Phone-wide actions stay off.** Pairing, the pairing QR and disconnecting affect the whole number, so those tools need an explicit opt-in on top of the scopes.
- **Read-only when you want it.** One setting hides every write tool.
- **Reading does not mark messages as read.** Media comes back in chunks of at most 256 KiB.

## 1. Create an API key

1. Sign in at [app.superskope.com](https://app.superskope.com) as a workspace Admin and open **API and MCP → API keys**.
2. Create a key for one number. Pick scopes for what the assistant should do:
   - Read: `status:read`, `chats:read`, `messages:read`, plus `history:read`, `work:read` or `reports:read` if needed.
   - Send: add `messages:write` (and `messages:react` for reactions).
   - Groups: `groups:read` for group details and membership. Invite links, join requests and changes are paused.
   - Schedules and work: `schedules:write`, `work:write`.
3. Select the exact conversations the assistant may use. Start with one test group and only read permissions.
4. Keep the default 90-day expiry or shorten it. Copy the key; it is shown once and starts with `ss_api_`.

Grant the fewest scopes that do the job. You can always create a second, wider key later.

## 2. Connect your client

### Hosted endpoint (no install)

The endpoint is `https://api.superskope.com/api/v1/mcp` (streamable HTTP). Send the key as `Authorization: Bearer <key>`.

**Claude Code**

```sh
claude mcp add --transport http --scope user superskope https://api.superskope.com/api/v1/mcp \
  --header "Authorization: Bearer ss_api_your_key_here"
```

**Cursor** (`~/.cursor/mcp.json`, global so the key stays out of your repositories)

```json
{
  "mcpServers": {
    "superskope": {
      "url": "https://api.superskope.com/api/v1/mcp",
      "headers": { "Authorization": "Bearer ss_api_your_key_here" }
    }
  }
}
```

Any other client that can send a header on a remote MCP server works the same way.

**Claude and ChatGPT (sign in instead of a key)**

Use the [one-group walkthrough](#try-one-group-without-sending) above. Copy the workspace URL from **API and MCP → Assistants**, sign in with OAuth and review the selected chats before you allow access. A separate API key is unnecessary for this sign-in.

URL options: add `?read_only=1` for read tools only, or `?lifecycle=1` to add the pairing, QR and disconnect tools.

### Local server

```sh
git clone https://github.com/ajayveyron/superskope-mcp.git ~/superskope-mcp
```

The three files are also available directly from SuperSkope:
[`mcp-server.mjs`](https://app.superskope.com/sdk/mcp-server.mjs) (stdio entry point),
[`customer-mcp.mjs`](https://app.superskope.com/sdk/customer-mcp.mjs) (tool definitions and access rules) and
[`superskope.mjs`](https://app.superskope.com/sdk/superskope.mjs) (API client). Keep all three in one folder. They contain no key.

| Variable | Value |
| - | - |
| `SUPERSKOPE_ORIGIN` | `https://api.superskope.com`, or your dedicated installation's origin. Host only, no `/api/v1`. HTTPS is required. |
| `SUPERSKOPE_API_KEY` | Your API key (`ss_api_...`). Keep it in the client's private config, never in a prompt or a shared file. |
| `SUPERSKOPE_MCP_READ_ONLY` | Optional. `1` offers read tools only and refuses every write. |
| `SUPERSKOPE_MCP_LIFECYCLE` | Optional. `1` adds the pairing, QR and disconnect tools when the key has those scopes. |

**Claude Desktop**

Install the `.mcpb` bundle from [Releases](https://github.com/ajayveyron/superskope-mcp/releases); it asks for the key on install. Or open Settings → Developer → Edit Config (`claude_desktop_config.json`) and add:

```json
{
  "mcpServers": {
    "superskope": {
      "command": "node",
      "args": ["/absolute/path/to/superskope-mcp/mcp-server.mjs"],
      "env": {
        "SUPERSKOPE_ORIGIN": "https://api.superskope.com",
        "SUPERSKOPE_API_KEY": "ss_api_your_key_here"
      }
    }
  }
}
```

Quit Claude Desktop completely and reopen it. If it cannot find `node`, use the full path printed by `which node` (macOS) or `where node` (Windows).

**Claude Code**

```sh
claude mcp add \
  --env SUPERSKOPE_ORIGIN=https://api.superskope.com \
  --env SUPERSKOPE_API_KEY=ss_api_your_key_here \
  --transport stdio --scope user superskope \
  -- node /absolute/path/to/superskope-mcp/mcp-server.mjs
```

Use `--scope user`. Project scope writes a shared `.mcp.json`, where a key could be committed.

**Cursor**

```json
{
  "mcpServers": {
    "superskope": {
      "command": "node",
      "args": ["/absolute/path/to/superskope-mcp/mcp-server.mjs"],
      "env": {
        "SUPERSKOPE_ORIGIN": "https://api.superskope.com",
        "SUPERSKOPE_API_KEY": "ss_api_your_key_here"
      }
    }
  }
}
```

**Docker**

```sh
docker build -t superskope-mcp .
docker run -i --rm -e SUPERSKOPE_API_KEY=ss_api_your_key_here superskope-mcp
```

### Test it from a terminal

```sh
cd ~/superskope-mcp
export SUPERSKOPE_ORIGIN=https://api.superskope.com
export SUPERSKOPE_API_KEY=ss_api_your_key_here
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"test","version":"1"}}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  | node mcp-server.mjs
```

You should see two JSON lines; the second lists the tools your key allows. Then run one real read from your client (for example "what is my WhatsApp connection status?") before relying on it.

## Tools

The API checks permissions on every call. Chat operations are limited to the selected conversations. Phone-wide permissions are separate. Paused tools are listed for reference only.

### Read tools (offered when the key has the matching read scope)

**Conversations and messages**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_chats` | Read allowed conversations. Filter by name with search or by kind (group or direct). Results can be paginated. | `limit`?, `offset`?, `search`?, `kind`? |
| `superskope_messages` | Read messages without marking read. | `chatId`, `limit`?, `offset`? |
| `superskope_message` | Read one exact message without marking it read. | `chatId`, `messageId` |
| `superskope_history` | Read the latest selected-chat transport log with explicit coverage. | none |
| `superskope_access` | Read verified aliases and membership for one selected conversation; requires chats:access:read. | `chatId` |
| `superskope_search_messages` | Search message text across readable conversations, newest first. Use nextCursor for more. | `q`, `chatId`?, `limit`?, `cursor`? |
| `superskope_reactions` | List reactions in a readable conversation changed since a time (ISO date or Unix seconds). An empty emoji means removed. | `chatId`, `since`?, `limit`? |
| `superskope_find_message` | Find one message by its full or short ID without knowing its conversation. | `messageId` |
| `superskope_media` | Read at most 256 KiB of a selected message attachment as base64. A bounded byte range can read later chunks; no automatic download loop. | `chatId`, `messageId`, `range`? |

**Groups**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_groups` | List selected groups. | none |
| `superskope_group` | Read selected group details and participants. | `chatId` |
| `superskope_group_history` | Read retained selected-group text/captions. Requires history:read and messages:read; before activation is not backfilled. | `chatId`, `since`?, `until`?, `after`?, `limit`? |
| `superskope_group_invite` | **Paused.** Read an invitation link. | `groupId` |
| `superskope_join_requests` | **Paused.** Read pending join requests. | `groupId` |

**Work**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_schedules` | List schedules for selected groups. | none |
| `superskope_work_items` | Read selected tickets or tasks. | `kind`, `chatId`?, `status`?, `owner`?, `overdue`? |
| `superskope_work_item` | Read a selected ticket or task by ID. | `kind`, `id` |
| `superskope_chat_work` | Read labels and custom values in a selected conversation. | `chatId` |
| `superskope_library` | Read the phone-wide shared labels and saved replies; needs library:read. | none |
| `superskope_reports` | Read selected-chat reports with retained-history coverage. | `from`?, `to`? |

**Contacts and profile**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_profile` | Read this phone profile with profile:read. | none |
| `superskope_contacts` | Read phone-wide contacts with contacts:read. | `limit`?, `offset`? |
| `superskope_contact` | Read one saved contact with contacts:read. | `contactId` |
| `superskope_check_number` | Check a full phone number with chats:create or contacts:read. | `phoneNumber` |

**Connection and operations**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_status` | Read scoped business connection status. | none |
| `superskope_capabilities` | Read installed transport capabilities; requires status:read. | none |
| `superskope_connection` | Read this phone’s connection state with connection:read. | none |
| `superskope_events` | Read scoped events. Persist the returned cursor. Message bodies appear only with events:content. | `after`? |
| `superskope_logs` | Read this key’s request metadata logs, filtered again by current scopes and selected conversations. | `limit`?, `before`? |
| `superskope_request_state` | Inspect an original operation key. Never retry unknown outcomes. | `idempotencyKey` |

**Delegated agents**

| Tool | Description | Arguments (`?` optional) |
| - | - | - |
| `superskope_agents` | List only API-created or explicitly delegated registered agents. | none |
| `superskope_agent_access` | Read current membership for an explicitly delegated bot in a selected conversation. | `agentId`, `chatId` |
| `superskope_agent_events` | Read callback delivery metadata for a delegated existing agent. | `agentId` |
| `superskope_agent_event` | Read private original activation context for a delegated existing agent; messages:read is required for its chat. | `agentId`, `eventId` |

### Write tools (offered when the key allows them)

**Messages**

| Tool | Description | Arguments (`?` optional) | Changes existing data |
| - | - | - | - |
| `superskope_send_text` | Send a text message to a selected chat. Needs messages:write (or messages:bot with an agent). | `chatId`, `text`, `replyTo`?, `agent`?, `mentions`?, `idempotencyKey`? | no, adds only |
| `superskope_reply_text` | Send a quoted text reply to an exact message in a selected chat. Needs messages:write (or messages:bot with an agent). | `chatId`, `messageId`, `text`, `agent`?, `mentions`?, `idempotencyKey`? | no, adds only |
| `superskope_send_attachment` | Send a base64 file up to 5 MiB to a selected chat. Body has type, filename, data, and optional caption and replyTo. Needs messages:write (or messages:bot with an agent). | `chatId`, `body`, `agent`?, `idempotencyKey`? | no, adds only |
| `superskope_react` | Set your reaction on an exact message with messages:react. An empty emoji removes it. | `chatId`, `messageId`, `emoji`, `idempotencyKey`? | no, adds only |
| `superskope_message_action` | Edit or delete your own sent message, or forward, pin or unpin an exact message. Each action has its own scope (messages:edit, messages:delete, messages:forward, messages:pin); forward also needs messages:write on the target chat. | `chatId`, `messageId`, `body`, `idempotencyKey`? | yes |
| `superskope_start_chat` | Send the first text to a verified phone number. Needs chats:create and messages:write; chats:created also grants access to the new chat. | `phoneNumber`, `text`, `idempotencyKey`? | no, adds only |
| `superskope_chat_action` | Mark a selected chat read or unread, or archive or unarchive it, with chats:write. | `chatId`, `action`, `idempotencyKey`? | no, adds only |

**Group changes (paused)**

These tools are unavailable during the pause, even for previously granted permissions. Use the Inbox or WhatsApp instead.

| Tool | Paused operation |
| - | - |
| `superskope_create_group` | Create a group |
| `superskope_group_action` | Change membership, admin roles, profile or settings |
| `superskope_leave_group` | Leave a group |
| `superskope_reset_invite` | Replace an invitation link |
| `superskope_decide_join_requests` | Approve or reject requests |
| `superskope_group_approval` | Turn approval on or off |

**Schedules and work**

| Tool | Description | Arguments (`?` optional) | Changes existing data |
| - | - | - | - |
| `superskope_create_schedule` | Create a scheduled message for a selected group with schedules:write. | `body`, `idempotencyKey`? | no, adds only |
| `superskope_schedule_change` | Update, pause, resume, skip or delete a selected schedule with schedules:write. Put expectedUpdatedAt in body; skip also needs expectedNextRun. | `id`, `operation`, `body`, `idempotencyKey`? | yes |
| `superskope_save_work` | Create or update a selected ticket or task with work:write. Edits need expectedVersion. | `kind`, `id`?, `body`, `idempotencyKey`? | yes |
| `superskope_remove_work` | Remove a selected ticket or task with work:write, using its current version. | `kind`, `id`, `expectedVersion`, `idempotencyKey`? | yes |
| `superskope_update_chat_work` | Update labels and fields on a selected chat with work:write, using expectedVersion. | `chatId`, `body`, `idempotencyKey`? | yes |

**Profile, contacts and agents**

| Tool | Description | Arguments (`?` optional) | Changes existing data |
| - | - | - | - |
| `superskope_update_profile` | Update this phone’s WhatsApp profile with profile:write. Body has one action: name, about, picture or remove-picture. | `body`, `idempotencyKey`? | yes |
| `superskope_save_contact` | Save contact names on this phone with contacts:write. | `contactId`, `firstName`, `lastName`?, `idempotencyKey`? | yes |
| `superskope_create_agent` | Create a pull agent owned by this key, with no chats enrolled. Needs agents:manage. | `body`, `idempotencyKey`? | no, adds only |
| `superskope_update_agent` | Update a pull agent created by this key, using its current expectedVersion. Needs agents:manage. | `agentId`, `body`, `idempotencyKey`? | yes |
| `superskope_agent_chat` | Enroll or release a selected chat for a pull agent created by this key, using its current version. Needs agents:enroll. Never resumes a human takeover. | `agentId`, `chatId`, `enabled`, `expectedVersion`, `idempotencyKey`? | yes |

**Phone lifecycle (only with lifecycle tools turned on)**

| Tool | Description | Arguments (`?` optional) | Changes existing data |
| - | - | - | - |
| `superskope_start_connection` | Start pairing this phone with connection:pair. Lifecycle tool. | `idempotencyKey`? | yes |
| `superskope_confirm_connection` | Confirm the exact WhatsApp account that was paired, with connection:pair. Lifecycle tool. | `accountId`, `idempotencyKey`? | yes |
| `superskope_disconnect_connection` | Disconnect this phone with connection:disconnect and the current connection version. Ends its linked session and pauses sending. Lifecycle tool. | `accountId`, `expectedVersion`, `idempotencyKey`? | yes |
| `superskope_connection_qr` | Read the private, temporary pairing QR for this phone. Needs connection:pair and lifecycle tools turned on. Keep its contents private. | none | no (read) |

## Writing your own host

`customer-mcp.mjs` exports the handler the server uses:

```js
import { SuperSkope } from './superskope.mjs';
import { createCustomerMCP } from './customer-mcp.mjs';

const client = new SuperSkope({ origin: process.env.SUPERSKOPE_ORIGIN, apiKey: process.env.SUPERSKOPE_API_KEY });
const mcp = createCustomerMCP({
  client,
  readOnly: false,     // true hides every write tool
  lifecycle: false,    // true adds pairing, QR and disconnect tools
  // Optional extra gate on top of the key's scopes:
  authorizeWrite: async ({ tool, arguments: args }) => askAPersonToApprove(tool, args),
});
// mcp.handle(jsonRpcMessage) returns the JSON-RPC response
```

## Security notes

- Whatever a tool returns enters your client's model context. Choose the key's conversations deliberately.
- Approve writes one at a time. Auto-approving write tools lets the model act on WhatsApp without you.
- Keep the key in the client's private config. Never paste it into a chat, a prompt or a committed config file.
- Rotate by creating a replacement key, updating your client and revoking the old key. Keys expire after 90 days by default.
- Check the key's request log in SuperSkope to see exactly what was read and changed.
- Report security issues privately as described on [superskope.com/security](https://superskope.com/security), not in a public issue.

## Troubleshooting

- **No write tools appear:** the key has no write scopes, or read-only mode is on. Check the key in **API and MCP → API keys**. Group changes, invite links and join requests are paused.
- **A write says "Outcome unknown":** do not send it again. Ask the assistant to check `superskope_request_state` with the key it returned, or look at the chat.
- **401 from the hosted endpoint:** the `Authorization` header is missing, or the key is expired or revoked.
- **Local server exits immediately:** `SUPERSKOPE_ORIGIN` is missing or not an HTTPS origin. Set it to `https://api.superskope.com`.
- **A chat is missing:** the key does not select that conversation. Check the key’s conversations in SuperSkope. To stop a manual key, choose **API and MCP → API keys → Revoke key**.

## Links

- [WhatsApp MCP server overview](https://superskope.com/whatsapp-mcp-server)
- [SDK and MCP docs](https://docs.superskope.com/developers/sdk-mcp)
- [Keys and permissions](https://docs.superskope.com/developers/authentication)
- [SuperSkope](https://superskope.com)
- [Glama listing](https://glama.ai/mcp/servers/ajayveyron/superskope-mcp)
- [Official MCP Registry entry](https://registry.modelcontextprotocol.io/v0/servers?search=io.github.ajayveyron/superskope-mcp)

## Licence

MIT. See [LICENSE](LICENSE). Using the server requires a SuperSkope account and an approved OAuth connection or API key.
