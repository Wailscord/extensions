import { ConfirmModal, Permissions, defineExtension, type ExtensionContext, type Guild } from "@wailscord/api";
import { openSaved, type Saved } from "../../shared/saved";
import { createInvite, inviteChannel, inviteExists, isUsable, pickReusable, type GuildInvite, type Invite } from "./invites";

type Known = Readonly<Record<string, Invite>>;

async function findInvite({ data, discord }: ExtensionContext, guild: Guild, invites: Saved<Known>): Promise<string | undefined> {
  if (guild.vanity_url_code) return guild.vanity_url_code;
  const last = invites.get()[guild.id];
  if (last && isUsable(last) && await inviteExists({ discord }, last.code)) return last.code;
  if (last) {
    const { [guild.id]: _, ...others } = invites.get();
    await invites.set(others);
  }
  if (!data.hasPermission(Permissions.MANAGE_GUILD, guild.id)) return;
  return pickReusable(await discord.request<GuildInvite[]>("GET", `/guilds/${guild.id}/invites`))?.code;
}

function askForInvite(ctx: ExtensionContext, guild: Guild, channelId: string, invites: Saved<Known>): Promise<string | undefined> {
  const { settings, ui } = ctx;
  const { promise, resolve } = Promise.withResolvers<string | undefined>();
  let code: string | undefined;
  async function create() {
    try {
      const invite = await createInvite(ctx, channelId, Number(settings.get().expires ?? 604_800));
      code = invite.code;
      await invites.set({ ...invites.get(), [guild.id]: invite });
    } catch (error) {
      console.error("[drag-mentions] invite", error);
      if (!code) ui.toast("The invite could not be created.", { kind: "error" });
    }
  }
  ui.openModal((close) => <ConfirmModal title={`Create an invite to ${guild.name}?`} confirmText="Create Invite" cancelText="Cancel" onConfirm={create} onClose={() => {
    close();
    resolve(code);
  }}>
    Everyone who sees the link can join the server until the invite expires.
  </ConfirmModal>);
  return promise;
}

async function serverLink(ctx: ExtensionContext, guildId: string, currentId: string, invites: Saved<Known>): Promise<string | undefined> {
  const { data, ui } = ctx;
  const guild = data.getGuild(guildId);
  if (!guild) return;
  const found = await findInvite(ctx, guild, invites).catch(() => undefined);
  if (found) return `https://discord.gg/${found}`;
  const channel = inviteChannel(guild, data.getGuildChannels(guildId), currentId, (id) => data.canViewChannel(id) && data.hasPermission(Permissions.CREATE_INSTANT_INVITE, id));
  if (!channel) {
    ui.toast("You can't invite people to this server.", { kind: "error" });
    return;
  }
  const code = await askForInvite(ctx, guild, channel.id, invites);
  return code && `https://discord.gg/${code}`;
}

export default defineExtension(async (ctx) => {
  const { data, hooks, settings } = ctx;
  const invites = await openSaved<Known>(ctx, "invites", {});
  hooks.add("composer.drop", (text, { channelId, item: { kind, id } }) => {
    if (kind === "guild") return serverLink(ctx, id, channelId, invites);
    if (kind === "user") return settings.get().user === "id" ? id : `<@${id}>`;
    const channel = data.getChannel(id);
    if (!channel) return text;
    return settings.get().channel === "link" ? `https://discord.com/channels/${channel.guild_id ?? "@me"}/${id}` : `<#${id}>`;
  });
});
