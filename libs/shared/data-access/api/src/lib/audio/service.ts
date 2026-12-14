import { instanceToPlain, plainToInstance } from 'class-transformer';
import { getApiService } from '@open-webui-react-native/shared/data-access/api-client';
import { audioApiConfig } from './config';
import { CreateSpeechRequest, TranscriptionAudio } from './models';

export class AudioService {
  public async transcribeAudio(formData: FormData): Promise<TranscriptionAudio> {
    const response = await getApiService().post<TranscriptionAudio>(`${audioApiConfig.route}/transcriptions`, formData);

    return plainToInstance(TranscriptionAudio, response);
  }

  // NOTE: The server answers with the audio file itself (MP3 for the OpenAI engine)
  public async createSpeech(request: CreateSpeechRequest): Promise<ArrayBuffer> {
    return getApiService().post<ArrayBuffer>(`${audioApiConfig.route}/speech`, instanceToPlain(request), {
      responseType: 'arraybuffer',
    });
  }
}

export const audioService = new AudioService();
