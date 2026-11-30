export interface StorageItemMethods {
  set(value: string | number | boolean | null): void;
  get(): string | undefined;
  getBoolean(): boolean | undefined;
  getNumber(): number | undefined;
  remove(): void;
}
