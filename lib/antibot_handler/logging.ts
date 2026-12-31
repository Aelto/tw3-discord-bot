import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Channel,
  Client,
  GuildMember,
  Message,
  User,
} from "discord.js";
import { AntispamMessage } from "./antispam/types";
import { RestrictedUser } from "./restricted_user";
import { MessagePendingReputation } from "./antispam/reputation/pending_reputation";

const Discord = require("discord.js");
const { ADMIN_CHANNEL_ID, LOG_CHANNEL_ID } = require("../constants");

function get_channel(client) {
  return client.channels.cache.get(ADMIN_CHANNEL_ID);
}

export function get_channel_log(client) {
  return client.channels.cache.get(LOG_CHANNEL_ID);
}

/**
 *
 * @param {RestrictedUser} restricted_user
 */
export async function log_restrict(client, restricted_user) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`allow_user;${restricted_user.get_unique_id()}`)
      .setLabel("Allow")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`ban_user;${restricted_user.get_unique_id()}`)
      .setLabel("Ban")
      .setStyle(ButtonStyle.Danger),
  );

  const message = await get_channel_log(client)
    .send({
      content: `<@${restricted_user.user.id}> tried to send a link which was automatically deleted: \`${restricted_user.original_text_message}\``,
      components: [row],
    })
    .catch(console.error);

  restricted_user.link_to_logging_message(message);
}

/**
 *
 * @param {Discord.GuildMember} member
 */
export function log_ban(client, member) {
  get_channel_log(client)
    .send(`<@${member.id}> was previously restricted and is now banned.`)
    .catch(console.error);
}

/**
 *
 * @param {Discord.GuildMember} member
 */
export function log_allow(client, member) {
  get_channel_log(client)
    .send(`<@${member.id}> was previously restricted but is now free.`)
    .catch(console.error);
}

export async function log_new_active_user(
  client: Client,
  id: string,
  last_message_sent: string,
  last_channel_id: string,
  previous_messages: string[],
): Promise<Message> {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`active_user_allow;${id}`)
      .setLabel("Give role")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`active_user_postpone;${id}`)
      .setLabel("Wait 3 more messages")
      .setStyle(ButtonStyle.Secondary),
  );

  const message_history = [...previous_messages, last_message_sent]
    .map((m) => "```" + m + "```")
    .join("\n");

  return await get_channel_log(client)
    .send({
      content: `<@${id}> has no role yet and has just recently started posting messages, the most recent one being in <#${last_channel_id}>. What would you like to do?\n\n__**Messages history**__:\n${message_history}`,
      components: [row],
    })
    .catch(console.error);
}

export async function log_new_active_user_allowed(client, id: string) {
  get_channel_log(client).send(`<@${id}> has been given his role`);
}

export async function log_reputation(
  client: Client,
  author: GuildMember,
  message: AntispamMessage,
  pending: MessagePendingReputation,
) {
  const rounded_reputation = Math.floor(
    Math.floor(message.reputation * 10) * 0.1,
  );

  await get_channel_log(client).send(
    `<@${author.id}>, <#${message.channel_id}>, reputation: ${rounded_reputation}, tendency: ${message.tendency}\n\n**Message**:\n\`\`\`${message.content}\`\`\``,
  );

  get_channel_log(client).send(pending.toString());
}

export async function log_reputation_message_deleted(
  client: Client,
  author: GuildMember,
  message: Message,
  pending: MessagePendingReputation,
) {
  const id = author.id;
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`active_user_reset_reputation;${id}`)
      .setLabel("Reset reputation")
      .setStyle(ButtonStyle.Secondary),
  );

  await get_channel_log(client).send({
    content: `A recent message from <@${author.id}> in <#${message.channelId}> was deleted. **Reason**: Negative reputation tendency.\n\n**Message**:\n\`\`\`${message.content}\`\`\``,
    components: [row],
  });

  get_channel_log(client).send(pending.toString());
}

export async function log_inform_user_message_deleted(
  author: GuildMember,
  message: Message,
  pending: MessagePendingReputation,
) {
  await message.channel.send(
    `<@${author.id}>, your recent message(s) were deleted as they were detected as potential spam. If you think this is a false positive and your message is legitimate, please wait a few seconds and send it again **but** make sure to avoid pinging too many people, sending too many links, or too many messages in a short amount of time.\n\nDepending on how many of your messages were flagged recently, it is possible that you may be unable to send anything in the next 10 minutes, however it should resolve itself automatically after that delay!\n\nYou can also find a breakdown of why the message flagged as spam below:`,
  );

  message.channel.send(pending.toString());
}

export async function log_reputation_user_shutdown(
  client: Client,
  author: GuildMember,
  message: Message,
  jailed_user: RestrictedUser,
) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`allow_user;${jailed_user.unique_id}`)
      .setLabel("Release")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`ban_user;${jailed_user.unique_id}`)
      .setLabel("Ban")
      .setStyle(ButtonStyle.Secondary),
  );

  get_channel_log(client).send({
    content: `A recent message from <@${author.id}> in <#${message.channelId}> caused the user to be shutdown. **Reason**: Negative reputation.\n\n**Message**:\n\`\`\`${message.content}\`\`\``,
    components: [row],
  });
}

export async function log_message_from_jailed(
  client: Client,
  message: Message,
  jailed_user: RestrictedUser,
) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`allow_user;${jailed_user.unique_id}`)
      .setLabel("Release")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`ban_user;${jailed_user.unique_id}`)
      .setLabel("Ban")
      .setStyle(ButtonStyle.Secondary),
  );

  get_channel_log(client).send({
    content: `A recent message from <@${message.author.id}> in <#${message.channelId}> was deleted. **Reason**: Already jailed.\n\n**Message**:\n\`\`\`${message.content}\`\`\``,
    components: [row],
  });
}

export async function log_invite_created(
  client: Client,
  user: User,
  channel: Channel,
) {
  if (user) {
    get_channel_log(client).send(
      `Member <@${user.id}> created an invite for <#${channel.id}>`,
    );
  } else {
    get_channel_log(client).send(
      `Unknown member created an invite for <#${channel.id}>: the link was auto-deleted`,
    );
  }
}

export async function log_invite_from_non_hunter(
  client: Client,
  member: GuildMember,
) {
  get_channel_log(client).send(
    `Member <@${member.id}> created an invite but was lacking the basic roles, invite was automatically deleted.`,
  );
}
