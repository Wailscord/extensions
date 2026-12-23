import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, FormDivider, FormItem, Select, Switch, Text, TextInput } from "@wailscord/api";
import type { PresenceManager } from "./manager";
import { problemsOf, type ActivityType, type Profile, type TimeMode } from "./profile";

const TYPES: Record<ActivityType, string> = { playing: "Playing", streaming: "Streaming", listening: "Listening to", watching: "Watching", competing: "Competing in" };
const TIMES: Record<TimeMode, string> = { none: "Don't show", now: "Since it was turned on", today: "Time of day", custom: "Custom" };
const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

function localTime(at: number | undefined): string {
  if (!at) return "";
  return new Date(at - new Date(at).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

function Preview({ profile }: { profile: Profile }) {
  const pictures = [profile.largeImage, profile.smallImage].filter((image) => image?.startsWith("http"));
  const party = profile.partySize && profile.partyMax ? ` (${profile.partySize} of ${profile.partyMax})` : "";
  return <div className="custom-rpc-preview" aria-label="Preview">
    {pictures.length > 0 && <div className="custom-rpc-art">{pictures.map((src) => <img key={src} src={src} alt="" />)}</div>}
    <div className="custom-rpc-lines">
      <Text variant="body-xs/medium" color="text-muted">{TYPES[profile.type]}</Text>
      <Text variant="body-md/semibold" lineClamp={1}>{profile.name || "Name"}</Text>
      {profile.details && <Text variant="body-sm/normal" lineClamp={1}>{profile.details}</Text>}
      {(profile.state || party) && <Text variant="body-sm/normal" lineClamp={1}>{profile.state}{party}</Text>}
    </div>
  </div>;
}

interface FormProps {
  profile: Profile;
  change(next: Partial<Profile>): void;
}

function Field({ profile, change, name, label, placeholder, type }: FormProps & { name: keyof Profile; label: string; placeholder?: string; type?: "number" | "datetime-local" }) {
  const raw = profile[name];
  const value = type === "datetime-local" ? localTime(raw as number | undefined) : raw == null ? "" : String(raw);
  const parse = (text: string) => type === "number" ? Number(text) || undefined : type === "datetime-local" ? Date.parse(text) || undefined : text;
  return <TextInput label={label} placeholder={placeholder} type={type ?? "text"} value={value} error={problemsOf(profile)[name]} onChange={(text) => change({ [name]: parse(text) })} />;
}

const Row = ({ children }: { children: ReactNode }) => <div className="custom-rpc-row">{children}</div>;

function ButtonFields({ profile, change }: FormProps) {
  const buttons = profile.buttons ?? [];
  const edit = (index: number, next: Partial<{ label: string; url: string }>) => change({ buttons: buttons.map((button, i) => i === index ? { ...button, ...next } : button) });
  return <FormItem title="Buttons" description="Other people see them, you don't see your own." error={problemsOf(profile).buttons}>
    <div className="custom-rpc-form">
      {buttons.map((button, i) => <Row key={i}>
        <TextInput aria-label={`Label of button ${i + 1}`} placeholder="Label" value={button.label} onChange={(label) => edit(i, { label })} />
        <TextInput aria-label={`Address of button ${i + 1}`} placeholder="https://" value={button.url} onChange={(url) => edit(i, { url })}
          trailing={<Button size="tiny" variant="secondary" onClick={() => change({ buttons: buttons.filter((_, other) => other !== i) })}>Remove</Button>} />
      </Row>)}
      {buttons.length < 2 && <div><Button size="small" variant="secondary" onClick={() => change({ buttons: [...buttons, { label: "", url: "" }] })}>Add Button</Button></div>}
    </div>
  </FormItem>;
}

function ProfileForm(props: FormProps) {
  const { profile, change } = props;
  return <div className="custom-rpc-form">
    <Row>
      <Field {...props} name="label" label="Profile name" />
      <Field {...props} name="applicationId" label="Application ID" placeholder="Only needed for pictures" />
    </Row>
    <Row>
      <FormItem title="Type"><Select aria-label="Type" fullWidth value={profile.type} options={options(TYPES)} onChange={(type) => change({ type })} /></FormItem>
      <Field {...props} name="name" label="Name" />
    </Row>
    {profile.type === "streaming" && <Field {...props} name="streamUrl" label="Stream address" placeholder="https://twitch.tv/" />}
    <Row><Field {...props} name="details" label="First line" /><Field {...props} name="detailsUrl" label="Link of the first line" /></Row>
    <Row><Field {...props} name="state" label="Second line" /><Field {...props} name="stateUrl" label="Link of the second line" /></Row>
    <Row><Field {...props} name="partySize" label="Party size" type="number" /><Field {...props} name="partyMax" label="Party limit" type="number" /></Row>
    <FormItem title="Time"><Select aria-label="Time" fullWidth value={profile.time} options={options(TIMES)} onChange={(time) => change({ time })} /></FormItem>
    {profile.time === "custom" && <Row><Field {...props} name="start" label="Start" type="datetime-local" /><Field {...props} name="end" label="End" type="datetime-local" /></Row>}
    <FormDivider />
    <Row><Field {...props} name="largeImage" label="Large picture" placeholder="Address or asset name" /><Field {...props} name="largeText" label="Its tooltip" /><Field {...props} name="largeUrl" label="Its link" /></Row>
    <Row><Field {...props} name="smallImage" label="Small picture" placeholder="Address or asset name" /><Field {...props} name="smallText" label="Its tooltip" /><Field {...props} name="smallUrl" label="Its link" /></Row>
    <ButtonFields {...props} />
  </div>;
}

function Editor({ profile: saved, manager }: { profile: Profile; manager: PresenceManager }) {
  const [profile, setProfile] = useState(saved);
  const [saving, setSaving] = useState(false);
  useEffect(() => setProfile(saved), [saved]);
  const invalid = Object.keys(problemsOf(profile)).length > 0;
  const save = async () => {
    setSaving(true);
    await manager.saveProfile(profile).finally(() => setSaving(false));
  };
  return <>
    <Preview profile={profile} />
    <ProfileForm profile={profile} change={(next) => setProfile((old) => ({ ...old, ...next }))} />
    <div><Button disabled={invalid || profile === saved} submitting={saving} onClick={() => void save()}>Save</Button></div>
  </>;
}

export function Page({ manager, onRemove }: { manager: PresenceManager; onRemove(id: string, label: string): void }) {
  const { enabled, selected, profiles, error } = useSyncExternalStore(manager.subscribe, manager.get);
  const profile = profiles.find(({ id }) => id === selected);
  return <div className="custom-rpc">
    <Text variant="body-md/normal">Shows an activity of your choice in your status. Discord hides it if you turned off sharing your activity in the Activity Privacy settings.</Text>
    <div className="custom-rpc-toggle">
      <Text variant="body-md/semibold">Show my activity</Text>
      <Switch aria-label="Show my activity" checked={enabled} disabled={!profile} onChange={(value) => void manager.save({ enabled: value })} />
    </div>
    {error && <Text role="alert" color="text-feedback-critical">{error}</Text>}
    <div className="custom-rpc-bar">
      <Select aria-label="Profile" fullWidth placeholder="No profile yet" value={profile ? selected : null} options={profiles.map(({ id, label }) => ({ value: id, label: label || "Unnamed" }))}
        onChange={(id) => void manager.save({ selected: id })} />
      <Button size="small" onClick={() => void manager.addProfile()}>New Profile</Button>
      {profile && <Button size="small" variant="critical-secondary" onClick={() => onRemove(profile.id, profile.label)}>Delete</Button>}
    </div>
    {profile && <Editor key={profile.id} profile={profile} manager={manager} />}
  </div>;
}

