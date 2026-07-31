import { twMerge } from "./tw-merge";

type ClassValue = string | false | null | undefined | ClassValue[];

function flatten(input: ClassValue[]): string[] {
  const out: string[] = [];
  for (const item of input) {
    if (!item) continue;
    if (Array.isArray(item)) out.push(...flatten(item));
    else out.push(item);
  }
  return out;
}

/** Join class names; last conflicting utility wins when using twMerge. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(flatten(inputs).join(" "));
}
