import { AppError } from '../../common/errors/app-error';

export class YoutubeApiError extends AppError {
  constructor(message: string, statusCode = 502, details?: unknown) {
    super(message, statusCode, 'YOUTUBE_API_ERROR', true, details);
  }
}
