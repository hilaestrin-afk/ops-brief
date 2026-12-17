/**
 * Demo mode: the saved Keel snapshot and its settings.
 * Used whenever no Jira login is set, and by every test.
 */
import snapshotJson from "./keel-snapshot.json";
import { keelConfigText } from "./keel.config";
import { parseConfig } from "../config/load";
import type { Snapshot } from "../domain/types";

export const demoSnapshot = snapshotJson as Snapshot;

export function demoConfig() {
  return parseConfig(keelConfigText, "the Keel demo settings");
}

/** In demo mode, "today" is the moment the snapshot was taken, so every flag stays the same on every visit. */
export const demoToday = new Date(demoSnapshot.takenAt);
