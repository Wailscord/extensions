import { useEffect, useState } from "react";
import { Button, Modal, Spinner, TabBar, Text } from "@wailscord/api";
import { EFFECTS } from "./effects";
import { loadPicture } from "./images";
import type { Picture } from "./loop";

export function Editor({ file, onDone, onClose }: { file: File; onDone(next: File): void; onClose(): void }) {
  const [selected, setSelected] = useState(EFFECTS[0].id);
  const [options, setOptions] = useState<Record<string, object>>({});
  const [picture, setPicture] = useState<Picture>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const effect = EFFECTS.find(({ id }) => id === selected) ?? EFFECTS[0];
  const report = (problem: unknown) => setError(problem instanceof Error ? problem.message : String(problem));

  useEffect(() => {
    let live = true;
    loadPicture(file).then((loaded) => { if (live) setPicture(loaded); }, report);
    return () => { live = false; };
  }, [file]);

  async function apply() {
    setBusy(true);
    setError("");
    await new Promise((painted) => requestAnimationFrame(() => setTimeout(painted)));
    try { onDone(await effect.make(file, options[effect.id])); }
    catch (problem) { report(problem); }
    finally { setBusy(false); }
  }

  return <Modal title="Edit Picture" size="xxl" onClose={onClose} footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button disabled={!picture} submitting={busy} onClick={() => void apply()}>Use Picture</Button>
  </>}>
    <TabBar aria-label="Effect" items={EFFECTS.map(({ id, label }) => ({ id, label }))} selected={selected} onSelect={setSelected} />
    <div className="quick-image-editor">
      {error && <Text role="alert" variant="body-sm/normal" color="text-feedback-critical" className="quick-image-editor-error">{error}</Text>}
      {picture ? effect.view({ picture, options: options[effect.id], change: (update) => setOptions((all) => ({ ...all, [effect.id]: update(all[effect.id]) })) })
        : !error && <div className="quick-image-editor-preview"><Spinner /></div>}
    </div>
  </Modal>;
}
