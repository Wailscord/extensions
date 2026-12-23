import { useState } from "react";
import { Avatar, EmptyState, Modal, Text, Tooltip, useData } from "@wailscord/api";
import { CheckmarkLargeIcon, CrownIcon, XSmallIcon } from "@wailscord/api/icons";
import type { Entry, Subject } from "./resolve";

const color = (value = 0) => value ? `#${value.toString(16).padStart(6, "0")}` : "var(--text-muted)";

function Label({ subject, guildId }: { subject: Subject; guildId: string }) {
  const role = useData((data) => data.getRole(guildId, subject.id));
  const name = useData((data) => data.getDisplayName(subject.id, guildId));
  const avatar = useData((data) => data.getAvatarUrl(subject.id, guildId));
  if (subject.kind === "role") return <><span className="permissions-viewer-dot" style={{ background: color(role?.color) }} /><span>{role?.name ?? "Unknown role"}</span></>;
  return <><Avatar size={20} src={avatar} /><span>{name || "Unknown member"}</span>{subject.kind === "owner" && <CrownIcon size="xxs" />}</>;
}

export function Entries({ entries, sources }: { entries: Entry[]; sources: boolean }) {
  return <ul className="permissions-viewer-entries">{entries.map(({ name, allowed, source }) => <li key={name}>
    <span className={allowed ? "permissions-viewer-allowed" : "permissions-viewer-denied"} role="img" aria-label={allowed ? "Allowed" : "Denied"}>
      {allowed ? <CheckmarkLargeIcon size="xs" color="currentColor" /> : <XSmallIcon size="xs" color="currentColor" />}
    </span>
    <Text tag="span" variant="body-md/normal">{name}</Text>
    {sources && <Text tag="span" variant="body-sm/normal" color="text-muted">{source}</Text>}
  </li>)}</ul>;
}

export function Viewer({ title, subjects, guildId, onClose }: { title: string; subjects: Subject[]; guildId: string; onClose: () => void }) {
  const [selected, setSelected] = useState(subjects[0]?.id);
  const subject = subjects.find(({ id }) => id === selected);
  return <Modal title={title} size="large" onClose={onClose}>
    {!subject ? <EmptyState title="Nothing to show">This channel has no permissions of its own.</EmptyState> : <div className="permissions-viewer">
      <div className="permissions-viewer-subjects" role="tablist" aria-label="Roles and members">{subjects.map((entry) => <button key={entry.id} type="button" role="tab"
        aria-selected={entry === subject} onClick={() => setSelected(entry.id)}><Label subject={entry} guildId={guildId} /></button>)}</div>
      <div role="tabpanel"><Entries entries={subject.entries} sources={subject.kind !== "role"} /></div>
    </div>}
  </Modal>;
}

export function Summary({ entries, onOpen }: { entries: Entry[]; onOpen: () => void }) {
  return <div className="permissions-viewer-summary">
    <div className="permissions-viewer-chips">{entries.filter(({ allowed }) => allowed).map(({ name, source }) => <Tooltip key={name} text={`From ${source}`}><span>{name}</span></Tooltip>)}</div>
    <button type="button" className="permissions-viewer-more" onClick={onOpen}>Show details</button>
  </div>;
}
