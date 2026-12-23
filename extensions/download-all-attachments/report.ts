export function report({ folder, saved, failed }: { folder: string; saved: number; failed: number }): string {
  const place = folder ? ` to ${folder}` : "";
  return failed ? `Saved ${saved} of ${saved + failed} files${place}` : `Saved ${saved} ${saved === 1 ? "file" : "files"}${place}`;
}
