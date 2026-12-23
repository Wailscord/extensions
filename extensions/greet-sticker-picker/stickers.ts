import type { StickerItem } from "@wailscord/api";

export interface Greeting {
  label: string;
  sticker: StickerItem;
}

const greeting = (label: string, id: string, format_type: number, name = "Wave"): Greeting => ({ label, sticker: { id, format_type, name } });

export const GREETINGS: readonly Greeting[] = [
  greeting("Wumpus waves", "749054660769218631", 3),
  greeting("Nelly waves", "751606379340365864", 3),
  greeting("Clyde waves", "754108890559283200", 3),
  greeting("Choco waves", "781291131828699156", 2),
  greeting("Doggo says sup", "816087792291282944", 3, "Sup"),
  greeting("Peach screams", "819128604311027752", 3, "Scream"),
  greeting("Choco is surprised", "781323471249604648", 2, "Surprise"),
  greeting("Choco cuddles", "781324642736144424", 2, "Affection"),
  greeting("Choco can't believe it", "781323769960202280", 2, "OMG"),
  greeting("Choco cheers", "781324722394103808", 2, "Cheer"),
  greeting("Choco gives thumbs up", "813951723822645278", 2, "Nice"),
];
