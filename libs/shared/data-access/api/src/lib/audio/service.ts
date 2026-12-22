import { instanceToPlain, plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { audioApiConfig } from './config';
import { CreateSpeechRequest, TranscriptionAudio } from './models';

export class AudioService {
  public async transcribeAudio(formData: FormData): Promise<TranscriptionAudio> {
    const response = await getApiService().post<TranscriptionAudio>(`${audioApiConfig.route}/transcriptions`, formData);

    return plainToInstance(TranscriptionAudio, response);
  }

  // NOTE: The server answers with the audio file itself (MP3 for the OpenAI engine), and an error with JSON: it is
  // decoded so the api-client reads its detail and status as for any other request
  public async createSpeech(request: CreateSpeechRequest, signal?: AbortSignal): Promise<ArrayBuffer> {
    return getApiService().post<ArrayBuffer>(`${audioApiConfig.route}/speech`, instanceToPlain(request), {
      signal,
      responseType: 'arraybuffer',
      transformResponse: (data: ArrayBuffer, headers) =>
        String(headers['content-type']).includes('json') ? JSON.parse(new TextDecoder().decode(data)) : data,
    });
  }
}

export const audioService = new AudioService();
