import { ToolApprovalMode } from '../enums';
import { resolveToolApprovalMode } from './resolve-tool-approval-mode';

describe('resolveToolApprovalMode', () => {
  it('uses the default of the server until a mode is picked', () => {
    expect(resolveToolApprovalMode(undefined, false)).toBe(ToolApprovalMode.FULL);
    expect(resolveToolApprovalMode(undefined, true)).toBe(ToolApprovalMode.AUTO);
  });

  it.each([ToolApprovalMode.FULL, ToolApprovalMode.ASK])('keeps a picked %s with and without Auto', (mode) => {
    expect(resolveToolApprovalMode(mode, true)).toBe(mode);
    expect(resolveToolApprovalMode(mode, false)).toBe(mode);
  });

  it('asks instead of giving full access when a picked Auto is no longer offered', () => {
    expect(resolveToolApprovalMode(ToolApprovalMode.AUTO, true)).toBe(ToolApprovalMode.AUTO);
    expect(resolveToolApprovalMode(ToolApprovalMode.AUTO, false)).toBe(ToolApprovalMode.ASK);
  });

  it('asks for a mode the app does not know', () => {
    expect(resolveToolApprovalMode('new-mode', true)).toBe(ToolApprovalMode.ASK);
  });
});
