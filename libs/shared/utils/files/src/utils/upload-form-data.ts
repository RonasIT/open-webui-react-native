import 'react-native';

const NativeFormData = FormData as new () => FormData & {
  getParts(): Array<FormDataPart>;
};

export class UploadFormData extends NativeFormData {
  public override getParts(): Array<FormDataPart> {
    const parts = super.getParts();

    for (const { headers } of parts) {
      // NOTE: React Native encodes the filename, but Open WebUI stores it as received.
      headers['content-disposition'] = headers['content-disposition'].replace(
        /; filename="([^"]*)"$/,
        (_, encodedName: string): string => {
          const name = decodeURIComponent(encodedName).replace(/["\r\n]/g, encodeURIComponent);

          return `; filename="${name}"`;
        },
      );
    }

    return parts;
  }
}
