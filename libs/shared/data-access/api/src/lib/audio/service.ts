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
  // decoded so its detail can be read. `skipToast` because read aloud shows one toast per reply
  public async createSpeech(request: CreateSpeechRequest): Promise<ArrayBuffer> {
    return getApiService().post<ArrayBuffer>(`${audioApiConfig.route}/speech`, instanceToPlain(request), {
      params: { skipToast: true },
      responseType: 'arraybuffer',
      transformResponse: (data: ArrayBuffer, headers) =>
        String(headers['content-type']).includes('json') ? JSON.parse(new TextDecoder().decode(data)) : data,
    });
  }
}

export const audioService = new AudioService();
