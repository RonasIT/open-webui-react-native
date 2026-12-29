// NOTE: POSIX paths only, as the Terminal answers; a Windows Tether device is not handled yet.
const trimTrailingSlashes = (path: string): string => path.replace(/\/+$/, '');

export const joinTerminalPath = (directory: string, name: string): string =>
  `${trimTrailingSlashes(directory)}/${name}`;

// NOTE: As `clampToFileRoot` in Open WebUI's FileNav.svelte: a folder outside the file root shows the root.
export const clampToTerminalRoot = (path: string, root: string): string => {
  const trimmedRoot = trimTrailingSlashes(root);
  const isInsideRoot = trimTrailingSlashes(path) === trimmedRoot || path.startsWith(`${trimmedRoot}/`);

  return isInsideRoot ? path : root;
};

// NOTE: Undefined at the file root, so the list offers no ".." above it.
export const getParentTerminalPath = (path: string, root: string): string | undefined => {
  const trimmedPath = trimTrailingSlashes(path);

  if (trimmedPath === trimTrailingSlashes(root)) {
    return undefined;
  }

  return trimmedPath.slice(0, trimmedPath.lastIndexOf('/')) || '/';
};

export const getTerminalPathName = (path: string): string => trimTrailingSlashes(path).split('/').pop() || '/';
