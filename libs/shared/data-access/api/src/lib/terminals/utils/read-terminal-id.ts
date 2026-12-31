import { TransformFnParams } from 'class-transformer';

// NOTE: Open WebUI 0.13.5+ saves the Terminal as `machine_id`, and what was saved earlier keeps `terminal_id`;
// as on the server, a present `machine_id` wins even when empty.
export const readTerminalId = ({ obj }: TransformFnParams): string | null | undefined =>
  obj.machine_id === undefined ? obj.terminal_id : obj.machine_id;
