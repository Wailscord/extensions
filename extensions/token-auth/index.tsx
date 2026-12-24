import { useEffect, useId, useRef, useState, type SubmitEvent } from "react";
import { Button, Modal, TextInput, defineExtension, type SlotProps } from "@wailscord/api";
import { cleanToken } from "./token";

type LogIn = SlotProps["accounts.actions"]["logIn"];

function TokenDialog({ logIn, close }: { logIn: LogIn; close(): void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const form = useId(), open = useRef<AbortController>(null), token = cleanToken(text);
  useEffect(() => {
    const controller = open.current = new AbortController();
    return () => controller.abort();
  }, []);

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const signal = open.current?.signal;
    if (busy || !token || !signal) return;
    setBusy(true);
    setError("");
    try {
      await logIn(token, signal);
      close();
    } catch (problem) {
      if (signal.aborted) return;
      setError(problem instanceof Error ? problem.message : String(problem));
      setBusy(false);
    }
  }

  return <Modal title="Log in with token" onClose={close} onClosing={() => open.current?.abort()} footer={<>
    <Button variant="secondary" onClick={close}>Cancel</Button>
    <Button type="submit" form={form} disabled={!token} submitting={busy}>Log In</Button>
  </>}>
    <form id={form} onSubmit={(event) => void submit(event)}>
      <TextInput label="Token" type="password" autoComplete="off" spellCheck={false} autoFocus disabled={busy} value={text} error={error} onChange={setText} />
    </form>
  </Modal>;
}

function TokenButton({ logIn }: { logIn: LogIn }) {
  const [open, setOpen] = useState(false);
  return <>
    <Button variant="secondary" onClick={() => setOpen(true)}>Log in with token</Button>
    {open && <TokenDialog logIn={logIn} close={() => setOpen(false)} />}
  </>;
}

export default defineExtension(({ ui }) => { ui.addSlot("accounts.actions", TokenButton); });
