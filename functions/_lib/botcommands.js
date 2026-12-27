// The slash commands Discord shows, with the same names, options and descriptions as AREDL Manager's (/aredl is /tml here).
// Who can see the staff commands can be changed in Server Settings > Integrations > TML Manager.
const SUB = 1, STR = 3, INT = 4, USER = 6, CHAN = 7, ROLE = 8, NUM = 10, FILE = 11, TEXT = [0, 5];
const yes = [{ name: "Yes", value: 1 }], onOff = [{ name: "On", value: 1 }, { name: "Off", value: 0 }];
const MANAGE_SERVER = "32", MANAGE_ROLES = "268435456", TIMEOUT = "1099511627776";
const lvl = (name, description, required) => ({ name, type: STR, description, autocomplete: true, required: !!required });
const nm = (description, pick) => Object.assign({ name: "name", type: STR, description, required: true, max_length: 100 }, pick ? { autocomplete: true } : {});
const stack = { name: "stack", description: "Whether to stack points, pack, and top level roles", type: NUM, choices: onOff };
const who = (description) => ({ name: "user", type: USER, description, required: true });
export const COMMAND_DEFS = [
  { name: "tml", description: "Timmylist commands", options: [
    { name: "level", type: SUB, description: "Lookup a level on the list", options: [lvl("level", "The name of the level", true)] },
    { name: "leaderboard", type: SUB, description: "View the Timmylist leaderboard", options: [
      { name: "page", type: INT, description: "The page of the leaderboard to view", min_value: 1 },
      { name: "name", type: STR, description: "Filter the leaderboard by username", max_length: 40 },
      { name: "country", type: STR, description: "Filter the leaderboard by country", autocomplete: true },
      { name: "sort", type: STR, description: "Sort the leaderboard", choices: [{ name: "Points excluding packs", value: "RawPoints" }, { name: "Number of extremes", value: "ExtremeCount" }] },
    ] },
  ] },
  { name: "list", description: "List tools", options: [
    { name: "mutualvictors", type: SUB, description: "Finds all victors that have beaten both levels", options: [
      lvl("level1", "The name of the first level", true), lvl("level2", "The name of the second level. Omitting will only show records done on level1."),
      { name: "high-extremes", type: INT, description: "Whether to only show players with 50+ extremes", choices: yes },
      { name: "showinchannel", type: INT, description: "Whether to send the message in this channel instead of only showing it to you", choices: yes },
    ] },
  ] },
  { name: "syncroles", description: "Sync all roles from your profile to your account", options: [stack] },
  { name: "syncfor", description: "Sync roles for another user", default_member_permissions: MANAGE_ROLES, options: [who("The user to sync the roles of"), stack] },
  { name: "nopinglist", description: "No Ping List management", default_member_permissions: MANAGE_ROLES, options: [
    { name: "view", type: SUB, description: "Retrieve the No Ping List" },
    { name: "add", type: SUB, description: "Add a user to the No Ping List", options: [who("The user to add"), { name: "banned", type: NUM, description: "Whether this user should be opinion banned", choices: [{ name: "Yes", value: 1 }, { name: "No", value: 0 }] }, { name: "notes", type: STR, description: "Extra info about this user", max_length: 200 }] },
    { name: "remove", type: SUB, description: "Remove a user from the No Ping List", options: [who("The user to remove")] },
    { name: "find", type: SUB, description: "Check to see if a user is on the No Ping List", options: [who("The user to find")] },
  ] },
  { name: "timeout", description: "Timeout a user for a specific duration", default_member_permissions: TIMEOUT, options: [
    who("The user to timeout"), { name: "days", type: INT, description: "Amount of days to timeout this user for", min_value: 0, max_value: 28 },
    { name: "hours", type: INT, description: "Amount of hours to timeout this user for", min_value: 0, max_value: 23 }, { name: "minutes", type: INT, description: "Amount of minutes to timeout this user for", min_value: 0, max_value: 59 },
    { name: "reason", type: STR, description: "Reason for the timeout", max_length: 300 },
  ] },
  { name: "embed", description: "Bot embed messages management", default_member_permissions: MANAGE_SERVER, options: [
    { name: "create", type: SUB, description: "Creates a new embed message", options: [nm("Internal name of the embed, to be able to edit it later"), { name: "channel", type: CHAN, description: "Channel to send the embed in", required: true, channel_types: TEXT }, { name: "title", type: STR, description: "Title of the embed", max_length: 256 }, { name: "color", type: STR, description: "Embed color", max_length: 7 }, { name: "image", type: FILE, description: "Embed image" }] },
    { name: "edit", type: SUB, description: "Edit a previously sent embed message", options: [nm("Internal name of the embed to edit", 1), { name: "title", type: STR, description: "New title of the embed", max_length: 256 }, { name: "color", type: STR, description: "New color of the embed", max_length: 7 }, { name: "image", type: FILE, description: "New image of the embed" }] },
    { name: "delete", type: SUB, description: "Delete a previously sent embed message", options: [nm("Internal name of the embed to delete", 1)] },
  ] },
  { name: "message", description: "Bot messages management", default_member_permissions: MANAGE_SERVER, options: [
    { name: "create", type: SUB, description: "Creates a new message", options: [nm("Internal name of the message, to be able to edit it later"), { name: "channel", type: CHAN, description: "Channel to send the message in", required: true, channel_types: TEXT }] },
    { name: "edit", type: SUB, description: "Edit a previously sent message", options: [nm("Internal name of the message to edit", 1)] },
    { name: "delete", type: SUB, description: "Delete a previously sent message", options: [nm("Internal name of the message to delete", 1)] },
  ] },
  { name: "settings", description: "Choose the bot's channels and roles", default_member_permissions: MANAGE_SERVER, options: [
    { name: "view", type: SUB, description: "Show the bot's channels and roles" },
    { name: "setup", type: SUB, description: "Create the channels and roles the bot needs in this server" },
    { name: "channel", type: SUB, description: "Pick the channel for a kind of post", options: [{ name: "type", type: STR, description: "What gets posted there", required: true, choices: [{ name: "Records (public)", value: "records" }, { name: "Records archive (staff only)", value: "archive" }, { name: "Timeout logs", value: "timeouts" }] }, { name: "channel", type: CHAN, description: "The channel. Leave empty to turn it off", channel_types: TEXT }] },
    { name: "role", type: SUB, description: "Pick the role players get from /syncroles", options: [{ name: "type", type: STR, description: "What the role is for", required: true, choices: [{ name: "Points (needs a number)", value: "points" }, { name: "Packs (needs a number)", value: "packs" }, { name: "Top level (needs a number)", value: "top" }, { name: "Extreme Grinder (50+ extremes)", value: "grinder" }, { name: "Opinion perms (10+ extremes)", value: "opinion" }, { name: "Creator", value: "creator" }, { name: "Verifier", value: "verifier" }, { name: "No Ping List", value: "noping" }] }, { name: "role", type: ROLE, description: "The role. Leave empty to turn it off" }, { name: "number", type: INT, description: "Points or packs needed, or the list position to beat", min_value: 1 }] },
  ] },
  { name: "ping", description: "Ping the bot to check if it's online." },
].map((c) => Object.assign({ type: 1, contexts: [0], integration_types: [0] }, c));
