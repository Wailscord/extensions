import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, ConfirmModal, CopyButton, Heading, Spinner, Text, formatElapsed, type ExtensionContext } from "@wailscord/api";
import { link, type FriendCode, type FriendCodes } from "./codes";

function Row({ code }: { code: FriendCode }) {
  return <li className="friend-codes-row">
    <div>
      <Text variant="body-md/semibold" color="text-strong">{link(code)}</Text>
      <Text variant="body-sm/normal" color="text-muted">
        Used {code.uses ?? 0}{code.max_uses ? ` of ${code.max_uses}` : ""} times{code.expires_at && `, expires ${formatElapsed(code.expires_at)}`}
      </Text>
    </div>
    <CopyButton text={link(code)} label="Copy" size="small" variant="secondary" />
  </li>;
}

export function Panel({ codes, ui }: { codes: FriendCodes } & Pick<ExtensionContext, "ui">) {
  const list = useSyncExternalStore(codes.subscribe, codes.get);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    await action().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason)));
    setBusy(false);
  };
  useEffect(() => void run(() => codes.load()), [codes]);
  const revoke = () => ui.openModal((close) => <ConfirmModal title="Revoke all friend codes?" confirmText="Revoke" variant="danger" onClose={close}
    onConfirm={async () => { await run(() => codes.revokeAll()); close(); }}>
    <Text>Nobody can use the old links any more.</Text>
  </ConfirmModal>);
  return <section className="friend-codes" aria-label="Friend codes">
    <div className="friend-codes-header">
      <div>
        <Heading variant="heading-md/semibold">Friend Codes</Heading>
        <Text variant="body-sm/normal" color="text-subtle">Anyone who opens the link becomes your friend.</Text>
      </div>
      <Button size="small" submitting={busy && list !== undefined} onClick={() => void run(() => codes.create())}>Create</Button>
      {!!list?.length && <Button size="small" variant="critical-secondary" onClick={revoke}>Revoke All</Button>}
    </div>
    {error && <Text role="alert" color="text-feedback-critical">{error}</Text>}
    {!list && !error && <Spinner />}
    {!!list?.length && <ul>{list.map((code) => <Row key={code.code} code={code} />)}</ul>}
  </section>;
}
