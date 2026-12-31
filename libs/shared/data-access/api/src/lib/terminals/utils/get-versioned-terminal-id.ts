import { isServerVersionAtLeast } from '../../app-configuration/utils/is-server-version-at-least';

// NOTE: Open WebUI 0.12.0–0.13.4 reads `terminal_id`, 0.13.5+ `machine_id` (the old name is only a fallback there);
// remove with 0.13.4 support.
export const getVersionedTerminalId = <TerminalId extends string | null | undefined>(
  terminalId: TerminalId,
): { terminalId: TerminalId } | { machineId: TerminalId } =>
  isServerVersionAtLeast('0.13.5') ? { machineId: terminalId } : { terminalId };
