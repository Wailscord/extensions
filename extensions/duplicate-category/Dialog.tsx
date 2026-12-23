import { useState } from "react";
import { Button, Checkbox, Modal, Text, TextInput, type Channel, type ExtensionContext } from "@wailscord/api";
import { childrenOf, duplicate } from "./duplicate";

export function Dialog({ ctx, category, onClose }: { ctx: ExtensionContext; category: Channel; onClose: () => void }) {
  const [name, setName] = useState(category.name ?? "");
  const [permissions, setPermissions] = useState(true);
  const [channels, setChannels] = useState(true);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const count = childrenOf(ctx.data, category).length;
  async function create() {
    setError("");
    setProgress("Creating the category");
    try {
      await duplicate(ctx, category, { name: name.trim(), permissions, channels }, (done, total) => setProgress(`Creating channel ${done + 1} of ${total}`));
      ctx.ui.toast("Category created", { kind: "success" });
      onClose();
    } catch (reason) {
      setProgress("");
      setError(reason instanceof Error ? reason.message : String(reason));
    }
  }
  return <Modal title="Duplicate Category" size="small" onClose={onClose} dismissable={!progress} footer={<>
    <Button variant="secondary" disabled={!!progress} onClick={onClose}>Cancel</Button>
    <Button submitting={!!progress} disabled={!name.trim()} onClick={() => void create()}>Create Category</Button>
  </>}>
    <div className="duplicate-category">
      <TextInput label="Category name" value={name} onChange={setName} maxLength={100} autoFocus />
      <Checkbox checked={permissions} onChange={setPermissions}>Copy permissions</Checkbox>
      <Checkbox checked={channels} onChange={setChannels} disabled={!count} description="Copies names and settings. Messages stay in the original.">{`Copy its ${count} channels`}</Checkbox>
      {progress && <Text color="text-subtle" aria-live="polite">{progress}</Text>}
      {error && <Text role="alert" color="text-feedback-critical">{error}</Text>}
    </div>
  </Modal>;
}
