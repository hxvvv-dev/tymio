import {ApiError} from './tempo-server';

export const maxMailMessageBytes = 8 * 1024 * 1024;

export class MailMessageTooLarge extends ApiError {
 constructor(message = 'Un e-mail dépasse la limite de 8 Mo.') {
  super(413, message);
 }
}
