import { plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { FileData, FileDataContent, ImageData } from '@open-webui-react-native/shared/data-access/common';
import { getImageFormData } from '@open-webui-react-native/shared/utils/files';
import { filesApiConfig } from './config';
import { ProcessStatusResponse } from './models';

class FilesService {
  public async uploadFile(formData: FormData): Promise<FileData> {
    const response = await getApiService().post<FileData>(filesApiConfig.route, formData);

    return plainToInstance(FileData, response);
  }

  // NOTE: `process: false` skips text extraction and embedding — an image attached to a message is
  // only looked at by the model, never searched, which is also how the web app uploads it.
  public async uploadImage(image: ImageData): Promise<FileData> {
    const response = await getApiService().post<FileData>(filesApiConfig.route, getImageFormData(image), {
      params: { process: false },
    });

    return plainToInstance(FileData, response);
  }

  public async getFileContent(id: string): Promise<FileDataContent> {
    return getApiService().get<FileDataContent>(`${filesApiConfig.route}${id}/data/content`);
  }

  // NOTE: The web app reads `?stream=true`; without it the server answers once with the current status,
  // which a polling query reads the same way on every supported version. `skipToast` because the chip
  // itself shows the failure.
  public async getFileProcessStatus(id: string): Promise<ProcessStatusResponse> {
    const response = await getApiService().get<ProcessStatusResponse>(`${filesApiConfig.route}${id}/process/status`);

    return plainToInstance(ProcessStatusResponse, response);
  }
}

export const filesService = new FilesService();
