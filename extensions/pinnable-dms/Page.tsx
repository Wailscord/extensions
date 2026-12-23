import { useState, useSyncExternalStore } from "react";
import { Button, EmptyState, Modal, Text, TextInput, useData } from "@wailscord/api";
import { addCategory, swap, type Category } from "./pins";
import type { Pins } from "./store";

export function NameDialog({ title, initial = "", onSave, onClose }: { title: string; initial?: string; onSave: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  const save = () => { onSave(name); onClose(); };
  return <Modal title={title} size="small" onClose={onClose} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!name.trim()} onClick={save}>Save</Button></>}>
    <TextInput label="Name" value={name} onChange={setName} maxLength={50} autoFocus />
  </Modal>;
}

function Names({ ids }: { ids: string[] }) {
  const names = useData((data) => ids.map((id) => data.getChannelName(id)).filter(Boolean).join(", "));
  return <Text variant="body-sm/normal" color="text-muted">{names || "Empty"}</Text>;
}

export function Page({ pins, ask }: { pins: Pins; ask: (title: string, initial: string, onSave: (name: string) => void) => void }) {
  const categories = useSyncExternalStore(pins.subscribe, pins.get);
  const save = (next: Category[]) => void pins.save(next);
  return <div className="pinnable-dms-page">
    <Text color="text-subtle">Categories show above your other DMs. A category without conversations is hidden there.</Text>
    {categories.length === 0 && <EmptyState title="Nothing pinned yet">Right-click a DM and choose Pin.</EmptyState>}
    <ul>{categories.map((category, index) => <li key={category.id}>
      <div><Text variant="body-md/semibold" color="text-strong">{category.name}</Text><Names ids={category.channels} /></div>
      <Button size="small" variant="secondary" disabled={index === 0} onClick={() => save(swap(categories, index, index - 1))}>Up</Button>
      <Button size="small" variant="secondary" disabled={index === categories.length - 1} onClick={() => save(swap(categories, index, index + 1))}>Down</Button>
      <Button size="small" variant="secondary" onClick={() => ask("Rename Category", category.name, (name) => save(pins.get().map((entry) => entry.id === category.id ? { ...entry, name: name.trim() } : entry)))}>Rename</Button>
      <Button size="small" variant="critical-secondary" onClick={() => save(categories.filter(({ id }) => id !== category.id))}>Delete</Button>
    </li>)}</ul>
    <Button onClick={() => ask("New Category", "", (name) => save(addCategory(pins.get(), name)))}>New Category</Button>
  </div>;
}
