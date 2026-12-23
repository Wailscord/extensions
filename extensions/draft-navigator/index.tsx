import { useEffect, useState } from "react";
import { Button, ComposerButton, EmptyState, Modal, SearchBar, Text, defineExtension, type ExtensionContext } from "@wailscord/api";
import { PencilIcon } from "@wailscord/api/icons";
import { findDrafts, listDrafts, type Draft } from "./drafts";
import "./style.css";

function useDrafts({ composer, data }: ExtensionContext): Draft[] {
  const [drafts, setDrafts] = useState(() => listDrafts(data, composer.getDrafts()));
  useEffect(() => composer.onDraftsChange(() => setDrafts(listDrafts(data, composer.getDrafts()))), [composer, data]);
  return drafts;
}

function DraftRow({ draft, open }: { draft: Draft; open(): void }) {
  return <li>
    <button type="button" className="draft-navigator-row" disabled={!draft.available} onClick={open}>
      <Text variant="body-md/semibold" color="text-strong" lineClamp={1}>{draft.name}</Text>
      {draft.place && <Text variant="body-xs/normal" color="text-muted" lineClamp={1}>{draft.place}</Text>}
      <Text variant="body-sm/normal" className="draft-navigator-text" lineClamp={3}>{draft.text.trim().slice(0, 500)}</Text>
    </button>
  </li>;
}

function Navigator({ ctx, close }: { ctx: ExtensionContext; close(): void }) {
  const [query, setQuery] = useState("");
  const drafts = useDrafts(ctx);
  const found = findDrafts(drafts, query);
  return <Modal title="Unsent Drafts" onClose={close}>
    <div className="draft-navigator">
      <SearchBar autoFocus query={query} onChange={setQuery} onClear={() => setQuery("")} placeholder="Search channels, servers or text" aria-label="Search drafts" />
      {found.length ? <ul>{found.map((draft) => <DraftRow key={draft.id} draft={draft} open={() => {
        ctx.openChannel({ guildId: draft.guildId, channelId: draft.id });
        close();
      }} />)}</ul> : <EmptyState>{drafts.length ? "No matching drafts" : "No unsent drafts"}</EmptyState>}
    </div>
  </Modal>;
}

function addTools({ composer, data, tools }: ExtensionContext) {
  tools.handle("list_drafts", () => {
    const drafts = listDrafts(data, composer.getDrafts()).filter(({ available }) => available);
    const servers = drafts.filter(({ guildId }) => guildId).length;
    return { servers, direct_messages: drafts.length - servers };
  });
  tools.handle<{ channel_id: string }>("read_draft", ({ arguments: { channel_id: id } }) => ({ text: composer.getDraft(id) }));
  tools.handle<{ channel_id: string; text: string; replace?: boolean }>("write_draft", ({ arguments: { channel_id: id, text, replace } }) => {
    if (!data.getChannel(id)) throw new Error("The client doesn't know this channel.");
    if (composer.getDraft(id).trim() && replace !== true) throw new Error("There is an unsent text in this channel already. Set replace to true to overwrite it.");
    composer.setDraft(id, text);
    return { text };
  });
}

function DraftButton({ settings, open }: Pick<ExtensionContext, "settings"> & { open(): void }) {
  const { button } = settings.use();
  return button === false ? null : <ComposerButton label="Unsent Drafts" onClick={open}><PencilIcon size={20} color="currentColor" /></ComposerButton>;
}

export default defineExtension((ctx) => {
  const { settings, ui } = ctx;
  const open = () => { ui.openModal((close) => <Navigator ctx={ctx} close={close} />); };
  ui.addSlot("composer.buttons", () => <DraftButton settings={settings} open={open} />);
  ui.addSettingsSection({ id: "drafts", label: "DraftNavigator", component: () => <Button onClick={open}>Show Unsent Drafts</Button> });
  addTools(ctx);
});
